import guitarDb from "@tombatossals/chords-db/lib/guitar.json";
import ukuleleDb from "@tombatossals/chords-db/lib/ukulele.json";
import { Chord, Note } from "tonal";

interface Position {
  frets: number[];
  fingers: number[];
  baseFret: number;
}
interface Db {
  chords: Record<string, { suffix: string; positions: Position[] }[]>;
}

const DBS: Record<string, Db> = { guitar: guitarDb as unknown as Db, ukulele: ukuleleDb as unknown as Db };

/** chords-db names its roots with these keys, by pitch class. */
const ROOT_KEYS = ["C", "Csharp", "D", "Eb", "E", "F", "Fsharp", "G", "Ab", "A", "Bb", "B"];

/** tonal chord alias -> chords-db suffix. */
const SUFFIX: Record<string, string> = {
  "": "major", M: "major", maj: "major", m: "minor", min: "minor",
  dim: "dim", dim7: "dim7", sus2: "sus2", sus4: "sus4", "7sus4": "7sus4", aug: "aug", "7#5": "aug7",
  "6": "6", "69": "69", "6add9": "69", "7": "7", "7b5": "7b5", "9": "9", "9b5": "9b5", "7b9": "7b9", "7#9": "7#9",
  "11": "11", "13": "13", maj7: "maj7", "maj7#5": "maj7#5", maj9: "maj9", maj11: "maj11", maj13: "maj13",
  m6: "m6", m7: "m7", m7b5: "m7b5", m9: "m9", m69: "m69", m11: "m11", mMaj7: "mmaj7", add9: "add9", madd9: "madd9",
};

export interface BookShape {
  /** Lowest string first, the way players read a chord. null = don't play. */
  frets: (number | null)[];
  fingers: (number | null)[];
}

/** The most common shape for a chord, from a book of about 2,000 chords per instrument. */
export function chordbookShape(instrumentId: string, chordName: string): BookShape | undefined {
  const db = DBS[instrumentId];
  const chord = Chord.get(chordName);
  if (!db || chord.empty || !chord.tonic) return undefined;
  const suffix = chord.aliases.map((a) => SUFFIX[a]).find(Boolean);
  const chroma = Note.chroma(chord.tonic);
  if (!suffix || chroma === undefined) return undefined;
  const pos = db.chords[ROOT_KEYS[chroma]]?.find((c) => c.suffix === suffix)?.positions[0];
  if (!pos) return undefined;
  return {
    frets: pos.frets.map((f) => (f < 0 ? null : f === 0 ? 0 : f + pos.baseFret - 1)),
    fingers: pos.fingers.map((f) => f || null),
  };
}
