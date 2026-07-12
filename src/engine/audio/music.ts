/**
 * 4-channel chiptune sequencer honoring Game Boy architecture:
 * pulse 1, pulse 2, triangle (bass), noise (drums).
 * Songs are note-event arrays scheduled ahead of time via ctx.currentTime.
 */

export interface NoteEvent {
  /** channel: 0 pulse1, 1 pulse2, 2 triangle bass, 3 noise drum */
  ch: 0 | 1 | 2 | 3;
  /** MIDI note number (ignored for noise) */
  note: number;
  /** start time in 16th-note steps */
  start: number;
  /** length in 16th-note steps */
  len: number;
}

export interface Song {
  bpm: number;
  /** total length in 16th steps (loop point) */
  steps: number;
  events: NoteEvent[];
}

function midiHz(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

const CH_VOL = [0.14, 0.1, 0.18, 0.08] as const;
const CH_TYPE: OscillatorType[] = ["square", "square", "triangle", "square"];

export class MusicPlayer {
  private song: Song | null = null;
  private nextStep = 0;
  private stepDur = 0;
  private startTime = 0;
  private timer: number | null = null;
  private noise: AudioBuffer | null = null;

  constructor(private ctx: AudioContext, private dest: AudioNode) {}

  play(song: Song): void {
    this.stop();
    this.song = song;
    this.stepDur = 60 / song.bpm / 4;
    this.startTime = this.ctx.currentTime + 0.1;
    this.nextStep = 0;
    // lookahead scheduler — never rely on setInterval timing for audio
    this.timer = window.setInterval(() => this.schedule(), 80);
    this.schedule();
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.song = null;
  }

  private getNoise(): AudioBuffer {
    if (this.noise) return this.noise;
    const len = this.ctx.sampleRate * 0.2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return this.noise;
  }

  private schedule(): void {
    const song = this.song;
    if (!song) return;
    const ahead = this.ctx.currentTime + 0.25;
    while (this.startTime + this.nextStep * this.stepDur < ahead) {
      const stepInLoop = this.nextStep % song.steps;
      const t = this.startTime + this.nextStep * this.stepDur;
      for (const ev of song.events) {
        if (ev.start !== stepInLoop) continue;
        this.playNote(ev, t);
      }
      this.nextStep++;
    }
  }

  private playNote(ev: NoteEvent, t: number): void {
    const dur = ev.len * this.stepDur;
    const gain = this.ctx.createGain();
    gain.connect(this.dest);
    const vol = CH_VOL[ev.ch];
    gain.gain.setValueAtTime(vol, t);
    gain.gain.setValueAtTime(vol, t + dur * 0.7);
    gain.gain.linearRampToValueAtTime(0.0001, t + dur);
    if (ev.ch === 3) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.getNoise();
      // note doubles as pitch/decay: higher = tighter hat, lower = kick-ish
      src.playbackRate.value = ev.note > 60 ? 2.5 : 0.7;
      src.connect(gain);
      src.start(t);
      src.stop(t + Math.min(dur, 0.12));
      return;
    }
    const osc = this.ctx.createOscillator();
    osc.type = CH_TYPE[ev.ch] ?? "square";
    osc.frequency.setValueAtTime(midiHz(ev.note), t);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur);
  }
}
