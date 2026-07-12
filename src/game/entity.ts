/**
 * Entity base + the WorldApi every entity gets each step. Entities are simple
 * subclasses with tiny explicit state machines — no ECS at this scope.
 */

import type { Body } from "../engine/physics";
import type { Tilemap } from "../engine/tilemap";
import type { Camera } from "../engine/camera";
import type { SpriteSheet } from "../engine/sprites";
import type { Fx } from "./fx";
import type { EnemyDef } from "../data/enemies";
import type { Rect } from "../engine/math";
import type { SfxName } from "../engine/audio/sfx";

export interface HitBox {
  rect: Rect;
  damage: number;
  /** horizontal knockback direction (-1 | 1) */
  dir: number;
  /** entity that produced this hitbox (for parry-stun and hit lists) */
  owner: Entity | null;
  /** can the player parry this? (projectiles/melee yes, contact no) */
  parryable: boolean;
}

export interface PlayerView {
  body: Body;
  facing: number;
  hp: number;
  /** true during parry active window */
  parrying: boolean;
  /** true during roll i-frames */
  invulnerable: boolean;
  centerX: number;
  centerY: number;
}

export interface WorldApi {
  map: Tilemap;
  fx: Fx;
  camera: Camera;
  sprites: SpriteSheet;
  player: PlayerView;
  rng: () => number;
  /** freeze simulation for n steps (render continues) */
  hitstop(frames: number): void;
  spawn(e: Entity): void;
  /** enemy attack hitboxes for this step (enemies push, combat resolves) */
  enemyHitboxes: HitBox[];
  /** player attack hitboxes for this step */
  playerHitboxes: HitBox[];
  damagePlayer(dmg: number, fromX: number, parryable: boolean, attacker: Entity | null): void;
  onEnemyKilled(def: EnemyDef, x: number, y: number): void;
  setFlag(flag: string): void;
  clearFlag(flag: string): void;
  hasFlag(flag: string): boolean;
  collect(id: string): boolean; // returns false if already collected
  isCollected(id: string): boolean;
  sfx(name: SfxName): void;
  /** step counter since room load */
  time: number;
  /** open dialogue by script id */
  talk(scriptId: string): void;
  breakTileAt(worldX: number, worldY: number): void;
}

export abstract class Entity {
  body: Body;
  dead = false;
  facing = 1;
  /** draw order: lower first */
  layer = 0;

  constructor(x: number, y: number, w: number, h: number) {
    this.body = { x, y, w, h, vx: 0, vy: 0, onGround: false, hitWall: false, hitCeiling: false };
  }

  get centerX(): number {
    return this.body.x + this.body.w / 2;
  }
  get centerY(): number {
    return this.body.y + this.body.h / 2;
  }

  abstract update(world: WorldApi): void;
  abstract draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void;
}
