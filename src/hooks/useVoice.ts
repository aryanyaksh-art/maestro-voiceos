import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../bridge.ts";

export type VoiceStatus = "idle" | "listening" | "thinking";

// The browser's speech recognition isn't in TypeScript's built-in types.
const Recognition: (new () => any) | undefined = typeof window === "undefined" ? undefined : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

/** Keeps spoken answers short: whole sentences up to about 320 characters. */
function forSpeech(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 320) return clean;
  const cut = clean.slice(0, 320);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return end > 80 ? cut.slice(0, end + 1) : cut;
}

function speak(text: string) {
  if (!("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(forSpeech(text));
  const voices = window.speechSynthesis.getVoices();
  u.voice = voices.find((v) => /^en/i.test(v.lang) && /natural|google|samantha|aria|jenny/i.test(v.name)) ?? voices.find((v) => /^en/i.test(v.lang)) ?? null;
  u.rate = 1.02;
  window.speechSynthesis.speak(u);
}

/** Trebly's own voice control: works in any browser that can listen, with nothing to install. */
export function useVoice() {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState<string>();
  const [error, setError] = useState<string>();
  const [speakOn, setSpeakOn] = useState(() => localStorage.getItem("trebly-speak") !== "off");
  const rec = useRef<any>(undefined);
  const speakRef = useRef(speakOn);
  speakRef.current = speakOn;

  const send = useCallback(async (text: string) => {
    setHeard(text);
    setReply(undefined);
    setError(undefined);
    setStatus("thinking");
    try {
      const res = await api("/api/voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transcript: text }) });
      const out = (await res.json()) as { speech?: string };
      const said = out.speech ?? "Done.";
      setReply(said);
      if (speakRef.current) speak(said);
    } catch {
      setError("I couldn't reach Trebly. Check your connection.");
    } finally {
      setStatus("idle");
    }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(() => {
    if (!Recognition) return;
    window.speechSynthesis?.cancel();
    const r = new Recognition();
    r.lang = navigator.language?.startsWith("en") ? navigator.language : "en-US";
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let finalText = "";
    r.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript as string;
        if (e.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      setHeard((finalText + interim).trim());
    };
    r.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("The microphone is blocked. Allow it for this page in your browser, or type a command instead.");
      else if (e.error === "no-speech") setError("I didn't hear anything. Tap the mic and try again.");
      else if (e.error !== "aborted") setError("Listening stopped unexpectedly. Try again, or type your command.");
    };
    r.onend = () => {
      const text = finalText.trim();
      if (text) void send(text);
      else setStatus("idle");
    };
    rec.current = r;
    setError(undefined);
    setReply(undefined);
    setHeard("");
    setStatus("listening");
    try {
      r.start();
    } catch {
      setStatus("idle");
    }
  }, [send]);

  const toggle = useCallback(() => (status === "listening" ? stop() : status === "idle" ? start() : undefined), [status, start, stop]);

  const setSpeak = useCallback((on: boolean) => {
    setSpeakOn(on);
    localStorage.setItem("trebly-speak", on ? "on" : "off");
    if (!on) window.speechSynthesis?.cancel();
  }, []);

  const clear = useCallback(() => {
    setReply(undefined);
    setError(undefined);
    setHeard("");
  }, []);

  // Press V to talk (when not typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "v" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return;
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  useEffect(() => () => rec.current?.abort?.(), []);

  return { supported: !!Recognition, status, heard, reply, error, speakOn, setSpeak, toggle, send, clear };
}

export type Voice = ReturnType<typeof useVoice>;
