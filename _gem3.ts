import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
const keys = [process.env.GEMINI_API_KEY!, ...(process.env.GEMINI_API_KEYS_BACKUP ?? "").split(",")].filter(Boolean);
for (const [i, key] of keys.entries()) for (const model of ["gemini-3.5-flash", "gemini-3.8-flash"]) {
  const t = Date.now();
  try {
    const r = await new GoogleGenAI({ apiKey: key }).models.generateContent({ model, contents: "Reply with just the word ok" });
    console.log(`key#${i} ${model}: OK ${Date.now() - t}ms ->`, r.text?.trim());
  } catch (e: any) { console.log(`key#${i} ${model}: FAIL`, String(e.message).slice(0, 100).replace(/\s+/g, " ")); }
}
