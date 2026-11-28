import { PitchDetector } from "pitchy";
import { useCallback, useEffect, useRef, useState } from "react";
import { Note } from "tonal";
import type { Highlight, PracticeMistake, PracticePlan, PracticeReport } from "../../shared/protocol.ts";
import type { AudioEngine } from "../audio.ts";
import { sendToServer } from "../bridge.ts";

export type PracticeStatus = "idle" | "starting" | "listening" | "done" | "error";

export interface TracePoint {
  index: number;
  expected: number;
  /** The note you played, folded to the octave nearest the expected one. */
  played?: number;
  ok: boolean;
}

const MIN_LEVEL = 0.012;
const MIN_CLARITY = 0.9;
const HOLD_MS = 90;
const GAP_MS = 140;
/** Within this many cents counts as in tune. */
const TUNE_TOLERANCE = 28;
/** Tries before moving on, and before playing the right note for the student. */
const MAX_ATTEMPTS = 4;
const HINT_AFTER = 2;

const pc = (midi: number) => ((midi % 12) + 12) % 12;

export function usePractice(engine: AudioEngine, plan: PracticePlan | undefined) {
  const [status, setStatus] = useState<PracticeStatus>("idle");
  const [error, setError] = useState<string>();
  const [index, setIndex] = useState(0);
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState<{ name: string; cents: number }>();
  const [feedback, setFeedback] = useState("");
  const [trace, setTrace] = useState<TracePoint[]>([]);
  const [report, setReport] = useState<PracticeReport>();

  const run = useRef<{ stop: () => void }>(undefined);
  const planRef = useRef(plan);
  planRef.current = plan;

  const stop = useCallback(() => {
    run.current?.stop();
    run.current = undefined;
    setStatus((s) => (s === "listening" || s === "starting" ? "idle" : s));
    setLevel(0);
    setHeard(undefined);
  }, []);

  const start = useCallback(async () => {
    const p = planRef.current;
    if (!p) return;
    stop();
    setError(undefined);
    setStatus("starting");
    setIndex(0);
    setTrace([]);
    setReport(undefined);
    setFeedback("Play the highlighted note.");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      setError("I can't hear you: microphone access was blocked. Allow the microphone for this page and try again.");
      setStatus("error");
      return;
    }

    const ctx = engine.ctx;
    await ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    attach(analyser, () => stream.getTracks().forEach((t) => t.stop()), p);
  }, [engine, stop]);

  /** Listens on any analyser node. Also used by the test hook below. */
  const attach = (analyser: AnalyserNode, cleanup: () => void, p: PracticePlan) => {
    const ctx = engine.ctx;
    const detector = PitchDetector.forFloat32Array(analyser.fftSize);
    const buf = new Float32Array(detector.inputLength);

    let idx = 0;
    const attempts: number[] = p.steps.map(() => 0);
    const results: { ok: boolean; cents?: number; missed?: boolean }[] = [];
    const mistakes = new Map<string, PracticeMistake>();
    const tuning: PracticeReport["tuning"] = [];
    const points: TracePoint[] = [];
    let current: { midi: number; since: number; fired: boolean } | undefined;
    let silentSince = 0;
    let mutedUntil = 0;
    let raf = 0;
    let lastUi = 0;
    let finished = false;

    const expectedMidis = (i: number) => p.steps[i].notes.map((n) => Note.midi(n)!);

    const buildReport = (done: boolean): PracticeReport => ({
      planId: p.id,
      title: p.title,
      total: p.steps.length,
      correct: results.filter((r) => r.ok).length,
      missed: results.filter((r) => r.missed).length,
      finished: done,
      mistakes: [...mistakes.values()],
      tuning,
    });

    const publish = (done: boolean) => {
      const r = buildReport(done);
      setReport(r);
      sendToServer({ type: "practiceReport", report: r });
    };

    const advance = () => {
      idx++;
      setIndex(idx);
      if (idx >= p.steps.length) {
        finished = true;
        setStatus("done");
        publish(true);
        const r = buildReport(true);
        setFeedback(`Finished: ${r.correct} of ${r.total} notes right.`);
        end();
      }
    };

    const judge = (midi: number) => {
      const nearest = Math.round(midi);
      const cents = (midi - nearest) * 100;
      const playedName = Note.fromMidiSharps(nearest);
      const exp = expectedMidis(idx);
      const step = p.steps[idx];
      const match = exp.find((e) => pc(e) === pc(nearest));
      setHeard({ name: Note.pitchClass(playedName), cents: Math.round(cents) });

      if (match !== undefined) {
        const folded = match + (((nearest - match + 6) % 12) + 12) % 12 - 6;
        points.push({ index: idx, expected: match, played: folded, ok: true });
        setTrace([...points]);
        results[idx] = { ok: true, cents };
        const name = Note.pitchClass(Note.fromMidiSharps(match));
        if (Math.abs(cents) > TUNE_TOLERANCE) {
          tuning.push({ bar: step.bar ?? 0, note: name, cents: Math.round(cents) });
          setFeedback(`${name}: right note, but a little ${cents > 0 ? "sharp" : "flat"}.`);
        } else setFeedback(`${name}: yes!`);
        advance();
        publish(finished);
        return;
      }

      attempts[idx]++;
      const expectedName = Note.pitchClass(Note.fromMidiSharps(exp[0]));
      const playedPc = Note.pitchClass(playedName);
      const key = `${step.bar}:${expectedName}:${playedPc}`;
      const m = mistakes.get(key) ?? { bar: step.bar ?? 0, expected: expectedName, played: playedPc, count: 0 };
      m.count++;
      mistakes.set(key, m);
      const folded = exp[0] + (((nearest - exp[0] + 6) % 12) + 12) % 12 - 6;
      points.push({ index: idx, expected: exp[0], played: folded, ok: false });
      setTrace([...points]);

      if (attempts[idx] >= MAX_ATTEMPTS) {
        results[idx] = { ok: false, missed: true };
        setFeedback(`Let's move on. That was ${expectedName}.`);
        advance();
      } else if (attempts[idx] >= HINT_AFTER) {
        engine.play(Note.fromMidiSharps(exp[0]), 0, 1.1);
        mutedUntil = performance.now() + 1500;
        current = undefined;
        setFeedback(`You played ${playedPc}. Listen: this is ${expectedName}. Match the highlighted spot.`);
      } else {
        setFeedback(`You played ${playedPc}, but this note is ${expectedName}.`);
      }
      publish(finished);
    };

    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      const [freq, clarity] = detector.findPitch(buf, ctx.sampleRate);
      const now = performance.now();

      if (now - lastUi > 60) {
        lastUi = now;
        setLevel(Math.min(1, rms * 8));
      }

      const voiced = now > mutedUntil && rms > MIN_LEVEL && clarity > MIN_CLARITY && freq > 60 && freq < 2100;
      if (voiced) {
        silentSince = 0;
        const midi = 69 + 12 * Math.log2(freq / 440);
        if (current && Math.abs(midi - current.midi) < 0.8) current.midi = 0.7 * current.midi + 0.3 * midi;
        else current = { midi, since: now, fired: false };
        if (!current.fired && now - current.since >= HOLD_MS) {
          current.fired = true;
          judge(current.midi);
        }
      } else {
        silentSince ||= now;
        if (now - silentSince > GAP_MS) current = undefined;
      }
      if (!finished) raf = requestAnimationFrame(loop);
    };

    const end = () => {
      cancelAnimationFrame(raf);
      cleanup();
    };

    setStatus("listening");
    raf = requestAnimationFrame(loop);
    run.current = {
      stop: () => {
        if (!finished) publish(false);
        end();
      },
    };
  };

  useEffect(() => () => run.current?.stop(), []);

  // Test hook: feed a synthetic instrument instead of the microphone.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__practiceSim = (onReady: (osc: OscillatorNode, ctx: AudioContext) => void) => {
      const p = planRef.current;
      if (!p) return;
      const ctx = engine.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      osc.connect(gain).connect(analyser);
      osc.start();
      setError(undefined);
      setIndex(0);
      setTrace([]);
      setReport(undefined);
      attach(analyser, () => osc.stop(), p);
      (window as unknown as Record<string, unknown>).__sim = {
        play: (midi: number, ms = 220) => {
          osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
          gain.gain.value = 0.4;
          setTimeout(() => (gain.gain.value = 0), ms);
        },
      };
      onReady(osc, ctx);
    };
  });

  const current: { highlight?: Highlight; cursor?: number; bar?: number; note?: string } =
    plan && status !== "idle" && index < plan.steps.length
      ? { highlight: plan.steps[index].highlight, cursor: plan.steps[index].sheetChar, bar: plan.steps[index].bar, note: plan.steps[index].notes[0] }
      : {};

  return { status, error, index, level, heard, feedback, trace, report, start, stop, current, total: plan?.steps.length ?? 0 };
}
