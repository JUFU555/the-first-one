/**
 * Non-enemy world objects: NPCs, signs, pickups, checkpoints, the Patch Blade,
 * and the firefly switches. All interaction goes through WorldApi.
 */

import { Entity, type WorldApi } from "./entity";
import { rectsOverlap } from "../engine/math";
import { drawText } from "../engine/font";

/** Talks when the player stands close and presses B/attack. */
export class Npc extends Entity {
  private bob = 0;

  constructor(
    x: number,
    y: number,
    private sprite: string,
    private scriptFor: (world: WorldApi) => string,
    private auto = false,
    private autoFlag = "",
  ) {
    super(x, y, 16, 16);
    this.layer = -1;
  }

  update(world: WorldApi): void {
    this.bob++;
    const near = Math.abs(world.player.centerX - this.centerX) < 24 &&
      Math.abs(world.player.centerY - this.centerY) < 28;
    if (near) {
      if (this.auto && !world.hasFlag(this.autoFlag)) {
        world.setFlag(this.autoFlag);
        world.talk(this.scriptFor(world));
      }
    }
  }

  get interactScript(): ((world: WorldApi) => string) {
    return this.scriptFor;
  }

  isNear(world: WorldApi): boolean {
    return Math.abs(world.player.centerX - this.centerX) < 24 &&
      Math.abs(world.player.centerY - this.centerY) < 28;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    const def = world.sprites.def(this.sprite);
    const sx = Math.round(this.centerX - def.w / 2 - camX);
    const sy = Math.round(this.body.y + this.body.h - def.h - camY);
    world.sprites.draw(ctx, this.sprite, sx, sy, {
      frame: Math.floor(this.bob / 30) % 2,
      flipX: world.player.centerX < this.centerX,
    });
    if (this.isNear(world)) {
      const t = Math.floor(this.bob / 20) % 2;
      drawText(ctx, "B", Math.round(this.centerX - camX) - 2, sy - 9 - t, "#f8e060", { shadow: "#0b0f1a" });
    }
  }
}

/** A sign — same interaction as an NPC, drawn as a wooden post. */
export class Sign extends Entity {
  private bob = 0;
  constructor(x: number, y: number, private script: string) {
    super(x, y, 12, 12);
    this.layer = -1;
  }

  isNear(world: WorldApi): boolean {
    return Math.abs(world.player.centerX - this.centerX) < 18 &&
      Math.abs(world.player.centerY - this.centerY) < 24;
  }

  get interactScript(): string {
    return this.script;
  }

  update(_world: WorldApi): void {
    this.bob++;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    const x = Math.round(this.body.x - camX);
    const y = Math.round(this.body.y - camY);
    ctx.fillStyle = "#5c5220";
    ctx.fillRect(x + 5, y + 4, 2, 8);
    ctx.fillStyle = "#a89a4a";
    ctx.fillRect(x, y, 12, 6);
    ctx.fillStyle = "#5c5220";
    ctx.fillRect(x + 2, y + 2, 8, 1);
    ctx.fillRect(x + 2, y + 4, 6, 1);
    if (this.isNear(world)) {
      const t = Math.floor(this.bob / 20) % 2;
      drawText(ctx, "B", x + 4, y - 8 - t, "#f8e060", { shadow: "#0b0f1a" });
    }
  }
}

/** The Patch Blade, waiting in a stone. */
export class SwordPickup extends Entity {
  private t = 0;
  constructor(x: number, y: number) {
    super(x, y, 16, 16);
    this.layer = -1;
  }

  update(world: WorldApi): void {
    this.t++;
    if (!world.hasFlag("has_sword") && rectsOverlap(this.body, world.player.body)) {
      world.talk("sword_pickup");
      world.fx.sparkle(this.centerX, this.centerY - 4, "#f8f8e8");
      world.sfx("secret");
    }
    if (world.hasFlag("has_sword")) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const x = Math.round(this.body.x - camX);
    const y = Math.round(this.body.y - camY);
    // stone
    ctx.fillStyle = "#2a3a6b";
    ctx.fillRect(x + 2, y + 10, 12, 6);
    ctx.fillStyle = "#16213e";
    ctx.fillRect(x + 4, y + 12, 8, 4);
    // blade (glints)
    const glint = Math.floor(this.t / 30) % 2 === 0;
    ctx.fillStyle = glint ? "#f8f8e8" : "#c8c8c8";
    ctx.fillRect(x + 7, y, 2, 11);
    ctx.fillStyle = "#8a8a8a";
    ctx.fillRect(x + 5, y + 8, 6, 2);
    if (glint) {
      ctx.fillStyle = "#f8f8e8";
      ctx.fillRect(x + 10, y + 1, 1, 1);
    }
  }
}

/** Dev Coin — the world's currency-less collectible. Persisted by id. */
export class Coin extends Entity {
  private t = 0;
  constructor(x: number, y: number, private id: string) {
    super(x, y, 10, 10);
    this.layer = -1;
  }

  update(world: WorldApi): void {
    this.t++;
    if (world.isCollected(this.id)) {
      this.dead = true;
      return;
    }
    if (rectsOverlap(this.body, world.player.body)) {
      if (world.collect(this.id)) {
        world.sfx("coin");
        world.fx.sparkle(this.centerX, this.centerY, "#e8dc90");
        this.dead = true;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    const bob = Math.sin(this.t / 15) * 1.5;
    world.sprites.draw(ctx, "dev_coin", Math.round(this.body.x - 3 - camX), Math.round(this.body.y - 3 + bob - camY), {
      frame: Math.floor(this.t / 12) % 2,
    });
  }
}

/** Golden Cartridge piece — one per world, the big secret. */
export class Cartridge extends Entity {
  private t = 0;
  constructor(x: number, y: number, private id: string) {
    super(x, y, 14, 14);
    this.layer = -1;
  }

  update(world: WorldApi): void {
    this.t++;
    if (world.isCollected(this.id)) {
      this.dead = true;
      return;
    }
    if (rectsOverlap(this.body, world.player.body)) {
      if (world.collect(this.id)) {
        world.sfx("secret");
        world.fx.sparkle(this.centerX, this.centerY, "#f8e060");
        world.talk("cartridge_found");
        this.dead = true;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    const bob = Math.sin(this.t / 20) * 2;
    world.sprites.draw(ctx, "cartridge", Math.round(this.body.x - 1 - camX), Math.round(this.body.y - 1 + bob - camY));
    if (this.t % 40 < 4) {
      world.fx.sparkle(this.centerX + (this.t % 80 < 40 ? -6 : 6), this.centerY - 4, "#f8e060");
    }
  }
}

/** Checkpoint — a save flag planted in the ground. */
export class Checkpoint extends Entity {
  private lit = false;
  private t = 0;
  constructor(x: number, y: number, readonly id: string, private onActivate: (cp: Checkpoint) => void) {
    super(x, y, 12, 16);
    this.layer = -1;
  }

  update(world: WorldApi): void {
    this.t++;
    if (!this.lit && rectsOverlap(this.body, world.player.body)) {
      this.lit = true;
      this.onActivate(this);
      world.sfx("checkpoint");
      world.fx.sparkle(this.centerX, this.centerY - 6, "#7aa860");
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const x = Math.round(this.body.x - camX);
    const y = Math.round(this.body.y - camY);
    ctx.fillStyle = "#5c5220";
    ctx.fillRect(x + 5, y, 2, 16);
    ctx.fillStyle = this.lit ? "#a8d878" : "#3d6647";
    const wave = this.lit ? Math.sin(this.t / 10) * 1 : 0;
    ctx.fillRect(x + 7, y + 1 + wave, 5, 4);
  }
}

/** Firefly switch puzzle: hit them with your sword in the order they blink. */
export interface SwitchGroup {
  flag: string;
  total: number;
  progress: number;
}

export class FireflySwitch extends Entity {
  private t = 0;
  private hitCd = 0;
  constructor(x: number, y: number, readonly group: SwitchGroup, readonly index: number) {
    super(x + 2, y + 2, 12, 14);
  }

  update(world: WorldApi): void {
    this.t++;
    if (this.hitCd > 0) this.hitCd--;
    if (world.hasFlag(this.group.flag)) return;
    for (const hb of world.playerHitboxes) {
      if (this.hitCd === 0 && rectsOverlap(hb.rect, this.body)) {
        this.hitCd = 20;
        if (this.index === this.group.progress) {
          this.group.progress++;
          world.sfx("select");
          world.fx.sparkle(this.centerX, this.centerY, "#a8d878");
          if (this.group.progress >= this.group.total) {
            world.setFlag(this.group.flag);
            world.sfx("secret");
            world.fx.showBanner("THE BRIDGE RENDERS!", null, 90);
            world.camera.shake(2, 10);
          }
        } else {
          this.group.progress = 0;
          world.sfx("riddleWrong");
          world.fx.burst(this.centerX, this.centerY, "#d84a5a", 5, 0.8);
        }
        break;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    const x = Math.round(this.body.x - camX);
    const y = Math.round(this.body.y - camY);
    const done = world.hasFlag(this.group.flag);
    const litByProgress = this.index < this.group.progress;
    // the firefly blinks in sequence order: switch i blinks during window i
    const cycle = Math.floor(this.t / 40) % (this.group.total + 1);
    const blinking = !done && cycle === this.index;
    ctx.fillStyle = "#16213e";
    ctx.fillRect(x + 2, y + 4, 8, 8);
    ctx.fillStyle = done || litByProgress ? "#a8d878" : blinking ? "#f8e060" : "#2a3a6b";
    ctx.fillRect(x + 4, y + 6, 4, 4);
    if (blinking) {
      ctx.fillStyle = "#f8e060";
      ctx.fillRect(x + 5, y + 1, 2, 2);
    }
  }
}
