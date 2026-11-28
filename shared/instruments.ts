export type Layout = "keyboard" | "fretboard";

export interface InstrumentDef {
  id: string;
  name: string;
  layout: Layout;
  /** "grand-piano" uses smplr's SplendidGrandPiano; anything else is a General MIDI soundfont name. */
  sound: string;
  /** Octave chords and scales start from. */
  baseOctave: number;
  /** Fretboard only: open-string notes, listed in the order strings are drawn (top to bottom). */
  tuning?: string[];
  stringNames?: string[];
  frets?: number;
  /** True when this instrument has hand-written chord shapes. */
  featured?: boolean;
}

export const FEATURED: InstrumentDef[] = [
  { id: "piano", name: "Piano", layout: "keyboard", sound: "grand-piano", baseOctave: 4, featured: true },
  {
    id: "guitar",
    name: "Guitar",
    layout: "fretboard",
    sound: "acoustic_guitar_steel",
    baseOctave: 3,
    tuning: ["E4", "B3", "G3", "D3", "A2", "E2"],
    stringNames: ["high E", "B", "G", "D", "A", "low E"],
    frets: 12,
    featured: true,
  },
  {
    id: "ukulele",
    name: "Ukulele",
    layout: "fretboard",
    sound: "ukulele-real",
    baseOctave: 4,
    tuning: ["A4", "E4", "C4", "G4"],
    stringNames: ["A", "E", "C", "G"],
    frets: 12,
    featured: true,
  },
];

const BASS: InstrumentDef = {
  id: "bass",
  name: "Bass guitar",
  layout: "fretboard",
  sound: "electric_bass_finger",
  baseOctave: 2,
  tuning: ["G2", "D2", "A1", "E1"],
  stringNames: ["G", "D", "A", "E"],
  frets: 12,
};

const FRETTED: InstrumentDef[] = [
  {
    id: "mandolin",
    name: "Mandolin",
    layout: "fretboard",
    sound: "acoustic_guitar_steel",
    baseOctave: 4,
    tuning: ["E5", "A4", "D4", "G3"],
    stringNames: ["E", "A", "D", "G"],
    frets: 12,
  },
  {
    id: "baritone-ukulele",
    name: "Baritone ukulele",
    layout: "fretboard",
    sound: "acoustic_guitar_nylon",
    baseOctave: 3,
    tuning: ["E4", "B3", "G3", "D3"],
    stringNames: ["E", "B", "G", "D"],
    frets: 12,
  },
  {
    id: "tenor-banjo",
    name: "Tenor banjo",
    layout: "fretboard",
    sound: "banjo",
    baseOctave: 3,
    tuning: ["A4", "D4", "G3", "C3"],
    stringNames: ["A", "D", "G", "C"],
    frets: 12,
  },
];

/** Any other instrument: a keyboard that sounds like it. [General MIDI name, base octave, aliases...] */
const GM_KEYBOARD: [string, number, ...string[]][] = [
  ["violin", 4, "fiddle"],
  ["viola", 4],
  ["cello", 3, "violoncello"],
  ["contrabass", 2, "double bass", "upright bass", "string bass"],
  ["flute", 5],
  ["piccolo", 5],
  ["recorder", 5],
  ["pan_flute", 5, "pan pipes", "panflute"],
  ["ocarina", 5],
  ["clarinet", 4],
  ["oboe", 4],
  ["bassoon", 3],
  ["alto_sax", 4, "saxophone", "sax", "alto saxophone"],
  ["tenor_sax", 3, "tenor saxophone"],
  ["trumpet", 4],
  ["trombone", 3],
  ["french_horn", 3, "horn"],
  ["tuba", 2],
  ["harmonica", 4],
  ["accordion", 4],
  ["church_organ", 4, "organ", "pipe organ"],
  ["harpsichord", 4],
  ["electric_piano_1", 4, "electric piano", "rhodes", "keyboard", "keys"],
  ["orchestral_harp", 4, "harp"],
  ["xylophone", 5],
  ["marimba", 4],
  ["vibraphone", 4, "vibes"],
  ["glockenspiel", 5, "bells"],
  ["celesta", 5],
  ["music_box", 5],
  ["kalimba", 4, "thumb piano", "mbira"],
  ["steel_drums", 4, "steel drum", "steelpan", "steel pan"],
  ["sitar", 4],
  ["koto", 4],
  ["shamisen", 4],
  ["shakuhachi", 4],
  ["bagpipe", 4, "bagpipes"],
  ["electric_guitar_clean", 3, "electric guitar"],
  ["lead_1_square", 4, "synth", "synthesizer", "chiptune"],
];

const DISPLAY_NAMES: Record<string, string> = {
  lead_1_square: "Synth",
  electric_guitar_clean: "Electric Guitar",
  electric_piano_1: "Electric Piano",
  church_organ: "Organ",
  orchestral_harp: "Harp",
};

function titleCase(s: string) {
  return DISPLAY_NAMES[s] ?? s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const BY_ALIAS = new Map<string, InstrumentDef>();

for (const def of [...FEATURED, BASS, ...FRETTED]) {
  BY_ALIAS.set(def.id, def);
  BY_ALIAS.set(def.name.toLowerCase(), def);
}
BY_ALIAS.set("uke", FEATURED[2]);
BY_ALIAS.set("acoustic guitar", FEATURED[1]);
BY_ALIAS.set("grand piano", FEATURED[0]);
BY_ALIAS.set("bass", BASS);
BY_ALIAS.set("baritone uke", FRETTED[1]);
BY_ALIAS.set("baritone", FRETTED[1]);
BY_ALIAS.set("banjo", FRETTED[2]);
BY_ALIAS.set("tenor banjo", FRETTED[2]);

for (const [gm, baseOctave, ...aliases] of GM_KEYBOARD) {
  const def: InstrumentDef = { id: gm, name: titleCase(gm), layout: "keyboard", sound: gm, baseOctave };
  for (const key of [gm, gm.replace(/_/g, " "), ...aliases]) BY_ALIAS.set(key, def);
}

function normalize(name: string) {
  return name.trim().toLowerCase().replace(/^(an?|the|my)\s+/, "").replace(/\s+/g, " ");
}

export function resolveInstrument(name: string): InstrumentDef | undefined {
  const key = normalize(name);
  return BY_ALIAS.get(key) ?? BY_ALIAS.get(key.replace(/s$/, ""));
}

export function getInstrument(id: string): InstrumentDef {
  return resolveInstrument(id) ?? FEATURED[0];
}

export const ALL_INSTRUMENT_NAMES = [...new Set([...BY_ALIAS.values()].map((d) => d.name))].sort();
