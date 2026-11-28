import type { FunctionDeclaration } from "@google/genai";
import type { GeminiPart, ToolCall } from "./gemini.ts";

/** Backup brain: Vercel AI Gateway (OpenAI-compatible), used when every Gemini key is out of quota. */
const URL = "https://ai-gateway.vercel.sh/v1/chat/completions";

export const gatewayEnabled = () => !!process.env.AI_GATEWAY_API_KEY?.trim();
const model = () => process.env.AI_GATEWAY_MODEL?.trim() || "google/gemini-2.5-flash";

async function chat(body: Record<string, unknown>, timeoutMs: number) {
  const res = await fetch(URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY!.trim()}` },
    body: JSON.stringify({ model: model(), ...body }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`AI Gateway ${res.status}: ${(await res.text()).slice(0, 120)}`);
  return (await res.json()) as { choices?: { message?: { content?: string; tool_calls?: { function: { name: string; arguments: string } }[] } }[] };
}

const content = (parts: GeminiPart[]) =>
  parts.map((p) => {
    if ("text" in p) return { type: "text", text: p.text };
    const url = `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`;
    return p.inlineData.mimeType.startsWith("image/") ? { type: "image_url", image_url: { url } } : { type: "file", file: { filename: "sheet.pdf", file_data: url } };
  });

export async function askGateway(parts: GeminiPart[], timeoutMs = 60_000): Promise<string> {
  const out = await chat({ messages: [{ role: "user", content: content(parts) }] }, timeoutMs);
  const text = out.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI Gateway returned nothing");
  return text;
}

/** Gemini's schema uses upper-case type names; OpenAI's wants lower-case. */
const lower = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(lower) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "type" && typeof x === "string" ? x.toLowerCase() : lower(x)])) : v;

export async function planViaGateway(userText: string, system: string, decls: FunctionDeclaration[], timeoutMs = 12_000): Promise<{ calls: ToolCall[]; text: string }> {
  const out = await chat(
    {
      temperature: 0,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userText },
      ],
      tools: decls.map((d) => ({ type: "function", function: { name: d.name, description: d.description, parameters: lower(d.parameters ?? { type: "object", properties: {} }) } })),
    },
    timeoutMs,
  );
  const msg = out.choices?.[0]?.message;
  const calls = (msg?.tool_calls ?? []).map((c) => {
    let args: Record<string, unknown> = {};
    try {
      args = JSON.parse(c.function.arguments || "{}");
    } catch {
      /* leave empty */
    }
    return { name: c.function.name, args };
  });
  const text = calls.length ? "" : (msg?.content ?? "").trim();
  if (!calls.length && !text) throw new Error("AI Gateway returned nothing");
  return { calls, text };
}
