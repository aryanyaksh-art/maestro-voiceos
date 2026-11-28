// VoiceOS launches this over stdio. It only relays tool calls to the Trebly backend,
// so the web app keeps running when VoiceOS restarts it. Never write to stdout here: it is the MCP channel.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { TOOL_SPECS, type ParamSpec } from "../shared/toolSpecs.ts";

const BACKEND = process.env.TREBLY_URL ?? "http://localhost:8787";
/** Which browser session to control. "local" is the app opened on this computer. */
const SESSION = process.env.TREBLY_SESSION ?? "local";

async function call(tool: string, args: Record<string, unknown> = {}) {
  try {
    const res = await fetch(`${BACKEND}/api/tool/${tool}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-trebly-session": SESSION },
      body: JSON.stringify(args),
    });
    const { text } = (await res.json()) as { text: string };
    return { content: [{ type: "text" as const, text }] };
  } catch {
    return {
      content: [{ type: "text" as const, text: "The Trebly app isn't running. Start it with `npm run dev` in the project folder." }],
      isError: true,
    };
  }
}

function zodFor(p: ParamSpec) {
  const base = p.type === "number" ? z.number() : p.type === "boolean" ? z.boolean() : p.type === "string[]" ? z.array(z.string()) : z.string();
  const described = base.describe(p.description);
  return p.optional ? described.optional() : described;
}

const server = new McpServer({ name: "trebly", version: "0.2.0" });

for (const spec of TOOL_SPECS) {
  const inputSchema = spec.params ? Object.fromEntries(Object.entries(spec.params).map(([k, p]) => [k, zodFor(p)])) : undefined;
  server.registerTool(spec.name, { description: spec.description, ...(inputSchema ? { inputSchema } : {}) }, (args: Record<string, unknown>) => call(spec.name, args ?? {}));
}

await server.connect(new StdioServerTransport());
