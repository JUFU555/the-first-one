/**
 * String-art sprite baker. Sprites are authored as arrays of strings, one char
 * per pixel: '.' transparent, '1'-'4' palette slots. Baked once per
 * (sprite, palette) pair to offscreen canvases; drawing is then a plain
 * drawImage with zero per-frame cost.
 */

import { PALETTES, type PaletteName } from "../data/palettes";

export interface SpriteDef {
  w: number;
  h: number;
  palette: PaletteName; // default palette
  frames: string[][];
}

const bakeCache = new Map<string, HTMLCanvasElement[]>();

function bake(def: SpriteDef, palette: PaletteName): HTMLCanvasElement[] {
  const colors = PALETTES[palette];
  return def.frames.map((rows) => {
    const c = document.createElement("canvas");
    c.width = def.w;
    c.height = def.h;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    const img = ctx.createImageData(def.w, def.h);
    for (let y = 0; y < def.h; y++) {
      const row = rows[y] ?? "";
      for (let x = 0; x < def.w; x++) {
        const ch = row[x] ?? ".";
        if (ch < "1" || ch > "4") continue; // anything not 1-4 is transparent
        const slot = (ch.charCodeAt(0) - 49) as 0 | 1 | 2 | 3;
        const hex = colors[slot];
        const i = (y * def.w + x) * 4;
        img.data[i] = parseInt(hex.slice(1, 3), 16);
        img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
        img.data[i + 2] = parseInt(hex.slice(5, 7), 16);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}

export class SpriteSheet {
  constructor(private registry: Record<string, SpriteDef>) {}

  /** Get baked frames for a sprite, optionally palette-swapped. */
  frames(name: string, palette?: PaletteName): HTMLCanvasElement[] {
    const def = this.registry[name];
    if (!def) throw new Error(`unknown sprite ${name}`);
    const pal = palette ?? def.palette;
    const key = `${name}:${pal}`;
    let baked = bakeCache.get(key);
    if (!baked) {
      baked = bake(def, pal);
      bakeCache.set(key, baked);
    }
    return baked;
  }

  def(name: string): SpriteDef {
    const def = this.registry[name];
    if (!def) throw new Error(`unknown sprite ${name}`);
    return def;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    name: string,
    x: number,
    y: number,
    opts: { frame?: number; flipX?: boolean; palette?: PaletteName } = {},
  ): void {
    const baked = this.frames(name, opts.palette);
    const frame = baked[(opts.frame ?? 0) % baked.length];
    if (!frame) return;
    const px = Math.round(x);
    const py = Math.round(y);
    if (opts.flipX) {
      ctx.save();
      ctx.translate(px + frame.width, py);
      ctx.scale(-1, 1);
      ctx.drawImage(frame, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(frame, px, py);
    }
  }
}
