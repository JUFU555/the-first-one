import { describe, it, expect } from "vitest";
import { parseGrid, Tilemap, TileFlag, type Legend } from "../src/engine/tilemap";

const LEGEND: Legend = {
  "#": { sprite: "ground", flags: TileFlag.SOLID },
  "-": { sprite: "plat", flags: TileFlag.ONE_WAY },
  "^": { sprite: "spike", flags: TileFlag.HAZARD },
  B: { sprite: "crack", flags: TileFlag.SOLID | TileFlag.BREAKABLE },
};

describe("parseGrid", () => {
  it("maps legend chars to flags and records markers", () => {
    const map = parseGrid(
      [
        ".1..",
        "s.2.",
        "#-^B",
      ],
      LEGEND,
    );
    expect(map.cols).toBe(4);
    expect(map.rows).toBe(3);
    expect(map.flags[2]?.[0]).toBe(TileFlag.SOLID);
    expect(map.flags[2]?.[1]).toBe(TileFlag.ONE_WAY);
    expect(map.flags[2]?.[2]).toBe(TileFlag.HAZARD);
    expect(map.flags[2]?.[3]).toBe(TileFlag.SOLID | TileFlag.BREAKABLE);
    expect(map.markers.get("1")).toEqual([{ col: 1, row: 0 }]);
    expect(map.markers.get("s")).toEqual([{ col: 0, row: 1 }]);
    expect(map.markers.get("2")).toEqual([{ col: 2, row: 1 }]);
  });

  it("repeated markers spawn one entry per cell", () => {
    const map = parseGrid(["4..4", "####"], LEGEND);
    expect(map.markers.get("4")).toHaveLength(2);
  });

  it("pads short rows with air", () => {
    const map = parseGrid(["##", "####"], LEGEND);
    expect(map.cols).toBe(4);
    expect(map.flags[0]?.[3]).toBe(TileFlag.NONE);
  });
});

describe("Tilemap queries", () => {
  const tm = new Tilemap(parseGrid(["....", "####"], LEGEND));

  it("treats horizontal out-of-bounds as solid (world edges)", () => {
    expect(tm.flagsAt(-1, 0)).toBe(TileFlag.SOLID);
    expect(tm.flagsAt(99, 0)).toBe(TileFlag.SOLID);
  });

  it("treats vertical out-of-bounds as air (jump/fall space)", () => {
    expect(tm.flagsAt(0, -1)).toBe(TileFlag.NONE);
    expect(tm.flagsAt(0, 99)).toBe(TileFlag.NONE);
  });

  it("setTile clears breakables", () => {
    const m = new Tilemap(parseGrid(["B"], LEGEND));
    expect(m.flagsAt(0, 0) & TileFlag.BREAKABLE).toBeTruthy();
    m.setTile(0, 0, null);
    expect(m.flagsAt(0, 0)).toBe(TileFlag.NONE);
  });
});
