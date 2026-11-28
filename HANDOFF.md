# Handoff: Maestro (Terminal X26 hackathon)

Repo: https://github.com/aryanyaksh-art/maestro-voiceos (private). Read this first, then `README.md` and `docs/resources.md`.

## What we're building
A voice-controlled instrument tutor. Hackathon prompt: "build a web app that integrates VoiceOS" (use code WESTERN; apps must be VoiceOS-related to make finals).
User picks or scans an instrument, plays it in the browser, uploads sheet music to have it played, and (stretch) plays their real instrument while the mic checks notes. Everything is controllable by voice through VoiceOS.

## How VoiceOS integrates (no API key needed)
VoiceOS launches our stdio MCP server `mcp/server.ts` on the user's machine (Settings → Integrations → Custom Integrations → Add, command `npx tsx <abs path>\mcp\server.ts`). It relays to the backend (`server/`, port 8787) which pushes to the browser over WebSocket (`/ws`). Web app runs on http://localhost:5180 (5173 is taken by another program on the user's PC).

## Setup on a new machine
```bash
git clone https://github.com/aryanyaksh-art/maestro-voiceos && cd maestro-voiceos
npm install
cp .env.example .env     # ask the user for the Gemini key(s); never commit .env
npm run dev              # backend :8787 + web :5180
```
Click once on the page to unlock audio. Test the VoiceOS path without VoiceOS: an MCP stdio client launching `npx tsx mcp/server.ts` and calling `pick_instrument` then `show_chord` (done once, worked).

## Done (committed on main)
- Step 1: pick instrument (piano/guitar/ukulele with hand-written chord shapes, ~40 more GM sounds as keyboards), play in browser, tools `pick_instrument, whats_loaded, list_instruments, show_chord, show_scale, play_notes, stop`. Theory in `shared/theory.ts`, tools in `server/tools.ts`.

## In progress (uncommitted or partially done when this was written)
1. **Frontend rebuild with the user's chosen UI libraries**, styled like the "Symphony" template the user liked: near-black, gold gradient serif title (Cinzel), spaced-caps nav, spotlight hero, instrument as the centerpiece, fixed bottom "now playing" bar with waveform and gold round play button.
   - Tailwind v4 + shadcn configured (`components.json`, `@` alias, `src/styles.css` has the gold theme).
   - Libraries from https://kenisbuilding.com/resources, installed with `npx shadcn@latest add -y -o <name>`:
     - KokonutUI (`@kokonutui/...`): file-upload, ai-voice, attract-button, liquid-slider, smooth-tab
     - Watermelon (`https://registry.watermelon.sh/r/<name>.json`): waveform-scrub, knob-slider, morphing-button
     - React Bits (`@react-bits/<Name>-TS-TW`): LightRays, SpotlightCard, ShinyText, GradientText, CountUp
     - Motion Primitives (`https://motion-primitives.com/c/<name>.json`): text-effect, animated-background, animated-number, glow-effect, spotlight, magnetic, text-shimmer
     - Bklit (`@bklit/area-chart`, `@bklit/gauge-chart`) and Apache ECharts (`echarts-for-react`): for practice-mode charts
     - anime.js (`animejs` v4): stagger animations (fretboard dots, waveform)
   - Principles to follow (from that page): animations under ~300ms, close faster than open, stagger 30-60ms, respect prefers-reduced-motion, tap targets 44px.
2. **Step 2: sheet music.** Plan: `abcjs` renders and times playback (TimingCallbacks gives `midiPitches` and `measureNumber`), we play through our AudioEngine and highlight the instrument. Input converters on the server: ABC text (passthrough), MIDI (`@tonejs/midi` to ABC), photo/PDF/MusicXML (Gemini to ABC). Song search via TheSession.org API (see docs/resources.md). New tools: `play_sheet(bpm, from_bar)`, `explain_bar(n)`, `find_tune(name)`.

## Next steps after that
3. Practice mode: mic + `pitchy` (monophonic) compares played notes to the sheet, flags wrong ones, shows correct fingering and plays it. Charts via ECharts/Bklit.
4. Camera scan of an instrument with Gemini vision; real CC0 ukulele samples (NeoSoundFonts/SimonePiervergili-Ukulele, see docs).

## Gotchas
- Gemini: the user's main key works with `gemini-2.5-flash`. Two teammate keys (they start with `AQ.`) return "model no longer available to new users" for 2.5-flash, so they need a newer model name; list models with `ai.models.list()` to find one. Keys live in the git-ignored `.env` (`GEMINI_API_KEY`, `GEMINI_API_KEYS_BACKUP` comma-separated). They were pasted into chat, so recommend rotating them after the hackathon.
- Browsers block audio until a click; the app has a "tap to turn on sound" overlay.
- On Windows git warns about LF/CRLF; harmless.
- Credits footer is required: FluidR3_GM (CC-BY 3.0), MusyngKite (CC-BY-SA 3.0).
- Don't make anything look like an official product or use others' logos/photos; the hero should use our own instrument visuals.
