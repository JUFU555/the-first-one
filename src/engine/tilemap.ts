/**
 * Rooms are authored as text grids (one char per 16x16 tile) plus a legend
 * mapping chars to tile sprites and collision flags. Collision queries go
 * through flags, never tile ids.
 */

export const TILE = 16;

export const enum TileFlag {
  NONE = 0,
  SOLID = 1 << 0,
  ONE_WAY = 1 << 1,
  HAZARD = 1 << 2,
  BREAKABLE = 1 << 3,
}

export interface TileDef {
  sprite: string | null; // null = invisible (air, markers)
  flags: TileFlag;
}

export type Legend = Record<string, TileDef>;

export interface ParsedMap {
  cols: number;
  rows: number;
  /** flags[row][col] */
  flags: Uint8Array[];
  /** sprite name per cell or null */
  sprites: (string | null)[][];
  /** marker positions: char -> list of {col,row} for chars not in legend but in markers set */
  markers: Map<string, { col: number; row: number }[]>;
}

const MARKER_CHARS = new Set(["s", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);

export function parseGrid(grid: string[], legend: Legend): ParsedMap {
  const rows = grid.length;
  const cols = Math.max(...grid.map((r) => r.length));
  const flags: Uint8Array[] = [];
  const sprites: (string | null)[][] = [];
  const markers = new Map<string, { col: number; row: number }[]>();
  for (let r = 0; r < rows; r++) {
    const frow = new Uint8Array(cols);
    const srow: (string | null)[] = new Array<string | null>(cols).fill(null);
    const line = grid[r] ?? "";
    for (let c = 0; c < cols; c++) {
      const ch = line[c] ?? ".";
      const def = legend[ch];
      if (def) {
        frow[c] = def.flags;
        srow[c] = def.sprite;
      } else if (ch !== "." && MARKER_CHARS.has(ch)) {
        const list = markers.get(ch) ?? [];
        list.push({ col: c, row: r });
        markers.set(ch, list);
      }
    }
    flags.push(frow);
    sprites.push(srow);
  }
  return { cols, rows, flags, sprites, markers };
}

export class Tilemap {
  constructor(public map: ParsedMap) {}

  get pixelWidth(): number {
    return this.map.cols * TILE;
  }
  get pixelHeight(): number {
    return this.map.rows * TILE;
  }

  flagsAt(col: number, row: number): number {
    if (row < 0 || row >= this.map.rows) return TileFlag.NONE;
    // treat horizontal out-of-bounds as solid so entities can't walk off the world
    if (col < 0 || col >= this.map.cols) return TileFlag.SOLID;
    return this.map.flags[row]?.[col] ?? TileFlag.NONE;
  }

  setTile(col: number, row: number, def: TileDef | null): void {
    if (row < 0 || row >= this.map.rows || col < 0 || col >= this.map.cols) return;
    const frow = this.map.flags[row];
    const srow = this.map.sprites[row];
    if (!frow || !srow) return;
    frow[col] = def ? def.flags : TileFlag.NONE;
    srow[col] = def ? def.sprite : null;
  }
}
