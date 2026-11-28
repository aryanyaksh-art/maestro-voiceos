import { Soundfont, SplendidGrandPiano } from "smplr";
import type { InstrumentDef } from "../shared/instruments.ts";

type Player = ReturnType<typeof SplendidGrandPiano> | ReturnType<typeof Soundfont>;

export class AudioEngine {
  readonly ctx = new AudioContext();
  private player?: Player;
  private ready: Promise<void> = Promise.resolve();
  private loadedSound = "";

  get unlocked() {
    return this.ctx.state === "running";
  }

  unlock() {
    return this.ctx.resume();
  }

  load(def: InstrumentDef) {
    if (def.sound === this.loadedSound) return this.ready;
    this.player?.stop();
    this.loadedSound = def.sound;
    this.player =
      def.sound === "grand-piano" ? SplendidGrandPiano(this.ctx) : Soundfont(this.ctx, { instrument: def.sound });
    this.ready = this.player.ready;
    return this.ready;
  }

  /** Schedule a note `delay` seconds from now. */
  play(note: string, delay = 0, duration = 1.5, velocity = 90) {
    this.player?.start({ note, time: this.ctx.currentTime + delay, duration, velocity });
  }

  async whenReady() {
    await this.ready;
  }

  stopAll() {
    this.player?.stop();
  }
}
