import { useCallback, useEffect, useRef, useState } from "react";

/** Turns a microphone into a breath sensor: how hard you blow becomes a number from 0 to 1. */
export function useBreath(ctx: AudioContext, onLevel: (level: number) => void) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string>();
  const [level, setLevel] = useState(0);
  const stopper = useRef<() => void>(undefined);
  const cb = useRef(onLevel);
  cb.current = onLevel;

  const stop = useCallback(() => {
    stopper.current?.();
    stopper.current = undefined;
    setOn(false);
    setLevel(0);
    cb.current(0);
  }, []);

  const start = useCallback(async () => {
    setError(undefined);
    try {
      await ctx.resume();
      // Echo cancellation keeps the instrument's own sound out of the signal; the rest stays raw so breath isn't filtered away.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      let peak = 0.08;
      let floor = 0.01;
      let smooth = 0;
      const timer = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        floor = rms < floor ? rms : floor + (rms - floor) * 0.002; // slowly follows the room's quiet level
        peak = Math.max(0.08, rms > peak ? rms : peak * 0.998); // auto-scales to how hard you blow
        const gate = floor * 2.2 + 0.006;
        const raw = Math.max(0, Math.min(1, (rms - gate) / Math.max(0.05, peak - gate)));
        smooth += (raw - smooth) * (raw > smooth ? 0.5 : 0.18);
        setLevel(smooth);
        cb.current(smooth);
      }, 25);
      stopper.current = () => {
        clearInterval(timer);
        src.disconnect();
        stream.getTracks().forEach((t) => t.stop());
      };
      setOn(true);
    } catch {
      setError("I need microphone access to hear you blow.");
    }
  }, [ctx]);

  useEffect(() => () => stopper.current?.(), []);
  return { on, level, error, start, stop };
}
