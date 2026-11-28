import { GoogleGenAI, type FunctionDeclaration } from "@google/genai";
import { askGateway, gatewayEnabled, planViaGateway } from "./gateway.ts";

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface ToolCall {
  name: string;
  args: Record<string, unknown>;
}

const allKeys = () =>
  [process.env.GEMINI_API_KEY, ...(process.env.GEMINI_API_KEYS_BACKUP ?? "").split(",")]
    .map((k) => k?.trim())
    .filter((k): k is string => !!k);

/** Keys in rotating order, so free-tier quota is spread across all of them instead of draining the first. */
let turn = 0;
const keys = () => {
  const all = allKeys();
  const start = all.length ? turn++ % all.length : 0;
  return [...all.slice(start), ...all.slice(0, start)];
};

const models = () =>
  (process.env.GEMINI_MODELS ?? "gemini-3.1-flash-lite,gemini-2.5-flash,gemini-3.5-flash")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

const timeout = (ms: number) => new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Gemini timed out")), ms));

/** Tries each model with each key until one answers; busy or unavailable combinations are skipped. */
export async function askGemini(parts: GeminiPart[], timeoutMs = 60_000): Promise<string> {
  let lastError: unknown;
  const order = keys();
  for (const model of models()) {
    for (const apiKey of order) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const res = await Promise.race([ai.models.generateContent({ model, contents: [{ role: "user", parts }] }), timeout(timeoutMs)]);
        const text = res.text?.trim();
        if (text) return text;
      } catch (e) {
        lastError = e;
        // A bad image won't get better with another key or model.
        if (String((e as Error).message).includes("Unable to process input image")) throw new Error("I couldn't read that image. Try a different photo.");
      }
    }
  }
  if (gatewayEnabled()) {
    try {
      return await askGateway(parts, timeoutMs);
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`Gemini is unavailable right now (${String((lastError as Error)?.message ?? lastError).slice(0, 120)})`);
}

/** Asks Gemini which of the given functions to call for a request, trying each model and key like askGemini. */
export async function planToolCalls(userText: string, system: string, functionDeclarations: FunctionDeclaration[], timeoutMs = 9_000): Promise<{ calls: ToolCall[]; text: string }> {
  let lastError: unknown;
  const order = keys();
  for (const model of models()) {
    for (const apiKey of order) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const res = await Promise.race([
          ai.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: userText }] }],
            // Commands are simple; skipping the model's "thinking" step makes the reply much faster.
            config: { systemInstruction: system, tools: [{ functionDeclarations }], temperature: 0, thinkingConfig: { thinkingBudget: 0 } },
          }),
          timeout(timeoutMs),
        ]);
        const calls = (res.functionCalls ?? []).map((c) => ({ name: c.name ?? "", args: (c.args ?? {}) as Record<string, unknown> })).filter((c) => c.name);
        const text = calls.length ? "" : (res.text ?? "").trim();
        if (calls.length || text) return { calls, text };
      } catch (e) {
        lastError = e;
      }
    }
  }
  if (gatewayEnabled()) {
    try {
      return await planViaGateway(userText, system, functionDeclarations);
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`Gemini is unavailable right now (${String((lastError as Error)?.message ?? lastError).slice(0, 120)})`);
}
