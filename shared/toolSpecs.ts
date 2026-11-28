/** Every voice command Trebly understands. VoiceOS (via MCP) and the built-in voice both read this list. */
export interface ParamSpec {
  type: "string" | "number" | "boolean" | "string[]";
  description: string;
  optional?: boolean;
}

export interface ToolSpec {
  name: string;
  description: string;
  params?: Record<string, ParamSpec>;
}

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: "pick_instrument",
    description:
      "Switch Trebly to an instrument, e.g. piano, guitar, ukulele, bass, violin, cello, flute, trumpet, sitar, kalimba. Use when the user says which instrument they want to play or learn.",
    params: { instrument: { type: "string", description: "Instrument name in plain words" } },
  },
  { name: "whats_loaded", description: "Say which instrument is currently loaded, and how its strings or keys are laid out." },
  { name: "list_instruments", description: "List every instrument Trebly can play." },
  {
    name: "show_chord",
    description:
      "Show how to play a chord on the current instrument: highlights which fingers go where on screen, plays it, and returns step-by-step finger placement to read to the user. Use for 'how do I play G', 'show me A minor', 'what's a D7'.",
    params: {
      chord: { type: "string", description: 'Chord name, e.g. "G", "A minor", "Em", "D7", "F sharp minor", "C major 9"' },
      play: { type: "boolean", description: "Also play the sound (default true)", optional: true },
    },
  },
  {
    name: "show_scale",
    description:
      "Play a scale on the current instrument one note at a time while highlighting where each note is. Use for 'teach me the C major scale', 'play the A minor pentatonic'.",
    params: {
      root: { type: "string", description: 'Starting note, e.g. "C", "A", "F#"' },
      type: { type: "string", description: "major (default), minor, major pentatonic, minor pentatonic, blues, dorian, mixolydian, harmonic minor, chromatic", optional: true },
      bpm: { type: "number", description: "Speed in beats per minute (default 100). Lower it when the user asks to go slower.", optional: true },
    },
  },
  {
    name: "play_notes",
    description:
      "Play specific notes on the current instrument, one after another or together, highlighting where each one is played. Use when the user asks to hear particular notes or a short melody.",
    params: {
      notes: { type: "string[]", description: 'Note names, optionally with octave: ["C4", "E4", "G4"] or ["C", "D", "E"]' },
      together: { type: "boolean", description: "Play all notes at once instead of in sequence", optional: true },
      bpm: { type: "number", description: "Speed when played in sequence (default 100)", optional: true },
    },
  },
  {
    name: "find_song",
    description:
      "Look up a song or tune by name and load its sheet music, ready to play. Works for traditional and public-domain tunes (folk tunes, Twinkle Twinkle, Ode to Joy, Amazing Grace). Use when the user asks to play or learn a song and no sheet is loaded.",
    params: { name: { type: "string", description: 'Song or tune name, e.g. "Drowsy Maggie" or "Ode to Joy"' } },
  },
  { name: "sheet_info", description: "Tell the user about the sheet music currently loaded: title, number of bars, key, time signature and tempo." },
  {
    name: "play_sheet",
    description:
      "Play the loaded sheet music on the current instrument. The notes light up on the instrument and on the printed music as they play. Use for 'play it', 'play it slower', 'play from bar 5', 'play bars 9 to 12'.",
    params: {
      bpm: { type: "number", description: "Tempo in quarter notes per minute. Lower it when the user asks to go slower.", optional: true },
      from_bar: { type: "number", description: "First bar to play (default: the start)", optional: true },
      to_bar: { type: "number", description: "Last bar to play (default: the end)", optional: true },
    },
  },
  {
    name: "explain_bar",
    description:
      "Teach one bar of the loaded sheet music: says which notes to play and where to put your fingers on the current instrument, and plays the bar slowly while highlighting each note. Use for 'how do I play bar 3', 'what's in measure 8', 'help me with the hard part'.",
    params: {
      bar: { type: "number", description: "Bar (measure) number, starting at 1" },
      bpm: { type: "number", description: "Tempo to play it at; defaults to a slow practice speed", optional: true },
    },
  },
  {
    name: "scan_instrument",
    description:
      "Open the camera in the Trebly app so the user can show their instrument; Trebly identifies it from the photo and loads it. Use for 'scan my instrument', 'what instrument is this', 'look at my guitar'.",
  },
  {
    name: "start_practice",
    description:
      "Start practice mode: Trebly listens through the microphone while the user plays the loaded sheet music on their real instrument, checks each note, and shows the correct fingering when they get one wrong. Use for 'let me practice this', 'listen to me play', 'practice bars 3 to 6'.",
    params: {
      from_bar: { type: "number", description: "First bar to practice (default: the start)", optional: true },
      to_bar: { type: "number", description: "Last bar to practice (default: the end)", optional: true },
    },
  },
  { name: "stop_practice", description: "Stop practice mode and read out how it went." },
  {
    name: "what_did_i_get_wrong",
    description: "Tell the user which notes they missed or played out of tune in their last practice, by bar. Use for 'how did I do', 'what did I get wrong', 'where did I mess up'.",
  },
  { name: "stop", description: "Stop whatever Trebly is playing." },
];
