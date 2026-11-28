import { useEffect, useMemo, useRef, useState } from "react";
import { Note } from "tonal";
import { ALL_INSTRUMENT_NAMES, FEATURED, getInstrument, resolveInstrument } from "../shared/instruments.ts";
import type { ActivityEntry, PracticePlan, SheetInfo } from "../shared/protocol.ts";
import { AudioEngine } from "./audio.ts";
import { callTool, useBridge, type BridgeEvent } from "./bridge.ts";
import { Fretboard } from "./components/Fretboard.tsx";
import { Keyboard } from "./components/Keyboard.tsx";
import { PlayerBar } from "./components/PlayerBar.tsx";
import { ScanDialog } from "./components/ScanDialog.tsx";
import { Camera } from "lucide-react";
import { PracticePanel } from "./components/PracticePanel.tsx";
import { SheetPanel } from "./components/SheetPanel.tsx";
import LightRays from "@/components/LightRays";
import SpotlightCard from "@/components/SpotlightCard";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { TextEffect } from "@/components/ui/text-effect";
import { usePerformer } from "@/hooks/usePerformer";
import { usePractice } from "@/hooks/usePractice";
import { cn } from "@/lib/utils";

const QUICK_CHORDS = ["C", "G", "Am", "F", "D", "Em"];
const TABS = [
  { id: "chords", label: "Chords" },
  { id: "sheet", label: "Sheet music" },
  { id: "practice", label: "Practice" },
  { id: "voice", label: "Voice" },
];
const TRY_SAYING = [
  "“I want to play the ukulele”",
  "“How do I play a G chord?”",
  "“Teach me the C major scale, slowly”",
  "“Find Drowsy Maggie and play it”",
  "“Explain bar 3 to me”",
  "“Let me practice bars 1 to 4”",
  "“How did I do? What did I get wrong?”",
  "“Switch to a sitar”",
];

const chip =
  "inline-flex min-h-11 items-center rounded-full border border-border bg-card/70 px-5 text-sm transition-colors duration-150 hover:border-gold";

export function App() {
  const audio = useRef<AudioEngine>(null);
  audio.current ??= new AudioEngine();
  const performer = usePerformer(audio.current);

  const [instrumentId, setInstrumentId] = useState("piano");
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [card, setCard] = useState({ title: "Maestro", caption: "Pick an instrument, then ask VoiceOS to show you a chord or play a song." });
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [other, setOther] = useState("");
  const [notice, setNotice] = useState<string>();
  const [tab, setTab] = useState("chords");
  const [sheet, setSheet] = useState<SheetInfo>();
  const [tempo, setTempo] = useState(100);
  const [plan, setPlan] = useState<PracticePlan>();
  const [scan, setScan] = useState<{ open: boolean; auto: boolean }>({ open: false, auto: false });
  const practice = usePractice(audio.current, plan);
  const practicing = practice.status === "listening" || practice.status === "starting";

  const inst = getInstrument(instrumentId);
  const chips = useMemo(() => (FEATURED.some((d) => d.id === inst.id) ? FEATURED : [...FEATURED, inst]), [inst]);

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
    if (msg.type === "reset") setActivity([]);
    else if (msg.type === "instrument") setInstrumentId(msg.id);
    else if (msg.type === "sheet") {
      setSheet(msg.sheet);
      setTab("sheet");
      setNotice(undefined);
    } else if (msg.type === "scan") setScan({ open: true, auto: true });
    else if (msg.type === "practice") {
      performer.stop();
      setPlan(msg.plan);
      setTab("practice");
    } else if (msg.type === "practiceStop") practice.stop();
    else if (msg.type === "perform") {
      setCard({ title: msg.performance.title, caption: msg.performance.caption });
      if (msg.performance.sheetId !== undefined) setTab("sheet");
      performer.run(msg.performance);
    } else if (msg.type === "stop") performer.stop();
    else if (msg.type === "activity") setActivity((a) => [msg.entry, ...a].slice(0, 30));
  };
  const connected = useBridge(onMessage);

  const pick = async (name: string) => {
    const r = await callTool("pick_instrument", { instrument: name });
    setNotice(r.text.startsWith("Loaded") ? undefined : r.text);
  };

  const shown = practicing && practice.current.note
    ? { title: `Play ${Note.pitchClass(practice.current.note)}`, caption: practice.feedback }
    : practice.status === "done"
      ? { title: `${practice.report?.correct ?? 0} of ${practice.total}`, caption: practice.feedback }
      : card;
  const highlight = practicing && practice.current.highlight ? practice.current.highlight : performer.highlight;
  const cursor = practicing ? practice.current.cursor : performer.cursor;

  const playNote = (note: string) => audio.current!.play(note, 0, 1.2);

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

      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
        <span className="font-display text-sm tracking-[0.45em] text-gold-light">MAESTRO</span>
        <nav aria-label="Sections">
          <div className="flex items-center rounded-full border border-border bg-card/60 p-1 backdrop-blur">
            <AnimatedBackground defaultValue={tab} onValueChange={(id) => id && setTab(id)} className="rounded-full bg-gold/20" transition={{ type: "spring", bounce: 0.15, duration: 0.3 }}>
              {TABS.map((t) => (
                <button key={t.id} data-id={t.id} className={cn("min-h-10 items-center px-5 text-[11px] uppercase tracking-[0.22em] transition-colors", tab === t.id ? "text-gold-light" : "text-muted-foreground hover:text-foreground")}>
                  {t.label}
                </button>
              ))}
            </AnimatedBackground>
          </div>
        </nav>
        <div className="flex gap-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5">
            <i className={cn("size-1.5 rounded-full", connected ? "bg-emerald-400" : "bg-destructive")} />
            {connected ? "VoiceOS bridge on" : "Bridge offline"}
          </span>
          <span className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5">
            <i className={cn("size-1.5 rounded-full", loading ? "animate-pulse bg-gold" : "bg-emerald-400")} />
            {loading ? `Loading ${inst.name}…` : `${inst.name} ready`}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6">
        <section className="flex min-h-[250px] flex-col items-center pt-6 text-center">
          <p className="text-[11px] uppercase tracking-[0.55em] text-muted-foreground">Now teaching</p>
          <TextEffect key={shown.title} per="word" preset="fade-in-blur" as="h1" speedSegment={0.6} className="mt-3 max-w-4xl text-balance font-display text-5xl leading-[1.05] tracking-wide md:text-7xl" segmentWrapperClassName="gold-text mx-[0.12em] inline-block">
            {shown.title}
          </TextEffect>
          <p className="mt-6 min-h-[4.5rem] max-w-2xl text-base leading-relaxed text-foreground/80">{shown.caption}</p>
        </section>

        <section className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex flex-wrap items-center rounded-full border border-border bg-card/60 p-1 backdrop-blur">
            <AnimatedBackground defaultValue={inst.id} onValueChange={(id) => id && id !== inst.id && pick(id)} className="rounded-full bg-gold" transition={{ type: "spring", bounce: 0.15, duration: 0.3 }}>
              {chips.map((d) => (
                <button key={d.id} data-id={d.id} className={cn("min-h-10 items-center px-5 text-sm transition-colors", d.id === inst.id ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {d.name}
                </button>
              ))}
            </AnimatedBackground>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (other.trim()) pick(other.trim());
              setOther("");
            }}
          >
            <input list="instruments" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Any instrument… violin, sitar, kalimba" className="h-11 w-72 rounded-full border border-border bg-card/60 px-5 text-sm outline-none backdrop-blur placeholder:text-muted-foreground focus:border-gold" />
            <datalist id="instruments">
              {ALL_INSTRUMENT_NAMES.map((n) => <option key={n} value={n} />)}
            </datalist>
          </form>
          <button onClick={() => setScan({ open: true, auto: false })} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/40 px-5 text-sm text-gold-light backdrop-blur transition-colors hover:bg-gold/10">
            <Camera className="size-4" aria-hidden /> Scan
          </button>
        </section>
        {notice && tab !== "sheet" && (
          <p className="cursor-pointer text-center text-sm text-destructive" onClick={() => setNotice(undefined)}>
            {notice}
          </p>
        )}

        <SpotlightCard theme="dark" spotlightColor="rgba(212,175,106,0.16)" className="rounded-3xl border border-gold/15 bg-card/50 p-6 backdrop-blur-sm">
          {inst.layout === "fretboard" ? (
            <Fretboard inst={inst} highlight={highlight} onPlay={playNote} />
          ) : (
            <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={playNote} />
          )}
          <p className="mt-4 text-center text-xs text-muted-foreground">
            {inst.layout === "fretboard"
              ? "Numbers are fingers: 1 index · 2 middle · 3 ring · 4 pinky. ○ open string, × don't play. Tap the fretboard to play."
              : inst.id === "piano"
                ? "Numbers are fingers: 1 thumb · 2 index · 3 middle · 4 ring · 5 pinky. Click keys or type A W S E D…"
                : "Click keys or type A W S E D…"}
          </p>
        </SpotlightCard>

        <section className="min-h-[220px]">
          {tab === "chords" && (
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

          {tab === "sheet" && (
            <SheetPanel
              sheet={sheet}
              cursor={cursor}
              tempo={tempo}
              onTempo={setTempo}
              onPlay={() => callTool("play_sheet", { bpm: tempo })}
              notice={notice}
              setNotice={setNotice}
            />
          )}

          {tab === "practice" && (
            <PracticePanel sheet={sheet} practice={practice} hasPlan={!!plan} cursor={cursor} onBegin={(from_bar, to_bar) => callTool("start_practice", { from_bar, to_bar })} />
          )}

          {tab === "voice" && (
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h3 className="mb-3 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Try saying</h3>
                <ul className="space-y-1">
                  {TRY_SAYING.map((t) => (
                    <li key={t} className="border-b border-border py-2 italic text-foreground/80">{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-3 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Activity</h3>
                <ul className="space-y-1">
                  {activity.length === 0 && <li className="py-2 text-muted-foreground">Voice commands from VoiceOS show up here.</li>}
                  {activity.map((a, i) => (
                    <li key={`${activity.length - i}-${a.at}`} className="flex items-center gap-3 border-b border-border py-2 text-sm">
                      <span className={cn("rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider", a.source === "voice" ? "bg-gold text-primary-foreground" : "bg-secondary text-muted-foreground")}>
                        {a.source === "voice" ? "VoiceOS" : "Web"}
                      </span>
                      {a.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        <footer className="pb-6 text-center text-[11px] text-muted-foreground">
          Sounds: Splendid Grand Piano, FluidR3_GM (CC-BY 3.0) and MusyngKite (CC-BY-SA 3.0) soundfonts via smplr. Ukulele recordings by Simone Piervergili (CC0). Chord shapes from chords-db (MIT).
        </footer>
      </main>

      <ScanDialog open={scan.open} auto={scan.auto} onClose={() => setScan({ open: false, auto: false })} />

      <PlayerBar
        performance={performer.current}
        instrumentName={inst.name}
        playing={performer.playing}
        progress={performer.progress}
        onToggle={() => (performer.playing ? callTool("stop") : performer.current && performer.run(performer.current))}
      />
    </div>
  );
}
