import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import type { InstrumentDef } from "../../shared/instruments.ts";
import type { Highlight } from "../../shared/protocol.ts";
import { fretNote } from "../../shared/fretboard.ts";

interface Props {
  inst: InstrumentDef;
  highlight?: Highlight;
  onPlay: (note: string, velocity?: number) => void;
}

const W = 1000;
const NUT = 110;
const END = 985;
const SPACING = 40;
const TOP = 34;
// Real fret spacing: each fret is 2^(-1/12) the width of the one before.
const SCALE = (END - NUT) / (1 - 2 ** (-12 / 12));
const fretX = (f: number) => NUT + SCALE * (1 - 2 ** (-f / 12));
const cellX = (f: number) => (f === 0 ? NUT - 26 : (fretX(f - 1) + fretX(f)) / 2);
const INLAYS = [3, 5, 7, 9];

export function Fretboard({ inst, highlight, onPlay }: Props) {
  const strings = inst.tuning!;
  const frets = inst.frets ?? 12;
  const H = TOP * 2 + SPACING * (strings.length - 1);
  const y = (s: number) => TOP + s * SPACING;
  const svg = useRef<SVGSVGElement>(null);

  // On a phone held upright the neck stands vertically, so the strings are wide enough to hit with a thumb.
  const [portrait, setPortrait] = useState(() => matchMedia("(max-width: 700px) and (orientation: portrait)").matches);
  useEffect(() => {
    const mq = matchMedia("(max-width: 700px) and (orientation: portrait)");
    const on = () => setPortrait(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const Hh = H + 18;
  const vis = portrait ? Math.min(frets, 7) : frets;
  const endX = portrait ? fretX(vis) + 16 : END;
  const spanX = portrait ? endX + 8 : W;
  const tr = (x: number, yy: number) => (portrait ? `rotate(-90 ${x} ${yy})` : undefined);

  // Fingers pop onto the strings one after another, low string first.
  useEffect(() => {
    const dots = svg.current?.querySelectorAll(".dot, .open-dot");
    if (!dots?.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const anim = animate(dots, { scale: [0.3, 1], opacity: [0, 1], duration: 240, delay: stagger(40), ease: "outBack" });
    return () => void anim.pause();
  }, [highlight]);

  const lit = highlight?.kind === "frets" ? highlight.positions : [];
  const muted = highlight?.kind === "frets" ? highlight.muted : [];

  // ---- Strumming: drag across strings to strum; press a string, pull it and let go to pluck it. ----
  const amp = useRef<number[]>([]); // current wobble height of each string
  const born = useRef<number[]>([]); // when it was plucked
  const pull = useRef<number[]>([]); // how far a finger is holding it
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const touches = useRef(new Map<number, { y: number; held: number | null }>());
  const raf = useRef(0);

  const shape = (s: number, bend: number) => {
    const ys = y(s);
    const x0 = NUT - 40;
    let d = `M${x0} ${ys}`;
    for (let i = 1; i <= 28; i++) {
      const u = i / 28;
      d += ` L${(x0 + (endX - x0) * u).toFixed(1)} ${(ys + bend * Math.sin(Math.PI * u)).toFixed(2)}`;
    }
    return d;
  };

  const frame = () => {
    const now = performance.now();
    let busy = false;
    for (let s = 0; s < strings.length; s++) {
      let bend = 0;
      if (pull.current[s]) {
        bend = pull.current[s];
        busy = true;
      } else if ((amp.current[s] ?? 0) > 0.15) {
        const t = (now - born.current[s]) / 1000;
        bend = amp.current[s] * Math.exp(-t * 3.2) * Math.cos(t * 2 * Math.PI * 16);
        if (Math.abs(amp.current[s] * Math.exp(-t * 3.2)) < 0.15) amp.current[s] = 0;
        busy = true;
      }
      paths.current[s]?.setAttribute("d", shape(s, bend));
    }
    raf.current = busy ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (!raf.current) raf.current = requestAnimationFrame(frame);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const fretAt = (x: number) => {
    if (x < NUT) return 0;
    for (let f = 1; f <= vis; f++) if (x < fretX(f)) return f;
    return vis;
  };

  /** Sounds one string, using the chord on screen if there is one, else the fret under the finger. */
  const pluck = (s: number, x: number, strength: number) => {
    let fret = fretAt(x);
    if (highlight?.kind === "frets") {
      const p = highlight.positions.find((q) => q.string === s);
      if (!p || muted.includes(s)) return;
      fret = p.fret;
    }
    onPlay(fretNote(inst, s, fret), Math.round(55 + 70 * Math.min(1, strength)));
    amp.current[s] = 5 + 12 * Math.min(1, strength);
    born.current[s] = performance.now();
    pull.current[s] = 0;
    wake();
  };

  const toSvg = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    if (portrait) {
      // The board is turned a quarter: screen right-to-left is string order, top-to-bottom is along the neck.
      return { x: ((e.clientY - r.top) / r.height) * spanX, y: Hh - ((e.clientX - r.left) / r.width) * Hh };
    }
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * Hh };
  };
  const nearest = (py: number) => {
    let best = 0;
    for (let s = 1; s < strings.length; s++) if (Math.abs(y(s) - py) < Math.abs(y(best) - py)) best = s;
    return Math.abs(y(best) - py) <= 17 ? best : null;
  };

  const down = (e: React.PointerEvent) => {
    svg.current?.setPointerCapture(e.pointerId);
    const p = toSvg(e);
    const held = nearest(p.y);
    touches.current.set(e.pointerId, { y: p.y, held });
    if (held === null) {
      // Pressed between strings: nothing to pull yet.
      return;
    }
  };

  const move = (e: React.PointerEvent) => {
    const t = touches.current.get(e.pointerId);
    if (!t) return;
    const p = toSvg(e);
    const lo = Math.min(t.y, p.y);
    const hi = Math.max(t.y, p.y);
    const speed = Math.min(1, Math.abs(p.y - t.y) / 40 + 0.35);
    const crossed = strings.map((_, s) => s).filter((s) => y(s) > lo && y(s) < hi);
    if (p.y < t.y) crossed.reverse();
    for (const s of crossed) {
      pluck(s, p.x, speed);
      if (t.held === s) t.held = null;
    }
    if (t.held === null) {
      const c = nearest(p.y);
      if (c !== null && !crossed.includes(c)) t.held = c;
    }
    if (t.held !== null) {
      const dy = p.y - y(t.held);
      if (Math.abs(dy) > 24) {
        // Pulled too far: it slips away and rings.
        pluck(t.held, p.x, 1);
        t.held = null;
      } else {
        pull.current[t.held] = Math.max(-22, Math.min(22, dy));
        wake();
      }
    }
    t.y = p.y;
  };

  const up = (e: React.PointerEvent) => {
    const t = touches.current.get(e.pointerId);
    touches.current.delete(e.pointerId);
    if (!t) return;
    const p = toSvg(e);
    if (t.held !== null) {
      const stretch = Math.abs(pull.current[t.held] ?? 0);
      pluck(t.held, p.x, 0.45 + stretch / 30);
    } else if (nearest(p.y) === null) {
      // A tap between strings plucks the closest one.
      let best = 0;
      for (let s = 1; s < strings.length; s++) if (Math.abs(y(s) - p.y) < Math.abs(y(best) - p.y)) best = s;
      if (Math.abs(p.y - t.y) < 4) pluck(best, p.x, 0.6);
    }
  };

  return (
    <svg ref={svg} className={`fretboard${inst.fretless ? " fretless" : ""}`} viewBox={portrait ? `0 0 ${Hh} ${spanX}` : `0 0 ${W} ${Hh}`} role="group" aria-label={`${inst.name} fretboard`} style={portrait ? { touchAction: "none", width: "min(100%, 270px)", margin: "0 auto", display: "block" } : { touchAction: "none" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <g transform={portrait ? `translate(${Hh} 0) rotate(90)` : undefined}>
      <rect x={NUT} y={TOP - 18} width={endX - NUT} height={H - TOP * 2 + 36} rx={6} className="wood" />
      {INLAYS.filter((f) => f <= vis).map((f) => (
        <circle key={f} cx={cellX(f)} cy={H / 2} r={7} className="inlay" />
      ))}
      {vis >= 12 && <circle cx={cellX(12)} cy={H / 2 - SPACING * 0.75} r={7} className="inlay" />}
      {vis >= 12 && <circle cx={cellX(12)} cy={H / 2 + SPACING * 0.75} r={7} className="inlay" />}

      {Array.from({ length: vis }, (_, i) => i + 1).map((f) => (
        <g key={f}>
          <line x1={fretX(f)} x2={fretX(f)} y1={TOP - 18} y2={H - TOP + 18} className="fret" />
          <text x={cellX(f)} y={H + 12} className="fretnum" transform={tr(cellX(f), H + 12)}>{f}</text>
        </g>
      ))}
      <line x1={NUT} x2={NUT} y1={TOP - 18} y2={H - TOP + 18} className="nut" />

      {strings.map((open, s) => (
        <g key={open + s}>
          <path ref={(el) => void (paths.current[s] = el)} d={shape(s, 0)} fill="none" className="string" strokeWidth={1.2 + (s / (strings.length - 1 || 1)) * 2.4} strokeLinejoin="round" />
          <text x={14} y={y(s) + 5} className="stringname" transform={tr(14, y(s) + 5)}>{portrait ? inst.stringNames![s].replace(/^(low|high) /, "") : inst.stringNames![s]}</text>
          {muted.includes(s) && <text x={NUT - 26} y={y(s) + 7} className="muted" transform={tr(NUT - 26, y(s) + 7)}>×</text>}
        </g>
      ))}

      {lit.filter((p) => p.fret <= vis).map((p) =>
        p.fret === 0 ? (
          <circle key={`${p.string}:0`} cx={cellX(0)} cy={y(p.string)} r={11} className="open-dot" />
        ) : (
          <g key={`${p.string}:${p.fret}`} className="dot">
            <circle cx={cellX(p.fret)} cy={y(p.string)} r={15} />
            {p.finger ? <text x={cellX(p.fret)} y={y(p.string) + 6} transform={tr(cellX(p.fret), y(p.string) + 6)}>{p.finger}</text> : null}
          </g>
        ),
      )}
      </g>
    </svg>
  );
}
