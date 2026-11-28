import { Note } from "tonal";
import type { InstrumentDef } from "./instruments.ts";

export function stringMidi(inst: InstrumentDef) {
  return inst.tuning!.map((n) => Note.midi(n)!);
}

export function fretNote(inst: InstrumentDef, string: number, fret: number) {
  return Note.fromMidiSharps(stringMidi(inst)[string] + fret);
}
