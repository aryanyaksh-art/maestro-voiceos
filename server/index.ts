import "dotenv/config";
import { createServer } from "node:http";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import type { ActivityEntry, ClientMessage, ServerMessage } from "../shared/protocol.ts";
import { identifyInstrument } from "./scan.ts";
import { resolveInstrument } from "../shared/instruments.ts";
import { abcFromImageOrPdf, abcFromMusicXml, midiToAbc } from "./sheet.ts";
import { loadSheet, runTool, TOOLS, type Hub } from "./tools.ts";

const PORT = Number(process.env.MAESTRO_PORT ?? 8787);
const app = express();
app.use(express.json({ limit: "20mb" }));

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
const recent: ActivityEntry[] = [];

const hub: Hub = {
  instrumentId: "piano",
  sheet: undefined,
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
  if (hub.sheet) {
    const { notes: _notes, ...info } = hub.sheet;
    send({ type: "sheet", sheet: info });
  }
  for (const entry of recent) send({ type: "activity", entry });

  socket.on("message", (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as ClientMessage;
      if (msg.type === "practiceReport") hub.report = msg.report;
    } catch {
      /* ignore malformed messages */
    }
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, clients: hub.clientCount(), instrument: hub.instrumentId, tools: Object.keys(TOOLS) });
});

app.post("/api/tool/:name", async (req, res) => {
  const source = req.query.source === "web" ? "web" : "voice";
  const result = await runTool(req.params.name, req.body ?? {}, hub, source);
  res.status(result.ok ? 200 : 404).json(result);
});

// Camera scan: a photo of an instrument in, the matching instrument loaded.
app.post("/api/scan", async (req, res) => {
  const { base64, mime = "image/jpeg" } = req.body as { base64?: string; mime?: string };
  if (!base64) {
    res.status(400).json({ ok: false, text: "No photo received." });
    return;
  }
  try {
    const id = await identifyInstrument(base64, mime);
    const def = (id.match && resolveInstrument(id.match)) || (id.saw && resolveInstrument(id.saw)) || undefined;
    const sawText = id.saw ? `I see ${/^[aeiou]/i.test(id.saw) ? "an" : "a"} ${id.saw}.` : id.note || "I don't see an instrument.";
    if (!def || id.confidence < 0.35) {
      hub.broadcast({ type: "activity", entry: { at: Date.now(), source: "web", text: `scan: ${id.saw ?? "no instrument"}` } });
      res.json({ ok: false, saw: id.saw, text: id.saw ? `${sawText} I can't play that one yet. Pick another instrument, or try a clearer photo.` : `${sawText} Try again with the whole instrument in view.` });
      return;
    }
    await runTool("pick_instrument", { instrument: def.id }, hub, "web");
    hub.broadcast({ type: "activity", entry: { at: Date.now(), source: "web", text: `scan: ${id.saw} → ${def.name}` } });
    res.json({ ok: true, saw: id.saw, instrument: def.name, confidence: id.confidence, text: `${sawText} Loaded ${def.name}.` });
  } catch (e) {
    res.status(502).json({ ok: false, text: (e as Error).message });
  }
});

// Upload sheet music: ABC/text, MIDI, MusicXML, or a photo/PDF (read by Gemini).
app.post("/api/sheet", async (req, res) => {
  const { filename = "sheet", mime = "", text, base64 } = req.body as { filename?: string; mime?: string; text?: string; base64?: string };
  const title = filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  try {
    let abc: string;
    let source: string;
    if (text !== undefined && (ext === "abc" || ext === "txt" || ext === "")) {
      [abc, source] = [text, "abc"];
    } else if (ext === "mid" || ext === "midi") {
      [abc, source] = [midiToAbc(Buffer.from(base64 ?? "", "base64"), title), "midi"];
    } else if (ext === "xml" || ext === "musicxml") {
      const xml = text ?? Buffer.from(base64 ?? "", "base64").toString("utf8");
      [abc, source] = [await abcFromMusicXml(xml), "musicxml"];
    } else if (mime.startsWith("image/") || mime === "application/pdf" || ext === "pdf") {
      [abc, source] = [await abcFromImageOrPdf(base64 ?? "", mime || "application/pdf"), "photo"];
    } else {
      res.status(415).json({ ok: false, text: "I can read ABC, MIDI, MusicXML, PDFs and photos of sheet music." });
      return;
    }
    const sheet = loadSheet(hub, abc, source, title);
    hub.broadcast({ type: "activity", entry: { at: Date.now(), source: "web", text: `uploaded sheet: ${sheet.title}` } });
    res.json({ ok: true, text: `Loaded "${sheet.title}": ${sheet.bars} bars in ${sheet.meter}, key of ${sheet.key}.` });
  } catch (e) {
    res.status(422).json({ ok: false, text: (e as Error).message });
  }
});

server.listen(PORT, () => {
  console.log(`Maestro backend on http://localhost:${PORT}`);
});
