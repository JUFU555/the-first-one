/**
 * AudioContext lifecycle with the iOS unlock dance: created lazily, resumed on
 * first user gesture, re-resumed when the tab becomes visible again.
 */

import { playSfx, type SfxName } from "./sfx";
import { MusicPlayer, type Song } from "./music";

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private player: MusicPlayer | null = null;
  private pendingSong: Song | null = null;
  muted = false;

  /** Call from a user gesture (title screen tap). Safe to call repeatedly. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.8;
      this.musicBus.connect(this.master);
      this.player = new MusicPlayer(this.ctx, this.musicBus);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void this.ctx?.resume();
        else void this.ctx?.suspend();
      });
    }
    void this.ctx.resume();
    if (this.pendingSong && this.player) {
      this.player.play(this.pendingSong);
      this.pendingSong = null;
    }
  }

  get unlocked(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
  }

  sfx(name: SfxName): void {
    if (this.muted || !this.ctx || !this.sfxBus || this.ctx.state !== "running") return;
    playSfx(this.ctx, this.sfxBus, name);
  }

  music(song: Song): void {
    if (!this.player || !this.unlocked) {
      this.pendingSong = song;
      return;
    }
    this.player.play(song);
  }

  stopMusic(): void {
    this.player?.stop();
    this.pendingSong = null;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 1;
  }
}
