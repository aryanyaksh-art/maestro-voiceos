// Trebly for VoiceOS: a tiny MCP server (stdio) with no dependencies. It reads its tool list from
// voiceos.integration.json and hands every call to the Trebly app running on this computer.
// stdout carries the protocol, so only JSON goes there.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(dir, "voiceos.integration.json"), "utf8"));
const BACKEND = process.env.TREBLY_URL ?? "http://localhost:8787";
// Which open Trebly page to control: "local" is the one opened on this computer.
const SESSION = process.env.TREBLY_SESSION ?? "local";

const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

async function callApp(name, args) {
  try {
    const res = await fetch(`${BACKEND}/api/tool/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-trebly-session": SESSION },
      body: JSON.stringify(args ?? {}),
    });
    const { text } = await res.json();
    return { content: [{ type: "text", text }] };
  } catch {
    return {
      content: [{ type: "text", text: "The Trebly app isn't running. In the project folder, run npm run dev, then open http://localhost:5180." }],
      isError: true,
    };
  }
}

createInterface({ input: process.stdin }).on("line", async (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = msg;
  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: { protocolVersion: params?.protocolVersion ?? "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "trebly", version: manifest.version } },
    });
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: manifest.tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) } });
  } else if (method === "tools/call") {
    send({ jsonrpc: "2.0", id, result: await callApp(params?.name, params?.arguments) });
  } else if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
