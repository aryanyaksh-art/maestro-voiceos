// VoiceOS launches this over stdio. It only relays tool calls to the Maestro backend,
// so the web app keeps running when VoiceOS restarts it. Never write to stdout here: it is the MCP channel.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BACKEND = process.env.MAESTRO_URL ?? "http://localhost:8787";

async function call(tool: string, args: Record<string, unknown> = {}) {
  try {
    const res = await fetch(`${BACKEND}/api/tool/${tool}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(args),
    });
    const { text } = (await res.json()) as { text: string };
    return { content: [{ type: "text" as const, text }] };
  } catch {
    return {
      content: [{ type: "text" as const, text: "The Maestro app isn't running. Start it with `npm run dev` in the project folder." }],
      isError: true,
    };
  }
}

const server = new McpServer({ name: "maestro", version: "0.1.0" });

server.registerTool(
  "pick_instrument",
  {
    description:
      "Switch the Maestro instrument tutor to an instrument, e.g. piano, guitar, ukulele, bass, violin, flute, sitar, kalimba. Use when the user says which instrument they want to play or learn.",
    inputSchema: { instrument: z.string().describe("Instrument name in plain words") },
  },
  (args) => call("pick_instrument", args),
);

server.registerTool(
  "whats_loaded",
  { description: "Say which instrument Maestro currently has loaded, and how its strings or keys are laid out." },
  () => call("whats_loaded"),
);

server.registerTool(
  "list_instruments",
  { description: "List every instrument Maestro can play." },
  () => call("list_instruments"),
);

server.registerTool(
  "show_chord",
  {
    description:
      "Show how to play a chord on the current instrument: highlights which fingers go where on screen, plays it, and returns step-by-step finger placement to read to the user. Use for 'how do I play G', 'show me A minor', 'what's a D7'.",
    inputSchema: {
      chord: z.string().describe('Chord name, e.g. "G", "A minor", "Em", "D7", "F sharp minor"'),
      play: z.boolean().optional().describe("Also play the sound (default true)"),
    },
  },
  (args) => call("show_chord", args),
);

server.registerTool(
  "show_scale",
  {
    description:
      "Play a scale on the current instrument one note at a time while highlighting where each note is. Use for 'teach me the C major scale', 'play the A minor pentatonic'.",
    inputSchema: {
      root: z.string().describe('Starting note, e.g. "C", "A", "F#"'),
      type: z.string().optional().describe('major (default), minor, major pentatonic, minor pentatonic, blues, dorian, mixolydian, harmonic minor, chromatic'),
      bpm: z.number().optional().describe("Speed in beats per minute (default 100). Lower it when the user asks to go slower."),
    },
  },
  (args) => call("show_scale", args),
);

server.registerTool(
  "play_notes",
  {
    description:
      "Play specific notes on the current instrument, one after another or together, highlighting where each one is played. Use when the user asks to hear particular notes or a short melody.",
    inputSchema: {
      notes: z.array(z.string()).describe('Note names, optionally with octave: ["C4", "E4", "G4"] or ["C", "D", "E"]'),
      together: z.boolean().optional().describe("Play all notes at once instead of in sequence"),
      bpm: z.number().optional().describe("Speed when played in sequence (default 100)"),
    },
  },
  (args) => call("play_notes", args),
);

server.registerTool(
  "find_song",
  {
    description:
      "Look up a song or tune by name and load its sheet music into Maestro, ready to play. Works for traditional and public-domain tunes (folk tunes, Twinkle Twinkle, Ode to Joy, Amazing Grace). Use when the user asks to play or learn a song and no sheet is loaded.",
    inputSchema: { name: z.string().describe('Song or tune name, e.g. "Drowsy Maggie" or "Ode to Joy"') },
  },
  (args) => call("find_song", args),
);

server.registerTool(
  "sheet_info",
  { description: "Tell the user about the sheet music currently loaded: title, number of bars, key, time signature and tempo." },
  () => call("sheet_info"),
);

server.registerTool(
  "play_sheet",
  {
    description:
      "Play the loaded sheet music on the current instrument. The notes light up on the instrument and on the printed music as they play. Use for 'play it', 'play it slower', 'play from bar 5', 'play bars 9 to 12'.",
    inputSchema: {
      bpm: z.number().optional().describe("Tempo in quarter notes per minute. Lower it when the user asks to go slower."),
      from_bar: z.number().optional().describe("First bar to play (default: the start)"),
      to_bar: z.number().optional().describe("Last bar to play (default: the end)"),
    },
  },
  (args) => call("play_sheet", args),
);

server.registerTool(
  "explain_bar",
  {
    description:
      "Teach one bar of the loaded sheet music: says which notes to play and where to put your fingers on the current instrument, and plays the bar slowly while highlighting each note. Use for 'how do I play bar 3', 'what's in measure 8', 'help me with the hard part'.",
    inputSchema: {
      bar: z.number().describe("Bar (measure) number, starting at 1"),
      bpm: z.number().optional().describe("Tempo to play it at; defaults to a slow practice speed"),
    },
  },
  (args) => call("explain_bar", args),
);

server.registerTool(
  "scan_instrument",
  { description: "Open the camera in the Maestro app so the user can show their instrument; Maestro identifies it from the photo and loads it. Use for 'scan my instrument', 'what instrument is this', 'look at my guitar'." },
  () => call("scan_instrument"),
);

server.registerTool(
  "start_practice",
  {
    description:
      "Start practice mode: Maestro listens through the microphone while the user plays the loaded sheet music on their real instrument, checks each note, and shows the correct fingering when they get one wrong. Use for 'let me practice this', 'listen to me play', 'practice bars 3 to 6'.",
    inputSchema: {
      from_bar: z.number().optional().describe("First bar to practice (default: the start)"),
      to_bar: z.number().optional().describe("Last bar to practice (default: the end)"),
    },
  },
  (args) => call("start_practice", args),
);

server.registerTool(
  "stop_practice",
  { description: "Stop practice mode and read out how it went." },
  () => call("stop_practice"),
);

server.registerTool(
  "what_did_i_get_wrong",
  { description: "Tell the user which notes they missed or played out of tune in their last practice, by bar. Use for 'how did I do', 'what did I get wrong', 'where did I mess up'." },
  () => call("what_did_i_get_wrong"),
);

server.registerTool(
  "stop",
  { description: "Stop whatever Maestro is playing." },
  () => call("stop"),
);

await server.connect(new StdioServerTransport());
