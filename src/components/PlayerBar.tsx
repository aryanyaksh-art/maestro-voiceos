import { Music2, Pause, Play } from "lucide-react";
import { useMemo } from "react";
import type { Performance } from "../../shared/protocol.ts";
import { GlowEffect } from "@/components/ui/glow-effect";
import { Magnetic } from "@/components/ui/magnetic";
import { cn } from "@/lib/utils";

const BARS = 72;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Bar heights from the performance itself: busier moments make taller bars. */
function shape(p?: Performance) {
  const bars = Array.from({ length: BARS }, (_, i) => 0.22 + 0.18 * Math.abs(Math.sin(i * 0.9)) + 0.1 * Math.abs(Math.sin(i * 0.23)));
  if (!p?.steps.length) return bars;
  const end = Math.max(...p.steps.map((s) => s.at + s.duration));
  const bins = new Array<number>(BARS).fill(0);
  for (const s of p.steps) {
    const i = Math.min(BARS - 1, Math.floor((s.at / end) * BARS));
    bins[i] += s.notes.length;
  }
  const max = Math.max(1, ...bins);
  return bins.map((b, i) => 0.18 + 0.82 * (b / max) * 0.8 + 0.1 * Math.abs(Math.sin(i * 0.7)));
}

interface Props {
  performance?: Performance;
  instrumentName: string;
  playing: boolean;
  progress: number;
  onToggle: () => void;
}

export function PlayerBar({ performance, instrumentName, playing, progress, onToggle }: Props) {
  const bars = useMemo(() => shape(performance), [performance]);
  const total = performance ? Math.max(...performance.steps.map((s) => s.at + s.duration)) : 0;
  const title = performance?.title ?? "Nothing playing yet";
  const subtitle = performance ? performance.caption : `Ask VoiceOS for a chord, a scale or a song on the ${instrumentName.toLowerCase()}`;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-4">
      <div className="pointer-events-auto flex w-full max-w-4xl items-center gap-4 rounded-2xl border border-brand/20 bg-card/90 p-3 pr-4 shadow-[0_20px_50px_rgba(80,55,25,0.25)] backdrop-blur-xl">
        <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-light via-brand to-brand-deep text-primary-foreground">
          <Music2 className="size-6" aria-hidden />
        </div>

        <div className="min-w-0 basis-56 shrink-0">
          <p className="truncate font-display text-sm tracking-wide text-brand-light">{title}</p>
          <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">{subtitle}</p>
        </div>

        <div className="relative flex h-12 min-w-0 flex-1 items-end gap-[2px]" aria-hidden>
          {bars.map((h, i) => (
            <span
              key={i}
              className={cn("flex-1 rounded-full transition-colors duration-150", i / BARS < progress ? "bg-brand" : "bg-foreground/15")}
              style={{ height: `${Math.round(h * 100)}%` }}
            />
          ))}
        </div>

        <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          {fmt(progress * total)} / {fmt(total)}
        </span>

        <Magnetic intensity={0.25} range={90}>
          <button
            onClick={onToggle}
            aria-label={playing ? "Stop" : "Play again"}
            className="relative grid size-12 shrink-0 place-items-center rounded-full border-2 border-brand text-brand transition-transform duration-150 active:scale-95"
          >
            {playing && <GlowEffect colors={["#7b8d68", "#9aab87", "#5e6e4e"]} mode="pulse" blur="medium" duration={2} />}
            <span className="relative grid size-full place-items-center rounded-full bg-card">
              {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-[1px]" />}
            </span>
          </button>
        </Magnetic>
      </div>
    </div>
  );
}
