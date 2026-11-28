import type { InstrumentDef } from "./instruments.ts";

/** Sounding pitches (MIDI) you can play with all valves up or the slide in, lowest first. */
const PARTIALS: Record<string, number[]> = {
  trumpet: [58, 65, 70, 74, 77, 82, 84, 86],
  cornet: [58, 65, 70, 74, 77, 82, 84, 86],
  french_horn: [46, 53, 58, 62, 65, 70, 72, 74],
  trombone: [46, 53, 58, 62, 65, 70, 72, 74],
  tuba: [34, 46, 53, 58, 62, 65],
};

/** Valves that lower the pitch by this many semitones: 2 = 1 semitone, 1 = 2, 3 = 3 (or 1+2), and so on. */
const VALVES_FOR_DROP: number[][] = [[], [2], [1], [1, 2], [2, 3], [1, 3], [1, 2, 3]];

export type BrassFingering = { kind: "valves"; valves: number[] } | { kind: "slide"; position: number };

/** How to play a sounding note: which valves to press, or which slide position. Undefined if out of range. */
export function brassFingering(inst: InstrumentDef, midi: number): BrassFingering | undefined {
  const partials = PARTIALS[inst.id];
  if (!partials) return undefined;
  const above = partials.filter((p) => p >= midi && p - midi <= 6);
  if (!above.length) return undefined;
  const drop = Math.min(...above) - midi;
  return inst.view === "slide" ? { kind: "slide", position: drop + 1 } : { kind: "valves", valves: VALVES_FOR_DROP[drop] };
}

export function describeFingering(f: BrassFingering) {
  if (f.kind === "slide") return `slide position ${f.position}`;
  if (!f.valves.length) return "no valves";
  return f.valves.length === 1 ? `valve ${f.valves[0]}` : `valves ${f.valves.slice(0, -1).join(", ")} and ${f.valves.at(-1)}`;
}
