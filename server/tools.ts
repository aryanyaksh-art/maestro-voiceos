import { Note } from "tonal";
import { ALL_INSTRUMENT_NAMES, FEATURED, getInstrument, resolveInstrument } from "../shared/instruments.ts";
import type { Performance, PracticeReport, ServerMessage, Step } from "../shared/protocol.ts";
import { chordDisplayName, chordFor, describeNote, noteHighlight, normalizeChord, scaleFor, withOctave } from "../shared/theory.ts";
import {
  abcFromSongName,
  abcFromTheSession,
  buildSheet,
  describeBar,
  performSheet,
  sheetSteps,
  type Sheet,
} from "./sheet.ts";

export interface Hub {
  broadcast(msg: ServerMessage): void;
  clientCount(): number;
  instrumentId: string;
  sheet?: Sheet;
  report?: PracticeReport;
}

type Args = Record<string, unknown>;
type Tool = (args: Args, hub: Hub) => string | Promise<string>;

let performanceId = 0;
let sheetId = 0;

function perform(hub: Hub, p: Omit<Performance, "id">) {
  hub.broadcast({ type: "perform", performance: { ...p, id: ++performanceId } });
}

export function loadSheet(hub: Hub, abc: string, source: string, title?: string) {
  const sheet = buildSheet(abc, source, ++sheetId, title);
  hub.sheet = sheet;
  const { notes: _notes, ...info } = sheet;
  hub.broadcast({ type: "sheet", sheet: info });
  return sheet;
}

const sheetSummary = (s: Sheet) =>
  `"${s.title}": ${s.bars} bars in ${s.meter}, key of ${s.key}, about ${s.qpm} bpm.`;

function summarizeReport(r: PracticeReport) {
  const pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
  const head = `${r.finished ? "Finished" : "So far"} on "${r.title}": ${r.correct} of ${r.total} notes right (${pct}%)${r.missed ? `, ${r.missed} skipped` : ""}.`;
  if (!r.mistakes.length && !r.tuning.length) return `${head} No mistakes.`;
  const lines = r.mistakes
    .slice(0, 5)
    .map((m) => `bar ${m.bar}: you played ${m.played} where ${m.expected} is written${m.count > 1 ? ` (${m.count} times)` : ""}`);
  const tune = r.tuning.slice(0, 3).map((t) => `${t.note} in bar ${t.bar} was a bit ${t.cents > 0 ? "sharp" : "flat"}`);
  return [head, lines.length ? `Mistakes: ${lines.join("; ")}.` : "", tune.length ? `Tuning: ${tune.join("; ")}.` : ""].filter(Boolean).join(" ");
}

const NO_SHEET = "No sheet music is loaded yet. Upload one in the app, or ask me to find a song.";

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export const TOOLS: Record<string, Tool> = {
  list_instruments() {
    return `Featured (with fingering diagrams): ${FEATURED.map((d) => d.name).join(", ")}. Also playable: ${ALL_INSTRUMENT_NAMES.filter((n) => !FEATURED.some((f) => f.name === n)).join(", ")}.`;
  },

  pick_instrument(args, hub) {
    const def = resolveInstrument(str(args.instrument));
    if (!def) return `I don't have "${str(args.instrument)}" yet. Try one of: ${ALL_INSTRUMENT_NAMES.join(", ")}.`;
    hub.instrumentId = def.id;
    hub.broadcast({ type: "instrument", id: def.id });
    const how =
      def.layout === "fretboard"
        ? `It's shown with its strings, top to bottom: ${def.stringNames!.join(", ")}.`
        : def.view === "valves"
          ? "It's drawn with its valves, and I'll show which to press for each note."
          : def.view === "slide"
            ? "It's drawn with its slide, and I'll show which position to use for each note."
            : def.view === "bars"
              ? "It's shown as its bars."
              : def.view === "winds"
                ? `It's drawn as a ${def.name.toLowerCase()}, with a row of notes to play.`
                : "It's shown as a keyboard.";
    return `Loaded ${def.name}. ${how} Ask for any chord, scale or notes.`;
  },

  whats_loaded(_args, hub) {
    const def = getInstrument(hub.instrumentId);
    const strings = def.tuning ? ` Strings top to bottom: ${def.stringNames!.join(", ")}.` : "";
    return `Current instrument: ${def.name} (${def.layout}).${strings}`;
  },

  show_chord(args, hub) {
    const name = normalizeChord(str(args.chord));
    if (!name) return `"${str(args.chord)}" isn't a chord I recognize. Try something like "G", "A minor" or "D7".`;
    const def = getInstrument(hub.instrumentId);
    const c = chordFor(def, name);
    const play = args.play !== false;
    const step: Step = { at: 0, duration: 2.2, notes: play ? c.notes : [], highlight: c.highlight, strum: c.strum };
    perform(hub, { title: chordDisplayName(name), caption: c.spoken, steps: [step], restHighlight: c.highlight });
    return c.spoken;
  },

  show_scale(args, hub) {
    const def = getInstrument(hub.instrumentId);
    const s = scaleFor(def, str(args.root), str(args.type ?? "major"));
    if (!s) return `I couldn't build a "${str(args.root)} ${str(args.type)}" scale.`;
    const beat = 60 / Number(args.bpm ?? 100);
    const steps: Step[] = s.notes.map((note, i) => ({
      at: i * beat,
      duration: beat * 0.95,
      notes: [note],
      highlight: noteHighlight(def, note, s.fingers[i]),
    }));
    const spokenNotes = s.notes.map((n) => describeNote(def, n)).join(", ");
    const fingering = s.fingers.length ? " Right hand fingering: 1 2 3, tuck your thumb under, then 1 2 3 4 5." : "";
    const caption = `${s.name} scale: ${spokenNotes}.${fingering}`;
    perform(hub, { title: `${s.name} scale`, caption, steps });
    return caption;
  },

  play_notes(args, hub) {
    const def = getInstrument(hub.instrumentId);
    const raw = Array.isArray(args.notes) ? args.notes.map(str) : str(args.notes).split(/[\s,]+/);
    const notes = raw.map((n) => withOctave(n, def)).filter((n): n is string => !!n);
    if (!notes.length) return `I couldn't read any notes from "${raw.join(" ")}". Use names like C4, F#3 or Bb.`;
    const together = args.together === true;
    const beat = 60 / Number(args.bpm ?? 100);
    const steps: Step[] = together
      ? [{ at: 0, duration: 2, notes, highlight: mergeHighlights(def, notes) }]
      : notes.map((note, i) => ({ at: i * beat, duration: beat * 0.95, notes: [note], highlight: noteHighlight(def, note) }));
    const caption = `Playing ${notes.map((n) => describeNote(def, n)).join(", ")}${together ? " together" : ""}.`;
    perform(hub, { title: notes.map((n) => Note.pitchClass(n)).join(" "), caption, steps });
    return caption;
  },

  stop(_args, hub) {
    hub.broadcast({ type: "stop" });
    return "Stopped.";
  },

  scan_instrument(_args, hub) {
    hub.broadcast({ type: "scan" });
    return "Opening the camera in the Trebly app. Hold your instrument up to the camera. It will take the photo after a short countdown.";
  },

  start_practice(args, hub) {
    if (!hub.sheet) return NO_SHEET;
    const def = getInstrument(hub.instrumentId);
    const fromBar = args.from_bar == null ? 1 : Number(args.from_bar);
    const toBar = args.to_bar == null ? hub.sheet.bars : Number(args.to_bar);
    const { steps } = sheetSteps(hub.sheet, def, { fromBar, toBar: toBar === hub.sheet.bars && fromBar === 1 ? undefined : toBar });
    if (!steps.length) return `There are no notes in bars ${fromBar} to ${toBar}. The sheet has ${hub.sheet.bars} bars.`;
    hub.report = undefined;
    hub.broadcast({ type: "practice", plan: { id: ++performanceId, sheetId: hub.sheet.id, title: hub.sheet.title, fromBar, toBar, steps } });
    return `Practice started: ${steps.length} notes from "${hub.sheet.title}", bars ${fromBar} to ${toBar}. The next note to play is highlighted on the ${def.name.toLowerCase()}. Play it on your real instrument and I'll listen. Press stop or say stop practice when you're done.`;
  },

  stop_practice(_args, hub) {
    hub.broadcast({ type: "practiceStop" });
    return hub.report ? summarizeReport(hub.report) : "Practice stopped.";
  },

  what_did_i_get_wrong(_args, hub) {
    return hub.report ? summarizeReport(hub.report) : "I haven't heard you play anything yet. Say start practice first.";
  },

  async find_song(args, hub) {
    const name = str(args.name).trim();
    if (!name) return "Tell me which song to look for.";
    try {
      const tune = await abcFromTheSession(name);
      const sheet = tune ? loadSheet(hub, tune.abc, "thesession.org", tune.title) : loadSheet(hub, await abcFromSongName(name), "ai", name);
      return `Loaded ${sheetSummary(sheet)} Say "play it" to hear it, or "explain bar 1".`;
    } catch (e) {
      return `I couldn't load "${name}": ${(e as Error).message}`;
    }
  },

  sheet_info(_args, hub) {
    return hub.sheet ? sheetSummary(hub.sheet) : NO_SHEET;
  },

  play_sheet(args, hub) {
    if (!hub.sheet) return NO_SHEET;
    const def = getInstrument(hub.instrumentId);
    const opts = {
      qpm: args.bpm == null ? undefined : Number(args.bpm),
      fromBar: args.from_bar == null ? undefined : Number(args.from_bar),
      toBar: args.to_bar == null ? undefined : Number(args.to_bar),
    };
    const p = performSheet(hub.sheet, def, ++performanceId, opts);
    if (!p.steps.length) return `There are no notes in that range. The sheet has ${hub.sheet.bars} bars.`;
    hub.broadcast({ type: "perform", performance: p });
    return p.caption;
  },

  explain_bar(args, hub) {
    if (!hub.sheet) return NO_SHEET;
    const bar = Number(args.bar);
    const def = getInstrument(hub.instrumentId);
    const text = describeBar(hub.sheet, def, bar);
    if (!text) return `Bar ${args.bar} doesn't exist. The sheet has ${hub.sheet.bars} bars.`;
    const qpm = Number(args.bpm ?? Math.round(hub.sheet.qpm * 0.6));
    const p = performSheet(hub.sheet, def, ++performanceId, { qpm, fromBar: bar, toBar: bar });
    hub.broadcast({ type: "perform", performance: { ...p, title: `Bar ${bar}`, caption: text } });
    return `${text} I'm playing it slowly now.`;
  },
};

function mergeHighlights(def: ReturnType<typeof getInstrument>, notes: string[]) {
  if (def.layout === "keyboard") return { kind: "keys" as const, keys: notes.map((note) => ({ note })) };
  const positions = notes.flatMap((n) => {
    const h = noteHighlight(def, n);
    return h.kind === "frets" ? h.positions : [];
  });
  return { kind: "frets" as const, positions, muted: [] };
}

export async function runTool(name: string, args: Args, hub: Hub, source: "voice" | "web") {
  const tool = TOOLS[name];
  if (!tool) return { ok: false, text: `Unknown tool "${name}".` };
  const argText = Object.values(args).filter((v) => v !== undefined).map((v) => (Array.isArray(v) ? v.join(" ") : String(v))).join(", ");
  hub.broadcast({ type: "activity", entry: { at: Date.now(), source, text: `${name.replace(/_/g, " ")}${argText ? `: ${argText}` : ""}` } });
  let text = await tool(args, hub);
  if (hub.clientCount() === 0) text += " (Note: the Trebly web app isn't open, so nothing is shown or heard. Open http://localhost:5180.)";
  return { ok: true, text };
}
