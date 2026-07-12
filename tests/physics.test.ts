import { describe, it, expect } from "vitest";
import { parseGrid, Tilemap, TileFlag, type Legend } from "../src/engine/tilemap";
import { moveBody, groundBelow, MAX_FALL, type Body } from "../src/engine/physics";

const LEGEND: Legend = {
  "#": { sprite: "g", flags: TileFlag.SOLID },
  "-": { sprite: "p", flags: TileFlag.ONE_WAY },
};

function makeBody(x: number, y: number): Body {
  return { x, y, w: 10, h: 14, vx: 0, vy: 0, onGround: false, hitWall: false, hitCeiling: false };
}

function room(grid: string[]): Tilemap {
  return new Tilemap(parseGrid(grid, LEGEND));
}

describe("moveBody", () => {
  it("lands on solid ground and stops", () => {
    const map = room(["....", "....", "####"]);
    const b = makeBody(2, 0);
    for (let i = 0; i < 60; i++) {
      b.vy = Math.min(b.vy + 0.32, MAX_FALL);
      moveBody(map, b);
    }
    expect(b.onGround).toBe(true);
    expect(b.y + b.h).toBeCloseTo(32, 0); // resting on row 2 top
  });

  it("never tunnels through a floor at terminal velocity", () => {
    const map = room(["....", "....", "....", "####"]);
    const b = makeBody(2, 0);
    b.vy = MAX_FALL * 4; // absurd speed — stepped sweep must still catch the floor
    moveBody(map, b);
    expect(b.y + b.h).toBeLessThanOrEqual(48.01);
  });

  it("stops at walls and reports hitWall", () => {
    const map = room(["...#", "...#", "####"]);
    const b = makeBody(0, 18);
    b.vx = 50;
    moveBody(map, b);
    expect(b.hitWall).toBe(true);
    expect(b.x + b.w).toBeLessThanOrEqual(48.01);
  });

  it("passes through one-way platforms from below, lands from above", () => {
    const map = room(["....", "----", "....", "####"]);
    // rising through
    const up = makeBody(2, 40);
    up.vy = -6;
    moveBody(map, up);
    expect(up.hitCeiling).toBe(false);
    expect(up.y).toBeLessThan(40);
    // falling onto
    const down = makeBody(2, 0);
    for (let i = 0; i < 40; i++) {
      down.vy = Math.min(down.vy + 0.32, MAX_FALL);
      moveBody(map, down);
    }
    expect(down.onGround).toBe(true);
    expect(down.y + down.h).toBeCloseTo(16, 0); // on the platform, not the floor
  });

  it("drops through one-way platforms when dropThrough is set", () => {
    const map = room(["....", "----", "....", "####"]);
    const b = makeBody(2, 2);
    for (let i = 0; i < 60; i++) {
      b.dropThrough = true;
      b.vy = Math.min(b.vy + 0.32, MAX_FALL);
      moveBody(map, b);
    }
    expect(b.y + b.h).toBeCloseTo(48, 0); // fell to the real floor
  });
});

describe("groundBelow (coyote time)", () => {
  it("detects ground within a pixel", () => {
    const map = room(["....", "####"]);
    const grounded = makeBody(2, 2);
    expect(groundBelow(map, grounded)).toBe(true);
    const airborne = makeBody(2, -8);
    expect(groundBelow(map, airborne)).toBe(false);
  });
});
