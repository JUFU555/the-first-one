/**
 * All game drawing targets an offscreen 320x180 canvas, blitted to the visible
 * canvas at an integer scale computed against physical device pixels so the
 * pixel art stays crisp on 2x/3x iPhone displays.
 */

export const VIEW_W = 320;
export const VIEW_H = 180;

export class Renderer {
  readonly buffer: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private screen: HTMLCanvasElement;
  private screenCtx: CanvasRenderingContext2D;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  letterbox = "#0b0f1a";

  constructor(screen: HTMLCanvasElement) {
    this.screen = screen;
    this.buffer = document.createElement("canvas");
    this.buffer.width = VIEW_W;
    this.buffer.height = VIEW_H;
    const ctx = this.buffer.getContext("2d");
    const sctx = screen.getContext("2d");
    if (!ctx || !sctx) throw new Error("no 2d context");
    this.ctx = ctx;
    this.screenCtx = sctx;
    this.ctx.imageSmoothingEnabled = false;
    this.resize();
    const onResize = (): void => this.resize();
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
  }

  resize(): void {
    const vv = window.visualViewport;
    const cssW = vv ? vv.width : window.innerWidth;
    const cssH = vv ? vv.height : window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    this.scale = Math.max(1, Math.floor(Math.min(pw / VIEW_W, ph / VIEW_H)));
    this.screen.width = pw;
    this.screen.height = ph;
    this.screen.style.width = `${cssW}px`;
    this.screen.style.height = `${cssH}px`;
    this.screen.style.left = "0";
    this.screen.style.top = "0";
    this.offsetX = Math.floor((pw - VIEW_W * this.scale) / 2);
    this.offsetY = Math.floor((ph - VIEW_H * this.scale) / 2);
    this.screenCtx.imageSmoothingEnabled = false;
  }

  /** Blit the offscreen buffer to the visible canvas. */
  present(): void {
    const s = this.screenCtx;
    s.fillStyle = this.letterbox;
    s.fillRect(0, 0, this.screen.width, this.screen.height);
    s.imageSmoothingEnabled = false;
    s.drawImage(
      this.buffer,
      0, 0, VIEW_W, VIEW_H,
      this.offsetX, this.offsetY, VIEW_W * this.scale, VIEW_H * this.scale,
    );
  }

  clear(color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
