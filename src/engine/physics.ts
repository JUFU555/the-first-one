/**
 * Swept AABB vs tilemap. Movement resolves X first, then Y (prevents corner
 * snags). Sub-tile stepping prevents tunneling at high fall speeds.
 */

import type { Rect } from "./math";
import { Tilemap, TileFlag, TILE } from "./tilemap";

export const GRAVITY = 0.32; // px per step^2
export const MAX_FALL = 5.5; // terminal velocity px/step

export interface Body extends Rect {
  vx: number;
  vy: number;
  onGround: boolean;
  hitWall: boolean;
  hitCeiling: boolean;
  /** set true to drop through one-way platforms this step */
  dropThrough?: boolean;
}

function collidesAt(map: Tilemap, r: Rect, solidOnly: boolean, movingDown: boolean, prevBottom: number): boolean {
  const c0 = Math.floor(r.x / TILE);
  const c1 = Math.floor((r.x + r.w - 0.001) / TILE);
  const r0 = Math.floor(r.y / TILE);
  const r1 = Math.floor((r.y + r.h - 0.001) / TILE);
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const f = map.flagsAt(col, row);
      if (f & TileFlag.SOLID) return true;
      if (!solidOnly && f & TileFlag.ONE_WAY && movingDown) {
        const platTop = row * TILE;
        // only collide if we were fully above the platform last step
        if (prevBottom <= platTop + 0.001 && r.y + r.h > platTop) return true;
      }
    }
  }
  return false;
}

/** Move a body through the map, resolving collisions. Mutates the body. */
export function moveBody(map: Tilemap, b: Body): void {
  b.onGround = false;
  b.hitWall = false;
  b.hitCeiling = false;

  // X axis, stepped to avoid tunneling
  let remaining = b.vx;
  const stepX = Math.sign(remaining) * Math.min(Math.abs(remaining), TILE - 1);
  while (remaining !== 0) {
    const dx = Math.abs(remaining) > Math.abs(stepX) ? stepX : remaining;
    const test = { x: b.x + dx, y: b.y, w: b.w, h: b.h };
    if (collidesAt(map, test, true, false, b.y + b.h)) {
      // binary nudge to flush contact
      let lo = 0;
      let hi = dx;
      for (let i = 0; i < 4; i++) {
        const mid = (lo + hi) / 2;
        if (collidesAt(map, { x: b.x + mid, y: b.y, w: b.w, h: b.h }, true, false, b.y + b.h)) hi = mid;
        else lo = mid;
      }
      b.x += lo;
      b.vx = 0;
      b.hitWall = true;
      break;
    }
    b.x += dx;
    remaining -= dx;
    if (dx === 0) break;
  }

  // Y axis, stepped
  const prevBottom = b.y + b.h;
  remaining = b.vy;
  const stepY = Math.sign(remaining) * Math.min(Math.abs(remaining), TILE - 1);
  while (remaining !== 0) {
    const dy = Math.abs(remaining) > Math.abs(stepY) ? stepY : remaining;
    const movingDown = dy > 0;
    const test = { x: b.x, y: b.y + dy, w: b.w, h: b.h };
    const oneWays = movingDown && !b.dropThrough;
    if (collidesAt(map, test, !oneWays, movingDown, prevBottom)) {
      let lo = 0;
      let hi = dy;
      for (let i = 0; i < 4; i++) {
        const mid = (lo + hi) / 2;
        if (collidesAt(map, { x: b.x, y: b.y + mid, w: b.w, h: b.h }, !oneWays, movingDown, prevBottom)) hi = mid;
        else lo = mid;
      }
      b.y += lo;
      if (movingDown) b.onGround = true;
      else b.hitCeiling = true;
      b.vy = 0;
      break;
    }
    b.y += dy;
    remaining -= dy;
    if (dy === 0) break;
  }
}

/** Standing check used for coyote time: is there ground within 1px below? */
export function groundBelow(map: Tilemap, b: Rect): boolean {
  return collidesAt(map, { x: b.x, y: b.y + 1, w: b.w, h: b.h }, false, true, b.y + b.h);
}
