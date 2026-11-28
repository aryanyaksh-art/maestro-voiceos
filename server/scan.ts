import { ALL_INSTRUMENT_NAMES } from "../shared/instruments.ts";
import { askGemini } from "./gemini.ts";

export interface Identification {
  /** What the model says is in the photo, in its own words. */
  saw: string | null;
  /** The closest instrument Maestro can play. */
  match: string | null;
  confidence: number;
  note: string;
}

export async function identifyInstrument(base64: string, mimeType: string): Promise<Identification> {
  const text = await askGemini([
    { inlineData: { mimeType, data: base64 } },
    {
      text: `Look at this photo and identify the main musical instrument in it.
Reply with ONLY a JSON object, no code fences:
{"instrument": "<its common name, e.g. acoustic guitar>", "match": "<the closest name from the list below, or null>", "confidence": <0 to 1>, "note": "<one short friendly sentence about what you see>"}
If there is no musical instrument, use {"instrument": null, "match": null, "confidence": 0, "note": "<what you see instead>"}.
List: ${ALL_INSTRUMENT_NAMES.join(", ")}`,
    },
  ]);
  const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "{}") as Record<string, unknown>;
  return {
    saw: typeof json.instrument === "string" ? json.instrument : null,
    match: typeof json.match === "string" ? json.match : null,
    confidence: Number(json.confidence ?? 0),
    note: typeof json.note === "string" ? json.note : "",
  };
}
