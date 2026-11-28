import { GoogleGenAI } from "@google/genai";

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

const keys = () =>
  [process.env.GEMINI_API_KEY, ...(process.env.GEMINI_API_KEYS_BACKUP ?? "").split(",")]
    .map((k) => k?.trim())
    .filter((k): k is string => !!k);

const models = () =>
  (process.env.GEMINI_MODELS ?? "gemini-2.5-flash,gemini-3.5-flash,gemini-3.1-flash-lite")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

/** Tries each model with each key until one answers; busy or unavailable combinations are skipped. */
export async function askGemini(parts: GeminiPart[], timeoutMs = 60_000): Promise<string> {
  let lastError: unknown;
  for (const model of models()) {
    for (const apiKey of keys()) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const res = await Promise.race([
          ai.models.generateContent({ model, contents: [{ role: "user", parts }] }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Gemini timed out")), timeoutMs)),
        ]);
        const text = res.text?.trim();
        if (text) return text;
      } catch (e) {
        lastError = e;
        // A bad image won't get better with another key or model.
        if (String((e as Error).message).includes("Unable to process input image")) throw new Error("I couldn't read that image. Try a different photo.");
      }
    }
  }
  throw new Error(`Gemini is unavailable right now (${String((lastError as Error)?.message ?? lastError).slice(0, 120)})`);
}
