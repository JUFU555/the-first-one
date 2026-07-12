/**
 * Parameterized one-shot synth SFX (jsfxr-style): oscillator + envelopes +
 * noise bursts. No audio files anywhere in the game.
 */

export type SfxName =
  | "jump" | "slash" | "hit" | "kill" | "hurt"
  | "absorb" | "parry" | "parryTry" | "roll"
  | "coin" | "secret" | "talk" | "select"
  | "riddleRight" | "riddleWrong" | "break"
  | "bossHit" | "bossRoar" | "checkpoint" | "victory";

interface SfxSpec {
  type: OscillatorType | "noise";
  /** [startHz, endHz] pitch sweep */
  freq: [number, number];
  dur: number; // seconds
  vol: number;
  /** extra square arpeggio notes (Hz) played in sequence */
  arp?: number[];
}

const SPECS: Record<SfxName, SfxSpec> = {
  jump: { type: "square", freq: [220, 660], dur: 0.12, vol: 0.25 },
  slash: { type: "noise", freq: [3000, 600], dur: 0.08, vol: 0.3 },
  hit: { type: "square", freq: [330, 110], dur: 0.1, vol: 0.3 },
  kill: { type: "square", freq: [440, 55], dur: 0.25, vol: 0.35 },
  hurt: { type: "sawtooth", freq: [200, 80], dur: 0.2, vol: 0.35 },
  absorb: { type: "square", freq: [220, 220], dur: 0.5, vol: 0.3, arp: [262, 330, 392, 523, 659, 784] },
  parry: { type: "triangle", freq: [1200, 1800], dur: 0.15, vol: 0.4 },
  parryTry: { type: "triangle", freq: [500, 700], dur: 0.05, vol: 0.15 },
  roll: { type: "noise", freq: [800, 300], dur: 0.1, vol: 0.15 },
  coin: { type: "square", freq: [988, 1319], dur: 0.12, vol: 0.25 },
  secret: { type: "square", freq: [523, 523], dur: 0.6, vol: 0.3, arp: [523, 659, 784, 1047] },
  talk: { type: "square", freq: [440, 460], dur: 0.03, vol: 0.12 },
  select: { type: "square", freq: [660, 880], dur: 0.06, vol: 0.2 },
  riddleRight: { type: "square", freq: [523, 523], dur: 0.4, vol: 0.3, arp: [523, 659, 784] },
  riddleWrong: { type: "square", freq: [220, 110], dur: 0.3, vol: 0.3 },
  break: { type: "noise", freq: [1500, 200], dur: 0.2, vol: 0.35 },
  bossHit: { type: "square", freq: [220, 60], dur: 0.15, vol: 0.4 },
  bossRoar: { type: "sawtooth", freq: [80, 160], dur: 0.6, vol: 0.45 },
  checkpoint: { type: "triangle", freq: [660, 990], dur: 0.3, vol: 0.25 },
  victory: { type: "square", freq: [523, 523], dur: 1.2, vol: 0.35, arp: [523, 659, 784, 1047, 784, 1047] },
};

let noiseBuffer: AudioBuffer | null = null;

function getNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const len = ctx.sampleRate * 0.5;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

export function playSfx(ctx: AudioContext, dest: AudioNode, name: SfxName): void {
  const spec = SPECS[name];
  const t0 = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(dest);
  gain.gain.setValueAtTime(spec.vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + spec.dur);

  if (spec.type === "noise") {
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(spec.freq[0], t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, spec.freq[1]), t0 + spec.dur);
    filter.Q.value = 1;
    src.connect(filter);
    filter.connect(gain);
    src.start(t0);
    src.stop(t0 + spec.dur);
    return;
  }

  const osc = ctx.createOscillator();
  osc.type = spec.type;
  if (spec.arp && spec.arp.length > 0) {
    const stepDur = spec.dur / spec.arp.length;
    spec.arp.forEach((hz, i) => osc.frequency.setValueAtTime(hz, t0 + i * stepDur));
  } else {
    osc.frequency.setValueAtTime(spec.freq[0], t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, spec.freq[1]), t0 + spec.dur);
  }
  osc.connect(gain);
  osc.start(t0);
  osc.stop(t0 + spec.dur);
}
