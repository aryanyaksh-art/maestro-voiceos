import { Mic } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { ActivityEntry } from "../../shared/protocol.ts";
import { cn } from "@/lib/utils";

interface Props {
  connected: boolean;
  activity: ActivityEntry[];
  examples: string[];
}

/** The always-visible Voice control: shows VoiceOS status, pulses on each command, opens tips and a live log. */
export function VoiceButton({ connected, activity, examples }: Props) {
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(false);
  const last = useRef<number>(undefined);
  const root = useRef<HTMLDivElement>(null);

  const newest = activity[0];
  useEffect(() => {
    if (!newest || newest.source !== "voice" || newest.at === last.current) return;
    last.current = newest.at;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 1800);
    return () => clearTimeout(t);
  }, [newest]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn("relative inline-flex min-h-12 items-center gap-3 rounded-full border px-5 text-sm font-semibold transition-colors duration-150", connected ? "border-brand bg-brand text-primary-foreground" : "border-border bg-card text-muted-foreground")}
      >
        {pulse && <span className="absolute inset-0 animate-ping rounded-full bg-brand/50" aria-hidden />}
        <Mic className="relative size-5" aria-hidden />
        <span className="relative">Voice</span>
        <span className={cn("relative size-2 rounded-full", connected ? "bg-olive-deep" : "bg-destructive")} aria-label={connected ? "VoiceOS connected" : "VoiceOS not connected"} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-full z-40 mt-3 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-brand/20 bg-card p-5 shadow-2xl"
          >
            <p className="text-sm">{connected ? "Hold your VoiceOS key and just ask." : "The app can't reach its server. Run npm run dev."}</p>
            <h3 className="mb-2 mt-4 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Try saying</h3>
            <ul className="space-y-1">
              {examples.map((t) => (
                <li key={t} className="rounded-lg px-2 py-1.5 text-sm italic text-foreground/85">{t}</li>
              ))}
            </ul>
            <h3 className="mb-2 mt-4 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Heard</h3>
            <ul className="space-y-1">
              {activity.length === 0 && <li className="text-sm text-muted-foreground">Nothing yet.</li>}
              {activity.slice(0, 5).map((a, i) => (
                <li key={`${activity.length - i}-${a.at}`} className="flex items-center gap-2 text-sm">
                  <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold uppercase", a.source === "voice" ? "bg-brand text-primary-foreground" : "bg-secondary text-muted-foreground")}>{a.source === "voice" ? "Voice" : "App"}</span>
                  <span className="truncate">{a.text}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
