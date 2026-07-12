/**
 * Enemy entities. Each is a tiny explicit state machine. The shared Enemy base
 * handles hp, hurt flash, knockback, stun (from parries) and death; subclasses
 * only write behavior. Telegraph discipline: every parryable attack shows
 * >= 18 frames of windup (white flash) before the hitbox exists.
 */

import { Entity, type WorldApi, type HitBox } from "./entity";
import { enemyDef, type EnemyDef } from "../data/enemies";
import { moveBody, GRAVITY, MAX_FALL } from "../engine/physics";
import { rectsOverlap } from "../engine/math";
import { TILE, TileFlag } from "../engine/tilemap";
import { HITSTOP_HIT, HITSTOP_KILL, PARRY_STUN } from "./combat";

export abstract class Enemy extends Entity {
  def: EnemyDef;
  hp: number;
  hurtT = 0;
  stunT = 0;
  protected animT = 0;
  protected windup = 0; // >0 while telegraphing
  /** while true (during deliberate attacks) the body deals no contact damage —
   *  the attack hitbox is the threat, so parries actually work */
  protected suppressContact = false;

  constructor(defId: string, x: number, y: number) {
    const def = enemyDef(defId);
    super(x, y, def.w, def.h);
    this.def = def;
    this.hp = def.hp;
  }

  /** subclass behavior when not hurt/stunned */
  protected abstract behave(world: WorldApi): void;

  update(world: WorldApi): void {
    this.animT++;
    if (this.hurtT > 0) this.hurtT--;
    if (this.stunT > 0) {
      this.stunT--;
      this.applyGravityAndMove(world);
      return;
    }
    // take player hits
    for (const hb of world.playerHitboxes) {
      if (this.hurtT > 0) break;
      if (rectsOverlap(hb.rect, this.body)) {
        this.takeHit(hb, world);
        break;
      }
    }
    if (this.dead) return;
    this.behave(world);
    // contact damage (suppressed during deliberate attacks so parry wins)
    if (!this.suppressContact && this.hurtT === 0 && rectsOverlap(this.body, world.player.body)) {
      world.damagePlayer(this.def.contactDamage, this.centerX, false, this);
    }
  }

  protected applyGravityAndMove(world: WorldApi): void {
    this.body.vy = Math.min(this.body.vy + GRAVITY, MAX_FALL);
    moveBody(world.map, this.body);
  }

  protected takeHit(hb: HitBox, world: WorldApi): void {
    this.hp -= hb.damage;
    this.hurtT = 14;
    this.windup = 0;
    this.body.vx = hb.dir * 2.2;
    this.body.vy = -1.2;
    world.fx.burst(this.centerX, this.centerY, "#e888a0", 6);
    world.camera.shake(2, 6);
    if (this.hp <= 0) {
      this.dead = true;
      world.hitstop(HITSTOP_KILL);
      world.sfx("kill");
      world.fx.burst(this.centerX, this.centerY, "#e888a0", 14, 2.2);
      world.onEnemyKilled(this.def, this.centerX, this.centerY);
    } else {
      world.hitstop(HITSTOP_HIT);
      world.sfx("hit");
    }
  }

  /** called by play scene when the player parries this enemy's attack */
  onParried(): void {
    this.stunT = PARRY_STUN;
    this.windup = 0;
  }

  protected pushAttack(world: WorldApi, rect: { x: number; y: number; w: number; h: number }, parryable: boolean): void {
    world.enemyHitboxes.push({
      rect,
      damage: this.def.attackDamage,
      dir: world.player.centerX < this.centerX ? -1 : 1,
      owner: this,
      parryable,
    });
  }

  protected facePlayer(world: WorldApi): void {
    this.facing = world.player.centerX < this.centerX ? -1 : 1;
  }

  protected distToPlayer(world: WorldApi): number {
    return Math.hypot(world.player.centerX - this.centerX, world.player.centerY - this.centerY);
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    if (this.hurtT > 0 && this.hurtT % 4 < 2) return;
    const spriteH = world.sprites.def(this.def.sprite).h;
    const spriteW = world.sprites.def(this.def.sprite).w;
    const sx = Math.round(this.centerX - spriteW / 2 - camX);
    const sy = Math.round(this.body.y + this.body.h - spriteH - camY);
    // telegraph: white flash while winding up (parryable = learnable)
    const flashing = this.windup > 0 && this.animT % 6 < 3;
    world.sprites.draw(ctx, this.def.sprite, sx, sy, {
      frame: Math.floor(this.animT / 10) % 2,
      flipX: this.facing < 0,
      palette: flashing ? "hud" : undefined,
    });
    if (this.stunT > 0 && this.animT % 10 < 5) {
      ctx.fillStyle = "#f8e060";
      ctx.fillRect(sx + 2, sy - 4, 2, 2);
      ctx.fillRect(sx + spriteW - 4, sy - 3, 2, 2);
    }
  }
}

/** Bloop: hops around, turns at edges. Pure contact enemy. */
export class Hopper extends Enemy {
  private hopT = 0;

  protected behave(world: WorldApi): void {
    this.hopT++;
    if (this.body.onGround) {
      this.body.vx = 0;
      if (this.hopT > 70) {
        this.hopT = 0;
        this.body.vy = -2.6;
        this.body.vx = this.facing * this.def.speed * 2;
      }
    }
    if (this.body.hitWall) this.facing *= -1;
    this.applyGravityAndMove(world);
    if (this.body.onGround && this.edgeAhead(world)) this.facing *= -1;
  }

  protected edgeAhead(world: WorldApi): boolean {
    const px = this.facing > 0 ? this.body.x + this.body.w + 2 : this.body.x - 2;
    const col = Math.floor(px / TILE);
    const row = Math.floor((this.body.y + this.body.h + 2) / TILE);
    return (world.map.flagsAt(col, row) & (TileFlag.SOLID | TileFlag.ONE_WAY)) === 0;
  }
}

/** Cursor: waits, telegraphs, then darts at the player in a straight line. */
export class Chaser extends Enemy {
  private state: "idle" | "windup" | "dash" | "recover" = "idle";
  private stateT = 0;
  private dashVx = 0;

  protected behave(world: WorldApi): void {
    this.stateT++;
    switch (this.state) {
      case "idle":
        this.facePlayer(world);
        this.body.vx = 0;
        if (this.distToPlayer(world) < this.def.aggroRange && this.stateT > 30) {
          this.state = "windup";
          this.stateT = 0;
          this.windup = this.def.windupFrames;
        }
        break;
      case "windup":
        this.body.vx = -this.facing * 0.2; // rear back
        if (this.stateT >= this.def.windupFrames) {
          this.state = "dash";
          this.stateT = 0;
          this.windup = 0;
          this.dashVx = this.facing * this.def.speed;
          this.suppressContact = true;
        }
        break;
      case "dash": {
        this.body.vx = this.dashVx;
        // the dash itself is the attack — parryable
        this.pushAttack(world, {
          x: this.body.x - 2, y: this.body.y - 2,
          w: this.body.w + 4, h: this.body.h + 4,
        }, true);
        if (this.stateT > 60 || this.body.hitWall) {
          this.state = "recover";
          this.stateT = 0;
        }
        break;
      }
      case "recover":
        this.body.vx *= 0.8;
        if (this.stateT > 40) {
          this.state = "idle";
          this.stateT = 0;
          this.suppressContact = false;
        }
        break;
    }
    this.applyGravityAndMove(world);
    if (this.windup > 0) this.windup--;
  }
}

/** Lagbat: flies toward the player in stutter-steps — teleports mid-swoop. */
export class Flier extends Enemy {
  private homeY: number;
  private freezeT = 0;

  constructor(defId: string, x: number, y: number) {
    super(defId, x, y);
    this.homeY = y;
  }

  protected behave(world: WorldApi): void {
    const d = this.distToPlayer(world);
    if (this.freezeT > 0) {
      // "lag": frozen in place, then snaps forward
      this.freezeT--;
      if (this.freezeT === 0 && d < this.def.aggroRange) {
        const dx = world.player.centerX - this.centerX;
        const dy = world.player.centerY - this.centerY;
        const len = Math.max(1, Math.hypot(dx, dy));
        this.body.x += (dx / len) * 14; // teleport hop
        this.body.y += (dy / len) * 14;
        world.fx.burst(this.centerX, this.centerY, "#4a5fa8", 4, 0.8);
      }
      return;
    }
    if (d < this.def.aggroRange) {
      this.facePlayer(world);
      const dx = world.player.centerX - this.centerX;
      const dy = world.player.centerY - this.centerY;
      const len = Math.max(1, Math.hypot(dx, dy));
      this.body.x += (dx / len) * this.def.speed;
      this.body.y += (dy / len) * this.def.speed;
      if (this.animT % 50 === 0) this.freezeT = 22;
    } else {
      // idle bob at home height
      this.body.y += Math.sin(this.animT / 20) * 0.3;
      if (Math.abs(this.body.y - this.homeY) > 12) {
        this.body.y += this.body.y > this.homeY ? -0.3 : 0.3;
      }
    }
  }
}

/** Pop-Up ad: stationary, telegraphs, lobs a projectile at the player. */
export class Shooter extends Enemy {
  private cooldown = 60;

  protected behave(world: WorldApi): void {
    this.facePlayer(world);
    const d = this.distToPlayer(world);
    if (this.windup > 0) {
      this.windup--;
      if (this.windup === 0) {
        const dx = world.player.centerX - this.centerX;
        const vy = -2.2;
        const steps = 40;
        const vx = dx / steps;
        world.spawn(new Projectile(this.centerX, this.body.y, vx, vy, this.def.attackDamage, this));
        world.sfx("hit");
        this.cooldown = 110;
      }
      return;
    }
    if (this.cooldown > 0) this.cooldown--;
    else if (d < this.def.aggroRange) this.windup = this.def.windupFrames;
  }
}

/** Popup-ad projectile. Parryable — a good parry reflects nothing but negates it. */
export class Projectile extends Entity {
  private life = 140;

  constructor(x: number, y: number, vx: number, vy: number, private damage: number, private from: Enemy) {
    super(x - 3, y - 3, 6, 6);
    this.body.vx = vx;
    this.body.vy = vy;
  }

  update(world: WorldApi): void {
    this.life--;
    this.body.vy += GRAVITY * 0.35;
    this.body.x += this.body.vx;
    this.body.y += this.body.vy;
    const col = Math.floor(this.centerX / TILE);
    const row = Math.floor(this.centerY / TILE);
    if (world.map.flagsAt(col, row) & TileFlag.SOLID || this.life <= 0) {
      this.dead = true;
      world.fx.burst(this.centerX, this.centerY, "#a84a6b", 4, 0.8);
      return;
    }
    world.enemyHitboxes.push({
      rect: this.body,
      damage: this.damage,
      dir: this.body.vx >= 0 ? 1 : -1,
      owner: this.from,
      parryable: true,
    });
    // player sword can swat projectiles
    for (const hb of world.playerHitboxes) {
      if (rectsOverlap(hb.rect, this.body)) {
        this.dead = true;
        world.sfx("hit");
        world.fx.sparkle(this.centerX, this.centerY, "#e888a0");
        return;
      }
    }
  }

  /** projectile dies when parried */
  kill(): void {
    this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    ctx.fillStyle = "#e888a0";
    const x = Math.round(this.body.x - camX);
    const y = Math.round(this.body.y - camY);
    ctx.fillRect(x + 1, y, 4, 6);
    ctx.fillRect(x, y + 1, 6, 4);
    ctx.fillStyle = "#5c2a4a";
    ctx.fillRect(x + 2, y + 2, 2, 2);
  }
}

/** Firewall / 404 Knight: walks slowly, telegraphed melee slam. */
export class Guard extends Enemy {
  private state: "patrol" | "windup" | "slam" | "recover" = "patrol";
  private stateT = 0;

  protected behave(world: WorldApi): void {
    this.stateT++;
    switch (this.state) {
      case "patrol": {
        const d = this.distToPlayer(world);
        if (d < this.def.aggroRange) {
          this.facePlayer(world);
          this.body.vx = this.facing * this.def.speed;
          if (d < 30 && this.stateT > 20) {
            this.state = "windup";
            this.stateT = 0;
            this.windup = this.def.windupFrames;
            this.body.vx = 0;
          }
        } else {
          this.body.vx = this.facing * this.def.speed * 0.5;
          if (this.body.hitWall) this.facing *= -1;
        }
        break;
      }
      case "windup":
        this.body.vx = 0;
        if (this.stateT >= this.def.windupFrames) {
          this.state = "slam";
          this.stateT = 0;
          this.windup = 0;
          world.camera.shake(2, 6);
          world.sfx("slash");
        }
        break;
      case "slam": {
        this.suppressContact = true;
        const reach = 20;
        const x = this.facing > 0 ? this.body.x + this.body.w : this.body.x - reach;
        this.pushAttack(world, { x, y: this.body.y - 4, w: reach, h: this.body.h + 8 }, true);
        if (this.stateT > 8) {
          this.state = "recover";
          this.stateT = 0;
        }
        break;
      }
      case "recover":
        if (this.stateT > 36) {
          this.state = "patrol";
          this.stateT = 0;
          this.suppressContact = false;
        }
        break;
    }
    this.applyGravityAndMove(world);
    if (this.windup > 0) this.windup--;
  }
}

/** The 404 Knight — a Guard with more aggression and a victory absorb moment. */
export class Elite extends Guard {}

export type SpawnFn = (defId: string, x: number, y: number) => Entity;

/** spawnRegistry: the ONLY place the level loader touches enemy code. */
export const ENEMY_SPAWNS: Record<string, SpawnFn> = {
  bloop: (id, x, y) => new Hopper(id, x, y),
  cursor: (id, x, y) => new Chaser(id, x, y),
  lagbat: (id, x, y) => new Flier(id, x, y),
  popup: (id, x, y) => new Shooter(id, x, y),
  firewall: (id, x, y) => new Guard(id, x, y),
  knight404: (id, x, y) => new Elite(id, x, y),
};
