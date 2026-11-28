import { Type, type FunctionDeclaration } from "@google/genai";
import { TOOL_SPECS, type ParamSpec } from "../shared/toolSpecs.ts";
import { planToolCalls, type ToolCall } from "./gemini.ts";
import { localIntent } from "./intents.ts";

function schemaFor(p: ParamSpec) {
  if (p.type === "number") return { type: Type.NUMBER, description: p.description };
  if (p.type === "boolean") return { type: Type.BOOLEAN, description: p.description };
  if (p.type === "string[]") return { type: Type.ARRAY, items: { type: Type.STRING }, description: p.description };
  return { type: Type.STRING, description: p.description };
}

const DECLARATIONS: FunctionDeclaration[] = TOOL_SPECS.map((spec) => ({
  name: spec.name,
  description: spec.description,
  ...(spec.params
    ? {
        parameters: {
          type: Type.OBJECT,
          properties: Object.fromEntries(Object.entries(spec.params).map(([k, p]) => [k, schemaFor(p)])),
          required: Object.entries(spec.params)
            .filter(([, p]) => !p.optional)
            .map(([k]) => k),
        },
      }
    : {}),
}));

export interface VoiceContext {
  instrument: string;
  sheet?: { title: string; bars: number };
}

export async function interpret(transcript: string, ctx: VoiceContext): Promise<{ calls: ToolCall[]; reply: string }> {
  const text = transcript.trim();
  // Everyday commands are understood instantly; only unusual phrasing goes to the language model.
  const local = localIntent(text);
  if (local) return { calls: local, reply: "" };

  const system = `You are the voice of Trebly, a music-teaching app, and you act by calling tools.
The user speaks a command, often imperfectly transcribed from speech. Choose the tool or tools that do what they ask. If they ask for several things in order ("switch to ukulele and show me a C chord"), call the tools in that order.
When they ask to find AND play a song, call find_song and then play_sheet. When they say "play it" with sheet music loaded, call play_sheet.
Do not invent song notes or facts. If the request is small talk or isn't something a tool can do, reply with ONE short friendly sentence and say what you can do (pick an instrument, show a chord or scale, find and play a song, explain a bar, practice).
Current state: instrument = ${ctx.instrument}; sheet music = ${ctx.sheet ? `"${ctx.sheet.title}" (${ctx.sheet.bars} bars)` : "none loaded"}.`;

  const { calls, text: reply } = await planToolCalls(text, system, DECLARATIONS);
  const known = new Set(TOOL_SPECS.map((s) => s.name));
  return { calls: calls.filter((c) => known.has(c.name)), reply };
}
