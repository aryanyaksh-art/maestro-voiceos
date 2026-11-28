# Resources: free libraries, samples and APIs

Every link here was checked on 2026-11-28 (GitHub API, npm registry, or a live HTTP request). License = what the repo/npm package declares. Sample *audio* licenses can differ from the *code* license; both are noted.

---

## 1. Sampled instrument audio

| Source | License | What it gives | How to load | Size / latency | Verdict |
|---|---|---|---|---|---|
| [danigb/smplr](https://github.com/danigb/smplr) (`smplr` 1.2.1) | MIT (code) | Sampler engine + 11 ready instruments: `Soundfont` (all 128 General MIDI), `SplendidGrandPiano` (Steinway, 4 velocity layers), `DrumMachine` (TR-808…), `Mallet`, `Versilian` (VCSL), `Sampler` (your own buffers), `Soundfont2` (.sf2). Built-in `CacheStorage`, `notesToLoad`, reverb, sequencer. | `npm i smplr` → `Soundfont(ctx, { instrument: "sitar", kit: "FluidR3_GM" })` | Samples stream from CDN, nothing to host. MusyngKite (default) sounds better but heavier; FluidR3 lighter. | **Use this.** One API for every instrument. |
| [gleitz/midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) | Repo MIT. **Audio:** FluidR3_GM = CC-BY 3.0; MusyngKite & FatBoy = CC-BY-SA 3.0 | Pre-rendered GM soundfonts (128 instruments × 3 kits; 641 files in MusyngKite). This is what smplr's `Soundfont` loads. | `https://gleitz.github.io/midi-js-soundfonts/{FluidR3_GM\|MusyngKite\|FatBoy}/{name}-mp3.js` (names list: `.../names.json`) | ~1.8 MB (FluidR3 nylon guitar), ~2.3 MB (MusyngKite piano) per instrument | Underlying source; access via smplr. Add an attribution line in the app footer. |
| [Tone.js Salamander piano](https://tonejs.github.io/audio/salamander/A4.mp3) | Salamander = CC-BY 3.0 | Sparse piano samples (A, C, D#, F# per octave) for `Tone.Sampler` | `https://tonejs.github.io/audio/salamander/{note}.mp3` | Small; ~30 files | Fine if you use Tone.js; smplr's `SplendidGrandPiano` is better. |
| [nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) | MIT (code). Samples from VSO2/VSCO, Karoryfer, Iowa, Freesound (mixed CC licenses) | 19 *real* multi-sampled instruments: guitar-acoustic/electric/nylon, bass, cello, violin, flute, harp, harmonium, organ, piano, sax, trumpet, xylophone… | `https://nbrosowsky.github.io/tonejs-instruments/samples/{instrument}/{note}.mp3` with `Tone.Sampler` | Per-note mp3s, load only what you need | More realistic guitar/violin than GM. Good upgrade later. |
| [NeoSoundFonts/SimonePiervergili-Ukulele](https://github.com/NeoSoundFonts/SimonePiervergili-Ukulele) | **CC0** | Real Mahalo ukulele, ~9 wav samples MIDI 60–78 + SFZ | `https://cdn.jsdelivr.net/gh/NeoSoundFonts/SimonePiervergili-Ukulele@main/samples/Ukulele%20060.wav` (CORS `*`, ~430 KB each) | ~1.3 MB repo | **Best ukulele.** Feed into smplr `Sampler`. |
| [freepats/ukulele1](https://github.com/freepats/ukulele1) | **CC0** | Ukulele SFZ, FLAC samples C4–C6 | `https://cdn.jsdelivr.net/gh/freepats/ukulele1@main/samples/C4.flac` (CORS `*`, ~290 KB) | ~2.3 MB | Backup ukulele (FLAC decodes in all modern browsers). |
| [thgrund/samples-ukulele](https://github.com/thgrund/samples-ukulele) | CC0 | Ortega ukulele: articulations (palm mute, slides, harmonics, vibrato) | raw wav via jsDelivr `gh/` | ~4.5 MB | Nice for "technique" demos; not needed for MVP. |
| [sgossner/VCSL](https://github.com/sgossner/VCSL) | CC0 | Versilian Community Sample Library (orchestral, percussion, mallets…) | via smplr `Versilian` | large; partial support in smplr | Extra exotic percussion if needed. |

**Coverage check (GM / MusyngKite, file confirmed present):** `acoustic_grand_piano`, `acoustic_guitar_nylon`, `acoustic_guitar_steel`, `banjo`, `sitar`, `kalimba`, `koto`, `shamisen`, `shakuhachi`, `steel_drums`, `bagpipe`, `ocarina`, `harmonica`, `accordion`.
**Ukulele is not in General MIDI.** Use the CC0 NeoSoundFonts set above; fallback = `acoustic_guitar_nylon` pitched up an octave.

---

## 2. Chord / fingering data

| Source | License | What it gives | How to load | Verdict |
|---|---|---|---|---|
| [tombatossals/chords-db](https://github.com/tombatossals/chords-db) (`@tombatossals/chords-db` 0.5.1) | MIT | `guitar.json` (2,069 chords, standard E2–E4 tuning), `ukulele.json` (2,114 chords, G4 C4 E4 A4), plus `piano.json`. Each position = `frets`, `fingers`, `baseFret`, `barres`, `midi` notes. | `npm i @tombatossals/chords-db` → `import guitar from "@tombatossals/chords-db/lib/guitar.json"` or `https://cdn.jsdelivr.net/npm/@tombatossals/chords-db@0.5.1/lib/ukulele.json` | **Use this.** Already has finger numbers and MIDI notes, so draw + play from one record. |
| [tonaljs/tonal](https://github.com/tonaljs/tonal) (`tonal` 6.18) | MIT | Chord/scale/interval/key theory: `Chord.get("Cmaj7").notes`, `Scale.get("A minor pentatonic")`, `Note.midi("C4")`, transposition | `npm i tonal` (or per-module `@tonaljs/chord`) | **Use this** for piano chords, scales, and naming whatever the user plays. |

Piano needs no fingering DB: `tonal` gives the notes, highlight those keys.

---

## 3. Sheet music

### Render + play
| Source | License | What it gives | How to load | Verdict |
|---|---|---|---|---|
| [paulrosen/abcjs](https://github.com/paulrosen/abcjs) (`abcjs` 6.7.3) | MIT | Renders ABC notation to SVG, built-in synth playback with **per-note highlight callbacks** (cursor), tab rendering for guitar | `npm i abcjs`; set `soundFontUrl: "https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/"` (verified 200) | **Use this.** Text format is trivial for Gemini/TheSession to produce; cursor = "what to hold at each moment". |
| [opensheetmusicdisplay](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay) (`opensheetmusicdisplay` 3.0) | BSD-3-Clause | Renders **MusicXML** in browser (built on VexFlow), cursor API | `npm i opensheetmusicdisplay` | Use if users upload MusicXML. No built-in audio; drive smplr from its cursor. |
| [0xfe/vexflow](https://github.com/0xfe/vexflow) (`vexflow` 5.11) | MIT (npm) | Low-level notation + guitar tab drawing | `npm i vexflow` | Skip; too low-level for a hackathon. |

### Parse files
| Source | License | What it gives | Verdict |
|---|---|---|---|
| [Tonejs/Midi](https://github.com/Tonejs/Midi) (`@tonejs/midi` 2.0.28) | MIT | MIDI file → JSON tracks/notes (time, duration, midi, velocity); works in browser and Node | **Use for MIDI uploads.** Feed notes straight to smplr. |
| MusicXML | n/a | OSMD parses it for display; for playback walk OSMD's cursor | Accept `.musicxml`/`.mxl` via OSMD. |

### Optical music recognition (photo/PDF → notes)
| Source | License | Practical from Node in a hackathon? |
|---|---|---|
| [BreezeWhite/oemer](https://github.com/BreezeWhite/oemer) | MIT | **No.** Python; README says ~3–5 min per page *with GPU*, first run downloads checkpoints (up to 10 min). Too slow for a live demo. |
| [Audiveris/audiveris](https://github.com/Audiveris/audiveris) | AGPL-3.0 | **No.** Java desktop app, heavy install, AGPL. Best accuracy on clean scans, but not for a 1-day build. |
| [liebharc/homr](https://github.com/liebharc/homr) | AGPL-3.0 | **Maybe.** Python, made for camera photos, actively maintained; still a heavy model + AGPL. |
| **Gemini vision → ABC** | n/a | **Yes, use this.** Send the image, ask for strict ABC (`X:`, `M:`, `L:`, `K:` header + notes), validate by rendering with abcjs, show it so the user can see mistakes. Good for simple single-line melodies (beginner sheets, lead sheets); unreliable for dense piano scores. Demo with a clean, simple sheet. |

---

## 4. Pitch detection (practice mode)

| Source | License | Accuracy / latency | How to load | Verdict |
|---|---|---|---|---|
| [ianprime0509/pitchy](https://github.com/ianprime0509/pitchy) (`pitchy` 4.1) | npm: MIT (GitHub shows 0BSD; both permissive) | McLeod Pitch Method; built for real-time tuners. Pure JS, ~33 KB. Accurate for **monophonic** sources (single notes); returns pitch + clarity (use clarity > 0.9 to gate). Latency ≈ one analysis window (2048 samples ≈ 46 ms at 44.1 kHz). | `npm i pitchy` (pure ESM) + `AnalyserNode.getFloatTimeDomainData` | **Use this** for note-by-note "you played B♭, expected B". |
| [spotify/basic-pitch-ts](https://github.com/spotify/basic-pitch-ts) (`@spotify/basic-pitch` 1.0.1) | Apache-2.0 | **Polyphonic** audio → notes (handles chords), TF.js model in browser. Not real-time: run on a recorded clip. | `npm i @spotify/basic-pitch` | Stretch: "record 4 bars, then grade them", including chords. Repo last updated 2023. |
| [marl/crepe](https://github.com/marl/crepe) / ml5 | MIT | Very accurate monophonic (neural). **ml5 v1 ([ml5-next-gen](https://github.com/ml5js/ml5-next-gen)) no longer ships pitch detection**, only the legacy 0.x library does. | Legacy ml5 0.12 CDN only | Skip. pitchy is enough and lighter. |
| [qiuxiang/aubiojs](https://github.com/qiuxiang/aubiojs) | MIT wrapper (aubio itself is **GPL-3.0**) | Fast WASM YIN pitch + onset/tempo | `npm i aubiojs` | Skip because of GPL core; onset detection is the only extra. |
| [MTG/essentia.js](https://github.com/MTG/essentia.js) | AGPL-3.0 | Many MIR algorithms (pitch, key, chords), WASM, 10 MB | `npm i essentia.js` | Skip (AGPL + size). |

Mic note: VoiceOS also uses the mic. Browsers allow several `getUserMedia` consumers; verify early that VoiceOS only captures while its hotkey is held.

---

## 5. Song sources ("play any song")

| Source | License / legality | API | Verdict |
|---|---|---|---|
| [TheSession.org](https://thesession.org) | Mostly traditional (public domain) folk tunes, community transcriptions; free public JSON API | Search: `https://thesession.org/tunes/search?q=drowsy+maggie&format=json` → tune: `https://thesession.org/tunes/27?format=json` → `settings[0].abc` + `settings[0].key` + `type` (verified) | **Use this.** Body comes without header: prepend `X:1`, `T:{name}`, `M:` (reel 4/4, jig 6/8, waltz 3/4…), `L:1/8`, `K:{key}`, then abcjs plays it. Thousands of tunes. |
| [Mutopia Project](https://www.mutopiaproject.org) | Public domain or Creative Commons (CC-BY / CC-BY-SA) per piece; free | No JSON API; search page `cgibin/make-table.cgi?searchingfor=…` (200); each piece links `.mid`, `.pdf`, LilyPond | Good for classical MIDI (download a few ahead of time and bundle). |
| [IMSLP](https://imslp.org) | Mostly public-domain scores (PDF), copyright depends on country | MediaWiki API `https://imslp.org/api.php?action=query&list=search&srsearch=…&format=json` (200) | PDFs only; needs OMR. Not useful for playback. |
| [BitMIDI](https://bitmidi.com) | User-uploaded MIDI, **copyright unclear** (many pop/game songs) | `https://bitmidi.com/api/midi/search?q=mario` (verified JSON) | Tempting for "play any song", but don't rely on it in a public demo. |
| Gemini | Generates ABC from memory | n/a | OK for public-domain/traditional melodies ("Twinkle Twinkle", "Ode to Joy"). Avoid copyrighted songs on stage. |

---

## 6. Extras that help the demo

| Source | License | Use |
|---|---|---|
| [Wikimedia Commons API](https://commons.wikimedia.org/w/api.php) | Per-image CC / public domain (shown in API metadata) | `action=query&list=search&srsearch=ukulele&srnamespace=6&format=json` (verified, 22k ukulele hits). Real instrument photos for the "you scanned a ukulele" card; show attribution. |
| [Tone.js](https://github.com/Tonejs/Tone.js) (`tone` 15.1) | MIT | `Tone.Transport` + `Tone.Loop` = metronome / count-in / tempo slow-down. smplr also has its own sequencer, so Tone is optional. |
| [@modelcontextprotocol/sdk](https://www.npmjs.com/package/@modelcontextprotocol/sdk) (1.32.2) | MIT | The VoiceOS MCP server. |

---

## Recommended stack

| Need | Use |
|---|---|
| Instrument sound engine | **`smplr`** (`Soundfont` for any GM instrument, `SplendidGrandPiano` for piano, `DrumMachine` for drums) |
| Ukulele sound | **NeoSoundFonts/SimonePiervergili-Ukulele** (CC0) via jsDelivr → smplr `Sampler` |
| Exotic instruments | smplr `Soundfont` (sitar, kalimba, koto, banjo, steel_drums, shamisen…), MusyngKite kit |
| Guitar + ukulele fingerings | **`@tombatossals/chords-db`** |
| Piano chords, scales, theory | **`tonal`** |
| Sheet display + playback + note highlight | **`abcjs`** (ABC); **`opensheetmusicdisplay`** only if MusicXML upload is needed |
| MIDI file upload | **`@tonejs/midi`** |
| Photo/PDF of sheet music | **Gemini vision → ABC** (validate by rendering in abcjs); skip local OMR |
| Practice-mode pitch detection | **`pitchy`** (real-time, single notes); `@spotify/basic-pitch` as a stretch for chords |
| "Play any song" | **TheSession.org API** (folk, public domain) + a few bundled **Mutopia** MIDIs |
| Metronome / tempo | smplr sequencer or `Tone.Transport` |
| Instrument photos | Wikimedia Commons API |
| VoiceOS bridge | `@modelcontextprotocol/sdk` |

**Attribution to put in the app footer:** FluidR3_GM (CC-BY 3.0), MusyngKite (CC-BY-SA 3.0), and Wikimedia image credits.
