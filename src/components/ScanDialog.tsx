import { Camera, ImageUp, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/bridge.ts";
import { cn } from "@/lib/utils";

type Phase = "camera" | "thinking" | "result";

interface Props {
  open: boolean;
  /** Take the photo after a countdown (used when VoiceOS opens the camera). */
  auto: boolean;
  onClose: () => void;
}

/** Shrinks a photo to something Gemini can read quickly. */
async function toJpeg(source: CanvasImageSource, w: number, h: number) {
  const scale = Math.min(1, 1024 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

export function ScanDialog({ open, auto, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream>(undefined);
  const [phase, setPhase] = useState<Phase>("camera");
  const [cameraError, setCameraError] = useState<string>();
  const [count, setCount] = useState<number>();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ ok: boolean; text: string; instrument?: string }>();

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = undefined;
  }, []);

  const identify = useCallback(
    async (base64: string) => {
      setPhase("thinking");
      stopCamera();
      try {
        const res = await api("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ base64, mime: "image/jpeg" }) });
        setResult(await res.json());
      } catch {
        setResult({ ok: false, text: "I couldn't reach the app server." });
      }
      setPhase("result");
    },
    [stopCamera],
  );

  const capture = useCallback(async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    await identify(await toJpeg(v, v.videoWidth, v.videoHeight));
  }, [identify]);

  useEffect(() => {
    if (!open) return;
    setPhase("camera");
    setResult(undefined);
    setCameraError(undefined);
    setCount(undefined);
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      })
      .catch(() => !cancelled && setCameraError("The camera isn't available. Allow camera access for this page, or upload a photo instead."));
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, attempt, stopCamera]);

  useEffect(() => {
    if (!open || !auto || phase !== "camera" || cameraError) return;
    let n = 4;
    setCount(n);
    const id = setInterval(() => {
      n--;
      if (n === 0) {
        clearInterval(id);
        setCount(undefined);
        void capture();
      } else setCount(n);
    }, 1000);
    return () => clearInterval(id);
  }, [open, auto, phase, cameraError, capture]);

  const onFile = async (file?: File) => {
    if (!file) return;
    const bitmap = await createImageBitmap(file);
    await identify(await toJpeg(bitmap, bitmap.width, bitmap.height));
  };

  const close = () => {
    stopCamera();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 grid place-items-center bg-[#2b2418]/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={close}>
          <motion.div
            role="dialog"
            aria-label="Scan your instrument"
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-brand/20 bg-card shadow-2xl"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0.1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-4">
              <h2 className="font-display text-lg tracking-wide text-brand-light">Scan your instrument</h2>
              <button onClick={close} aria-label="Close" className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground">
                <X className="size-5" />
              </button>
            </div>

            <div className="p-5">
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-black">
                <video ref={video} playsInline muted className={cn("size-full object-cover", phase !== "camera" && "opacity-30")} />
                {phase === "camera" && cameraError && <p className="absolute inset-0 grid place-items-center px-8 text-center text-sm text-muted-foreground">{cameraError}</p>}
                <AnimatePresence>
                  {count !== undefined && (
                    <motion.span key={count} className="brand-text absolute inset-0 grid place-items-center font-display text-8xl" initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                      {count}
                    </motion.span>
                  )}
                </AnimatePresence>
                {phase === "thinking" && <p className="absolute inset-0 grid animate-pulse place-items-center font-display text-xl text-brand-light">Looking closely…</p>}
                {phase === "result" && result && (
                  <div className="absolute inset-0 grid place-items-center px-8 text-center" aria-live="polite">
                    <div className="space-y-2">
                      {result.instrument && <p className="brand-text font-display text-5xl">{result.instrument}</p>}
                      <p className="text-base text-foreground/90">{result.text}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {phase === "camera" && (
                  <>
                    <button onClick={capture} disabled={!!cameraError} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-primary-foreground transition-transform active:scale-95 disabled:opacity-40">
                      <Camera className="size-4" aria-hidden /> Take photo
                    </button>
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-6 text-sm transition-colors hover:border-brand">
                      <ImageUp className="size-4" aria-hidden /> Upload a photo
                      <input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
                    </label>
                  </>
                )}
                {phase === "result" && (
                  <>
                    {result?.ok ? (
                      <button onClick={close} className="inline-flex min-h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-primary-foreground">
                        Start playing
                      </button>
                    ) : (
                      <button onClick={() => setAttempt((a) => a + 1)} className="inline-flex min-h-11 items-center rounded-full border border-brand px-6 text-sm text-brand-light">
                        Try again
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
