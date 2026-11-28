# Trebly: handoff (read this first)

**Paste this into a new Claude session to resume:**

> Continue the Trebly project. Read `HANDOFF.md`, `README.md` and `docs/resources.md` in the repo first. Repo: https://github.com/aryanyaksh-art/maestro-voiceos (private; clone it, or use `C:\Users\aryan\maestro-voiceos` on the user's PC). Keep the UI very simple, keep `HANDOFF.md` updated at milestones, and when usage runs low stop and make sure it is committed and pushed.

## What it is
Trebly (renamed from Maestro) is a voice-controlled instrument tutor, built for the **Terminal X26 hackathon** (VoiceOS code WESTERN; finalists must build something VoiceOS-related). The user picks or scans an instrument, sees and plays it in the browser, loads sheet music (upload or find a song), and practices: the mic listens as they play their real instrument and Trebly says what was wrong. Everything is voice-controllable two ways: the **VoiceOS** desktop app (MCP integration) and a **built-in browser voice** that works on any device with nothing installed.

The user: first-time hackathon builder on Windows 11, wants everything simple, polished and demo-ready; works from a phone/desktop in Chrome; switches between Claude accounts when usage runs out.

## Run it
```bash
git clone https://github.com/aryanyaksh-art/maestro-voiceos && cd maestro-voiceos
npm install
# create .env (git-ignored). Ask the user for the keys; never commit them:
#   GEMINI_API_KEY=...            main key (free tier; quota can run out)
#   GEMINI_API_KEYS_BACKUP=k1,k2  teammates' keys, tried in rotation
#   TREBLY_PORT=8787
npm run dev        # backend :8787 + web http://localhost:5180
```
On the user's PC the project lives at `C:\Users\aryan\maestro-voiceos` (not OneDrive). Port 5173 is used by another program there, hence 5180. Production: `npm run build && npm start` serves the app and API from one process on `$PORT`.

## Connect VoiceOS (no API key needed)
VoiceOS has **no public web SDK/API**; docs.voiceos.com only covers integrations that plug tools into the desktop app. So: VoiceOS app → Settings → Integrations → Custom Integrations → Add → name `Trebly`, launch command exactly:
```
node C:/Users/aryan/maestro-voiceos/mcp/start.mjs
```
Forward slashes matter (backslashes were stripped by launchers; `npx tsx` failed from other folders). Keep `npm run dev` running and the page open on localhost. Then say e.g. "I want to play the violin", "show me a G chord", "find Drowsy Maggie and play it". **Not yet confirmed working in real VoiceOS** (only a stand-in MCP client was used). The built-in voice is Trebly's own engine; do not call it VoiceOS.

## Architecture
- `shared/` (used by server and browser): `instruments.ts` (55 instruments, families, search, `view` per instrument), `theory.ts` (chords, scales, spoken fingerings), `chordbook.ts` (chords-db, ~4,000 guitar/ukulele chords), `brass.ts` (valve/slide fingerings), `toolSpecs.ts` (**single list of voice commands**), `protocol.ts` (messages).
- `server/`: `index.ts` (Express + WebSocket, **per-session state** via header `x-trebly-session` / `?sid=`; serves `dist/` in production), `tools.ts` (command handlers), `intents.ts` (instant regex understanding of everyday commands), `voice.ts` + `gemini.ts` (Gemini function-calling fallback, key/model rotation), `sheet.ts` (ABC/MIDI/MusicXML/photo to playable sheet, TheSession.org search), `scan.ts` (camera photo to instrument).
- `mcp/server.ts` (stdio MCP built from `toolSpecs.ts`; env `TREBLY_SESSION`, default `local`), `mcp/start.mjs` (launcher for VoiceOS).
- `src/`: `App.tsx` (layout/state), `components/` (`InstrumentStage` draws each instrument; `instruments/Illustrations.tsx`; `Fretboard`, `Keyboard`; `SheetPanel`, `PracticePanel`, `ScanDialog`, `VoiceButton`, `InstrumentPicker`, `PlayerBar`, `Logo`), `hooks/` (`usePerformer`, `usePractice` (pitchy mic detection), `useVoice` (Web Speech)), `audio.ts` (smplr soundfonts + real CC0 ukulele sampler), `bridge.ts` (session id, WebSocket, `api()`).
- To add a voice command: add it to `shared/toolSpecs.ts`, a handler in `server/tools.ts`, optionally a regex in `server/intents.ts`.

## Done and verified (by tests/screenshots in a browser pane; no real mic/camera/phone)
- Home screen (scan or search or browse 55 instruments) then stage. **Layout (latest user request):** header = logo | `‹ Instrument` + Play / Sheet music / Practice switcher | Voice button; the instrument itself is the centerpiece (no big title); small caption under it; mode content below.
- Instrument views: piano/organ keyboards; guitar, ukulele, baritone uke, bass, mandolin, tenor banjo fretboards with chord shapes; **violin/viola/cello/double bass as smooth fingerboards**; **trumpet/cornet (valves), trombone (slide positions 1-7), French horn/tuba (coiled drawing + valve buttons)** with correct fingerings (checked against standard charts); woodwinds drawn (flute, recorder, reed, sax) with a note strip but **no fingering charts yet**; xylophone/marimba/glockenspiel/vibraphone/celesta/tubular bells as bars. Other instruments (harp, timpani, sitar, ...) are still a keyboard.
- Chords/scales/notes by voice; sheet music (ABC, MIDI, MusicXML, PDF/photo via Gemini), song search (public domain only; copyrighted songs refused), `explain_bar`, tempo, repeats-aware bar numbers.
- Practice mode: pitchy listens to single notes, matches by pitch class, flags flat/sharp (>28 cents), plays the right note after 2 misses, reports per bar; `what_did_i_get_wrong`. Verified only with a synthetic tone fed to the detector.
- Camera scan: Gemini names the instrument (tested with real photos via upload).
- Branding: **Trebly**, cream marble + terracotta/sage/umber, Greek-key borders, logo SVG in `Logo.tsx` (original `public/trebly-logo.jpg`). Design tokens in `src/styles.css` (`brand`, `olive`, `sage`, `ink`).
- Built-in voice: Voice button (or key V), spoken answers, typed fallback in the help panel; everyday commands answered in <0.1 s locally.

## Not verified yet (do these first)
1. **Real VoiceOS** connection (steps above). 2. **Practice mode with a real microphone and instrument** (Chrome allows localhost mic). Single notes only; chords not supported. 3. Live camera scan. 4. Sheet music from a photo/PDF (needs a real image). 5. Phones: need https hosting (mic requires a secure context); not deployed. 6. Sound quality by ear.

## Known issues / gotchas
- Gemini free tier: the main key hit its quota for gemini-2.5-flash (429). Default model order is gemini-3.1-flash-lite first; keys rotate. Scan and sheet-photo features depend on Gemini.
- Files have Windows CRLF line endings: when editing with scripts, normalize `\r\n` first; `Edit` with multi-line matches can fail. Long shell commands with several heredocs break in the Bash tool: write scripts to a file with Write, then run them.
- The browser preview pane crops screenshots and blocks mic/camera; set `document.body.style.zoom = 0.6` to see the whole page; `preview_start` serves the wrong (old) folder, so run `npm run dev` in a terminal tab instead.
- Browsers block audio until the first click (the "tap to turn on sound" overlay).
- Repo and folder are still named `maestro-voiceos`; the app, MCP server and docs say Trebly.

## Next steps (suggested order)
1. Test VoiceOS and practice mode live with the user; fix whatever breaks.
2. Deploy to a Node host with https (Render/Railway/Fly; needs the user's account and the Gemini keys as env vars) so phones work. Remind the user to rotate the Gemini keys (they were pasted in chat).
3. Drum kit (pad layout + `play_pattern` tool), woodwind fingering charts, horn/tuba/harp views, slash chords, transposition for transposing instruments.
4. Richer VoiceOS integration: a `voiceos.integration.json` manifest with Trebly branding and result cards (see docs.voiceos.com/integrations).
5. Optional: rename the GitHub repo/folder to `trebly` (update the VoiceOS launch command path if the folder moves).

## Credits (keep in the footer)
FluidR3_GM (CC-BY 3.0) and MusyngKite (CC-BY-SA 3.0) soundfonts via smplr; ukulele recordings by Simone Piervergili (CC0); chord shapes from chords-db (MIT).
