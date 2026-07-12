/**
 * Fixed-timestep game loop (60Hz simulation) driven by requestAnimationFrame.
 * Simulation timing is identical on 120Hz ProMotion, 60Hz, and 30Hz Low Power Mode.
 * A watchdog interval keeps the sim stepping if rAF stalls while the page is
 * visible (some embedded/headless browsers only fire rAF on demand).
 */

export const STEP_MS = 1000 / 60;
const MAX_STEPS = 5; // spiral-of-death guard after tab suspension
const WATCHDOG_MS = 100;

export interface LoopClient {
  update(): void; // one fixed 60Hz step
  render(): void; // once per rAF
}

export class Loop {
  private acc = 0;
  private last = 0;
  private rafId = 0;
  private watchdogId: number | null = null;
  private lastTickAt = 0;
  private running = false;
  /** When > 0, simulation freezes for this many steps (hitstop). Render continues. */
  hitstop = 0;

  constructor(private client: LoopClient) {}

  private tick(now: number): void {
    this.lastTickAt = performance.now();
    this.acc += now - this.last;
    this.last = now;
    let steps = 0;
    // a thrown frame must never silently kill the game — log and keep going
    try {
      while (this.acc >= STEP_MS && steps < MAX_STEPS) {
        if (this.hitstop > 0) {
          this.hitstop--;
        } else {
          this.client.update();
        }
        this.acc -= STEP_MS;
        steps++;
      }
      if (this.acc >= STEP_MS) this.acc = 0; // dropped frames beyond the clamp
      this.client.render();
    } catch (err) {
      console.error("[loop]", err);
      this.acc = 0;
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    const frame = (now: number): void => {
      if (!this.running) return;
      this.tick(now);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
    // watchdog: if rAF hasn't fired recently and we're visible, step manually
    this.watchdogId = window.setInterval(() => {
      if (!this.running || document.visibilityState !== "visible") return;
      if (performance.now() - this.lastTickAt > WATCHDOG_MS) {
        this.tick(performance.now());
      }
    }, WATCHDOG_MS / 2);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    if (this.watchdogId !== null) clearInterval(this.watchdogId);
    this.watchdogId = null;
  }

  /** Call on visibilitychange -> visible so a suspended tab doesn't fast-forward. */
  resetClock(): void {
    this.last = performance.now();
    this.acc = 0;
  }
}
