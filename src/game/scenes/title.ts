/**
 * Title screen. First tap unlocks iOS audio; then START / NEW GAME cursor.
 * The logo sits over the void grid — the world waiting to be finished.
 */

import { drawText, textWidth } from "../../engine/font";
import type { Input } from "../../engine/input";
import { VIEW_W, VIEW_H, type Renderer } from "../../engine/renderer";
import { PALETTES } from "../../data/palettes";
import { makeRng } from "../../engine/math";

const rng = makeRng(0x7777);
const stars: { x: number; y: number; p: number }[] = [];
for (let i = 0; i < 40; i++) {
  stars.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, p: rng() });
}

export class TitleScene {
  private t = 0;
  private tapped = false;
  private cursor = 0;
  done: "start" | "new" | null = null;

  constructor(private hasSave: boolean) {}

  update(input: Input): void {
    this.t++;
    if (!this.tapped) {
      if (input.pressed("jump") || input.pressed("attack") || input.pressed("pause") || input.pressed("roll")) {
        this.tapped = true;
        input.consumeBuffer("jump");
        input.consumeBuffer("attack");
      }
      return;
    }
    const items = this.hasSave ? 2 : 1;
    if (input.pressed("down") || input.pressed("up")) this.cursor = (this.cursor + 1) % items;
    if (input.pressed("jump") || input.pressed("attack")) {
      input.consumeBuffer("jump");
      input.consumeBuffer("attack");
      this.done = this.hasSave && this.cursor === 0 ? "start" : "new";
    }
  }

  render(r: Renderer): void {
    const ctx = r.ctx;
    const grid = PALETTES.void_grid;
    r.letterbox = grid[0];
    r.clear(grid[0]);

    // drifting void grid
    ctx.strokeStyle = grid[1];
    const off = (this.t * 0.15) % 24;
    for (let x = -off; x < VIEW_W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, VIEW_H);
      ctx.stroke();
    }
    for (let y = -off; y < VIEW_H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(VIEW_W, Math.round(y) + 0.5);
      ctx.stroke();
    }
    // twinkling "unrendered pixels"
    for (const s of stars) {
      if ((this.t / 30 + s.p * 4) % 4 < 2.5) {
        ctx.fillStyle = s.p > 0.7 ? grid[3] : grid[2];
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
      }
    }

    // logo: big pixel text, double-scaled by drawing twice offset
    const title = "THE FIRST ONE";
    const scale = 3;
    const tw = textWidth(title) * scale;
    ctx.save();
    ctx.translate(Math.round(VIEW_W / 2 - tw / 2), 46);
    ctx.scale(scale, scale);
    drawText(ctx, title, 0, 1, grid[1]);
    drawText(ctx, title, 0, 0, "#f8f8e8");
    ctx.restore();

    drawText(ctx, "AN UNFINISHED WORLD NEEDS A FIRST ONE", VIEW_W / 2, 78, "#4a5fa8", { align: "center" });

    if (!this.tapped) {
      if (Math.floor(this.t / 30) % 2 === 0) {
        drawText(ctx, "TAP TO START", VIEW_W / 2, 120, "#f8e060", { align: "center" });
      }
    } else {
      const items = this.hasSave ? ["CONTINUE", "NEW GAME"] : ["NEW GAME"];
      items.forEach((item, i) => {
        const y = 114 + i * 14;
        const sel = i === this.cursor;
        if (sel) drawText(ctx, ">", VIEW_W / 2 - 34, y, "#f8e060");
        drawText(ctx, item, VIEW_W / 2 - 24, y, sel ? "#f8f8e8" : "#4a5fa8");
      });
    }

    drawText(ctx, "A GAME BY JULIAN + ENZO", VIEW_W / 2, VIEW_H - 14, grid[2], { align: "center" });
  }
}
