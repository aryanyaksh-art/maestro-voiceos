import { useCallback, useEffect, useRef, useState } from "react";
import type { Highlight, Performance } from "../../shared/protocol.ts";
import type { AudioEngine } from "../audio.ts";

/** Plays a Performance: sound, highlight on the instrument, cursor on the sheet, and progress for the player bar. */
export function usePerformer(engine: AudioEngine) {
  const [highlight, setHighlight] = useState<Highlight>();
  const [cursor, setCursor] = useState<number>();
  const [current, setCurrent] = useState<Performance>();
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const raf = useRef(0);

  const halt = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    cancelAnimationFrame(raf.current);
  }, []);

  const stop = useCallback(() => {
    halt();
    engine.stopAll();
    setPlaying(false);
  }, [engine, halt]);

  const run = useCallback(
    async (p: Performance) => {
      halt();
      engine.stopAll();
      setCurrent(p);
      setProgress(0);
      setCursor(undefined);
      await engine.whenReady();

      const end = Math.max(0.1, ...p.steps.map((s) => s.at + s.duration));
      const startedAt = performance.now() + 50;
      setPlaying(true);

      for (const step of p.steps) {
        step.notes.forEach((n, i) => engine.play(n, 0.05 + step.at + i * (step.strum ?? 0), step.duration));
        timers.current.push(
          setTimeout(() => {
            setHighlight(step.highlight);
            setCursor(step.sheetChar);
          }, step.at * 1000),
        );
      }
      timers.current.push(
        setTimeout(() => {
          if (p.restHighlight) setHighlight(p.restHighlight);
          setCursor(undefined);
          setProgress(1);
          setPlaying(false);
        }, end * 1000 + 50),
      );

      const tick = () => {
        setProgress(Math.min(1, Math.max(0, (performance.now() - startedAt) / (end * 1000))));
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    },
    [engine, halt],
  );

  useEffect(() => halt, [halt]);

  return { highlight, setHighlight, cursor, current, playing, progress, run, stop };
}
