/**
 * Unified action state from keyboard (desktop dev) and the DOM touch overlay.
 * `pressed` is edge-triggered per fixed step; jump/attack also record a
 * buffered timestamp so the game can honor slightly-early presses (~100ms).
 */

export type Action = "left" | "right" | "up" | "down" | "jump" | "attack" | "roll" | "pause";

const KEY_MAP: Record<string, Action> = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyZ: "jump",
  KeyX: "attack", KeyJ: "attack",
  KeyC: "roll", KeyK: "roll", ShiftLeft: "roll",
  Escape: "pause", KeyP: "pause",
};

const ALL_ACTIONS: Action[] = ["left", "right", "up", "down", "jump", "attack", "roll", "pause"];
export const BUFFER_MS = 100;

interface ActionState {
  held: boolean;
  pressed: boolean; // true for exactly one fixed step
  bufferedAt: number; // performance.now() of last press
}

export class Input {
  private state = new Map<Action, ActionState>();
  private pendingPress = new Set<Action>();
  /** True once any touch happens — used to show touch controls. */
  touchMode = false;

  constructor() {
    for (const a of ALL_ACTIONS) {
      this.state.set(a, { held: false, pressed: false, bufferedAt: -Infinity });
    }
    window.addEventListener("keydown", (e) => {
      const a = KEY_MAP[e.code];
      if (!a) return;
      e.preventDefault();
      if (!this.get(a).held) this.press(a);
      this.get(a).held = true;
    });
    window.addEventListener("keyup", (e) => {
      const a = KEY_MAP[e.code];
      if (!a) return;
      this.get(a).held = false;
    });
    window.addEventListener("blur", () => this.releaseAll());
  }

  private get(a: Action): ActionState {
    const s = this.state.get(a);
    if (!s) throw new Error(`unknown action ${a}`);
    return s;
  }

  /** Wire the DOM touch overlay. Call once at boot. */
  attachTouch(): void {
    const bind = (id: string, action: Action): void => {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e: PointerEvent): void => {
        e.preventDefault();
        this.enableTouchMode();
        el.classList.add("pressed");
        el.setPointerCapture(e.pointerId);
        if (!this.get(action).held) this.press(action);
        this.get(action).held = true;
      };
      const up = (e: PointerEvent): void => {
        e.preventDefault();
        el.classList.remove("pressed");
        this.get(action).held = false;
      };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    };
    bind("btnA", "jump");
    bind("btnB", "attack");
    bind("btnR", "roll");
    this.attachDpad();
    // First touch anywhere reveals controls (covers title-screen taps).
    window.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") this.enableTouchMode();
    }, { once: false });
  }

  /** One wide slab; the touched half sets direction and sliding switches halves. */
  private attachDpad(): void {
    const pad = document.getElementById("dpad");
    const halfL = document.getElementById("dpadL");
    const halfR = document.getElementById("dpadR");
    if (!pad || !halfL || !halfR) return;
    const active = new Map<number, Action>(); // pointerId -> current direction
    const setDir = (pointerId: number, dir: Action | null): void => {
      const prev = active.get(pointerId);
      if (prev === dir) return;
      if (prev) {
        // only release if no other pointer holds the same direction
        active.delete(pointerId);
        if (![...active.values()].includes(prev)) {
          this.get(prev).held = false;
          (prev === "left" ? halfL : halfR).classList.remove("pressed");
        }
      }
      if (dir) {
        active.set(pointerId, dir);
        if (!this.get(dir).held) this.press(dir);
        this.get(dir).held = true;
        (dir === "left" ? halfL : halfR).classList.add("pressed");
      }
    };
    const dirFromEvent = (e: PointerEvent): Action => {
      const r = pad.getBoundingClientRect();
      return e.clientX < r.left + r.width / 2 ? "left" : "right";
    };
    pad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.enableTouchMode();
      pad.setPointerCapture(e.pointerId);
      setDir(e.pointerId, dirFromEvent(e));
    });
    pad.addEventListener("pointermove", (e) => {
      if (active.has(e.pointerId)) setDir(e.pointerId, dirFromEvent(e));
    });
    const end = (e: PointerEvent): void => setDir(e.pointerId, null);
    pad.addEventListener("pointerup", end);
    pad.addEventListener("pointercancel", end);
  }

  private enableTouchMode(): void {
    if (this.touchMode) return;
    this.touchMode = true;
    document.body.classList.add("touch");
  }

  private press(a: Action): void {
    this.pendingPress.add(a);
    this.get(a).bufferedAt = performance.now();
  }

  private releaseAll(): void {
    for (const s of this.state.values()) s.held = false;
  }

  /** Call once at the START of each fixed step. */
  beginStep(): void {
    for (const s of this.state.values()) s.pressed = false;
    for (const a of this.pendingPress) this.get(a).pressed = true;
    this.pendingPress.clear();
  }

  held(a: Action): boolean {
    return this.get(a).held;
  }

  pressed(a: Action): boolean {
    return this.get(a).pressed;
  }

  /** True if the action was pressed within the last BUFFER_MS. */
  buffered(a: Action): boolean {
    return performance.now() - this.get(a).bufferedAt <= BUFFER_MS;
  }

  /** Consume the buffer so one press can't trigger twice. */
  consumeBuffer(a: Action): void {
    this.get(a).bufferedAt = -Infinity;
  }

  axisX(): number {
    return (this.held("right") ? 1 : 0) - (this.held("left") ? 1 : 0);
  }
}
