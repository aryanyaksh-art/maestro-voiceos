import { Chord, Note, Scale } from "tonal";
import type { InstrumentDef } from "./instruments.ts";
import type { Highlight } from "./protocol.ts";

const FINGER_NAMES = ["", "index finger", "middle finger", "ring finger", "pinky"];
const PIANO_FINGER_NAMES = ["", "thumb", "index finger", "middle finger", "ring finger", "pinky"];

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function list(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// ---------- chord names ----------

const QUALITY: Record<string, string> = {
  "": "", major: "", maj: "", M: "",
  minor: "m", min: "m", m: "m",
  seven: "7", "7": "7", "7th": "7", seventh: "7", dominant: "7", "dominant 7": "7", "dominant seventh": "7",
  "major 7": "maj7", "major seven": "maj7", "major seventh": "maj7", maj7: "maj7",
  "minor 7": "m7", "minor seven": "m7", "minor seventh": "m7", m7: "m7", min7: "m7",
  sus2: "sus2", "suspended 2": "sus2", sus4: "sus4", sus: "sus4", "suspended 4": "sus4",
  dim: "dim", diminished: "dim", aug: "aug", augmented: "aug",
  "5": "5", power: "5", "power chord": "5",
};

/** "a minor" -> "Am", "E flat major" -> "Eb", "G7" -> "G7". Returns undefined if it isn't a chord. */
export function normalizeChord(input: string): string | undefined {
  const m = input.trim().replace(/\s+chord$/i, "").match(/^([a-gA-G])\s*(#|♯|b(?![a-z])|♭|sharp|flat)?\s*(.*)$/);
  if (!m) return undefined;
  const acc = !m[2] ? "" : /#|♯|sharp/i.test(m[2]) ? "#" : "b";
  const rest = m[3].trim();
  const quality = QUALITY[rest] ?? QUALITY[rest.toLowerCase()] ?? rest.replace(/\s+/g, "");
  const name = m[1].toUpperCase() + acc + quality;
  return Chord.get(name).empty ? undefined : name;
}

export function chordDisplayName(name: string) {
  const c = Chord.get(name);
  return `${c.tonic} ${c.type || "major"}`.replace(" dominant seventh", "7").replace("major seventh", "major 7").replace("minor seventh", "minor 7");
}

// ---------- fretted chord shapes ----------

interface Shape { frets: (number | null)[]; fingers: (number | null)[] }

/** Written the way players read them: guitar low E→high E, ukulele G C E A. "x" = don't play. */
const GUITAR_SHAPES: Record<string, [string, string]> = {
  C: ["x32010", "x32010"], Cmaj7: ["x32000", "x32000"], C7: ["x32310", "x32410"],
  D: ["xx0232", "xx0132"], Dm: ["xx0231", "xx0231"], D7: ["xx0212", "xx0213"],
  E: ["022100", "023100"], Em: ["022000", "023000"], E7: ["020100", "020100"], Em7: ["020000", "020000"],
  F: ["133211", "134211"], Fmaj7: ["xx3210", "xx3210"],
  G: ["320003", "210003"], G7: ["320001", "320001"],
  A: ["x02220", "x01230"], Am: ["x02210", "x02310"], A7: ["x02020", "x02030"], Am7: ["x02010", "x02010"],
  B7: ["x21202", "x21304"], Bm: ["x24432", "x13421"], "F#m": ["244222", "134111"],
};

const UKULELE_SHAPES: Record<string, [string, string]> = {
  C: ["0003", "0003"], C7: ["0001", "0001"], Cmaj7: ["0002", "0002"],
  D: ["2220", "1230"], Dm: ["2210", "2310"], D7: ["2223", "1112"],
  E: ["1402", "1402"], Em: ["0432", "0321"], E7: ["1202", "1203"], Em7: ["0202", "0102"],
  F: ["2010", "2010"], G: ["0232", "0132"], G7: ["0212", "0213"],
  A: ["2100", "2100"], Am: ["2000", "2000"], A7: ["0100", "0100"], Am7: ["0000", "0000"],
  Bb: ["3211", "3211"], Bm: ["4222", "3111"], B7: ["2322", "1211"], "F#m": ["2120", "2130"],
};

function parseRow(s: string) {
  return [...s].map((c) => (c === "x" ? null : Number(c)));
}

function shapeKey(name: string) {
  const c = Chord.get(name);
  return `${Note.chroma(c.tonic ?? "")}:${c.aliases[0] ?? ""}`;
}

function indexShapes(table: Record<string, [string, string]>) {
  const map = new Map<string, Shape>();
  for (const [name, [frets, fingers]] of Object.entries(table)) {
    // Stored in reading order (lowest string first); instruments list strings top-to-bottom, highest first.
    map.set(shapeKey(name), { frets: parseRow(frets).reverse(), fingers: parseRow(fingers).reverse() });
  }
  return map;
}

const SHAPES: Record<string, Map<string, Shape>> = {
  guitar: indexShapes(GUITAR_SHAPES),
  ukulele: indexShapes(UKULELE_SHAPES),
};

function stringMidi(inst: InstrumentDef) {
  return inst.tuning!.map((n) => Note.midi(n)!);
}

/** Fallback shape for chords we have no hand-written shape for: lowest frets that hit chord tones, root in the bass. */
function computeShape(inst: InstrumentDef, chordName: string): Shape {
  const chromas = new Set(Chord.get(chordName).notes.map((n) => Note.chroma(n)));
  const root = Note.chroma(Chord.get(chordName).tonic ?? "");
  const open = stringMidi(inst);
  const frets: (number | null)[] = open.map(() => null);
  let rootFound = false;
  for (let i = open.length - 1; i >= 0; i--) {
    for (let f = 0; f <= 4; f++) {
      const c = (open[i] + f) % 12;
      if (rootFound ? chromas.has(c) : c === root) {
        frets[i] = f;
        rootFound = true;
        break;
      }
    }
  }
  return { frets, fingers: frets.map(() => null) };
}

export function fretNote(inst: InstrumentDef, string: number, fret: number) {
  return Note.fromMidiSharps(stringMidi(inst)[string] + fret);
}

// ---------- results ----------

export interface ChordResult {
  name: string;
  notes: string[];
  highlight: Highlight;
  strum?: number;
  spoken: string;
}

function keyboardChordNotes(inst: InstrumentDef, chordName: string) {
  const pcs = Chord.get(chordName).notes;
  let midi = Note.midi(`${pcs[0]}${inst.baseOctave}`)!;
  return pcs.map((pc, i) => {
    if (i > 0) {
      const target = Note.chroma(pc)!;
      do midi++; while (midi % 12 !== target);
    }
    return Note.fromMidiSharps(midi);
  });
}

function pianoChordFingers(count: number) {
  return count === 3 ? [1, 3, 5] : count === 4 ? [1, 2, 3, 5] : count === 2 ? [1, 5] : [1, 2, 3, 4, 5].slice(0, count);
}

export function chordFor(inst: InstrumentDef, chordName: string): ChordResult {
  const display = chordDisplayName(chordName);

  if (inst.layout === "keyboard") {
    const notes = keyboardChordNotes(inst, chordName);
    const fingers = inst.id === "piano" ? pianoChordFingers(notes.length) : [];
    const names = notes.map((n) => Note.pitchClass(n));
    const fingerText = fingers.length
      ? ` With your right hand: ${list(names.map((n, i) => `${PIANO_FINGER_NAMES[fingers[i]]} on ${n}`))}.`
      : "";
    return {
      name: chordName,
      notes,
      highlight: { kind: "keys", keys: notes.map((note, i) => ({ note, finger: fingers[i] })) },
      spoken: `${display} on ${inst.name.toLowerCase()}: play ${list(names)} together.${fingerText}`,
    };
  }

  const shape = SHAPES[inst.id]?.get(shapeKey(chordName)) ?? computeShape(inst, chordName);
  const names = inst.stringNames!;
  const positions = shape.frets.flatMap((fret, string) =>
    fret === null ? [] : [{ string, fret, finger: shape.fingers[string] || undefined }],
  );
  const muted = shape.frets.flatMap((f, i) => (f === null ? [i] : []));

  // Lowest string first, the order you'd place fingers and strum.
  const pressed = positions.filter((p) => p.fret > 0).reverse();
  const barreFrets = pressed.filter((p) => p.finger === 1).map((p) => p.fret);
  const barre = barreFrets.length > 1 && barreFrets.every((f) => f === barreFrets[0]) ? barreFrets[0] : undefined;
  const parts: string[] = [];
  if (barre) parts.push(`lay your index finger flat across the ${ordinal(barre)} fret (a barre)`);
  for (const p of pressed) {
    if (barre && p.finger === 1) continue;
    const who = p.finger ? FINGER_NAMES[p.finger] : "a finger";
    parts.push(`${who} on the ${ordinal(p.fret)} fret of the ${names[p.string]} string`);
  }
  const instructions = parts.length ? `${list(parts)}.` : "no fingers needed, just strum the open strings.";
  const mutedText = muted.length ? ` Don't play the ${list(muted.map((i) => names[i]).reverse())} string${muted.length > 1 ? "s" : ""}.` : "";
  const played = shape.frets.length - muted.length;
  const strumText = muted.length ? ` Strum the other ${played}.` : ` Strum all ${played} strings.`;
  const capitalized = instructions.charAt(0).toUpperCase() + instructions.slice(1);

  return {
    name: chordName,
    notes: positions.slice().reverse().map((p) => fretNote(inst, p.string, p.fret)),
    highlight: { kind: "frets", positions, muted },
    strum: 0.035,
    spoken: `${display} on ${inst.name.toLowerCase()}: ${capitalized}${mutedText}${strumText}`,
  };
}

// ---------- single notes & scales ----------

export function withOctave(note: string, inst: InstrumentDef) {
  const n = Note.get(note);
  if (n.empty) return undefined;
  return n.oct === undefined ? `${n.pc}${inst.baseOctave}` : n.name;
}

/** Where to play a single note on a fretted instrument: the lowest fret it appears at. */
export function positionFor(inst: InstrumentDef, note: string) {
  const midi = Note.midi(note);
  if (midi == null) return undefined;
  let best: { string: number; fret: number } | undefined;
  stringMidi(inst).forEach((open, string) => {
    const fret = midi - open;
    if (fret >= 0 && fret <= (inst.frets ?? 12) && (!best || fret < best.fret)) best = { string, fret };
  });
  return best;
}

export function noteHighlight(inst: InstrumentDef, note: string, finger?: number): Highlight {
  if (inst.layout === "keyboard") return { kind: "keys", keys: [{ note, finger }] };
  const pos = positionFor(inst, note);
  return { kind: "frets", positions: pos ? [{ ...pos, finger }] : [], muted: [] };
}

export function describeNote(inst: InstrumentDef, note: string) {
  if (inst.layout === "keyboard") return Note.pitchClass(note);
  const pos = positionFor(inst, note);
  if (!pos) return `${Note.pitchClass(note)} (out of range)`;
  const where = pos.fret === 0 ? `open ${inst.stringNames![pos.string]} string` : `${ordinal(pos.fret)} fret on the ${inst.stringNames![pos.string]} string`;
  return `${Note.pitchClass(note)} (${where})`;
}

const SCALE_TYPES: Record<string, string> = {
  "": "major", major: "major", minor: "minor", "natural minor": "minor",
  pentatonic: "major pentatonic", "major pentatonic": "major pentatonic", "minor pentatonic": "minor pentatonic",
  blues: "blues", chromatic: "chromatic", dorian: "dorian", mixolydian: "mixolydian",
  "harmonic minor": "harmonic minor",
};

const SIMPLE_PIANO_FINGERING = new Set(["C major", "G major", "D major", "A major", "E major", "A minor", "E minor", "D minor"]);

export function scaleFor(inst: InstrumentDef, root: string, type: string) {
  const scaleType = SCALE_TYPES[type.trim().toLowerCase()] ?? type.trim().toLowerCase();
  const rootPc = Note.pitchClass(normalizeChord(root)?.replace(/m$/, "") ?? root);
  const scale = Scale.get(`${rootPc} ${scaleType}`);
  if (scale.empty) return undefined;
  let midi = Note.midi(`${scale.notes[0]}${inst.baseOctave}`)!;
  const notes = scale.notes.map((pc, i) => {
    if (i > 0) {
      const target = Note.chroma(pc)!;
      do midi++; while (midi % 12 !== target);
    }
    return Note.fromMidiSharps(midi);
  });
  notes.push(Note.fromMidiSharps(Note.midi(notes[0])! + 12));
  const fingers =
    inst.id === "piano" && notes.length === 8 && SIMPLE_PIANO_FINGERING.has(`${rootPc} ${scaleType}`)
      ? [1, 2, 3, 1, 2, 3, 4, 5]
      : [];
  return { name: `${rootPc} ${scaleType}`, notes, fingers };
}
