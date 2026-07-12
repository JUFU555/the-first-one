/**
 * Pure combat math, kept free of DOM/canvas so it's unit-testable.
 * Hitbox RESOLUTION happens in the play scene; these helpers decide outcomes.
 */

import { rectsOverlap, type Rect } from "../engine/math";
import type { HitBox } from "./entity";

export interface SwingFrame {
  /** offset from player center, already flipped for facing */
  dx: number;
  dy: number;
  w: number;
  h: number;
}

/** The sword arc as stepped rects: up-forward, forward, down-forward. */
export const SWING_ARC: SwingFrame[] = [
  { dx: 4, dy: -14, w: 14, h: 12 },
  { dx: 8, dy: -6, w: 16, h: 10 },
  { dx: 4, dy: 2, w: 14, h: 12 },
];

export const ATTACK_WINDUP = 4;
export const ATTACK_ACTIVE = 6;
export const ATTACK_RECOVERY = 6;

export const ROLL_FRAMES = 22;
export const ROLL_IFRAME_START = 3;
export const ROLL_IFRAME_END = 16;
export const ROLL_SPEED = 2.6;
export const ROLL_COOLDOWN = 10;

export const PARRY_WINDOW = 10;
export const PARRY_RECOVERY = 20;
export const PARRY_STUN = 75;
export const RIPOSTE_MULT = 2;

export const HURT_FRAMES = 12;
export const INVULN_FRAMES = 45;

export const HITSTOP_HIT = 3;
export const HITSTOP_KILL = 8;
export const HITSTOP_PARRY = 12;

/** Which arc rect is live at attack frame t (0-based within active window)? */
export function swingRectAt(t: number, facing: number, cx: number, cy: number): Rect | null {
  const idx = Math.floor((t / ATTACK_ACTIVE) * SWING_ARC.length);
  const f = SWING_ARC[Math.min(idx, SWING_ARC.length - 1)];
  if (!f) return null;
  const x = facing > 0 ? cx + f.dx : cx - f.dx - f.w;
  return { x, y: cy + f.dy, w: f.w, h: f.h };
}

export function hitboxTouches(hb: HitBox, target: Rect): boolean {
  return rectsOverlap(hb.rect, target);
}
