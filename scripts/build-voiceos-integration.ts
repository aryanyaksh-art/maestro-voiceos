// Generates voiceos-integration/voiceos.integration.json from shared/toolSpecs.ts, so the VoiceOS app,
// the built-in voice and the MCP server all use one list of commands. Run: npm run voiceos:build
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TOOL_SPECS, type ParamSpec } from "../shared/toolSpecs.ts";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "voiceos-integration");
mkdirSync(out, { recursive: true });

const schemaFor = (p: ParamSpec) => (p.type === "string[]" ? { type: "array", items: { type: "string" }, description: p.description } : { type: p.type, description: p.description });

const tools = TOOL_SPECS.map((spec) => {
  const entries = Object.entries(spec.params ?? {});
  const required = entries.filter(([, p]) => !p.optional).map(([k]) => k);
  return {
    name: spec.name,
    description: spec.description,
    inputSchema: {
      type: "object",
      properties: Object.fromEntries(entries.map(([k, p]) => [k, schemaFor(p)])),
      ...(required.length ? { required } : {}),
    },
  };
});

// Words the speech recognizer should expect, so "viola" isn't heard as "villa".
const vocabulary = [
  "Trebly", "ukulele", "mandolin", "banjo", "trombone", "trumpet", "cello", "viola", "double bass", "oboe", "bassoon", "clarinet", "piccolo", "tuba",
  "French horn", "English horn", "saxophone", "glockenspiel", "xylophone", "marimba", "vibraphone", "timpani", "harp", "sitar", "kalimba", "koto",
  "pentatonic", "mixolydian", "dorian", "arpeggio", "Drowsy Maggie", "Amazing Grace", "Twinkle Twinkle", "Ode to Joy", "sharp", "flat", "major seventh", "suspended fourth",
];

const manifest = {
  schemaVersion: 1,
  id: "com.trebly.voice",
  version: "0.1.0",
  name: "Trebly",
  summary: "Voice-controlled instrument tutor: pick an instrument, play chords and sheet music, and practice with live feedback.",
  description:
    "Trebly shows you how to play. Say which instrument you have, ask for a chord or scale, find a song, or start practice and it listens to you play and tells you what to fix. Open the Trebly app in your browser (http://localhost:5180) and keep `npm run dev` running.",
  icon: "icon.svg",
  homepage: "https://github.com/aryanyaksh-art/maestro-voiceos",
  categories: ["music", "education"],
  publisher: { id: "pub_trebly", name: "Trebly" },
  runtime: { kind: "local-mcp", command: "node", args: ["server.mjs"] },
  permissions: [{ kind: "network", domains: ["localhost"] }],
  tools,
  asr: { vocabulary },
};

writeFileSync(join(out, "voiceos.integration.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote ${tools.length} tools to voiceos-integration/voiceos.integration.json`);
