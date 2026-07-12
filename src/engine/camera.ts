import { clamp, lerp, makeRng } from "./math";
import { VIEW_W, VIEW_H } from "./renderer";

const rng = makeRng(0xcafe);

export class Camera {
  x = 0; // top-left of view in world px
  y = 0;
  private shakeT = 0;
  private shakeAmp = 0;
  /** world bounds to clamp against */
  minX = 0;
  minY = 0;
  maxX = Infinity;
  maxY = Infinity;
  lookahead = 24;
  private lookX = 0;

  setBounds(minX: number, minY: number, maxX: number, maxY: number): void {
    this.minX = minX;
    this.minY = minY;
    this.maxX = Math.max(maxX, minX + VIEW_W);
    this.maxY = Math.max(maxY, minY + VIEW_H);
  }

  snapTo(cx: number, cy: number): void {
    this.x = clamp(cx - VIEW_W / 2, this.minX, this.maxX - VIEW_W);
    this.y = clamp(cy - VIEW_H / 2, this.minY, this.maxY - VIEW_H);
  }

  /** Smooth-follow a focus point; facing = -1|0|1 for horizontal lookahead. */
  follow(cx: number, cy: number, facing: number): void {
    this.lookX = lerp(this.lookX, facing * this.lookahead, 0.08);
    const targetX = clamp(cx + this.lookX - VIEW_W / 2, this.minX, this.maxX - VIEW_W);
    this.x = lerp(this.x, targetX, 0.12);
    // vertical dead zone so jumps don't bounce the view
    const viewCy = this.y + VIEW_H / 2;
    const dead = 24;
    let ty = this.y;
    if (cy < viewCy - dead) ty = cy + dead - VIEW_H / 2;
    else if (cy > viewCy + dead) ty = cy - dead - VIEW_H / 2;
    this.y = lerp(this.y, clamp(ty, this.minY, this.maxY - VIEW_H), 0.15);
    if (this.shakeT > 0) this.shakeT--;
  }

  shake(amp: number, frames: number): void {
    this.shakeAmp = Math.max(this.shakeAmp * (this.shakeT > 0 ? 1 : 0), amp);
    this.shakeT = Math.max(this.shakeT, frames);
  }

  /** Integer draw offset including shake (HUD should NOT use this). */
  get drawX(): number {
    const s = this.shakeT > 0 ? (rng() * 2 - 1) * this.shakeAmp * (this.shakeT / 8) : 0;
    return Math.round(this.x + s);
  }
  get drawY(): number {
    const s = this.shakeT > 0 ? (rng() * 2 - 1) * this.shakeAmp * (this.shakeT / 8) * 0.6 : 0;
    return Math.round(this.y + s);
  }
}
