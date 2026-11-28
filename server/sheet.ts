import { createRequire } from "node:module";
import abcjs from "abcjs";
import { Note } from "tonal";
import type { InstrumentDef } from "../shared/instruments.ts";
import type { Highlight, Performance, SheetInfo, Step } from "../shared/protocol.ts";
import { describeNote, noteHighlight } from "../shared/theory.ts";
import { askGemini, type GeminiPart } from "./gemini.ts";

// @tonejs/midi is CommonJS, so Node can't import its named exports directly.
const { Midi } = createRequire(import.meta.url)("@tonejs/midi") as typeof import("@tonejs/midi");

export interface SheetNote {
  pitch: number;
  /** Position in whole notes from the start. */
  start: number;
  duration: number;
  bar: number;
  char: number;
}

export interface Sheet extends SheetInfo {
  notes: SheetNote[];
}

// ---------- ABC text ----------

export function normalizeAbc(raw: string, fallbackTitle = "Untitled") {
  let s = raw.replace(/```(?:abc)?/gi, "").replace(/\r/g, "").trim();
  if (!/^K:/m.test(s)) {
    // Real ABC notes only use the letters a-g, so a longer run with other letters is ordinary prose.
    if (s.match(/[A-Za-z]{4,}/g)?.some((w) => /[h-vH-V]/.test(w))) throw new Error("That doesn't look like ABC notation. Upload a .abc file with a K: key line, or a photo or PDF of the music.");
    s = `X:1\nT:${fallbackTitle}\nM:4/4\nL:1/8\nK:C\n${s}`;
  }
  else {
    if (!/^X:/m.test(s)) s = `X:1\n${s}`;
    if (!/^T:/m.test(s)) s = s.replace(/^(X:.*)$/m, `$1\nT:${fallbackTitle}`);
  }
  // Print bar numbers on the music so "explain bar 3" matches what the student sees.
  if (!/^%%barnumbers/m.test(s)) s = s.replace(/^K:/m, "%%barnumbers 1\nK:");
  return s;
}

const MODE_SUFFIX: Record<string, string> = { major: "", minor: "m", dorian: "dor", mixolydian: "mix" };

function qpmFromAbc(abc: string) {
  const m = abc.match(/^Q:\s*"?[^=\n]*?(\d+)\/(\d+)\s*=\s*(\d+)/m) ?? undefined;
  if (m) return Math.round((Number(m[3]) * Number(m[1]) * 4) / Number(m[2]));
  const plain = abc.match(/^Q:\s*(\d+)\s*$/m);
  return plain ? Number(plain[1]) : 100;
}

export function buildSheet(rawAbc: string, source: string, id: number, fallbackTitle?: string): Sheet {
  const abc = normalizeAbc(rawAbc, fallbackTitle);
  const [tune] = abcjs.parseOnly(abc);
  if (!tune) throw new Error("That doesn't look like music notation I can read.");
  const audio = tune.setUpAudio({});
  const { num, den } = tune.getMeterFraction() as { num: number; den: number };
  const barLength = num / den;
  type Cmd = { cmd: string; pitch: number; start: number; duration: number; startChar: number };
  const notes: SheetNote[] = (audio.tracks.flat() as Cmd[])
    .filter((c) => c.cmd === "note")
    .map((c) => ({ pitch: c.pitch, start: c.start, duration: c.duration, bar: 1, char: c.startChar }))
    .sort((a, b) => a.start - b.start || a.pitch - b.pitch);

  // Bar numbers follow the printed sheet (repeats play the same bars again), found by counting
  // bar lines in the ABC text that sit after at least one note.
  const bodyStart = abc.indexOf("\n", abc.search(/^K:.*$/m)) + 1;
  const noteChars = [...new Set(notes.map((n) => n.char))].sort((a, b) => a - b);
  const counted: number[] = [];
  let last = -1;
  for (const m of abc.slice(bodyStart).matchAll(/[:[\]|]*\|[:[\]|]*/g)) {
    const at = bodyStart + (m.index ?? 0);
    if (noteChars.some((c) => c > last && c < at)) {
      counted.push(at);
      last = at;
    }
  }
  for (const n of notes) n.bar = 1 + counted.filter((p) => p < n.char).length;
  if (notes.length < 4) throw new Error("I couldn't find enough notes in that to call it music.");

  const k = tune.getKeySignature() as { root: string; acc: string; mode: string };
  const modeName = ({ "": "major", m: "minor", dor: "dorian", mix: "mixolydian" } as Record<string, string>)[k.mode.toLowerCase()] ?? (k.mode.toLowerCase() || "major");
  return {
    id,
    title: tune.metaText?.title || fallbackTitle || "Untitled",
    abc,
    source,
    qpm: qpmFromAbc(abc),
    meter: `${num}/${den}`,
    key: `${k.root}${k.acc === "sharp" ? "#" : k.acc === "flat" ? "b" : ""} ${modeName}`,
    bars: Math.max(...notes.map((n) => n.bar)),
    shifted: 0,
    notes,
  };
}

// ---------- MIDI -> ABC ----------

const NAMES = ["C", "^C", "D", "^D", "E", "F", "^F", "G", "^G", "A", "^A", "B"];

function abcPitch(midi: number) {
  const name = NAMES[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  const acc = name.startsWith("^") ? "^" : "";
  const letter = name.replace("^", "");
  if (octave <= 4) return acc + letter + ",".repeat(4 - octave);
  return acc + letter.toLowerCase() + "'".repeat(octave - 5);
}

export function midiToAbc(buffer: Buffer, title: string) {
  const midi = new Midi(buffer);
  const track = midi.tracks
    .filter((t) => t.notes.length && !t.instrument.percussion)
    .sort((a, b) => b.notes.length - a.notes.length)[0];
  if (!track) throw new Error("That MIDI file has no melody notes.");

  const [num, den] = midi.header.timeSignatures[0]?.timeSignature ?? [4, 4];
  const qpm = Math.round(midi.header.tempos[0]?.bpm ?? 100);
  const unit = midi.header.ppq / 4;
  const barUnits = Math.round((16 * num) / den);
  const q = (ticks: number) => Math.max(0, Math.round(ticks / unit));

  const byStart = new Map<number, { start: number; dur: number; midi: number }>();
  for (const n of track.notes) {
    const start = q(n.ticks);
    const prev = byStart.get(start);
    if (!prev || n.midi > prev.midi) byStart.set(start, { start, dur: Math.max(1, q(n.durationTicks)), midi: n.midi });
  }
  const events = [...byStart.values()].sort((a, b) => a.start - b.start).slice(0, 700);
  events.forEach((e, i) => {
    const next = events[i + 1];
    if (next && next.start < e.start + e.dur) e.dur = Math.max(1, next.start - e.start);
  });

  const out: string[] = [];
  let barPos = 0;
  let bars = 0;
  const emit = (token: (len: number) => string, length: number, tie: boolean) => {
    while (length > 0) {
      const take = Math.min(length, barUnits - barPos);
      length -= take;
      out.push(token(take) + (tie && length > 0 ? "-" : ""));
      barPos += take;
      if (barPos === barUnits) {
        barPos = 0;
        bars++;
        out.push(bars % 4 === 0 ? "|\n" : "|");
      }
    }
  };
  let pos = 0;
  for (const e of events) {
    if (e.start > pos) emit((l) => `z${l === 1 ? "" : l}`, e.start - pos, false);
    emit((l) => `${abcPitch(e.midi)}${l === 1 ? "" : l}`, e.dur, true);
    pos = e.start + e.dur;
  }
  return `X:1\nT:${title}\nM:${num}/${den}\nL:1/16\nQ:1/4=${qpm}\nK:C\n${out.join(" ").replace(/ \|\n /g, "|\n")}|]`;
}

// ---------- Gemini (photos, PDFs, MusicXML, songs by name) ----------

const OMR_PROMPT = `You are an optical music recognition engine. Transcribe the melody of this sheet music into ABC notation that abcjs can render and play.
Rules:
- Output ONLY the ABC text. No commentary, no code fences.
- Start with the header lines X:1, T:, M:, L:, Q:, K: and then the notes with bar lines.
- Transcribe one melody line (the top staff, or the right hand for piano).
- Keep the key signature, time signature, note lengths, rests, ties and repeats exactly as printed.
- If something is unreadable, make your best guess rather than leaving gaps.`;

function stripFences(text: string) {
  return text.replace(/^```[a-z]*\n?/i, "").replace(/```$/m, "").trim();
}

export async function abcFromImageOrPdf(base64: string, mimeType: string) {
  const parts: GeminiPart[] = [{ inlineData: { mimeType, data: base64 } }, { text: OMR_PROMPT }];
  return stripFences(await askGemini(parts));
}

export async function abcFromMusicXml(xml: string) {
  return stripFences(await askGemini([{ text: `${OMR_PROMPT}\n\nThis is MusicXML:\n\n${xml.slice(0, 90_000)}` }]));
}

export async function abcFromSongName(name: string) {
  const text = stripFences(
    await askGemini([
      {
        text: `Write the melody of the traditional or public-domain tune "${name}" in ABC notation that abcjs can play.
If it is a copyrighted song, reply with exactly NOT_PUBLIC_DOMAIN and nothing else.
Otherwise output ONLY the ABC: headers X:1, T:, M:, L:, Q:, K: then the melody with bar lines. Keep it to the main tune, 8 to 16 bars.`,
      },
    ]),
  );
  if (text.includes("NOT_PUBLIC_DOMAIN")) throw new Error(`"${name}" is under copyright, so I can't write out its notes. Try a traditional tune or one you can upload as sheet music.`);
  return text;
}

// ---------- TheSession.org ----------

const METERS: Record<string, string> = {
  reel: "4/4", jig: "6/8", "slip jig": "9/8", hornpipe: "4/4", polka: "2/4", slide: "12/8",
  waltz: "3/4", barndance: "4/4", strathspey: "4/4", "three-two": "3/2", mazurka: "3/4", march: "4/4",
};

export async function abcFromTheSession(query: string): Promise<{ abc: string; title: string } | undefined> {
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !["the", "a", "an", "of"].includes(w));
  const wanted = words(query.replace(/\s+by\s+.*$/i, ""));
  const search = await fetch(`https://thesession.org/tunes/search?q=${encodeURIComponent(wanted.join(" "))}&format=json&perpage=8`, { signal: AbortSignal.timeout(15_000) });
  const found = (await search.json()) as { tunes?: { id: number; name: string }[] };
  // The site's search is fuzzy; only accept a tune whose title really contains what was asked for.
  const hit = found.tunes?.find((t) => {
    const have = new Set(words(t.name));
    return wanted.filter((w) => have.has(w)).length >= Math.ceil(wanted.length * 0.8);
  });
  if (!hit) return undefined;
  const tuneRes = await fetch(`https://thesession.org/tunes/${hit.id}?format=json`, { signal: AbortSignal.timeout(15_000) });
  const tune = (await tuneRes.json()) as { name: string; type: string; settings: { abc: string; key: string }[] };
  const setting = tune.settings?.[0];
  if (!setting) return undefined;
  const km = setting.key.match(/^([A-G][#b]?)(major|minor|dorian|mixolydian)$/);
  const key = km ? km[1] + MODE_SUFFIX[km[2]] : "C";
  const meter = METERS[tune.type] ?? "4/4";
  const abc = `X:1\nT:${tune.name}\nM:${meter}\nL:1/8\nQ:1/4=${meter === "6/8" ? 110 : 100}\nK:${key}\n${setting.abc.replace(/\r/g, "")}`;
  return { abc, title: tune.name };
}

// ---------- playing a sheet on an instrument ----------

function rangeFor(inst: InstrumentDef): [number, number] {
  if (inst.layout === "fretboard") {
    const open = inst.tuning!.map((n) => Note.midi(n)!);
    return [Math.min(...open), Math.max(...open) + (inst.frets ?? 12)];
  }
  return [12 * inst.baseOctave, 12 * (inst.baseOctave + 2) + 11];
}

/** How many octaves to move the sheet so most notes land on the instrument. */
export function octaveShiftFor(sheet: Sheet, inst: InstrumentDef) {
  const [lo, hi] = rangeFor(inst);
  let best = 0;
  let bestOut = Infinity;
  for (const k of [0, -1, 1, -2, 2, -3, 3]) {
    const out = sheet.notes.filter((n) => n.pitch + 12 * k < lo || n.pitch + 12 * k > hi).length;
    if (out < bestOut) [best, bestOut] = [k, out];
  }
  return best;
}

export interface PlayOptions {
  qpm?: number;
  fromBar?: number;
  toBar?: number;
}

function mergeHighlight(inst: InstrumentDef, names: string[]): Highlight {
  if (inst.layout === "keyboard") return { kind: "keys", keys: names.map((note) => ({ note })) };
  const positions = names.flatMap((n) => {
    const h = noteHighlight(inst, n);
    return h.kind === "frets" ? h.positions : [];
  });
  return { kind: "frets", positions, muted: [] };
}

/** When playing a section, play each printed note once even if the music repeats it. */
function firstPass(notes: SheetNote[], on: boolean) {
  if (!on) return notes;
  const seen = new Set<string>();
  return notes.filter((n) => {
    const key = `${n.char}:${n.pitch}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function sheetSteps(sheet: Sheet, inst: InstrumentDef, opts: PlayOptions = {}) {
  const qpm = opts.qpm ?? sheet.qpm;
  const secondsPerWhole = (60 / qpm) * 4;
  const shift = octaveShiftFor(sheet, inst);
  const from = Math.max(1, opts.fromBar ?? 1);
  const to = opts.toBar ?? sheet.bars;
  const selected = firstPass(sheet.notes.filter((n) => n.bar >= from && n.bar <= to), !!(opts.fromBar || opts.toBar));
  const origin = selected[0]?.start ?? 0;

  const groups = new Map<number, SheetNote[]>();
  for (const n of selected) groups.set(n.start, [...(groups.get(n.start) ?? []), n]);

  const steps: Step[] = [...groups.entries()].map(([start, group]) => {
    const names = group.map((n) => Note.fromMidiSharps(n.pitch + 12 * shift));
    return {
      at: (start - origin) * secondsPerWhole,
      duration: Math.max(0.12, Math.min(...group.map((n) => n.duration)) * secondsPerWhole * 0.95),
      notes: names,
      highlight: mergeHighlight(inst, names),
      sheetChar: group[0].char,
      bar: group[0].bar,
    };
  });
  return { steps, shift, qpm };
}

export function performSheet(sheet: Sheet, inst: InstrumentDef, id: number, opts: PlayOptions = {}): Omit<Performance, "id"> & { id: number } {
  const { steps, shift, qpm } = sheetSteps(sheet, inst, opts);
  const range = opts.fromBar || opts.toBar ? ` (bars ${opts.fromBar ?? 1} to ${opts.toBar ?? sheet.bars})` : "";
  const moved = shift ? ` Moved ${Math.abs(shift)} octave${Math.abs(shift) > 1 ? "s" : ""} ${shift > 0 ? "up" : "down"} to fit the ${inst.name.toLowerCase()}.` : "";
  return {
    id,
    sheetId: sheet.id,
    title: sheet.title,
    caption: `Playing "${sheet.title}"${range} at ${qpm} bpm.${moved}`,
    steps,
  };
}

export function describeBar(sheet: Sheet, inst: InstrumentDef, bar: number) {
  const shift = octaveShiftFor(sheet, inst);
  const notes = firstPass(sheet.notes.filter((n) => n.bar === bar), true);
  if (!notes.length) return undefined;
  const text = notes.map((n) => describeNote(inst, Note.fromMidiSharps(n.pitch + 12 * shift))).join(", then ");
  return `Bar ${bar} of ${sheet.bars}: ${text}.`;
}
