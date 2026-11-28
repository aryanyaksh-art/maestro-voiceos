import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import { Note } from "tonal";
import type { Highlight } from "../../shared/protocol.ts";

const BLACK = new Set([1, 3, 6, 8, 10]);
/** Computer keys, starting at C of the instrument's base octave. */
const KEYMAP = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k", "o", "l", "p", ";"];

interface Props {
  baseOctave: number;
  highlight?: Highlight;
  onPlay: (note: string) => void;
  /** piano (default), a short strip for picking notes, or the bars of a xylophone-type instrument. */
  variant?: "piano" | "compact" | "bars";
  tone?: "wood" | "metal";
}

export function Keyboard({ baseOctave, highlight, onPlay, variant = "piano", tone = "wood" }: Props) {
  const low = Note.midi(`C${baseOctave - 1}`)!;
  const high = Note.midi(`B${baseOctave + 1}`)!;
  const keyStart = Note.midi(`C${baseOctave}`)!;
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const badges = root.current?.querySelectorAll(".finger");
    if (!badges?.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const anim = animate(badges, { scale: [0.3, 1], opacity: [0, 1], duration: 240, delay: stagger(50), ease: "outBack" });
    return () => void anim.pause();
  }, [highlight]);

  const fingers = new Map<number, number | undefined>();
  if (highlight?.kind === "keys") for (const k of highlight.keys) fingers.set(Note.midi(k.note)!, k.finger);

  const press = (midi: number) => {
    onPlay(Note.fromMidiSharps(midi));
    setPressed((s) => new Set(s).add(midi));
    setTimeout(() => setPressed((s) => {
      const n = new Set(s);
      n.delete(midi);
      return n;
    }), 180);
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      const i = KEYMAP.indexOf(e.key.toLowerCase());
      if (i >= 0) press(keyStart + i);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  });

  const whites: number[] = [];
  for (let m = low; m <= high; m++) if (!BLACK.has(m % 12)) whites.push(m);
  const whiteWidth = 100 / whites.length;

  const keyClass = (m: number, base: string) =>
    `${base}${fingers.has(m) ? " lit" : ""}${pressed.has(m) ? " pressed" : ""}`;

  const badge = (m: number) =>
    fingers.has(m) ? <span className="finger">{fingers.get(m) ?? "●"}</span> : null;

  const hint = (m: number) => {
    const i = m - keyStart;
    return i >= 0 && i < KEYMAP.length ? <span className="kbd">{KEYMAP[i].toUpperCase()}</span> : null;
  };

  return (
    <div ref={root} className={`keyboard ${variant}${variant === "bars" ? ` ${tone}` : ""}`} role="group" aria-label={variant === "bars" ? "Bars" : "Notes"}>
      {whites.map((m, i) => (
        <button key={m} className={keyClass(m, "key white")} style={variant === "bars" ? { height: `${100 - (i / Math.max(1, whites.length - 1)) * 38}%` } : undefined} onPointerDown={() => press(m)} aria-label={Note.fromMidiSharps(m)}>
          {badge(m)}
          {hint(m)}
          <span className="label">{m % 12 === 0 || fingers.has(m) ? Note.pitchClass(Note.fromMidiSharps(m)) : ""}</span>
        </button>
      ))}
      {whites.map((m, i) =>
        BLACK.has((m + 1) % 12) && m + 1 <= high ? (
          <button
            key={m + 1}
            className={keyClass(m + 1, "key black")}
            style={{ left: `calc(${(i + 1) * whiteWidth}% - ${whiteWidth * 0.3}%)`, width: `${whiteWidth * 0.6}%`, ...(variant === "bars" ? { height: `${60 - (i / Math.max(1, whites.length - 1)) * 22}%` } : {}) }}
            onPointerDown={() => press(m + 1)}
            aria-label={Note.fromMidiSharps(m + 1)}
          >
            {badge(m + 1)}
            {hint(m + 1)}
          </button>
        ) : null,
      )}
    </div>
  );
}
