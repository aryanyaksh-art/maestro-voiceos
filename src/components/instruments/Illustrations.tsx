import { cn } from "@/lib/utils";

const BRASS = "#e2bb62";
const BRASS_DARK = "#8f6a1f";
const BRASS_MID = "#c79a3a";
const PRESSED = "#b5603b";
const CREAM = "#fbf6ea";

interface Svg {
  className?: string;
}

function Valve({ x, y, n, pressed }: { x: number; y: number; n: number; pressed: boolean }) {
  return (
    <g>
      <rect x={x - 15} y={y} width="30" height="66" rx="7" fill={BRASS_MID} stroke={BRASS_DARK} strokeWidth="3" />
      <line x1={x} x2={x} y1={y - 20 + (pressed ? 14 : 0)} y2={y} stroke={BRASS_DARK} strokeWidth="6" strokeLinecap="round" />
      <circle cx={x} cy={y - 24 + (pressed ? 14 : 0)} r="13" fill={pressed ? PRESSED : CREAM} stroke={BRASS_DARK} strokeWidth="3" style={{ transition: "cy 120ms ease-out, fill 120ms" }} />
      <text x={x} y={y + 42} textAnchor="middle" fontSize="20" fontWeight="700" fill={pressed ? CREAM : BRASS_DARK}>
        {n}
      </text>
    </g>
  );
}

/** A trumpet seen from the side. Pressed valves drop down and turn terracotta. */
export function Trumpet({ pressed = [], className }: Svg & { pressed?: number[] }) {
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label="Trumpet" className={className}>
      <path d="M150 110 V196 H400 V110" fill="none" stroke={BRASS_DARK} strokeWidth="14" strokeLinejoin="round" />
      <path d="M150 110 V196 H400 V110" fill="none" stroke={BRASS} strokeWidth="8" strokeLinejoin="round" />
      <path d="M52 110 H432" fill="none" stroke={BRASS_DARK} strokeWidth="14" strokeLinecap="round" />
      <path d="M52 110 H432" fill="none" stroke={BRASS} strokeWidth="8" strokeLinecap="round" />
      <rect x="26" y="98" width="28" height="24" rx="8" fill={BRASS_MID} stroke={BRASS_DARK} strokeWidth="3" />
      <path d="M430 100 L592 28 C618 96 618 128 592 196 L430 122 Z" fill={BRASS} stroke={BRASS_DARK} strokeWidth="4" strokeLinejoin="round" />
      {[1, 2, 3].map((n) => (
        <Valve key={n} x={214 + (n - 1) * 52} y={96} n={n} pressed={pressed.includes(n)} />
      ))}
    </svg>
  );
}

/** A trombone with its slide shown at the chosen position. */
export function Trombone({ position, className }: Svg & { position?: number }) {
  const slideX = 150 + ((position ?? 1) - 1) * 46;
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label="Trombone" className={className}>
      <rect x="26" y="88" width="30" height="22" rx="8" fill={BRASS_MID} stroke={BRASS_DARK} strokeWidth="3" />
      <path d="M56 99 H470" stroke={BRASS_DARK} strokeWidth="14" strokeLinecap="round" />
      <path d="M56 99 H470" stroke={BRASS} strokeWidth="8" strokeLinecap="round" />
      <path d="M56 140 H470" stroke={BRASS_DARK} strokeWidth="14" strokeLinecap="round" />
      <path d="M56 140 H470" stroke={BRASS} strokeWidth="8" strokeLinecap="round" />
      <path d={`M${slideX} 99 H${slideX + 30} a20.5 20.5 0 0 1 0 41 H${slideX}`} fill="none" stroke={BRASS_DARK} strokeWidth="14" strokeLinecap="round" style={{ transition: "d 200ms ease-out" }} />
      <path d={`M${slideX} 99 H${slideX + 30} a20.5 20.5 0 0 1 0 41 H${slideX}`} fill="none" stroke={BRASS} strokeWidth="8" strokeLinecap="round" />
      <path d="M470 90 L610 30 C634 90 634 150 610 210 L470 150 Z" fill={BRASS} stroke={BRASS_DARK} strokeWidth="4" strokeLinejoin="round" />
      {[1, 2, 3, 4, 5, 6, 7].map((p) => (
        <g key={p}>
          <line x1={150 + (p - 1) * 46} x2={150 + (p - 1) * 46} y1="174" y2="186" stroke={p === position ? PRESSED : BRASS_DARK} strokeWidth={p === position ? 4 : 2} />
          <circle cx={150 + (p - 1) * 46} cy="208" r="15" fill={p === position ? PRESSED : "none"} stroke={p === position ? PRESSED : BRASS_DARK} strokeWidth="2" />
          <text x={150 + (p - 1) * 46} y="214" textAnchor="middle" fontSize="17" fontWeight="700" fill={p === position ? CREAM : BRASS_DARK}>
            {p}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** French horn and tuba: a coiled body, with three valve buttons below. */
export function CoiledBrass({ kind, pressed = [], className }: Svg & { kind: "horn" | "tuba"; pressed?: number[] }) {
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label={kind === "horn" ? "French horn" : "Tuba"} className={className}>
      {kind === "horn" ? (
        <g fill="none" strokeLinecap="round">
          {[96, 74, 52].map((r, i) => (
            <circle key={r} cx="300" cy="120" r={r} stroke={i % 2 ? BRASS : BRASS_DARK} strokeWidth={i % 2 ? 8 : 12} />
          ))}
          <path d="M396 120 C 470 120 500 60 560 40 C 600 100 600 160 560 210 C 500 190 470 140 396 130 Z" fill={BRASS} stroke={BRASS_DARK} strokeWidth="4" />
          <path d="M210 70 L120 40" stroke={BRASS_DARK} strokeWidth="10" />
          <rect x="92" y="28" width="30" height="20" rx="8" fill={BRASS_MID} stroke={BRASS_DARK} strokeWidth="3" />
        </g>
      ) : (
        <g fill="none" strokeLinecap="round">
          <path d="M210 214 C 120 214 100 90 210 90 H 400 C 500 90 500 214 400 214 Z" stroke={BRASS_DARK} strokeWidth="12" />
          <path d="M210 214 C 120 214 100 90 210 90 H 400 C 500 90 500 214 400 214 Z" stroke={BRASS} strokeWidth="7" />
          <path d="M470 90 L520 20 L610 20 L590 100 Z" fill={BRASS} stroke={BRASS_DARK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M300 90 L300 34 L250 14" stroke={BRASS_DARK} strokeWidth="10" />
        </g>
      )}
      {[1, 2, 3].map((n) => (
        <g key={n}>
          <circle cx={250 + n * 50} cy="236" r={pressed.includes(n) ? 11 : 13} fill={pressed.includes(n) ? PRESSED : CREAM} stroke={BRASS_DARK} strokeWidth="3" />
        </g>
      ))}
    </svg>
  );
}

const SILVER = "#cfd5d9";
const SILVER_DARK = "#6f7a82";
const EBONY = "#2b2622";
const WOOD = "#b9783f";

function Keys({ count, from, to, y, r = 9, fill = SILVER }: { count: number; from: number; to: number; y: number; r?: number; fill?: string }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <circle key={i} cx={from + ((to - from) * i) / Math.max(1, count - 1)} cy={y + (i % 2 ? 11 : -11)} r={r} fill={fill} stroke={SILVER_DARK} strokeWidth="2" />
      ))}
    </>
  );
}

export function Flute({ className }: Svg) {
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label="Flute" className={className}>
      <rect x="40" y="108" width="560" height="26" rx="13" fill={SILVER} stroke={SILVER_DARK} strokeWidth="3" />
      <ellipse cx="110" cy="108" rx="14" ry="7" fill={EBONY} />
      <rect x="28" y="106" width="18" height="30" rx="6" fill="#aeb6bb" stroke={SILVER_DARK} strokeWidth="3" />
      <Keys count={13} from={160} to={560} y={121} />
    </svg>
  );
}

export function Recorder({ className }: Svg) {
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label="Recorder" className={className}>
      <path d="M40 104 H560 L600 94 V140 L560 130 H40 Z" fill={WOOD} stroke="#6e4220" strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 104 H150 V130 H40 Z" fill="#8c5a2d" />
      {[210, 262, 314, 366, 418, 470, 522].map((x) => (
        <circle key={x} cx={x} cy="117" r="10" fill="#3a2410" />
      ))}
    </svg>
  );
}

/** Clarinet, oboe, bassoon: a dark tube with silver keys and a flared bell. */
export function Reed({ className }: Svg) {
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label="Reed instrument" className={className}>
      <path d="M30 112 L80 104 V138 L30 130 Z" fill="#d9c9a8" stroke={EBONY} strokeWidth="3" />
      <path d="M80 106 H520 L600 80 C 618 112 618 136 600 168 L520 142 H80 Z" fill={EBONY} stroke="#120f0c" strokeWidth="3" strokeLinejoin="round" />
      {[150, 215, 280, 345, 410, 470].map((x) => (
        <circle key={x} cx={x} cy="124" r="10" fill="#14110e" stroke={SILVER} strokeWidth="3" />
      ))}
      <Keys count={7} from={170} to={500} y={124} r={7} />
    </svg>
  );
}

export function Sax({ className }: Svg) {
  return (
    <svg viewBox="0 0 640 250" role="img" aria-label="Saxophone" className={className}>
      <path d="M170 20 C 240 14 262 52 262 100 V 170 C 262 230 380 236 420 190 L 470 120" fill="none" stroke={BRASS_DARK} strokeWidth="34" strokeLinecap="round" />
      <path d="M170 20 C 240 14 262 52 262 100 V 170 C 262 230 380 236 420 190 L 470 120" fill="none" stroke={BRASS} strokeWidth="26" strokeLinecap="round" />
      <ellipse cx="480" cy="104" rx="46" ry="22" transform="rotate(-52 480 104)" fill={BRASS_MID} stroke={BRASS_DARK} strokeWidth="4" />
      <path d="M140 18 L190 24" stroke="#2b2622" strokeWidth="16" strokeLinecap="round" />
      {[96, 130, 164, 198].map((y) => (
        <circle key={y} cx="262" cy={y} r="9" fill={CREAM} stroke={BRASS_DARK} strokeWidth="3" />
      ))}
    </svg>
  );
}

export function WindIllustration({ shape, className }: { shape: "flute" | "recorder" | "reed" | "sax"; className?: string }) {
  const Shape = { flute: Flute, recorder: Recorder, reed: Reed, sax: Sax }[shape];
  return <Shape className={cn("mx-auto w-full max-w-2xl", className)} />;
}
