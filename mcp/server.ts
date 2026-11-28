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
  "stop",
  { description: "Stop whatever Maestro is playing." },
  () => call("stop"),
);

await server.connect(new StdioServerTransport());
