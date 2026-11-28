import ReactECharts from "echarts-for-react";
import { Mic, Square } from "lucide-react";
import { useMemo, useState } from "react";
import { Note } from "tonal";
import type { SheetInfo } from "../../shared/protocol.ts";
import AttractButton from "@/components/kokonutui/attract-button";
import { SheetView } from "@/components/SheetPanel";
import { cn } from "@/lib/utils";
import type { usePractice } from "@/hooks/usePractice";

type Practice = ReturnType<typeof usePractice>;

const GOLD = "#b5603b";
const MUTED = "#6f6853";

function Meter({ cents }: { cents?: number }) {
  const pos = cents === undefined ? 50 : 50 + Math.max(-50, Math.min(50, cents));
  return (
    <div className="relative h-2 w-full rounded-full bg-foreground/10" aria-label="Tuning meter">
      <span className="absolute inset-y-0 left-1/2 w-0.5 bg-brand/60" />
      <span className={cn("absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-100", cents === undefined ? "bg-white/20" : Math.abs(cents) <= 28 ? "bg-olive" : "bg-destructive")} style={{ left: `${pos}%` }} />
    </div>
  );
}

interface Props {
  sheet?: SheetInfo;
  practice: Practice;
  hasPlan: boolean;
  cursor?: number;
  onBegin: (fromBar: number, toBar: number) => void;
}

export function PracticePanel({ sheet, practice, hasPlan, cursor, onBegin }: Props) {
  const [fromBar, setFromBar] = useState(1);
  const [toBar, setToBar] = useState<number>();
  const { status, error, index, total, level, heard, feedback, trace, report, current } = practice;
  const active = status === "listening" || status === "starting";
  const wrongTries = report?.mistakes.reduce((n, m) => n + m.count, 0) ?? 0;
  const accuracy = report ? Math.round((report.correct / Math.max(1, report.correct + wrongTries)) * 100) : 0;

  const gauge = useMemo(
    () => ({
      series: [
        {
          type: "gauge",
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          progress: { show: true, width: 12, itemStyle: { color: GOLD } },
          axisLine: { lineStyle: { width: 12, color: [[1, "rgba(59,53,38,0.12)"]] } },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          title: { offsetCenter: [0, "62%"], color: MUTED, fontSize: 12 },
          detail: { valueAnimation: true, offsetCenter: [0, "8%"], fontSize: 34, fontFamily: "Cinzel, serif", color: "#3b3526", formatter: "{value}%" },
          data: [{ value: accuracy, name: "accuracy" }],
        },
      ],
    }),
    [accuracy],
  );

  const traceOption = useMemo(
    () => ({
      grid: { left: 36, right: 12, top: 16, bottom: 26 },
      tooltip: { trigger: "axis" },
      xAxis: { type: "category", data: trace.map((t) => t.index + 1), name: "note", nameTextStyle: { color: MUTED }, axisLine: { lineStyle: { color: "#cbbf9f" } }, axisLabel: { color: MUTED } },
      yAxis: {
        type: "value",
        scale: true,
        axisLabel: { color: MUTED, formatter: (v: number) => Note.pitchClass(Note.fromMidiSharps(Math.round(v))) },
        splitLine: { lineStyle: { color: "rgba(59,53,38,0.1)" } },
      },
      series: [
        { name: "written", type: "line", step: "middle", data: trace.map((t) => t.expected), lineStyle: { color: GOLD, width: 2 }, symbol: "none" },
        {
          name: "you played",
          type: "scatter",
          symbolSize: 12,
          data: trace.map((t) => ({ value: t.played, itemStyle: { color: t.ok ? "#6f8458" : "#b3402f" } })),
        },
      ],
    }),
    [trace],
  );

  if (!sheet) {
    return (
      <div className="grid min-h-48 place-items-center rounded-xl border border-dashed border-border text-center text-muted-foreground">
        <div className="space-y-1 px-6">
          <p className="font-display text-lg text-brand-light">Load some sheet music first</p>
          <p className="text-sm">Open the Sheet music tab, or ask VoiceOS: “find Amazing Grace”.</p>
        </div>
      </div>
    );
  }

  const noteName = current.note ? Note.pitchClass(current.note) : "–";
  const maxBar = sheet.bars;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted-foreground">
            From bar
            <input type="number" min={1} max={maxBar} value={fromBar} disabled={active} onChange={(e) => setFromBar(Math.max(1, Number(e.target.value) || 1))} className="mt-1 block h-11 w-24 rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-brand" />
          </label>
          <label className="text-xs text-muted-foreground">
            To bar
            <input type="number" min={1} max={maxBar} value={toBar ?? maxBar} disabled={active} onChange={(e) => setToBar(Math.min(maxBar, Number(e.target.value) || maxBar))} className="mt-1 block h-11 w-24 rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-brand" />
          </label>
          {active ? (
            <button onClick={practice.stop} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-brand px-6 text-sm text-brand-light transition-colors hover:bg-brand/10">
              <Square className="size-4" aria-hidden /> Stop
            </button>
          ) : (
            <AttractButton onClick={() => onBegin(fromBar, toBar ?? maxBar)} className="min-h-11 bg-brand! px-6 text-primary-foreground! hover:bg-brand-light!">
              <Mic className="mr-2 size-4" aria-hidden /> {status === "done" || hasPlan ? "Practice again" : "Start practice"}
            </AttractButton>
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="rounded-2xl border border-brand/15 bg-card/60 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">{active ? `Bar ${current.bar ?? "–"} · note ${Math.min(index + 1, total)} of ${total}` : "Your turn"}</p>
              <p className="brand-text mt-1 font-display text-7xl leading-none">{active ? noteName : "–"}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">You played</p>
              <p className="mt-1 font-display text-4xl text-foreground">{heard?.name ?? "…"}</p>
              <p className="text-xs tabular-nums text-muted-foreground">{heard ? `${heard.cents > 0 ? "+" : ""}${heard.cents}¢` : "waiting"}</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <Meter cents={heard?.cents} />
            <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-label="Microphone level">
              <Mic className="size-3.5" aria-hidden />
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-brand transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
              </div>
            </div>
          </div>
          <p className="mt-4 min-h-12 text-base text-foreground/90" aria-live="polite">{feedback || (active ? "Play the highlighted note." : "Press start, then play the sheet on your instrument. I'll listen.")}</p>
        </div>

        <SheetView sheet={sheet} cursor={cursor} />

        {report && report.mistakes.length > 0 && (
          <div>
            <h3 className="mb-2 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Where it went wrong</h3>
            <ul className="space-y-1 text-sm">
              {report.mistakes.slice(0, 6).map((m) => (
                <li key={`${m.bar}${m.expected}${m.played}`} className="flex items-center justify-between border-b border-border py-1.5">
                  <span>Bar {m.bar}: played <b className="text-destructive">{m.played}</b> instead of <b className="text-brand-light">{m.expected}</b></span>
                  <span className="text-muted-foreground">×{m.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-card/40 p-3">
          <ReactECharts option={gauge} style={{ height: 190 }} opts={{ renderer: "svg" }} />
        </div>
        <div className="rounded-2xl border border-border bg-card/40 p-3">
          <p className="px-2 pt-1 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Written vs. what you played</p>
          <ReactECharts option={traceOption} style={{ height: 200 }} opts={{ renderer: "svg" }} notMerge />
        </div>
      </div>
    </div>
  );
}
