import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type express from "express";
import { zodShape } from "../shared/mcpSchema.ts";
import { TOOL_SPECS } from "../shared/toolSpecs.ts";
import { runTool, type Hub } from "./tools.ts";

/**
 * Trebly's commands as a Streamable-HTTP MCP server, so VoiceOS (or any MCP client) can simply be given the URL
 * http://localhost:8787/mcp. Stateless: every request is handled on its own. Add ?sid=... to control another session.
 */
export function mountMcp(app: express.Express, hubFor: (sid: string) => Hub, sidOf: (req: express.Request) => string) {
  app.post("/mcp", async (req, res) => {
    const hub = hubFor(sidOf(req));
    const server = new McpServer({ name: "trebly", version: "0.2.0" });
    for (const spec of TOOL_SPECS) {
      const inputSchema = zodShape(spec);
      server.registerTool(
        spec.name,
        { description: spec.description, ...(inputSchema ? { inputSchema } : {}) },
        async (args: Record<string, unknown>) => {
          const { text } = await runTool(spec.name, args ?? {}, hub, "voice");
          return { content: [{ type: "text" as const, text }] };
        },
      );
    }
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (e) {
      if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: (e as Error).message }, id: null });
    }
  });

  const notAllowed = (_req: express.Request, res: express.Response) => {
    res.status(405).set("Allow", "POST").json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed. POST MCP requests to /mcp." }, id: null });
  };
  app.get("/mcp", notAllowed);
  app.delete("/mcp", notAllowed);
}
