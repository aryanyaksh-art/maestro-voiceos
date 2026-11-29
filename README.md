<div align="center">

<img src="public/trebly-logo.jpg" alt="Trebly" width="220" />

# Trebly

### Learn any instrument by talking to it.

A voice-controlled music tutor. It shows you where your fingers go, plays it back, then **listens while you play** and tells you what you got wrong.

[![Terminal X26](https://img.shields.io/badge/Terminal%20X26-Top%205%20of%20400%2B-4a5a33?style=for-the-badge)](#-the-story)
[![Built with VoiceOS](https://img.shields.io/badge/Built%20with-VoiceOS-a9824a?style=for-the-badge)](#%EF%B8%8F-voice-two-ways)
[![Live demo](https://img.shields.io/badge/Live-trebly.onrender.com-879674?style=for-the-badge)](https://trebly.onrender.com/)

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node-Express%20%2B%20WebSocket-5fa04e?logo=nodedotjs&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-function%20calling%20%2B%20vision-8e75b2?logo=googlegemini&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-tools-333)

<img src="docs/screenshots/guitar-chord.jpg" alt="Trebly showing a G chord on the guitar" width="820" />

</div>

---

## 🏆 The story

> *"In this town, no one can play an instrument... except me."*

Trebly was built for **Terminal X26**, a YC-backed hackathon, where it placed in the **top 5 out of 400+ participants**.

Learning an instrument is hard to start and lonely to stick with. Lessons cost money and don't fit your schedule, apps show sheet music but not where your fingers go, and when you practice alone nobody tells you which note was wrong. Trebly does all three jobs: it shows, it plays, and it listens.

## ✨ What it does

| | |
|---|---|
| 🎤 **Voice control** | Say *"show me a G chord"*, *"teach me a scale"*, *"find me a song"*. Everyday commands are understood instantly; anything else goes to Gemini. |
| 📷 **Scan any instrument** | Point the camera at your instrument and Trebly names it. Or pick from **55 instruments**. |
| 🖐️ **Where your fingers go** | About **4,000 guitar and ukulele chords** with finger numbers, brass fingerings, and violin-family fingerboards. |
| 🎼 **Your sheet music** | Upload ABC, MIDI or MusicXML, or snap a **photo or PDF** of printed music. It plays it, slows it down, and explains any bar. |
| 👂 **It hears your mistakes** | Practice mode listens through the mic, flags **flat, sharp and wrong notes** bar by bar, and plays the right note back. |
| 🎸 **Strum and pull** | Swipe across the strings, or pull one and let go. Hold your phone upright and the neck turns vertical. |
| 🎶 **Blow to play** | Pick a note and blow into the mic to play a flute, clarinet or sax. Harder is louder and brighter. |
| 🌐 **Nothing to install** | Runs in the browser on a phone or a computer. |

<div align="center">
<img src="docs/screenshots/flute.jpg" alt="Flute with breath controls" width="820" />
</div>

## 🎙️ Voice, two ways

1. **Built in (any device).** Tap **Voice** (or press **V**), say what you want, and Trebly answers out loud. Common commands are matched by fast rules in the server; unusual phrasing goes to Gemini function-calling.
2. **VoiceOS (desktop).** The same commands are exposed as MCP tools, so VoiceOS Agent Mode can drive Trebly directly: *"I want to play the trumpet"*, *"show me an F chord"*, *"find Drowsy Maggie and play it"*.

Every command lives in one list, [`shared/toolSpecs.ts`](shared/toolSpecs.ts), so the buttons, the built-in voice, Gemini and VoiceOS all stay in sync. Each browser gets its own private session; the page on `localhost` uses the shared `local` session so VoiceOS can find it.

## 🧭 How it works

```mermaid
flowchart LR
    You([You speak]) --> VoiceOS
    You --> Voice[Built-in voice]
    VoiceOS -->|MCP| Server
    Voice -->|HTTP| Server
    Server[Express + WebSocket server<br/>per-session state] -->|performances, highlights| App
    Server <-->|function calling + vision| Gemini[(Gemini)]
    App[React web app<br/>Web Audio, smplr soundfonts] -->|mic| Pitch[Live pitch detection]
    Pitch -->|which note, how sharp| App
    App --> Instrument([Your instrument])
```

- **Server** (`server/`): Express and a WebSocket. Every device gets its own session. Tools run in `tools.ts`, simple phrases are matched in `intents.ts`, the rest go to Gemini in `voice.ts` and `gemini.ts`.
- **Web app** (`src/`): React, Vite and Tailwind. It draws each instrument the way it is actually played and plays real sampled sounds.
- **Practice** (`src/hooks/usePractice.ts`): the mic runs through the McLeod pitch detector (pitchy), compared note by note with the sheet.
- **Shared** (`shared/`): instruments, chord and scale theory, brass fingerings and the tool list, used by both sides.

## 🚀 Run it

```bash
git clone https://github.com/aryanyaksh-art/maestro-voiceos
cd maestro-voiceos
npm install
cp .env.example .env     # add your Gemini key
npm run dev              # app on http://localhost:5180, API on :8787
```

Open http://localhost:5180 and tap once to turn on sound.

| Variable | What it is |
|---|---|
| `GEMINI_API_KEY` | Main Gemini key (free tier works) |
| `GEMINI_API_KEYS_BACKUP` | Optional extra keys, comma-separated, tried in rotation |
| `AI_GATEWAY_API_KEY` | Optional Vercel AI Gateway backup if Gemini runs out of quota |

**Deploy.** Phones only allow the microphone on https pages. `render.yaml` is a ready blueprint for Render; or run `npm run build && npm start` on any Node host.

## 🔌 Connect VoiceOS

No API key is needed. In VoiceOS open **Apps → Custom → Create**, paste `http://localhost:8787/mcp` (Trebly's MCP endpoint, served by the app itself) and click Generate. Or choose **Install from folder** and select [`voiceos-integration/`](voiceos-integration).

Keep `npm run dev` running and Trebly open at http://localhost:5180, then use Agent Mode. After changing commands in `shared/toolSpecs.ts`, run `npm run voiceos:build` and reload the integration.

## 🗣️ Voice tools

| Tool | What it does |
|---|---|
| `pick_instrument` | Switch instrument (55 to choose from) |
| `whats_loaded` / `list_instruments` | What is on screen / what is available |
| `show_chord` | Highlight finger placement, play it, return step-by-step instructions |
| `show_scale` | Play a scale note by note, highlighting each position |
| `play_notes` | Play specific notes, in sequence or together |
| `find_song` | Load sheet music for a public-domain song by name |
| `sheet_info` / `play_sheet` / `explain_bar` | Inspect, play and teach the loaded sheet |
| `scan_instrument` | Open the camera and identify the instrument |
| `start_practice` / `stop_practice` / `what_did_i_get_wrong` | Listen while you play and report mistakes |
| `stop` | Stop playback |

## 🛠️ Tech

React · TypeScript · Vite · Tailwind · Express · WebSocket · Model Context Protocol · Gemini (function calling and vision) · Web Audio · smplr soundfonts · pitchy · abcjs · tonal · chords-db

## 🗺️ Roadmap

- [x] Instrument tutor with 55 instruments, voice control and sheet music
- [x] Practice mode with live pitch detection
- [x] Touch-playable strings and breath-controlled winds
- [x] VoiceOS integration
- [ ] Chord detection in practice mode
- [ ] Drum kit and woodwind fingering charts
- [ ] Bowed strings
- [ ] Accounts and saved progress

See [`HANDOFF.md`](HANDOFF.md) for current status and known issues, and [`docs/resources.md`](docs/resources.md) for the researched libraries and sources.

## 🙏 Credits

Sounds: FluidR3_GM (CC-BY 3.0) and MusyngKite (CC-BY-SA 3.0) soundfonts via [smplr](https://github.com/danigb/smplr), Splendid Grand Piano, and ukulele recordings by Simone Piervergili (CC0, [NeoSoundFonts](https://github.com/NeoSoundFonts/SimonePiervergili-Ukulele)). Chord shapes: [chords-db](https://github.com/tombatossals/chords-db) (MIT). Public-domain tunes from [TheSession.org](https://thesession.org).

<div align="center">

Built for Terminal X26 with VoiceOS.

</div>
