# Trebly

Pick (or scan) any instrument, play it in the browser, and learn it by talking to VoiceOS.
Say *"how do I play a G chord on ukulele?"* and Trebly lights up exactly where each finger goes, plays it, and VoiceOS reads you the steps.

Built for Terminal X26.

## How it fits together

```
You speak ─► VoiceOS ─► mcp/server.ts (stdio MCP, launched by VoiceOS)
                              │ POST /api/tool/:name
                              ▼
                        server/ (Express + WebSocket, port 8787)
                              │ pushes performances over /ws
                              ▼
                        Web app (Vite + React, port 5180)
```

- `shared/`: instrument definitions, chord shapes, fingering text, and the message types both sides use
- `server/tools.ts`: every tool lives here. VoiceOS and the web UI's buttons call the same functions.
- `mcp/server.ts`: thin relay so VoiceOS can restart it without killing the app

## Run it

```bash
npm install
cp .env.example .env   # add your Gemini key
npm run dev            # backend on :8787, web app on http://localhost:5180
```

Open http://localhost:5180 and click once to turn on sound (browsers block audio until you interact).

## Voice: two ways, same commands

1. **Built in (any device, nothing to install).** Tap **Voice** (or press **V**), say what you want, and Trebly does it and answers out loud. Works in Chrome, Edge and Safari (desktop and phone). Everyday commands are understood instantly on the server (`server/intents.ts`); unusual phrasing goes to Gemini (`server/voice.ts`). You can also type a command in the Voice panel.
2. **VoiceOS** (Mac/Windows app). It calls the same commands through the MCP integration below. No API key needed.

Each browser gets its own private session; the page on `localhost` uses the shared `local` session so VoiceOS can find it. Set `TREBLY_SESSION` for the MCP server to control a specific session.

## Connect VoiceOS

Quickest: in VoiceOS open **Apps → Custom → Create** and paste `http://localhost:8787/mcp` (Trebly's MCP endpoint, served by the app itself) into "paste an MCP server URL".

VoiceOS installs custom integrations from a folder with a manifest. Trebly's is in `voiceos-integration/` (regenerate with `npm run voiceos:build`).

In the VoiceOS app open **Apps → Custom** (or Settings → Agent Mode → Integrations) and choose **Install from folder**, then select the `voiceos-integration` folder. Keep `npm run dev` running and Trebly open at http://localhost:5180, then speak to the VoiceOS Agent: "I want to play the violin", "show me a G chord", "find Drowsy Maggie and play it".

## Voice tools

| Tool | What it does |
|---|---|
| `pick_instrument` | Switch instrument: piano, guitar, ukulele (real recording), baritone ukulele, bass, mandolin, tenor banjo, plus the whole orchestra (strings, woodwinds, brass, timpani and mallets) and more, 55 in all |
| `whats_loaded` / `list_instruments` | What's on screen / what's available |
| `show_chord` | Highlight finger placement, play it, return step-by-step instructions |
| `show_scale` | Play a scale note by note, highlighting each position |
| `play_notes` | Play specific notes, in sequence or together |
| `find_song` | Load sheet music for a traditional/public-domain song by name |
| `sheet_info` | Title, bars, key, tempo of the loaded sheet |
| `play_sheet` | Play the sheet (optional bpm, from_bar, to_bar) with note highlights |
| `explain_bar` | Teach one bar: which notes and where to put your fingers, played slowly |
| `scan_instrument` | Open the camera; Trebly identifies the instrument from the photo and loads it |
| `start_practice` | Listen through the mic while you play the sheet; checks each note |
| `stop_practice` / `what_did_i_get_wrong` | Stop and read out which bars you missed or played flat/sharp |
| `stop` | Stop playback |

## Roadmap

1. ~~Core: pick an instrument, play it, drive it from VoiceOS~~
2. ~~Sheet music: upload ABC/MIDI/MusicXML/photo/PDF or find a song, render with abcjs, play with note-by-note highlights~~
3. ~~Practice mode: mic + pitch detection (pitchy) flags wrong notes, then shows and plays the fix~~
4. ~~Camera scan to identify an instrument (Gemini)~~, real ukulele samples

See `docs/resources.md` for the researched libraries and sources.

## Credits

Ukulele recordings: Simone Piervergili, CC0 ([NeoSoundFonts](https://github.com/NeoSoundFonts/SimonePiervergili-Ukulele)). Chord shapes: [chords-db](https://github.com/tombatossals/chords-db) (MIT). Sounds: Splendid Grand Piano, FluidR3_GM (CC-BY 3.0) and MusyngKite (CC-BY-SA 3.0) soundfonts via [smplr](https://github.com/danigb/smplr).

## Deploy (so it works on phones)

Phones only allow the microphone on https pages, so host it somewhere with a Node server and https:

```bash
npm install && npm run build
GEMINI_API_KEY=... npm start     # serves the built app and the API on $PORT (default 8787)
```
