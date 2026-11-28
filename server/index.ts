import "dotenv/config";
import { existsSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import { getInstrument, resolveInstrument } from "../shared/instruments.ts";
import type { ActivityEntry, ClientMessage, ServerMessage } from "../shared/protocol.ts";
import { identifyInstrument } from "./scan.ts";
import { abcFromImageOrPdf, abcFromMusicXml, midiToAbc } from "./sheet.ts";
import { loadSheet, runTool, TOOLS, type Hub } from "./tools.ts";
import { mountMcp } from "./mcpHttp.ts";
import { interpret } from "./voice.ts";

const PORT = Number(process.env.PORT ?? process.env.TREBLY_PORT ?? 8787);
const app = express();
app.use(express.json({ limit: "20mb" }));

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

type Socket = WebSocket & { sid?: string };
type SessionHub = Hub & { sid: string; recent: ActivityEntry[]; lastSeen: number };

/** One independent hub (instrument, sheet, connected pages) per session, so every device has its own state. */
const hubs = new Map<string, SessionHub>();

const cleanSid = (v: unknown) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) ? v : "local");
const sidOfRequest = (req: express.Request) => cleanSid(req.headers["x-trebly-session"] ?? req.query.sid);

function createHub(sid: string): SessionHub {
  const hub: SessionHub = {
    sid,
    instrumentId: "piano",
    sheet: undefined,
    recent: [],
    lastSeen: Date.now(),
    clientCount: () => [...wss.clients].filter((c) => (c as Socket).sid === sid && c.readyState === WebSocket.OPEN).length,
    broadcast(msg: ServerMessage) {
      if (msg.type === "activity") {
        hub.recent.push(msg.entry);
        if (hub.recent.length > 30) hub.recent.shift();
      }
      const data = JSON.stringify(msg);
      for (const c of wss.clients) if ((c as Socket).sid === sid && c.readyState === WebSocket.OPEN) c.send(data);
    },
  };
  return hub;
}

function hubFor(sid: string) {
  let hub = hubs.get(sid);
  if (!hub) hubs.set(sid, (hub = createHub(sid)));
  hub.lastSeen = Date.now();
  return hub;
}

setInterval(
  () => {
    for (const [sid, h] of hubs) if (sid !== "local" && h.clientCount() === 0 && Date.now() - h.lastSeen > 2 * 60 * 60 * 1000) hubs.delete(sid);
  },
  10 * 60 * 1000,
).unref();

wss.on("connection", (socket: Socket, req: IncomingMessage) => {
  socket.sid = cleanSid(new URL(req.url ?? "/", "http://x").searchParams.get("sid"));
  const hub = hubFor(socket.sid);
  const send = (m: ServerMessage) => socket.send(JSON.stringify(m));
  send({ type: "instrument", id: hub.instrumentId });
  if (hub.sheet) {
    const { notes: _notes, ...info } = hub.sheet;
    send({ type: "sheet", sheet: info });
  }
  for (const entry of hub.recent) send({ type: "activity", entry });

  socket.on("message", (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as ClientMessage;
      if (msg.type === "practiceReport") hub.report = msg.report;
    } catch {
      /* ignore malformed messages */
    }
  });
});

mountMcp(app, hubFor, sidOfRequest);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, sessions: hubs.size, tools: Object.keys(TOOLS) });
});

app.post("/api/tool/:name", async (req, res) => {
  const source = req.query.source === "web" ? "web" : "voice";
  const result = await runTool(req.params.name, req.body ?? {}, hubFor(sidOfRequest(req)), source);
  res.status(result.ok ? 200 : 404).json(result);
});

/** The built-in voice: a spoken sentence in, Trebly commands run, a sentence to say back. */
app.post("/api/voice", async (req, res) => {
  const hub = hubFor(sidOfRequest(req));
  const transcript = String((req.body as { transcript?: unknown })?.transcript ?? "").trim().slice(0, 400);
  if (!transcript) {
    res.status(400).json({ ok: false, speech: "I didn't catch that." });
    return;
  }
  hub.broadcast({ type: "activity", entry: { at: Date.now(), source: "voice", text: `“${transcript}”` } });
  try {
    const sheet = hub.sheet && { title: hub.sheet.title, bars: hub.sheet.bars };
    const { calls, reply } = await interpret(transcript, { instrument: getInstrument(hub.instrumentId).name, sheet });
    const texts: string[] = [];
    for (const c of calls) texts.push((await runTool(c.name, c.args, hub, "voice")).text);
    const speech = (texts.length ? texts.join(" ") : reply || "Sorry, I'm not sure what to do with that.").replace(/\s*\(Note:[^)]*\)/g, "").trim();
    res.json({ ok: true, heard: transcript, speech, calls: calls.map((c) => c.name) });
  } catch (e) {
    res.status(502).json({ ok: false, speech: "I couldn't work that out just now. Try again in a moment.", error: (e as Error).message });
  }
});

// Camera scan: a photo of an instrument in, the matching instrument loaded.
app.post("/api/scan", async (req, res) => {
  const hub = hubFor(sidOfRequest(req));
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
  const hub = hubFor(sidOfRequest(req));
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

// In production one process serves the built app too, so a single URL works on any device.
const dist = join(import.meta.dirname, "..", "dist");
if (existsSync(join(dist, "index.html"))) {
  app.use(express.static(dist));
  app.get("/{*splat}", (req, res, next) => (req.path.startsWith("/api") ? next() : res.sendFile(join(dist, "index.html"))));
}

server.listen(PORT, () => {
  console.log(`Trebly backend on http://localhost:${PORT}`);
});
