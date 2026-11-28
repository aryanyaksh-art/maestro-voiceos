import { Note } from "tonal";

export type WindShape = "flute" | "recorder" | "reed" | "sax";

type Voice = { type: OscillatorType | "odd"; mult: number; level: number };

const VOICES: Record<WindShape, Voice[]> = {
  flute: [{ type: "sine", mult: 1, level: 0.8 }, { type: "sine", mult: 2, level: 0.12 }],
  recorder: [{ type: "sine", mult: 1, level: 0.75 }, { type: "triangle", mult: 2, level: 0.15 }],
  reed: [{ type: "odd", mult: 1, level: 0.7 }],
  sax: [{ type: "sawtooth", mult: 1, level: 0.45 }, { type: "square", mult: 1, level: 0.18 }],
};

/** A breath-driven wind voice: pitch comes from the note you hold, loudness and brightness from how hard you blow. */
export class WindSynth {
  private out: GainNode;
  private tone: BiquadFilterNode;
  private noiseGain: GainNode;
  private oscs: { osc: OscillatorNode; mult: number }[] = [];
  private noise: AudioBufferSourceNode;
  private freq = 440;

  constructor(
    private ctx: AudioContext,
    private shape: WindShape,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.Q.value = shape === "sax" ? 2 : 0.7;

    for (const v of VOICES[shape]) {
      const osc = ctx.createOscillator();
      if (v.type === "odd") {
        // A clarinet is mostly odd harmonics.
        const real = new Float32Array(12);
        const imag = new Float32Array(12);
        for (let h = 1; h < 12; h += 2) imag[h] = 1 / h;
        osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
      } else osc.type = v.type;
      const g = ctx.createGain();
      g.gain.value = v.level;
      osc.connect(g).connect(this.tone);
      osc.start();
      this.oscs.push({ osc, mult: v.mult });
    }

    // Breath noise: a soft hiss that grows with the blow.
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buf;
    this.noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = shape === "flute" ? 3200 : 1800;
    band.Q.value = 0.8;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    this.noise.connect(band).connect(this.noiseGain).connect(this.out);
    this.noise.start();

    this.tone.connect(this.out);
    this.out.connect(ctx.destination);
    this.setNote("A4");
  }

  setNote(note: string) {
    const f = Note.freq(note);
    if (!f) return;
    this.freq = f;
    const t = this.ctx.currentTime;
    for (const { osc, mult } of this.oscs) osc.frequency.setTargetAtTime(f * mult, t, 0.012);
  }

  /** Breath strength from 0 (nothing) to 1 (full blast). */
  setBreath(level: number) {
    const t = this.ctx.currentTime;
    const l = Math.max(0, Math.min(1, level));
    const loud = l < 0.04 ? 0 : 0.04 + 0.5 * l ** 1.3;
    this.out.gain.setTargetAtTime(loud, t, l > 0 ? 0.035 : 0.09);
    this.tone.frequency.setTargetAtTime(this.freq * (1.6 + l * 7), t, 0.04);
    this.noiseGain.gain.setTargetAtTime(l < 0.04 ? 0 : (this.shape === "flute" ? 0.16 : 0.07) * l, t, 0.05);
  }

  dispose() {
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.02);
    setTimeout(() => {
      for (const { osc } of this.oscs) osc.stop();
      this.noise.stop();
      this.out.disconnect();
    }, 150);
  }
}
