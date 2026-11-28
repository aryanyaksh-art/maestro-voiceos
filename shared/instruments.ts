export type Layout = "keyboard" | "fretboard";

export type Family = "Keys" | "Strings" | "Fretted" | "Woodwinds" | "Brass" | "Percussion" | "World & more";
export const FAMILY_ORDER: Family[] = ["Keys", "Strings", "Woodwinds", "Brass", "Percussion", "Fretted", "World & more"];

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
  family?: Family;
  /** How the instrument is drawn on screen. Defaults to its layout. */
  view?: "keyboard" | "fretboard" | "valves" | "slide" | "winds" | "bars";
  /** Bowed strings have no frets: the board is drawn smooth, with semitone positions. */
  fretless?: boolean;
  windShape?: "flute" | "recorder" | "reed" | "sax";
  /** Mallet instruments: the bars look like wood or metal. */
  tone?: "wood" | "metal";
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

/** Violin family: four strings and a smooth fingerboard, tuned in fifths. */
const BOWED: InstrumentDef[] = [
  { id: "violin", name: "Violin", layout: "fretboard", sound: "violin", baseOctave: 4, tuning: ["E5", "A4", "D4", "G3"], stringNames: ["E", "A", "D", "G"], frets: 12, fretless: true },
  { id: "viola", name: "Viola", layout: "fretboard", sound: "viola", baseOctave: 4, tuning: ["A4", "D4", "G3", "C3"], stringNames: ["A", "D", "G", "C"], frets: 12, fretless: true },
  { id: "cello", name: "Cello", layout: "fretboard", sound: "cello", baseOctave: 3, tuning: ["A3", "D3", "G2", "C2"], stringNames: ["A", "D", "G", "C"], frets: 12, fretless: true },
  { id: "contrabass", name: "Double bass", layout: "fretboard", sound: "contrabass", baseOctave: 2, tuning: ["G2", "D2", "A1", "E1"], stringNames: ["G", "D", "A", "E"], frets: 12, fretless: true },
];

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
  ["english_horn", 4, "english horn", "cor anglais"],
  ["soprano_sax", 4, "soprano saxophone"],
  ["baritone_sax", 2, "baritone saxophone", "bari sax"],
  ["timpani", 2, "kettle drums", "kettledrums", "timps"],
  ["tubular_bells", 4, "tubular bells", "chimes", "orchestral chimes"],
  ["choir_aahs", 4, "choir", "voice", "vocals"],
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

/** Orchestra instruments that reuse another instrument's recording, pitched into their own range. */
const ORCHESTRA_EXTRA: [id: string, name: string, sound: string, baseOctave: number, ...aliases: string[]][] = [
  ["bass_clarinet", "Bass clarinet", "clarinet", 3],
  ["contrabassoon", "Contrabassoon", "bassoon", 2, "double bassoon"],
  ["cornet", "Cornet", "trumpet", 4],
];

const DISPLAY_NAMES: Record<string, string> = {
  english_horn: "English horn",
  contrabass: "Double bass",
  tubular_bells: "Tubular bells",
  choir_aahs: "Choir",
  french_horn: "French horn",
  alto_sax: "Alto saxophone",
  tenor_sax: "Tenor saxophone",
  soprano_sax: "Soprano saxophone",
  baritone_sax: "Baritone saxophone",
  pan_flute: "Pan flute",
  steel_drums: "Steel drums",
  music_box: "Music box",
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

for (const def of [...FEATURED, BASS, ...FRETTED, ...BOWED]) {
  BY_ALIAS.set(def.id, def);
  BY_ALIAS.set(def.name.toLowerCase(), def);
}
BY_ALIAS.set("uke", FEATURED[2]);
BY_ALIAS.set("acoustic guitar", FEATURED[1]);
BY_ALIAS.set("grand piano", FEATURED[0]);
BY_ALIAS.set("bass", BASS);
for (const [alias, id] of [["fiddle", "violin"], ["violoncello", "cello"], ["double bass", "contrabass"], ["upright bass", "contrabass"], ["string bass", "contrabass"], ["bass viol", "contrabass"]]) {
  BY_ALIAS.set(alias, BOWED.find((d) => d.id === id)!);
}
BY_ALIAS.set("baritone uke", FRETTED[1]);
BY_ALIAS.set("baritone", FRETTED[1]);
BY_ALIAS.set("banjo", FRETTED[2]);
BY_ALIAS.set("tenor banjo", FRETTED[2]);

for (const [id, name, sound, baseOctave, ...aliases] of ORCHESTRA_EXTRA) {
  const def: InstrumentDef = { id, name, layout: "keyboard", sound, baseOctave };
  for (const key of [id, name.toLowerCase(), ...aliases]) BY_ALIAS.set(key, def);
}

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

// ---------- families, for browsing ----------

const FAMILIES: Record<Family, string[]> = {
  Keys: ["piano", "church_organ", "harpsichord", "electric_piano_1", "accordion"],
  Strings: ["violin", "viola", "cello", "contrabass", "orchestral_harp"],
  Woodwinds: ["piccolo", "flute", "oboe", "english_horn", "clarinet", "bass_clarinet", "bassoon", "contrabassoon", "soprano_sax", "alto_sax", "tenor_sax", "baritone_sax", "recorder", "pan_flute", "ocarina", "shakuhachi"],
  Brass: ["trumpet", "cornet", "french_horn", "trombone", "tuba"],
  Percussion: ["timpani", "glockenspiel", "xylophone", "marimba", "vibraphone", "tubular_bells", "celesta", "steel_drums", "kalimba", "music_box"],
  Fretted: ["guitar", "electric_guitar_clean", "ukulele", "baritone-ukulele", "bass", "mandolin", "tenor-banjo"],
  "World & more": ["sitar", "koto", "shamisen", "bagpipe", "harmonica", "choir_aahs", "lead_1_square"],
};

const uniqueDefs = [...new Set(BY_ALIAS.values())];

/** How each non-keyboard, non-fretboard instrument is drawn. */
const LOOKS: Record<string, Partial<InstrumentDef>> = {
  trumpet: { view: "valves" }, cornet: { view: "valves" }, french_horn: { view: "valves" }, tuba: { view: "valves" }, trombone: { view: "slide" },
  flute: { view: "winds", windShape: "flute" }, piccolo: { view: "winds", windShape: "flute" }, pan_flute: { view: "winds", windShape: "flute" }, shakuhachi: { view: "winds", windShape: "flute" },
  recorder: { view: "winds", windShape: "recorder" }, ocarina: { view: "winds", windShape: "recorder" },
  clarinet: { view: "winds", windShape: "reed" }, bass_clarinet: { view: "winds", windShape: "reed" }, oboe: { view: "winds", windShape: "reed" }, english_horn: { view: "winds", windShape: "reed" }, bassoon: { view: "winds", windShape: "reed" }, contrabassoon: { view: "winds", windShape: "reed" },
  soprano_sax: { view: "winds", windShape: "sax" }, alto_sax: { view: "winds", windShape: "sax" }, tenor_sax: { view: "winds", windShape: "sax" }, baritone_sax: { view: "winds", windShape: "sax" },
  glockenspiel: { view: "bars", tone: "metal" }, vibraphone: { view: "bars", tone: "metal" }, celesta: { view: "bars", tone: "metal" }, tubular_bells: { view: "bars", tone: "metal" },
  xylophone: { view: "bars", tone: "wood" }, marimba: { view: "bars", tone: "wood" },
};
for (const d of uniqueDefs) {
  Object.assign(d, LOOKS[d.id] ?? {});
  d.view ??= d.layout;
}
for (const [family, ids] of Object.entries(FAMILIES) as [Family, string[]][]) {
  for (const id of ids) {
    const def = uniqueDefs.find((d) => d.id === id);
    if (def) def.family = family;
  }
}

/** Every instrument, grouped by family, in the order an orchestra lists them. */
export function instrumentsByFamily(): { family: Family; instruments: InstrumentDef[] }[] {
  return FAMILY_ORDER.map((family) => ({
    family,
    instruments: FAMILIES[family].map((id) => uniqueDefs.find((d) => d.id === id)).filter((d): d is InstrumentDef => !!d),
  }));
}

export const POPULAR = ["piano", "guitar", "ukulele", "violin", "flute", "trumpet", "cello"].map((id) => uniqueDefs.find((d) => d.id === id)!);

/** Instruments whose name or any nickname contains what was typed, best matches first. */
export function searchInstruments(query: string, limit = 8): InstrumentDef[] {
  const q = normalize(query);
  if (!q) return [];
  const scored = new Map<InstrumentDef, number>();
  for (const [alias, def] of BY_ALIAS) {
    const at = alias.indexOf(q);
    if (at < 0) continue;
    const score = (at === 0 ? 0 : 2) + (alias === q ? -2 : 0) + alias.length / 100;
    scored.set(def, Math.min(scored.get(def) ?? 9, score));
  }
  return [...scored].sort((a, b) => a[1] - b[1]).slice(0, limit).map(([d]) => d);
}
