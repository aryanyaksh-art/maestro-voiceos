# Maestro

Pick (or scan) any instrument, play it in the browser, and learn it by talking to VoiceOS.
Say *"how do I play a G chord on ukulele?"* and Maestro lights up exactly where each finger goes, plays it, and VoiceOS reads you the steps.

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

## Connect VoiceOS

VoiceOS → **Settings → Integrations → Custom Integrations → Add**, name it **Maestro**, and set the launch command to:

```
npx tsx C:\full\path\to\maestro\mcp\server.ts
```

Keep `npm run dev` running, then try:

- "I want to play the ukulele"
- "How do I play an F chord?"
- "Teach me the C major scale, slowly"
- "Play C, E and G together"
- "Switch to a sitar"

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
| `scan_instrument` | Open the camera; Maestro identifies the instrument from the photo and loads it |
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
