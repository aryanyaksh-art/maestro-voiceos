import { Mic, Wind } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Note } from "tonal";
import type { InstrumentDef } from "../../shared/instruments.ts";
import type { Highlight } from "../../shared/protocol.ts";
import type { AudioEngine } from "@/audio";
import { useBreath } from "@/hooks/useBreath";
import { WindSynth } from "@/windSynth";
import { cn } from "@/lib/utils";
import { WindIllustration } from "./instruments/Illustrations.tsx";
import { Keyboard } from "./Keyboard.tsx";

interface Props {
  inst: InstrumentDef;
  engine: AudioEngine;
  highlight?: Highlight;
  onPlay: (note: string, velocity?: number) => void;
}

const btn = "inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors duration-150";

/** Blow into the mic to sound the instrument; the keys choose the note, how hard you blow sets the volume and brightness. */
export function WindPlayer({ inst, engine, highlight, onPlay }: Props) {
  const synth = useRef<WindSynth>(undefined);
  const [note, setNote] = useState("A4");
  const [holding, setHolding] = useState(false);
  const hold = useRef(0);
  const mic = useRef(0);

  const apply = () => synth.current?.setBreath(Math.max(hold.current, mic.current));
  const breath = useBreath(engine.ctx, (l) => {
    mic.current = l;
    apply();
  });

  useEffect(() => {
    synth.current = new WindSynth(engine.ctx, inst.windShape ?? "flute");
    synth.current.setNote(note);
    return () => synth.current?.dispose();
  }, [inst.id]);

  const setHold = (v: number) => {
    hold.current = v;
    setHolding(v > 0);
    apply();
  };

  // Holding the space bar blows too, for computers without a good microphone.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        void engine.unlock();
        setHold(0.7);
      }
    };
    const up = (e: KeyboardEvent) => e.code === "Space" && setHold(0);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const choose = (n: string) => {
    setNote(n);
    synth.current?.setNote(n);
    if (!breath.on && !holding) onPlay(n); // not blowing yet: tapping a key just previews the sound
  };

  const level = Math.max(breath.level, holding ? 0.7 : 0);
  return (
    <>
      <WindIllustration shape={inst.windShape ?? "flute"} />

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => (breath.on ? breath.stop() : void breath.start())}
          aria-pressed={breath.on}
          className={cn(btn, breath.on ? "border-brand bg-brand text-primary-foreground" : "border-border bg-card/70 hover:border-brand")}
        >
          <Mic className="size-4" aria-hidden /> {breath.on ? "Blowing…" : "Blow into mic"}
        </button>
        <button
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            void engine.unlock();
            setHold(0.7);
          }}
          onPointerUp={() => setHold(0)}
          onPointerCancel={() => setHold(0)}
          className={cn(btn, "touch-none select-none", holding ? "border-brand bg-brand text-primary-foreground" : "border-border bg-card/70")}
        >
          <Wind className="size-4" aria-hidden /> Hold to blow
        </button>
        <div className="flex w-40 items-center gap-2" aria-label="Breath strength">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/10">
            <div className="h-full rounded-full bg-brand transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
          </div>
        </div>
        <span className="min-w-10 font-display text-xl text-brand" aria-live="polite">{Note.pitchClass(note)}</span>
      </div>
      {breath.error && <p className="mt-2 text-center text-sm text-destructive">{breath.error}</p>}

      <div className="mt-4">
        <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={choose} variant="compact" />
      </div>
    </>
  );
}
