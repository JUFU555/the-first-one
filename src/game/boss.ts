/**
 * BUG, THE FOREST EATER — a giant corrupted caterpillar that eats the level
 * itself. Three phases:
 *   1. ground charges (white flash = parryable)
 *   2. + ceiling crawl and drops (red flash = ROLL, don't parry)
 *   3. enraged: faster, and it EATS THE PLATFORMS it passes.
 * The arena contains nothing. Bosses give you nothing. Your blade is enough.
 */

import { Entity, type WorldApi } from "./entity";
import { enemyDef, type EnemyDef } from "../data/enemies";
import { rectsOverlap } from "../engine/math";
import { TILE } from "../engine/tilemap";
import { HITSTOP_KILL, PARRY_STUN } from "./combat";

type BossState = "sleep" | "roar" | "crawl" | "windup" | "charge" | "ceiling" | "drop" | "stunned" | "dying";

const SEGMENTS = 5;
const SEG_GAP = 6; // history steps between segments

export class BossBug extends Entity {
  def: EnemyDef;
  hp: number;
  maxHp: number;
  private state: BossState = "sleep";
  private stateT = 0;
  private animT = 0;
  private hurtT = 0;
  private history: { x: number; y: number }[] = [];
  private groundY: number;
  private windupIsParryable = true;

  constructor(x: number, y: number) {
    const def = enemyDef("boss_bug");
    super(x, y, def.w, def.h);
    this.def = def;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.groundY = y;
    this.layer = 1;
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > this.maxHp * (2 / 3)) return 1;
    if (this.hp > this.maxHp / 3) return 2;
    return 3;
  }

  private setState(s: BossState): void {
    this.state = s;
    this.stateT = 0;
  }

  update(world: WorldApi): void {
    this.animT++;
    this.stateT++;
    if (this.hurtT > 0) this.hurtT--;

    // record segment trail
    this.history.unshift({ x: this.body.x, y: this.body.y });
    if (this.history.length > SEGMENTS * SEG_GAP + 1) this.history.pop();

    // wake when the player walks in
    if (this.state === "sleep") {
      if (Math.abs(world.player.centerX - this.centerX) < 120 && world.hasFlag("has_sword") && !world.hasFlag("bug_dead")) {
        this.setState("roar");
        world.setFlag("bug_fight");
        world.sfx("bossRoar");
        world.camera.shake(4, 30);
        world.fx.showBanner("BUG, THE FOREST EATER", "IT BRINGS NOTHING. NEITHER DO YOU. GOOD.", 180);
      }
      return;
    }
    if (this.state === "dying") {
      if (this.stateT % 6 === 0) {
        world.fx.burst(
          this.centerX + (world.rng() - 0.5) * 30,
          this.centerY + (world.rng() - 0.5) * 20,
          "#f8a860", 6, 1.5,
        );
        world.sfx("hit");
      }
      if (this.stateT > 90) {
        this.dead = true;
        world.clearFlag("bug_fight");
        world.setFlag("bug_dead");
        world.hitstop(HITSTOP_KILL);
        world.sfx("victory");
        world.fx.showBanner("BUG IS DEFEATED!", "IT DROPPED: NOTHING. YOU EARNED EVERYTHING.", 240);
        world.onEnemyKilled(this.def, this.centerX, this.centerY); // grantsPower:false — absorbs nothing
      }
      return;
    }

    // take player hits (head only), brief i-frames
    if (this.hurtT === 0) {
      for (const hb of world.playerHitboxes) {
        if (rectsOverlap(hb.rect, this.body)) {
          this.hp -= hb.damage;
          this.hurtT = 20;
          world.hitstop(4);
          world.sfx("bossHit");
          world.camera.shake(3, 8);
          world.fx.burst(this.centerX, this.centerY, "#f8a860", 10, 2);
          if (this.hp <= 0) {
            this.setState("dying");
            world.camera.shake(5, 40);
            return;
          }
          break;
        }
      }
    }

    const speed = this.def.speed * (this.phase === 3 ? 1.8 : this.phase === 2 ? 1.3 : 1);

    switch (this.state) {
      case "roar":
        if (this.stateT > 60) this.setState("crawl");
        break;
      case "crawl": {
        this.facePlayer(world);
        this.body.x += this.facing * speed * 0.7;
        this.body.y = this.groundY + Math.sin(this.animT / 8) * 2;
        this.eatTiles(world);
        const dist = Math.abs(world.player.centerX - this.centerX);
        if (this.stateT > 50 && dist < 110) {
          // phase 2+: sometimes climb to the ceiling instead
          if (this.phase >= 2 && world.rng() < 0.4) {
            this.setState("ceiling");
          } else {
            this.windupIsParryable = true;
            this.setState("windup");
          }
        }
        break;
      }
      case "windup":
        // telegraph: white flash (parryable), 30 frames
        if (this.stateT >= this.def.windupFrames) this.setState("charge");
        break;
      case "charge": {
        this.body.x += this.facing * speed * 3.2;
        this.eatTiles(world);
        world.enemyHitboxes.push({
          rect: { x: this.body.x - 4, y: this.body.y - 2, w: this.body.w + 8, h: this.body.h + 4 },
          damage: this.def.attackDamage,
          dir: this.facing,
          owner: this,
          parryable: this.windupIsParryable,
        });
        if (this.stateT > 34) this.setState("crawl");
        break;
      }
      case "ceiling": {
        // rise to ceiling, track player, then drop (red = roll only)
        const targetY = this.groundY - 96;
        if (this.body.y > targetY) this.body.y -= 2;
        this.body.x += Math.sign(world.player.centerX - this.centerX) * speed * 1.2;
        if (this.stateT > 70 && Math.abs(world.player.centerX - this.centerX) < 14) {
          this.windupIsParryable = false;
          this.setState("drop");
          world.sfx("bossRoar");
        }
        break;
      }
      case "drop": {
        if (this.stateT < 20) break; // red telegraph hang
        this.body.y += 5;
        world.enemyHitboxes.push({
          rect: { x: this.body.x - 2, y: this.body.y, w: this.body.w + 4, h: this.body.h + 6 },
          damage: this.def.attackDamage,
          dir: world.player.centerX < this.centerX ? -1 : 1,
          owner: this,
          parryable: false,
        });
        if (this.body.y >= this.groundY) {
          this.body.y = this.groundY;
          world.camera.shake(5, 14);
          world.sfx("bossHit");
          if (this.phase === 3) this.eatTiles(world, 2);
          this.setState("crawl");
        }
        break;
      }
      case "stunned":
        if (this.stateT > PARRY_STUN) this.setState("crawl");
        break;
      default:
        break;
    }
  }

  /** phase 3: the Forest Eater eats the arena — deletes tiles it passes */
  private eatTiles(world: WorldApi, radius = 1): void {
    if (this.phase < 3) return;
    if (this.animT % 8 !== 0) return;
    const col = Math.floor(this.centerX / TILE);
    const row = Math.floor((this.body.y + this.body.h + 4) / TILE);
    for (let dc = -radius; dc <= radius; dc++) {
      const c = col + dc;
      // never eat the arena's first/last 3 columns (the player needs SOME floor)
      if (c < 3 || c > world.map.map.cols - 4) continue;
      // only eat elevated platform tiles, not the main floor (row >= rows-4)
      if (row >= world.map.map.rows - 4) continue;
      if (world.map.flagsAt(c, row) !== 0) {
        world.breakTileAt(c * TILE + 8, row * TILE + 8);
      }
    }
  }

  onParried(): void {
    this.setState("stunned");
  }

  private facePlayer(world: WorldApi): void {
    this.facing = world.player.centerX < this.centerX ? -1 : 1;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, _world: WorldApi): void {
    if (this.state === "sleep") {
      // a suspicious mound
      ctx.fillStyle = "#5c2020";
      ctx.fillRect(Math.round(this.body.x - camX), Math.round(this.body.y + 8 - camY), this.body.w, this.body.h - 8);
      return;
    }
    const flash = this.state === "windup" && this.animT % 6 < 3;
    const redFlash = (this.state === "ceiling" && this.stateT > 50) || (this.state === "drop" && this.stateT < 20 && this.animT % 6 < 3);
    // body segments (drawn tail-first)
    for (let i = SEGMENTS - 1; i >= 0; i--) {
      const h = this.history[Math.min(i * SEG_GAP, this.history.length - 1)];
      if (!h) continue;
      const size = 16 - i * 1.5;
      const px = Math.round(h.x + this.body.w / 2 - size / 2 - camX);
      const py = Math.round(h.y + this.body.h - size - camY + Math.sin((this.animT + i * 10) / 10) * 1.5);
      ctx.fillStyle = i % 2 === 0 ? "#b84a3a" : "#5c2020";
      ctx.fillRect(px, py, size, size);
      ctx.fillStyle = "#f8a860";
      ctx.fillRect(px + 2, py + 2, Math.max(2, size - 8), 2);
    }
    // head
    const hx = Math.round(this.body.x - camX);
    const hy = Math.round(this.body.y - camY);
    const hurtBlink = this.hurtT > 0 && this.hurtT % 4 < 2;
    ctx.fillStyle = hurtBlink ? "#f8f8e8" : flash ? "#f8f8e8" : redFlash ? "#d84a5a" : "#b84a3a";
    ctx.fillRect(hx, hy, this.body.w, this.body.h);
    // jaws
    ctx.fillStyle = "#180a0a";
    const jaw = Math.abs(Math.sin(this.animT / 12)) * 5;
    if (this.facing > 0) {
      ctx.fillRect(hx + this.body.w - 8, hy + 6, 8, 3 + jaw);
    } else {
      ctx.fillRect(hx, hy + 6, 8, 3 + jaw);
    }
    // eyes
    ctx.fillStyle = this.state === "stunned" ? "#f8e060" : "#f8f8e8";
    const ex = this.facing > 0 ? hx + this.body.w - 14 : hx + 8;
    ctx.fillRect(ex, hy + 3, 4, 4);
    ctx.fillStyle = "#180a0a";
    ctx.fillRect(ex + 1, hy + 4, 2, 2);
  }
}
