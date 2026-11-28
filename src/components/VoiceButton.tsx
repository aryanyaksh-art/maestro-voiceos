import { CircleHelp, Loader2, Mic, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { ActivityEntry } from "../../shared/protocol.ts";
import { SESSION } from "@/bridge.ts";
import type { Voice } from "@/hooks/useVoice";
import { cn } from "@/lib/utils";

interface Props {
  voice: Voice;
  connected: boolean;
  activity: ActivityEntry[];
  examples: string[];
}

/** The always-visible Voice control: tap to talk, see what Trebly heard and said, or type a command instead. */
export function VoiceButton({ voice, connected, activity, examples }: Props) {
  const [tips, setTips] = useState(false);
  const [typed, setTyped] = useState("");
  const [pulse, setPulse] = useState(false);
  const last = useRef<number>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const { status, heard, reply, error } = voice;
  const listening = status === "listening";

  // Pulse when a command arrives from VoiceOS (the built-in voice already shows its own state).
  const newest = activity[0];
  useEffect(() => {
    if (!newest || newest.source !== "voice" || newest.at === last.current) return;
    last.current = newest.at;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 1800);
    return () => clearTimeout(t);
  }, [newest]);

  // Answers fade away on their own after a while.
  useEffect(() => {
    if (!reply) return;
    const t = setTimeout(voice.clear, 14000);
    return () => clearTimeout(t);
  }, [reply]);

  useEffect(() => {
    if (!tips) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setTips(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setTips(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [tips]);

  const press = () => {
    if (!voice.supported) return setTips(true);
    voice.toggle();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (typed.trim()) void voice.send(typed.trim());
    setTyped("");
  };

  const showBubble = !tips && (listening || status === "thinking" || reply || error);

  return (
    <div ref={root} className="relative flex items-center gap-2">
      <button
        onClick={press}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Talk to Trebly"}
        className={cn("relative inline-flex min-h-12 items-center gap-3 rounded-full border px-6 text-sm font-semibold text-primary-foreground shadow-[0_6px_20px_rgba(140,69,39,0.25)] transition-colors duration-150", listening ? "border-brand-deep bg-brand-deep" : "border-brand bg-brand")}
      >
        {(listening || pulse) && <span className="absolute inset-0 animate-ping rounded-full bg-brand/45" aria-hidden />}
        {status === "thinking" ? <Loader2 className="relative size-5 animate-spin" aria-hidden /> : <Mic className="relative size-5" aria-hidden />}
        <span className="relative">{listening ? "Listening…" : status === "thinking" ? "Thinking…" : "Voice"}</span>
        <span className={cn("relative size-2 rounded-full", connected ? "bg-[#c9d6b2]" : "bg-[#f1b2a6]")} aria-label={connected ? "Connected" : "Not connected"} />
      </button>

      <button onClick={() => setTips((o) => !o)} aria-expanded={tips} aria-label="Voice help and typing" className="grid size-12 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-brand hover:text-brand">
        <CircleHelp className="size-5" aria-hidden />
      </button>

      <AnimatePresence>
        {showBubble && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="absolute right-0 top-full z-40 mt-3 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-popover p-4 shadow-xl" aria-live="polite">
            {(heard || listening) && (
              <p className="text-sm">
                <span className="text-[11px] uppercase tracking-[0.25em] text-muted-foreground">You </span>
                {heard || "…"}
              </p>
            )}
            {status === "thinking" && <p className="mt-2 text-sm text-muted-foreground">Working on it…</p>}
            {reply && (
              <p className="mt-2 text-sm leading-relaxed">
                <span className="text-[11px] uppercase tracking-[0.25em] text-brand">Trebly </span>
                {reply}
              </p>
            )}
            {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
          </motion.div>
        )}

        {tips && (
          <motion.div initial={{ opacity: 0, scale: 0.97, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.15 }} style={{ transformOrigin: "top right" }} className="absolute right-0 top-full z-40 mt-3 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-popover p-5 shadow-xl">
            <p className="text-sm">{voice.supported ? "Tap Voice (or press V) and say what you want. Trebly answers out loud." : "This browser can't listen for speech. Type your command below instead."}</p>

            <form onSubmit={submit} className="mt-3 flex items-center gap-2 rounded-full border border-border bg-card pl-4 pr-1 focus-within:border-brand">
              <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type: show me a G chord" aria-label="Type a command" className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
              <button type="submit" aria-label="Send" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-primary-foreground">
                <Send className="size-4" aria-hidden />
              </button>
            </form>

            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={voice.speakOn} onChange={(e) => voice.setSpeak(e.target.checked)} className="size-4 accent-[#b5603b]" />
              Speak answers out loud
            </label>

            <h3 className="mb-2 mt-3 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Try saying</h3>
            <ul className="space-y-0.5">
              {examples.map((t) => (
                <li key={t}>
                  <button onClick={() => void voice.send(t.replace(/[“”]/g, ""))} className="w-full rounded-lg px-2 py-1.5 text-left text-sm italic text-foreground/85 transition-colors hover:bg-accent">
                    {t}
                  </button>
                </li>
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

            <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
              Have VoiceOS? It controls this same app too{SESSION === "local" ? "." : <> (session <code className="rounded bg-secondary px-1">{SESSION}</code>).</>}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
