/**
 * The kid. State machine: normal (idle/run/jump/fall) / attack / roll / parry
 * / hurt. Movement is tuned for "smooth like Geometry Dash" on a touchscreen:
 * input buffering, coyote time, variable jump height.
 */

import type { Input } from "../engine/input";
import { moveBody, groundBelow, GRAVITY, MAX_FALL, type Body } from "../engine/physics";
import { swordPalette } from "../data/palettes";
import { tierDamage } from "../data/enemies";
import {
  ATTACK_WINDUP, ATTACK_ACTIVE, ATTACK_RECOVERY,
  ROLL_FRAMES, ROLL_IFRAME_START, ROLL_IFRAME_END, ROLL_SPEED, ROLL_COOLDOWN,
  PARRY_WINDOW, PARRY_RECOVERY,
  HURT_FRAMES, INVULN_FRAMES,
  swingRectAt,
} from "./combat";
import type { WorldApi, PlayerView } from "./entity";

const RUN_SPEED = 1.6;
const RUN_ACCEL = 0.22;
const AIR_ACCEL = 0.14;
const JUMP_VEL = -4.7;
const COYOTE_FRAMES = 5;

type PState = "normal" | "attack" | "roll" | "parry" | "hurt";

export class Player implements PlayerView {
  body: Body;
  facing = 1;
  hp: number;
  maxHp: number;
  swordTier: number;
  /** frames remaining of post-hit invulnerability */
  invuln = 0;
  /** riposte: next hit deals x2 (set by a successful parry) */
  riposteReady = false;

  private state: PState = "normal";
  private stateT = 0;
  private coyote = 0;
  private rollCd = 0;
  private comboQueued = false;
  private animT = 0;
  /** set by play scene when standing in an NPC/sign trigger */
  nearInteract: string | null = null;

  constructor(x: number, y: number, hp: number, maxHp: number, swordTier: number) {
    this.body = { x, y, w: 10, h: 14, vx: 0, vy: 0, onGround: false, hitWall: false, hitCeiling: false };
    this.hp = hp;
    this.maxHp = maxHp;
    this.swordTier = swordTier;
  }

  get centerX(): number {
    return this.body.x + this.body.w / 2;
  }
  get centerY(): number {
    return this.body.y + this.body.h / 2;
  }
  get parrying(): boolean {
    return this.state === "parry" && this.stateT < PARRY_WINDOW;
  }
  get invulnerable(): boolean {
    if (this.invuln > 0) return true;
    return this.state === "roll" && this.stateT >= ROLL_IFRAME_START && this.stateT <= ROLL_IFRAME_END;
  }
  get attackDamage(): number {
    const base = tierDamage(this.swordTier);
    return this.riposteReady ? base * 2 : base;
  }

  update(input: Input, world: WorldApi): void {
    this.animT++;
    if (this.invuln > 0) this.invuln--;
    if (this.rollCd > 0) this.rollCd--;
    if (this.body.onGround || groundBelow(world.map, this.body)) this.coyote = COYOTE_FRAMES;
    else if (this.coyote > 0) this.coyote--;

    switch (this.state) {
      case "normal": this.updateNormal(input, world); break;
      case "attack": this.updateAttack(input, world); break;
      case "roll": this.updateRoll(input, world); break;
      case "parry": this.updateParry(input, world); break;
      case "hurt": this.updateHurt(world); break;
    }
  }

  private setState(s: PState): void {
    this.state = s;
    this.stateT = 0;
  }

  private applyGravity(): void {
    this.body.vy = Math.min(this.body.vy + GRAVITY, MAX_FALL);
  }

  private horizontal(input: Input, accel: number, target: number): void {
    const ax = input.axisX();
    if (ax !== 0) this.facing = ax;
    const want = ax * target;
    if (this.body.vx < want) this.body.vx = Math.min(this.body.vx + accel, want);
    else if (this.body.vx > want) this.body.vx = Math.max(this.body.vx - accel, want);
  }

  private tryJump(input: Input, world: WorldApi): boolean {
    if (input.buffered("jump") && this.coyote > 0) {
      input.consumeBuffer("jump");
      this.body.vy = JUMP_VEL;
      this.coyote = 0;
      world.sfx("jump");
      return true;
    }
    return false;
  }

  private updateNormal(input: Input, world: WorldApi): void {
    this.horizontal(input, this.body.onGround ? RUN_ACCEL : AIR_ACCEL, RUN_SPEED);
    this.tryJump(input, world);
    // variable jump height: release cuts ascent
    if (!input.held("jump") && this.body.vy < -1.5) this.body.vy = -1.5;
    this.applyGravity();
    // drop through one-way platforms: hold down + jump
    this.body.dropThrough = input.held("down");
    moveBody(world.map, this.body);

    if (input.buffered("attack") && this.nearInteract === null) {
      input.consumeBuffer("attack");
      this.setState("attack");
      world.sfx("slash");
    } else if (input.buffered("roll") && this.rollCd === 0) {
      input.consumeBuffer("roll");
      if (input.axisX() !== 0) {
        // R while moving = dodge roll
        this.setState("roll");
        world.sfx("roll");
      } else if (this.body.onGround) {
        // R while standing = parry stance
        this.setState("parry");
        world.sfx("parryTry");
      }
    }
  }

  private updateAttack(input: Input, world: WorldApi): void {
    this.stateT++;
    // slight forward drift keeps swings feeling committed but mobile
    this.horizontal(input, 0.08, RUN_SPEED * 0.4);
    this.applyGravity();
    moveBody(world.map, this.body);

    const t = this.stateT - ATTACK_WINDUP;
    if (t >= 0 && t < ATTACK_ACTIVE) {
      const rect = swingRectAt(t, this.facing, this.centerX, this.centerY);
      if (rect) {
        world.playerHitboxes.push({
          rect,
          damage: this.attackDamage,
          dir: this.facing,
          owner: null,
          parryable: false,
        });
      }
    }
    if (t === ATTACK_ACTIVE && input.buffered("attack")) {
      input.consumeBuffer("attack");
      this.comboQueued = true;
    }
    if (this.stateT >= ATTACK_WINDUP + ATTACK_ACTIVE + ATTACK_RECOVERY) {
      if (this.comboQueued) {
        this.comboQueued = false;
        this.stateT = ATTACK_WINDUP - 2; // combo second swing: shorter windup
        world.sfx("slash");
      } else {
        this.setState("normal");
      }
    }
  }

  private updateRoll(input: Input, world: WorldApi): void {
    this.stateT++;
    this.body.vx = this.facing * ROLL_SPEED * (1 - (this.stateT / ROLL_FRAMES) * 0.4);
    this.applyGravity();
    moveBody(world.map, this.body);
    if (this.stateT >= ROLL_FRAMES) {
      this.rollCd = ROLL_COOLDOWN;
      this.setState("normal");
    }
    // roll can be jump-cancelled at the end for flow
    if (this.stateT > ROLL_IFRAME_END && this.tryJump(input, world)) {
      this.rollCd = ROLL_COOLDOWN;
      this.setState("normal");
    }
  }

  private updateParry(_input: Input, world: WorldApi): void {
    this.stateT++;
    this.body.vx = 0;
    this.applyGravity();
    moveBody(world.map, this.body);
    // success is signalled externally via parrySucceed()
    if (this.stateT >= PARRY_WINDOW + PARRY_RECOVERY) this.setState("normal");
  }

  private updateHurt(world: WorldApi): void {
    this.stateT++;
    this.applyGravity();
    moveBody(world.map, this.body);
    this.body.vx *= 0.9;
    if (this.stateT >= HURT_FRAMES) this.setState("normal");
  }

  /** Called by the play scene when damage lands. Returns true if it connected. */
  takeHit(dmg: number, fromX: number, world: WorldApi): boolean {
    if (this.invulnerable || this.state === "hurt") return false;
    this.hp = Math.max(0, this.hp - dmg);
    this.invuln = INVULN_FRAMES;
    this.riposteReady = false;
    this.body.vx = this.centerX < fromX ? -1.8 : 1.8;
    this.body.vy = -1.6;
    this.setState("hurt");
    world.sfx("hurt");
    world.fx.burst(this.centerX, this.centerY, "#d84a5a", 8);
    world.camera.shake(3, 10);
    return true;
  }

  /** Called by the play scene when a parry connects. */
  parrySucceed(world: WorldApi): void {
    this.riposteReady = true;
    this.invuln = 20; // breathing room while the attacker reels
    this.setState("normal");
    world.sfx("parry");
    world.fx.sparkle(this.centerX + this.facing * 8, this.centerY, "#f8f8e8");
    world.fx.flash("#f8f8e8", 6);
    world.camera.shake(3, 8);
  }

  consumeRiposte(): void {
    this.riposteReady = false;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, world: WorldApi): void {
    // blink during i-frames
    if (this.invuln > 0 && this.invuln % 6 < 3) return;
    const sx = Math.round(this.body.x - 3 - camX);
    const sy = Math.round(this.body.y + this.body.h - 16 - camY);
    const flip = this.facing < 0;
    const s = world.sprites;
    switch (this.state) {
      case "attack": {
        const phase = this.stateT < ATTACK_WINDUP ? 0 : 1;
        s.draw(ctx, "player_attack", sx, sy, { frame: phase, flipX: flip });
        const t = this.stateT - ATTACK_WINDUP;
        if (t >= 0 && t < ATTACK_ACTIVE) {
          const arcFrame = Math.floor((t / ATTACK_ACTIVE) * 3);
          const ax = flip ? sx - 12 : sx + 4;
          s.draw(ctx, "sword_swing", ax, sy, {
            frame: arcFrame,
            flipX: flip,
            palette: swordPalette(this.swordTier),
          });
        }
        break;
      }
      case "roll":
        s.draw(ctx, "player_roll", sx, sy, { flipX: flip });
        break;
      case "parry":
        s.draw(ctx, "player_parry", sx, sy, { flipX: flip });
        break;
      case "hurt":
        s.draw(ctx, "player_hurt", sx, sy, { flipX: flip });
        break;
      default: {
        if (!this.body.onGround && Math.abs(this.body.vy) > 0.5) {
          s.draw(ctx, "player_jump", sx, sy, { flipX: flip });
        } else if (Math.abs(this.body.vx) > 0.3) {
          s.draw(ctx, "player_run", sx, sy, { frame: Math.floor(this.animT / 6) % 3, flipX: flip });
        } else {
          s.draw(ctx, "player_idle", sx, sy, { frame: Math.floor(this.animT / 30) % 2, flipX: flip });
        }
      }
    }
    // riposte shimmer
    if (this.riposteReady && this.animT % 8 < 4) {
      ctx.fillStyle = "#f8f8e8";
      ctx.fillRect(sx + (flip ? 14 : 0), sy + 2, 2, 2);
    }
  }
}
