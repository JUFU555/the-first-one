/**
 * Juice: particles, floating banners, screen flash. Hitstop lives on the Loop;
 * this module owns everything else that makes hits feel amazing.
 */

import { makeRng } from "../engine/math";
import { drawText, textWidth } from "../engine/font";

const rng = makeRng(0xbeef);

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; color: string; size: number;
  gravity: number;
}

interface Banner {
  text: string; sub: string | null; life: number; maxLife: number;
}

export class Fx {
  private particles: Particle[] = [];
  private banner: Banner | null = null;
  private flashColor: string | null = null;
  private flashT = 0;

  burst(x: number, y: number, color: string, count: number, speed = 1.5): void {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const s = speed * (0.4 + rng() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 0.5,
        life: 18 + Math.floor(rng() * 14),
        maxLife: 32,
        color,
        size: rng() < 0.3 ? 2 : 1,
        gravity: 0.06,
      });
    }
  }

  sparkle(x: number, y: number, color: string): void {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * 1.8,
        vy: Math.sin(a) * 1.8,
        life: 22,
        maxLife: 22,
        color,
        size: 1,
        gravity: -0.01,
      });
    }
  }

  showBanner(text: string, sub: string | null = null, frames = 120): void {
    this.banner = { text, sub, life: frames, maxLife: frames };
  }

  flash(color: string, frames: number): void {
    this.flashColor = color;
    this.flashT = frames;
  }

  update(): void {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.banner && --this.banner.life <= 0) this.banner = null;
    if (this.flashT > 0) this.flashT--;
  }

  drawWorld(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (const p of this.particles) {
      if (p.life < p.maxLife / 4 && p.life % 2 === 0) continue; // fade by blink
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
    }
  }

  /** HUD-space overlays: banner + flash. Call after world draw. */
  drawOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    if (this.flashT > 0 && this.flashColor) {
      ctx.globalAlpha = Math.min(0.55, this.flashT / 10);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalAlpha = 1;
    }
    if (this.banner) {
      const t = this.banner.maxLife - this.banner.life;
      const slide = Math.min(1, t / 12);
      const y = Math.round(34 - (1 - slide) * 24);
      const blink = this.banner.life < 30 && this.banner.life % 8 < 4;
      if (!blink) {
        const w = Math.max(textWidth(this.banner.text), this.banner.sub ? textWidth(this.banner.sub) : 0) + 16;
        ctx.fillStyle = "rgba(11,15,26,0.85)";
        ctx.fillRect(Math.round(160 - w / 2), y - 5, w, this.banner.sub ? 22 : 14);
        drawText(ctx, this.banner.text, 160, y, "#f8f8e8", { align: "center", shadow: "#0b0f1a" });
        if (this.banner.sub) {
          drawText(ctx, this.banner.sub, 160, y + 9, "#7aa860", { align: "center" });
        }
      }
    }
  }

  clear(): void {
    this.particles = [];
    this.banner = null;
    this.flashT = 0;
  }
}
