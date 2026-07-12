/**
 * Hearts, sword tier gem, coin count, area banner. Drawn in screen space —
 * never shaken by the camera.
 */

import { drawText } from "../engine/font";
import { PALETTES, swordPalette } from "../data/palettes";
import type { SpriteSheet } from "../engine/sprites";
import { VIEW_W } from "../engine/renderer";

export class Hud {
  private areaName: string | null = null;
  private areaT = 0;

  showArea(name: string): void {
    this.areaName = name;
    this.areaT = 150;
  }

  update(): void {
    if (this.areaT > 0) this.areaT--;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteSheet,
    hp: number,
    maxHp: number,
    swordTier: number,
    hasSword: boolean,
    coins: number,
  ): void {
    // hearts (each = 2 hp)
    const hearts = Math.ceil(maxHp / 2);
    for (let i = 0; i < hearts; i++) {
      const filled = hp - i * 2;
      const frame = filled >= 2 ? 0 : filled === 1 ? 1 : 2;
      sprites.draw(ctx, "heart", 6 + i * 10, 5, { frame });
    }
    // sword tier gem
    if (hasSword) {
      const pal = PALETTES[swordPalette(swordTier)];
      const x = 8;
      const y = 16;
      ctx.fillStyle = pal[3];
      ctx.fillRect(x + 2, y, 2, 7);
      ctx.fillStyle = pal[2];
      ctx.fillRect(x, y + 5, 6, 2);
      drawText(ctx, `LV${swordTier}`, x + 9, y + 1, pal[3], { shadow: "#0b0f1a" });
    }
    // coins
    if (coins > 0) {
      drawText(ctx, `${coins}*`, VIEW_W - 8, 6, "#e8dc90", { align: "right", shadow: "#0b0f1a" });
    }
    // area banner
    if (this.areaName && this.areaT > 0) {
      const t = 150 - this.areaT;
      const alpha = this.areaT < 30 ? this.areaT / 30 : t < 15 ? t / 15 : 1;
      ctx.globalAlpha = alpha;
      drawText(ctx, this.areaName, VIEW_W / 2, 56, "#f8f8e8", { align: "center", shadow: "#0b0f1a" });
      ctx.globalAlpha = 1;
    }
  }
}
