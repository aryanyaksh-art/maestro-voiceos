import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Note } from "tonal";
import { getInstrument } from "../shared/instruments.ts";
import type { ActivityEntry, PracticePlan, SheetInfo } from "../shared/protocol.ts";
import { AudioEngine } from "./audio.ts";
import { callTool, useBridge, type BridgeEvent } from "./bridge.ts";
import { Fretboard } from "./components/Fretboard.tsx";
import { InstrumentPicker } from "./components/InstrumentPicker.tsx";
import { Keyboard } from "./components/Keyboard.tsx";
import { PlayerBar } from "./components/PlayerBar.tsx";
import { PracticePanel } from "./components/PracticePanel.tsx";
import { ScanDialog } from "./components/ScanDialog.tsx";
import { SheetPanel } from "./components/SheetPanel.tsx";
import { VoiceButton } from "./components/VoiceButton.tsx";
import LightRays from "@/components/LightRays";
import SpotlightCard from "@/components/SpotlightCard";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { TextEffect } from "@/components/ui/text-effect";
import { usePerformer } from "@/hooks/usePerformer";
import { usePractice } from "@/hooks/usePractice";
import { cn } from "@/lib/utils";

const QUICK_CHORDS = ["C", "G", "Am", "F", "D", "Em"];
const MODES = [
  { id: "play", label: "Play" },
  { id: "sheet", label: "Sheet music" },
  { id: "practice", label: "Practice" },
];
const TRY_SAYING = [
  "“I want to play the violin”",
  "“How do I play a G chord?”",
  "“Teach me the C major scale, slowly”",
  "“Find Drowsy Maggie and play it”",
  "“Explain bar 3 to me”",
  "“Let me practice bars 1 to 4”",
  "“How did I do?”",
  "“Scan my instrument”",
];

const chip = "inline-flex min-h-11 items-center rounded-full border border-border bg-card/70 px-5 text-sm transition-colors duration-150 hover:border-gold";

export function App() {
  const audio = useRef<AudioEngine>(null);
  audio.current ??= new AudioEngine();
  const performer = usePerformer(audio.current);

  const [instrumentId, setInstrumentId] = useState("piano");
  const [chosen, setChosen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [card, setCard] = useState({ title: "Ready", caption: "Try a chord below, or ask VoiceOS." });
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [notice, setNotice] = useState<string>();
  const [mode, setMode] = useState("play");
  const [sheet, setSheet] = useState<SheetInfo>();
  const [tempo, setTempo] = useState(100);
  const [plan, setPlan] = useState<PracticePlan>();
  const [scan, setScan] = useState({ open: false, auto: false });
  const practice = usePractice(audio.current, plan);
  const practicing = practice.status === "listening" || practice.status === "starting";

  const inst = getInstrument(instrumentId);
  const connectedAt = useRef(0);
  /** The server describes its current state right after connecting; that isn't the user choosing something. */
  const isInitialSync = () => performance.now() - connectedAt.current < 600;

  useEffect(() => {
    setLoading(true);
    performer.setHighlight(undefined);
    audio.current!.load(inst).then(() => setLoading(false));
  }, [inst.id]);

  useEffect(() => {
    if (sheet) setTempo(sheet.qpm);
  }, [sheet?.id]);

  useEffect(() => {
    if (plan) practice.start();
  }, [plan?.id]);

  const onMessage = (msg: BridgeEvent) => {
    if (msg.type === "reset") {
      connectedAt.current = performance.now();
      setActivity([]);
    } else if (msg.type === "instrument") {
      setInstrumentId(msg.id);
      if (!isInitialSync()) setChosen(true);
    } else if (msg.type === "sheet") {
      setSheet(msg.sheet);
      setNotice(undefined);
      if (!isInitialSync()) {
        setMode("sheet");
        setChosen(true);
      }
    } else if (msg.type === "scan") setScan({ open: true, auto: true });
    else if (msg.type === "practice") {
      performer.stop();
      setPlan(msg.plan);
      setMode("practice");
      setChosen(true);
    } else if (msg.type === "practiceStop") practice.stop();
    else if (msg.type === "perform") {
      setChosen(true);
      setCard({ title: msg.performance.title, caption: msg.performance.caption });
      if (msg.performance.sheetId !== undefined) setMode("sheet");
      performer.run(msg.performance);
    } else if (msg.type === "stop") performer.stop();
    else if (msg.type === "activity") setActivity((a) => [msg.entry, ...a].slice(0, 30));
  };
  const connected = useBridge(onMessage);

  const pick = async (name: string) => {
    const r = await callTool("pick_instrument", { instrument: name });
    const ok = r.text.startsWith("Loaded");
    setNotice(ok ? undefined : r.text);
    if (ok) {
      setChosen(true);
      setMode("play");
      setCard({ title: "Ready", caption: "Try a chord below, or ask VoiceOS." });
    }
  };

  const playNote = (note: string) => audio.current!.play(note, 0, 1.2);

  const shown =
    practicing && practice.current.note
      ? { title: `Play ${Note.pitchClass(practice.current.note)}`, caption: practice.feedback }
      : practice.status === "done"
        ? { title: `${practice.report?.correct ?? 0} of ${practice.total}`, caption: practice.feedback }
        : card;
  const highlight = practicing && practice.current.highlight ? practice.current.highlight : performer.highlight;
  const cursor = practicing ? practice.current.cursor : performer.cursor;

  return (
    <div className="relative min-h-screen overflow-x-clip pb-44">
      <div className="fixed inset-0 -z-10 bg-background" aria-hidden>
        <LightRays raysOrigin="top-center" raysColor="#d4af6a" rayLength={1.5} lightSpread={0.8} intensity={0.8} raysSpeed={0.5} followMouse mouseInfluence={0.06} />
        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_calc(12.5%-1px),rgba(255,255,255,0.035)_calc(12.5%-1px),rgba(255,255,255,0.035)_12.5%)]" />
        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-background to-transparent" />
      </div>

      {!unlocked && (
        <button
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background/95"
          onClick={async () => {
            await audio.current!.unlock();
            setUnlocked(true);
          }}
        >
          <span className="gold-text font-display text-6xl tracking-[0.3em] md:text-7xl">MAESTRO</span>
          <span className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Tap anywhere to turn on sound</span>
        </button>
      )}

      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <button onClick={() => setChosen(false)} className="font-display text-sm tracking-[0.45em] text-gold-light" aria-label="Maestro home">
          MAESTRO
        </button>
        <VoiceButton connected={connected} activity={activity} examples={TRY_SAYING} />
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6">
        {!chosen ? (
          <InstrumentPicker onPick={pick} onScan={() => setScan({ open: true, auto: false })} notice={notice} />
        ) : (
          <>
            <div className="flex items-center justify-between">
              <button onClick={() => setChosen(false)} className="inline-flex min-h-11 items-center gap-1 rounded-full pr-4 text-sm text-muted-foreground transition-colors hover:text-gold-light">
                <ChevronLeft className="size-4" aria-hidden /> Change instrument
              </button>
              <span className={cn("text-sm", loading ? "animate-pulse text-gold" : "text-muted-foreground")}>{loading ? `Loading ${inst.name}…` : inst.name}</span>
            </div>

            <section className="flex min-h-[200px] flex-col items-center text-center">
              <TextEffect key={shown.title} per="word" preset="fade-in-blur" as="h1" speedSegment={0.6} className="max-w-4xl text-balance font-display text-5xl leading-[1.05] tracking-wide md:text-7xl" segmentWrapperClassName="gold-text mx-[0.12em] inline-block">
                {shown.title}
              </TextEffect>
              <p className="mt-5 min-h-[3.5rem] max-w-2xl text-base leading-relaxed text-foreground/80">{shown.caption}</p>
            </section>

            <SpotlightCard theme="dark" spotlightColor="rgba(212,175,106,0.16)" className="rounded-3xl border border-gold/15 bg-card/50 p-6 backdrop-blur-sm">
              {inst.layout === "fretboard" ? <Fretboard inst={inst} highlight={highlight} onPlay={playNote} /> : <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={playNote} />}
              <p className="mt-4 text-center text-xs text-muted-foreground">
                {inst.layout === "fretboard"
                  ? "Numbers are fingers: 1 index · 2 middle · 3 ring · 4 pinky. ○ open string, × don't play. Tap the fretboard to play."
                  : inst.id === "piano"
                    ? "Numbers are fingers: 1 thumb · 2 index · 3 middle · 4 ring · 5 pinky. Click keys or type A W S E D…"
                    : "Click keys or type A W S E D…"}
              </p>
            </SpotlightCard>

            <div className="flex justify-center">
              <div className="flex items-center rounded-full border border-border bg-card/60 p-1 backdrop-blur">
                <AnimatedBackground defaultValue={mode} onValueChange={(id) => id && setMode(id)} className="rounded-full bg-gold" transition={{ type: "spring", bounce: 0.15, duration: 0.3 }}>
                  {MODES.map((m) => (
                    <button key={m.id} data-id={m.id} className={cn("min-h-11 items-center px-6 text-sm font-semibold transition-colors", mode === m.id ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                      {m.label}
                    </button>
                  ))}
                </AnimatedBackground>
              </div>
            </div>

            <section className="min-h-[200px]">
              {mode === "play" && (
                <div className="flex flex-wrap justify-center gap-3">
                  {QUICK_CHORDS.map((c) => (
                    <button key={c} className={cn(chip, "font-display text-lg tracking-wide")} onClick={() => callTool("show_chord", { chord: c })}>
                      {c}
                    </button>
                  ))}
                  <button className={chip} onClick={() => callTool("show_scale", { root: "C", type: "major" })}>C major scale</button>
                  <button className={chip} onClick={() => callTool("stop")}>Stop</button>
                </div>
              )}
              {mode === "sheet" && <SheetPanel sheet={sheet} cursor={cursor} tempo={tempo} onTempo={setTempo} onPlay={() => callTool("play_sheet", { bpm: tempo })} notice={notice} setNotice={setNotice} />}
              {mode === "practice" && <PracticePanel sheet={sheet} practice={practice} hasPlan={!!plan} cursor={cursor} onBegin={(from_bar, to_bar) => callTool("start_practice", { from_bar, to_bar })} />}
            </section>
          </>
        )}

        <footer className="pb-6 text-center text-[11px] text-muted-foreground">
          Sounds: Splendid Grand Piano, FluidR3_GM (CC-BY 3.0) and MusyngKite (CC-BY-SA 3.0) soundfonts via smplr. Ukulele recordings by Simone Piervergili (CC0). Chord shapes from chords-db (MIT).
        </footer>
      </main>

      <ScanDialog open={scan.open} auto={scan.auto} onClose={() => setScan({ open: false, auto: false })} />

      {chosen && <PlayerBar performance={performer.current} instrumentName={inst.name} playing={performer.playing} progress={performer.progress} onToggle={() => (performer.playing ? callTool("stop") : performer.current && performer.run(performer.current))} />}
    </div>
  );
}
