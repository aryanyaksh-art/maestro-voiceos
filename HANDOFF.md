# Handoff: Trebly (Terminal X26 hackathon)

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

## Done
- **Step 1:** pick instrument (piano/guitar/ukulele with hand-written chord shapes, ~40 more GM sounds as keyboards), play in browser, chords/scales/notes. Theory in `shared/theory.ts`.
- **Step 2: sheet music.** Server (`server/sheet.ts`) loads ABC text, MIDI (`@tonejs/midi` to ABC), MusicXML/photo/PDF (Gemini to ABC, `server/gemini.ts` tries each key x model until one answers), and songs by name (TheSession.org first, then Gemini for public-domain tunes; copyrighted songs are refused). abcjs `parseOnly().setUpAudio()` gives every note with pitch, time and char offset. Bar numbers follow the printed sheet and are printed on the music (`%%barnumbers 1`). Sheets are moved by octaves to fit the instrument. Upload endpoint: `POST /api/sheet`.
- **Tools** (all in `server/tools.ts`, relayed by `mcp/server.ts`): pick_instrument, whats_loaded, list_instruments, show_chord, show_scale, play_notes, stop, find_song, sheet_info, play_sheet(bpm, from_bar, to_bar), explain_bar(bar, bpm). Tested end to end through a stdio MCP client.
- **Frontend rebuilt** in the gold concert-hall style (Tailwind v4, shadcn): React Bits LightRays + SpotlightCard, Motion Primitives (TextEffect, AnimatedBackground, GlowEffect, Magnetic), KokonutUI (FileUpload, LiquidSlider recolored gold, AttractButton), anime.js finger-dot animations, abcjs sheet view with live cursor, fixed bottom player bar with waveform. Files: `src/App.tsx`, `src/components/{PlayerBar,SheetPanel,Keyboard,Fretboard}.tsx`, `src/hooks/usePerformer.ts`.
- Installed but not used yet: Watermelon (waveform-scrub, knob-slider, morphing-button), Bklit charts (area-chart, gauge-chart), KokonutUI ai-voice and smooth-tab, React Bits ShinyText/GradientText. (ECharts is used in practice mode.)

- **Step 3: practice mode.** `src/hooks/usePractice.ts` listens on the mic with pitchy (monophonic), needs ~90ms of a steady note, matches by pitch class (octave-agnostic), flags notes off by more than 28 cents, plays the right note as a hint after 2 wrong tries (mic muted 1.5s so it doesn't hear itself) and skips after 4. Reports go to the server over the WebSocket (`practiceReport`) so `what_did_i_get_wrong` can read them out. UI: `src/components/PracticePanel.tsx` (ECharts gauge + written-vs-played chart). Tools: start_practice(from_bar,to_bar), stop_practice, what_did_i_get_wrong. Verified with a synthetic tone fed to the same detector (dev-only `window.__practiceSim`); the real microphone is blocked in the preview pane, so it still needs a test on a real instrument.

- **Step 4: camera scan.** `src/components/ScanDialog.tsx` (camera or photo upload, optional countdown) posts a JPEG to `POST /api/scan`; `server/scan.ts` asks Gemini to name the instrument and pick the closest from our list (rejects non-instruments and confidence under 0.35), then loads it. Voice tool `scan_instrument` opens the dialog with a 4-second countdown. Tested with real Wikimedia photos via the API and the upload path in the UI (guitar, violin, sitar right; a banjo-ukulele read as banjo; a mountain and a corrupt file rejected politely). The live camera itself is untested because the preview pane blocks it.

- **Instrument library, batch 1.** Real CC0 ukulele recordings (`PitchedSampler` in `src/audio.ts`: fetches 9 WAVs from jsDelivr, pitch-shifts by playback rate; smplr's own Sampler only plays exact sample names). New fretboards: mandolin, baritone ukulele (borrows the top 4 strings of guitar chord shapes), tenor banjo. Chords: `shared/chordbook.ts` reads @tombatossals/chords-db (~2,000 guitar + ~2,000 ukulele chords); lookup order is hand-picked shape, then chord book, then an auto-computed shape (used for mandolin, banjo, bass). Spoken chord names are understood ("E minor 11", "C major 9", "G add nine"). `shared/fretboard.ts` holds fretNote so the browser bundle doesn't pull in the chord JSON.

- **Simplified UI (user request).** Flow: home screen (`InstrumentPicker`: Scan with camera, search box, popular chips, collapsed browse-by-family) → stage (instrument + hero title/caption) with three modes Play / Sheet music / Practice → Voice button always top-right (`VoiceButton`: status dot, pulses on each voice command, popover with things to say and a live log). Home shows on every load; voice commands (pick_instrument, find_song, start_practice, perform, scan) jump straight to the stage, tracked with an "initial sync" window in `App.tsx`. The old tabs and chip row were removed.
- **Full orchestra added** (55 instruments total, grouped by family in `shared/instruments.ts`: `instrumentsByFamily()`, `searchInstruments()`, `POPULAR`). Strings (violin, viola, cello, double bass, harp), woodwinds (piccolo, flute, oboe, English horn, clarinet, bass clarinet, bassoon, contrabassoon, 4 saxes, recorder...), brass (trumpet, cornet, French horn, trombone, tuba), percussion (timpani, glockenspiel, xylophone, marimba, vibraphone, tubular bells, celesta...). All shown as a keyboard with that sound; bass clarinet, contrabassoon and cornet reuse another instrument's recording in their own range. No drums kit or fingering charts yet.

- **Rebrand to Trebly** (user request): name, cream marble theme with terracotta/sage/umber palette (tokens `brand`, `olive`, `sage`, `ink` in `src/styles.css`), Greek-key meander borders, logo recreated as SVG in `src/components/Logo.tsx` (original at `public/trebly-logo.jpg`, also the favicon). Repo and folder names still say maestro-voiceos.
- **Built-in voice** (user request: must work on any device without VoiceOS): `src/hooks/useVoice.ts` uses the browser's SpeechRecognition (Chrome/Edge/Safari; not Firefox) and speechSynthesis to talk back; `POST /api/voice` runs `server/intents.ts` (instant regex understanding of everyday commands, joined with "and/then") and falls back to Gemini function-calling (`server/voice.ts`, `planToolCalls` in `gemini.ts`). UI: `VoiceButton` top-right (tap to talk, V key, help/typing panel, spoken-answers toggle). VoiceOS stays as the desktop integration (hackathon requirement). There is no public VoiceOS web SDK or hosted API (docs.voiceos.com only covers integrations), so the browser voice is Trebly's own engine and should not be called VoiceOS.
- **Tool list is shared:** `shared/toolSpecs.ts` drives both the MCP server and the Gemini function declarations. Add a tool there plus a handler in `server/tools.ts`.
- **Sessions:** server state is per session (header `x-trebly-session` / WS `?sid=`). `localhost` pages use `local`; other hosts get a random id in localStorage. `mcp/server.ts` reads `TREBLY_SESSION` (default `local`).
- **Production:** `npm run build && npm start` serves `dist/` and the API from one process (`PORT`). Phones need https to use the microphone, so deploy to a Node host. Not deployed yet.
- **Gemini free tier:** the main key hit its quota for gemini-2.5-flash (429). `gemini.ts` now prefers gemini-3.1-flash-lite, rotates keys and skips slow attempts. Sheet-music photos and camera scans still depend on Gemini.

## Next steps
3. **Test practice mode with a real instrument and mic**: check pitchy accuracy for guitar/ukulele, that VoiceOS and the browser mic coexist (VoiceOS may only listen while its hotkey is held), and tune MIN_LEVEL/HOLD_MS in usePractice.ts. Possible upgrade: chords via @spotify/basic-pitch on a recorded clip.
4. **Instrument library, next batches:** a drum kit with a pad layout and a play_pattern tool (DrumMachine in smplr), wind and brass fingering charts, better sounds for mandolin/banjo (nbrosowsky/tonejs-instruments has real samples), slash chords, and sheet-music transposition for transposing instruments (clarinet, horn, saxes).
5. Polish: untested paths are the photo/PDF/MusicXML sheet upload (needs a real image of sheet music), the live camera and microphone, real VoiceOS (only a stand-in MCP client was used), and sound through speakers.

## Gotchas
- Gemini: the user's main key works with `gemini-2.5-flash`. Two teammate keys (they start with `AQ.`) return "model no longer available to new users" for 2.5-flash, so they need a newer model name; list models with `ai.models.list()` to find one. Keys live in the git-ignored `.env` (`GEMINI_API_KEY`, `GEMINI_API_KEYS_BACKUP` comma-separated). They were pasted into chat, so recommend rotating them after the hackathon.
- Browsers block audio until a click; the app has a "tap to turn on sound" overlay.
- On Windows git warns about LF/CRLF; harmless.
- Credits footer is required: FluidR3_GM (CC-BY 3.0), MusyngKite (CC-BY-SA 3.0).
- Don't make anything look like an official product or use others' logos/photos; the hero should use our own instrument visuals.
