/**
 * Chiptune songs as note-event arrays (4 GB channels: pulse1 melody, pulse2
 * harmony, triangle bass, noise drums). Notes are MIDI numbers.
 * Patterns are built with small helpers so melodies stay readable/editable.
 */

import type { Song, NoteEvent } from "../../engine/audio/music";

function line(ch: 0 | 1 | 2 | 3, pattern: [note: number, start: number, len: number][]): NoteEvent[] {
  return pattern.map(([note, start, len]) => ({ ch, note, start, len }));
}

function drums(steps: number, kickEvery: number, hatEvery: number): NoteEvent[] {
  const ev: NoteEvent[] = [];
  for (let s = 0; s < steps; s += kickEvery) ev.push({ ch: 3, note: 40, start: s, len: 2 });
  for (let s = hatEvery / 2; s < steps; s += hatEvery) ev.push({ ch: 3, note: 80, start: s, len: 1 });
  return ev;
}

/** Overworld: bouncy, curious, forest-green. C mixolydian-ish, 64 steps. */
export const SONG_OVERWORLD: Song = {
  bpm: 112,
  steps: 64,
  events: [
    ...line(0, [
      [72, 0, 3], [76, 4, 3], [79, 8, 3], [76, 12, 2], [74, 14, 2],
      [72, 16, 3], [74, 20, 3], [76, 24, 6], [74, 32, 3], [72, 36, 3],
      [70, 40, 3], [72, 44, 2], [74, 46, 2], [76, 48, 6], [74, 56, 3], [72, 60, 3],
    ]),
    ...line(1, [
      [64, 2, 2], [67, 6, 2], [64, 10, 2], [67, 18, 2], [64, 22, 2],
      [65, 34, 2], [62, 38, 2], [65, 42, 2], [67, 50, 2], [64, 54, 2], [67, 58, 2],
    ]),
    ...line(2, [
      [36, 0, 6], [43, 8, 6], [36, 16, 6], [41, 24, 6],
      [38, 32, 6], [45, 40, 6], [36, 48, 6], [43, 56, 6],
    ]),
    ...drums(64, 8, 8),
  ],
};

/** Boss: driving, urgent, low. E minor chug, 32 steps. */
export const SONG_BOSS: Song = {
  bpm: 150,
  steps: 32,
  events: [
    ...line(0, [
      [76, 0, 2], [76, 3, 1], [79, 4, 2], [76, 8, 2], [82, 12, 3],
      [81, 16, 2], [79, 19, 1], [76, 20, 2], [74, 24, 2], [76, 28, 3],
    ]),
    ...line(1, [
      [64, 0, 1], [64, 4, 1], [64, 8, 1], [64, 12, 1],
      [62, 16, 1], [62, 20, 1], [64, 24, 1], [64, 28, 1],
    ]),
    ...line(2, [
      [28, 0, 3], [28, 4, 3], [28, 8, 3], [28, 12, 3],
      [26, 16, 3], [26, 20, 3], [28, 24, 3], [31, 28, 3],
    ]),
    ...drums(32, 4, 4),
  ],
};

/** Victory / first clearing: warm, slow, proud. 64 steps. */
export const SONG_VICTORY: Song = {
  bpm: 90,
  steps: 64,
  events: [
    ...line(0, [
      [72, 0, 6], [76, 8, 6], [79, 16, 10], [77, 28, 3], [76, 32, 6],
      [74, 40, 6], [72, 48, 12],
    ]),
    ...line(1, [
      [64, 4, 3], [67, 12, 3], [72, 20, 4], [65, 36, 3], [64, 44, 3], [67, 52, 4],
    ]),
    ...line(2, [
      [36, 0, 12], [41, 16, 12], [38, 32, 12], [36, 48, 14],
    ]),
    ...drums(64, 16, 16),
  ],
};

/** Title: sparse and mysterious — two voices calling in an empty world. */
export const SONG_TITLE: Song = {
  bpm: 100,
  steps: 64,
  events: [
    ...line(0, [
      [67, 0, 4], [72, 8, 4], [70, 24, 4], [67, 32, 4], [74, 40, 6], [72, 56, 6],
    ]),
    ...line(2, [
      [36, 0, 14], [34, 16, 14], [31, 32, 14], [36, 48, 14],
    ]),
  ],
};

export const SONGS = {
  overworld: SONG_OVERWORLD,
  boss: SONG_BOSS,
  victory: SONG_VICTORY,
  title: SONG_TITLE,
} as const;
