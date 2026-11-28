import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import type { InstrumentDef } from "../../shared/instruments.ts";
import type { Highlight } from "../../shared/protocol.ts";
import { fretNote } from "../../shared/fretboard.ts";

interface Props {
  inst: InstrumentDef;
  highlight?: Highlight;
  onPlay: (note: string) => void;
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
  const [flash, setFlash] = useState<string>();
  const svg = useRef<SVGSVGElement>(null);

  // Fingers pop onto the strings one after another, low string first.
  useEffect(() => {
    const dots = svg.current?.querySelectorAll(".dot, .open-dot");
    if (!dots?.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const anim = animate(dots, { scale: [0.3, 1], opacity: [0, 1], duration: 240, delay: stagger(40), ease: "outBack" });
    return () => void anim.pause();
  }, [highlight]);

  const lit = highlight?.kind === "frets" ? highlight.positions : [];
  const muted = highlight?.kind === "frets" ? highlight.muted : [];

  const tap = (s: number, f: number) => {
    onPlay(fretNote(inst, s, f));
    setFlash(`${s}:${f}`);
    setTimeout(() => setFlash(undefined), 180);
  };

  return (
    <svg ref={svg} className={`fretboard${inst.fretless ? " fretless" : ""}`} viewBox={`0 0 ${W} ${H + 18}`} role="group" aria-label={`${inst.name} fretboard`}>
      <rect x={NUT} y={TOP - 18} width={END - NUT} height={H - TOP * 2 + 36} rx={6} className="wood" />
      {INLAYS.map((f) => (
        <circle key={f} cx={cellX(f)} cy={H / 2} r={7} className="inlay" />
      ))}
      <circle cx={cellX(12)} cy={H / 2 - SPACING * 0.75} r={7} className="inlay" />
      <circle cx={cellX(12)} cy={H / 2 + SPACING * 0.75} r={7} className="inlay" />

      {Array.from({ length: frets }, (_, i) => i + 1).map((f) => (
        <g key={f}>
          <line x1={fretX(f)} x2={fretX(f)} y1={TOP - 18} y2={H - TOP + 18} className="fret" />
          <text x={cellX(f)} y={H + 12} className="fretnum">{f}</text>
        </g>
      ))}
      <line x1={NUT} x2={NUT} y1={TOP - 18} y2={H - TOP + 18} className="nut" />

      {strings.map((open, s) => (
        <g key={open + s}>
          <line x1={NUT - 40} x2={END} y1={y(s)} y2={y(s)} className="string" strokeWidth={1.2 + (s / (strings.length - 1 || 1)) * 2.4} />
          <text x={14} y={y(s) + 5} className="stringname">{inst.stringNames![s]}</text>
          {muted.includes(s) && <text x={NUT - 26} y={y(s) + 7} className="muted">×</text>}
          {Array.from({ length: frets + 1 }, (_, f) => (
            <rect
              key={f}
              x={f === 0 ? NUT - 46 : fretX(f - 1)}
              width={f === 0 ? 44 : fretX(f) - fretX(f - 1)}
              y={y(s) - SPACING / 2}
              height={SPACING}
              className={`cell${flash === `${s}:${f}` ? " pressed" : ""}`}
              onPointerDown={() => tap(s, f)}
            >
              <title>{fretNote(inst, s, f)}</title>
            </rect>
          ))}
        </g>
      ))}

      {lit.map((p) =>
        p.fret === 0 ? (
          <circle key={`${p.string}:0`} cx={cellX(0)} cy={y(p.string)} r={11} className="open-dot" />
        ) : (
          <g key={`${p.string}:${p.fret}`} className="dot">
            <circle cx={cellX(p.fret)} cy={y(p.string)} r={15} />
            {p.finger ? <text x={cellX(p.fret)} y={y(p.string) + 6}>{p.finger}</text> : null}
          </g>
        ),
      )}
    </svg>
  );
}
