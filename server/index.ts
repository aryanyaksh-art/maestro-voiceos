import "dotenv/config";
import { createServer } from "node:http";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import type { ActivityEntry, ServerMessage } from "../shared/protocol.ts";
import { runTool, TOOLS, type Hub } from "./tools.ts";

const PORT = Number(process.env.MAESTRO_PORT ?? 8787);
const app = express();
app.use(express.json({ limit: "20mb" }));

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
const recent: ActivityEntry[] = [];

const hub: Hub = {
  instrumentId: "piano",
  clientCount: () => wss.clients.size,
  broadcast(msg: ServerMessage) {
    if (msg.type === "activity") {
      recent.push(msg.entry);
      if (recent.length > 30) recent.shift();
    }
    const data = JSON.stringify(msg);
    for (const c of wss.clients) if (c.readyState === WebSocket.OPEN) c.send(data);
  },
};

wss.on("connection", (socket) => {
  const send = (m: ServerMessage) => socket.send(JSON.stringify(m));
  send({ type: "instrument", id: hub.instrumentId });
  for (const entry of recent) send({ type: "activity", entry });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, clients: hub.clientCount(), instrument: hub.instrumentId, tools: Object.keys(TOOLS) });
});

app.post("/api/tool/:name", (req, res) => {
  const source = req.query.source === "web" ? "web" : "voice";
  const result = runTool(req.params.name, req.body ?? {}, hub, source);
  res.status(result.ok ? 200 : 404).json(result);
});

server.listen(PORT, () => {
  console.log(`Maestro backend on http://localhost:${PORT}`);
});
