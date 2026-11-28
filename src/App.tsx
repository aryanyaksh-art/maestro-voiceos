import { useEffect, useRef, useState } from "react";
import { ALL_INSTRUMENT_NAMES, FEATURED, getInstrument } from "../shared/instruments.ts";
import type { ActivityEntry, Highlight, Performance } from "../shared/protocol.ts";
import { AudioEngine } from "./audio.ts";
import { callTool, useBridge, type BridgeEvent } from "./bridge.ts";
import { Fretboard } from "./components/Fretboard.tsx";
import { Keyboard } from "./components/Keyboard.tsx";

const QUICK_CHORDS = ["C", "G", "Am", "F", "D", "Em"];
const TRY_SAYING = [
  "“I want to play the ukulele”",
  "“How do I play a G chord?”",
  "“Teach me the C major scale, slowly”",
  "“Play C, E, G together”",
  "“Switch to a violin”",
];

export function App() {
  const audio = useRef<AudioEngine>(null);
  audio.current ??= new AudioEngine();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [instrumentId, setInstrumentId] = useState("piano");
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [highlight, setHighlight] = useState<Highlight>();
  const [card, setCard] = useState({ title: "Say hi to Maestro", caption: "Pick an instrument, or ask VoiceOS to show you a chord." });
  const [last, setLast] = useState<Performance>();
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [other, setOther] = useState("");
  const [notice, setNotice] = useState<string>();

  const inst = getInstrument(instrumentId);

  useEffect(() => {
    setLoading(true);
    setHighlight(undefined);
    audio.current!.load(inst).then(() => setLoading(false));
  }, [inst.id]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const run = async (p: Performance) => {
    clearTimers();
    setLast(p);
    setCard({ title: p.title, caption: p.caption });
    const engine = audio.current!;
    engine.stopAll();
    await engine.whenReady();
    for (const step of p.steps) {
      step.notes.forEach((n, i) => engine.play(n, 0.05 + step.at + i * (step.strum ?? 0), step.duration));
      timers.current.push(setTimeout(() => setHighlight(step.highlight), step.at * 1000));
    }
    const end = Math.max(...p.steps.map((s) => s.at + s.duration));
    if (p.restHighlight) timers.current.push(setTimeout(() => setHighlight(p.restHighlight), end * 1000));
  };

  const onMessage = (msg: BridgeEvent) => {
    if (msg.type === "reset") setActivity([]);
    else if (msg.type === "instrument") setInstrumentId(msg.id);
    else if (msg.type === "perform") run(msg.performance);
    else if (msg.type === "stop") {
      clearTimers();
      audio.current!.stopAll();
    } else if (msg.type === "activity") setActivity((a) => [msg.entry, ...a].slice(0, 30));
  };

  const connected = useBridge(onMessage);

  const unlock = async () => {
    await audio.current!.unlock();
    setUnlocked(true);
  };

  const pick = async (name: string) => {
    const r = await callTool("pick_instrument", { instrument: name });
    setNotice(r.text.startsWith("Loaded") ? undefined : r.text);
  };

  const playNote = (note: string) => audio.current!.play(note, 0, 1.2);

  return (
    <div className="app">
      {!unlocked && (
        <button className="unlock" onClick={unlock}>
          <span className="unlock-title">Maestro</span>
          <span className="unlock-sub">Tap anywhere to turn on sound</span>
        </button>
      )}

      <header className="top">
        <h1>Maestro</h1>
        <div className="pills">
          <span className={`pill ${connected ? "ok" : "bad"}`}>{connected ? "Voice bridge connected" : "Voice bridge offline"}</span>
          <span className={`pill ${loading ? "wait" : "ok"}`}>{loading ? `Loading ${inst.name}…` : `${inst.name} ready`}</span>
        </div>
      </header>

      <nav className="picker">
        {FEATURED.map((d) => (
          <button key={d.id} className={`chip${d.id === inst.id ? " active" : ""}`} onClick={() => pick(d.id)}>
            {d.name}
          </button>
        ))}
        <form
          className="other"
          onSubmit={(e) => {
            e.preventDefault();
            if (other.trim()) pick(other.trim());
            setOther("");
          }}
        >
          <input list="instruments" placeholder="Any instrument… (violin, sitar, kalimba)" value={other} onChange={(e) => setOther(e.target.value)} />
          <datalist id="instruments">
            {ALL_INSTRUMENT_NAMES.map((n) => <option key={n} value={n} />)}
          </datalist>
        </form>
        {!FEATURED.some((d) => d.id === inst.id) && <span className="chip active">{inst.name}</span>}
      </nav>
      {notice && <p className="notice" onClick={() => setNotice(undefined)}>{notice}</p>}

      <main className="stage">
        <section className="card">
          <div className="card-text">
            <h2>{card.title}</h2>
            <p>{card.caption}</p>
          </div>
          {last && (
            <button className="ghost" onClick={() => run(last)}>
              Play again
            </button>
          )}
        </section>

        <section className="instrument">
          {inst.layout === "fretboard" ? (
            <Fretboard inst={inst} highlight={highlight} onPlay={playNote} />
          ) : (
            <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={playNote} />
          )}
          <p className="legend">
            {inst.layout === "fretboard"
              ? "Numbers are fingers: 1 index · 2 middle · 3 ring · 4 pinky. ○ open string, × don't play. Tap the fretboard to play."
              : inst.id === "piano"
                ? "Numbers are fingers: 1 thumb · 2 index · 3 middle · 4 ring · 5 pinky. Click keys or use your keyboard (A W S E D…)."
                : "Click keys or use your keyboard (A W S E D…)."}
          </p>
        </section>

        <section className="quick">
          {QUICK_CHORDS.map((c) => (
            <button key={c} className="chip" onClick={() => callTool("show_chord", { chord: c })}>
              {c}
            </button>
          ))}
          <button className="chip" onClick={() => callTool("show_scale", { root: "C", type: "major" })}>
            C major scale
          </button>
          <button className="chip" onClick={() => callTool("stop")}>Stop</button>
        </section>
      </main>

      <aside className="side">
        <h3>Try saying</h3>
        <ul className="try">
          {TRY_SAYING.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <h3>Activity</h3>
        <ul className="activity">
          {activity.length === 0 && <li className="empty">Voice commands from VoiceOS show up here.</li>}
          {activity.map((a, i) => (
            <li key={`${activity.length - i}-${a.at}`}>
              <span className={`src ${a.source}`}>{a.source === "voice" ? "VoiceOS" : "Web"}</span>
              {a.text}
            </li>
          ))}
        </ul>
        <p className="credits">
          Sounds: Splendid Grand Piano, FluidR3_GM (CC-BY 3.0) and MusyngKite (CC-BY-SA 3.0) soundfonts via smplr.
        </p>
      </aside>
    </div>
  );
}
