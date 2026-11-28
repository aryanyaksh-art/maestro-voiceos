import { Soundfont, SplendidGrandPiano } from "smplr";
import { Note } from "tonal";
import type { InstrumentDef } from "../shared/instruments.ts";

/** A real ukulele recorded in a studio (CC0), at these MIDI notes. Other notes are pitch-shifted from the nearest one. */
const UKULELE_BASE = "https://cdn.jsdelivr.net/gh/NeoSoundFonts/SimonePiervergili-Ukulele@main/samples/Ukulele%20";
const UKULELE_SAMPLES = [60, 64, 67, 69, 72, 74, 75, 78, 81];

interface StartOptions {
  note: string | number;
  time: number;
  duration: number;
  velocity: number;
}

/** Plays recorded samples at any pitch by speeding them up or slowing them down. */
class PitchedSampler {
  readonly ready: Promise<void>;
  private buffers = new Map<number, AudioBuffer>();
  private active = new Set<AudioBufferSourceNode>();

  constructor(
    private ctx: AudioContext,
    urls: Record<number, string>,
  ) {
    this.ready = Promise.all(
      Object.entries(urls).map(async ([midi, url]) => {
        const data = await (await fetch(url)).arrayBuffer();
        this.buffers.set(Number(midi), await ctx.decodeAudioData(data));
      }),
    ).then(() => undefined);
  }

  start({ note, time, duration, velocity }: StartOptions) {
    const midi = typeof note === "number" ? note : Note.midi(note);
    if (midi == null || !this.buffers.size) return;
    const base = [...this.buffers.keys()].reduce((best, m) => (Math.abs(m - midi) < Math.abs(best - midi) ? m : best));
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.get(base)!;
    src.playbackRate.value = 2 ** ((midi - base) / 12);
    const gain = this.ctx.createGain();
    const level = Math.max(0.05, velocity / 127);
    gain.gain.setValueAtTime(level, time);
    gain.gain.setValueAtTime(level, time + duration);
    gain.gain.linearRampToValueAtTime(0, time + duration + 0.25);
    src.connect(gain).connect(this.ctx.destination);
    src.start(time);
    src.stop(time + duration + 0.3);
    this.active.add(src);
    src.onended = () => this.active.delete(src);
  }

  stop() {
    for (const src of this.active) {
      try {
        src.stop();
      } catch {
        /* already finished */
      }
    }
    this.active.clear();
  }
}

type Player = ReturnType<typeof SplendidGrandPiano> | ReturnType<typeof Soundfont> | PitchedSampler;

function createPlayer(ctx: AudioContext, sound: string): Player {
  if (sound === "grand-piano") return SplendidGrandPiano(ctx);
  if (sound === "ukulele-real") {
    return new PitchedSampler(ctx, Object.fromEntries(UKULELE_SAMPLES.map((m) => [m, `${UKULELE_BASE}${String(m).padStart(3, "0")}.wav`])));
  }
  return Soundfont(ctx, { instrument: sound });
}

export class AudioEngine {
  readonly ctx = new AudioContext();
  private player?: Player;
  private ready: Promise<void> = Promise.resolve();
  private loadedSound = "";
  private lastStart = new Map<string, number>();
  private keepAlive?: HTMLAudioElement;

  get unlocked() {
    return this.ctx.state === "running";
  }

  unlock() {
    // iPhones mute web audio when the silent switch is on, unless the page is marked as playing media.
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
      if (!this.keepAlive) {
        const a = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=");
        a.loop = true;
        a.setAttribute("playsinline", "");
        this.keepAlive = a;
        void a.play().catch(() => (this.keepAlive = undefined));
      }
    } catch {
      /* optional */
    }
    return this.ctx.resume();
  }

  load(def: InstrumentDef) {
    if (def.sound === this.loadedSound) return this.ready;
    this.player?.stop();
    this.loadedSound = def.sound;
    this.player = createPlayer(this.ctx, def.sound);
    this.ready = this.player.ready;
    return this.ready;
  }

  /** Schedule a note `delay` seconds from now. */
  play(note: string, delay = 0, duration = 1.5, velocity = 90) {
    const time = this.ctx.currentTime + delay;
    // The same note asked for twice at the same moment (a doubled event) sounds like a double note: play it once.
    const last = this.lastStart.get(note);
    if (last !== undefined && Math.abs(time - last) < 0.03) return;
    this.lastStart.set(note, time);
    this.player?.start({ note, time, duration, velocity });
  }

  async whenReady() {
    await this.ready;
  }

  stopAll() {
    this.player?.stop();
  }
}
