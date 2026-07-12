/**
 * The play scene: owns the current room, the player, entities, and implements
 * WorldApi. All the systems meet here.
 */

import { Camera } from "../../engine/camera";
import { drawText } from "../../engine/font";
import type { Input } from "../../engine/input";
import { makeRng, rectsOverlap } from "../../engine/math";
import { VIEW_W, VIEW_H, type Renderer } from "../../engine/renderer";
import { loadSave, writeSave, defaultSave, exportCode, type SaveV1 } from "../../engine/save";
import { SpriteSheet } from "../../engine/sprites";
import { parseGrid, Tilemap, TILE, TileFlag } from "../../engine/tilemap";
import type { Audio } from "../../engine/audio/audio";
import type { SfxName } from "../../engine/audio/sfx";

import { PALETTES } from "../../data/palettes";
import { SPRITES } from "../../data/sprites";
import { enemyDef, type EnemyDef } from "../../data/enemies";
import { WORLD_LEGEND } from "../../data/levels/legend";
import { WORLD1 } from "../../data/levels/world1";
import type { RoomDef } from "../../data/levels/types";
import { script } from "../../data/dialogue/world1";
import { SONGS } from "../../data/music/songs";

import { Entity, type WorldApi, type HitBox } from "../entity";
import { Player } from "../player";
import { ENEMY_SPAWNS, Enemy, Projectile } from "../enemies";
import { BossBug } from "../boss";
import { Npc, Sign, SwordPickup, Coin, Cartridge, Checkpoint, FireflySwitch, type SwitchGroup } from "../props";
import { DialogueRunner, type GameAction } from "../dialogue";
import { Fx } from "../fx";
import { Hud } from "../hud";
import { HITSTOP_PARRY } from "../combat";
import { absorbs, absorbTier } from "../sword";

interface GatePos {
  char: string;
  flag: string;
  solidWhenSet: boolean;
  sprite: string;
  cells: { col: number; row: number }[];
}

export interface PlayHost {
  input: Input;
  audio: Audio;
  setHitstop(frames: number): void;
  debug: boolean;
}

type PauseItem = "RESUME" | "SAVE CODE" | "MUTE" | "NEW GAME";
const PAUSE_ITEMS: PauseItem[] = ["RESUME", "SAVE CODE", "MUTE", "NEW GAME"];

export class PlayScene implements WorldApi {
  // WorldApi
  map!: Tilemap;
  fx = new Fx();
  camera = new Camera();
  sprites = new SpriteSheet(SPRITES);
  rng = makeRng(0x1234);
  enemyHitboxes: HitBox[] = [];
  playerHitboxes: HitBox[] = [];
  time = 0;

  private save: SaveV1;
  player!: Player;
  private entities: Entity[] = [];
  private room!: RoomDef;
  private gates: GatePos[] = [];
  private dialogue = new DialogueRunner();
  private hud = new Hud();
  private runtimeFlags = new Set<string>();
  private switchGroups = new Map<string, SwitchGroup>();
  private boss: BossBug | null = null;
  private currentSong: string | null = null;
  private paused = false;
  private pauseCursor = 0;
  private showingCode: string | null = null;
  private deathT = 0;

  constructor(private host: PlayHost) {
    this.save = loadSave();
    // debug overrides: ?warp=w1-05&tier=4
    if (host.debug) {
      const params = new URLSearchParams(location.search);
      const warp = params.get("warp");
      if (warp && WORLD1.rooms[warp]) this.save.room = warp;
      const tier = params.get("tier");
      if (tier) this.save.swordTier = parseInt(tier, 10) || 0;
      if (params.has("sword")) this.save.flags.push("has_sword");
    }
    this.loadRoom(this.save.room, null);
  }

  // ------------------------------------------------------------ flags/save
  hasFlag(flag: string): boolean {
    return this.runtimeFlags.has(flag) || this.save.flags.includes(flag);
  }

  setFlag(flag: string): void {
    // fight flags are runtime-only (never saved mid-fight); the rest persist
    if (flag.endsWith("_fight")) {
      this.runtimeFlags.add(flag);
    } else if (!this.save.flags.includes(flag)) {
      this.save.flags.push(flag);
      writeSave(this.save);
    }
    this.applyGates();
  }

  clearFlag(flag: string): void {
    this.runtimeFlags.delete(flag);
    const i = this.save.flags.indexOf(flag);
    if (i >= 0) {
      this.save.flags.splice(i, 1);
      writeSave(this.save);
    }
    this.applyGates();
  }

  collect(id: string): boolean {
    if (this.save.collected.includes(id)) return false;
    this.save.collected.push(id);
    writeSave(this.save);
    return true;
  }

  isCollected(id: string): boolean {
    return this.save.collected.includes(id);
  }

  sfx(name: SfxName): void {
    this.host.audio.sfx(name);
  }

  hitstop(frames: number): void {
    this.host.setHitstop(frames);
  }

  spawn(e: Entity): void {
    this.entities.push(e);
  }

  talk(scriptId: string): void {
    this.dialogue.begin(script(scriptId));
  }

  breakTileAt(worldX: number, worldY: number): void {
    const col = Math.floor(worldX / TILE);
    const row = Math.floor(worldY / TILE);
    this.map.setTile(col, row, null);
    this.fx.burst(col * TILE + 8, row * TILE + 8, "#5c9450", 8, 1.6);
    this.sfx("break");
  }

  // ------------------------------------------------------------ absorption
  onEnemyKilled(def: EnemyDef, x: number, y: number): void {
    if (!this.save.absorbed.includes(def.id)) {
      this.save.absorbed.push(def.id);
    }
    if (absorbs(this.save.swordTier, def)) {
      this.save.swordTier = absorbTier(this.save.swordTier, def);
      this.player.swordTier = this.save.swordTier;
      this.hitstop(HITSTOP_PARRY);
      this.sfx("absorb");
      this.fx.flash("#f8f8e8", 8);
      this.fx.sparkle(x, y, "#f8e060");
      this.fx.showBanner(
        `SWORD ABSORBED: ${def.name} POWER`,
        `PATCH BLADE IS NOW LV${def.tier}`,
        150,
      );
      this.camera.shake(3, 12);
    }
    writeSave(this.save);
  }

  damagePlayer(dmg: number, fromX: number, parryable: boolean, attacker: Entity | null): void {
    if (this.player.parrying && parryable) {
      this.player.parrySucceed(this);
      this.hitstop(HITSTOP_PARRY);
      if (attacker instanceof Enemy) attacker.onParried();
      if (attacker instanceof BossBug) attacker.onParried();
      return;
    }
    if (this.player.takeHit(dmg, fromX, this)) {
      this.save.hp = this.player.hp;
      if (this.player.hp <= 0) this.startDeath();
    }
  }

  private startDeath(): void {
    this.deathT = 90;
    this.sfx("hurt");
    this.fx.flash("#0b0f1a", 90);
  }

  private respawn(): void {
    this.save.hp = this.save.maxHp;
    this.runtimeFlags.clear();
    writeSave(this.save);
    this.loadRoom(this.save.checkpoint.split("@")[0] ?? this.save.room, null);
  }

  // ------------------------------------------------------------ room loading
  private loadRoom(roomId: string, from: "left" | "right" | null): void {
    const room = WORLD1.rooms[roomId];
    if (!room) throw new Error(`unknown room ${roomId}`);
    this.room = room;
    const legend = { ...WORLD_LEGEND, ...(room.legend ?? {}) };
    const parsed = parseGrid(room.grid, legend);
    this.map = new Tilemap(parsed);
    this.entities = [];
    this.boss = null;
    this.switchGroups.clear();
    this.enemyHitboxes = [];
    this.playerHitboxes = [];
    this.fx.clear();
    this.time = 0;

    // gates: record cell positions per gate char (parsed as markers? no — gate
    // chars aren't in the legend, so scan the raw grid directly)
    this.gates = (room.gates ?? []).map((g) => {
      const cells: { col: number; row: number }[] = [];
      room.grid.forEach((line, row) => {
        for (let col = 0; col < line.length; col++) {
          if (line[col] === g.char) cells.push({ col, row });
        }
      });
      return { char: g.char, flag: g.flag, solidWhenSet: g.solidWhenSet ?? false, sprite: g.sprite, cells };
    });

    // spawns
    let spawnPos = { x: 32, y: 32 };
    for (const entry of room.spawns) {
      const positions = parsed.markers.get(entry.at) ?? [];
      for (const pos of positions) {
        const x = pos.col * TILE;
        const y = pos.row * TILE;
        if (entry.entity === "playerSpawn") {
          spawnPos = { x: x + 2, y: y + 2 };
          continue;
        }
        const e = this.makeEntity(entry.entity, x, y);
        if (e) this.entities.push(e);
      }
    }

    // player
    const hp = Math.max(1, this.save.hp);
    if (!this.player) {
      this.player = new Player(spawnPos.x, spawnPos.y, hp, this.save.maxHp, this.save.swordTier);
    } else {
      const p = new Player(spawnPos.x, spawnPos.y, this.player.hp, this.save.maxHp, this.save.swordTier);
      p.facing = this.player.facing;
      this.player = p;
    }
    // entering from an edge: place at that edge, keep height if sane
    if (from === "left") {
      this.player.body.x = 6;
    } else if (from === "right") {
      this.player.body.x = this.map.pixelWidth - 6 - this.player.body.w;
      this.player.facing = -1;
    }
    if (from !== null) this.unstickPlayer();

    this.applyGates();
    this.camera.setBounds(0, 0, this.map.pixelWidth, this.map.pixelHeight);
    this.camera.snapTo(this.player.centerX, this.player.centerY);
    if (room.name) this.hud.showArea(room.name);
    this.save.room = roomId;
    writeSave(this.save);

    // music
    if (this.currentSong !== room.music) {
      this.currentSong = room.music;
      this.host.audio.music(SONGS[room.music]);
    }
  }

  private unstickPlayer(): void {
    const b = this.player.body;
    for (let i = 0; i < 40; i++) {
      const col0 = Math.floor(b.x / TILE);
      const col1 = Math.floor((b.x + b.w) / TILE);
      const row0 = Math.floor(b.y / TILE);
      const row1 = Math.floor((b.y + b.h) / TILE);
      let stuck = false;
      for (let r = row0; r <= row1 && !stuck; r++) {
        for (let c = col0; c <= col1 && !stuck; c++) {
          if (this.map.flagsAt(c, r) & TileFlag.SOLID) stuck = true;
        }
      }
      if (!stuck) return;
      b.y -= TILE / 2;
    }
  }

  private makeEntity(spec: string, x: number, y: number): Entity | null {
    const [kind, ...args] = spec.split(":");
    if (!kind) return null;
    if (kind in ENEMY_SPAWNS) {
      const fn = ENEMY_SPAWNS[kind];
      if (fn) {
        const def = enemyDef(kind);
        return fn(kind, x + (TILE - def.w) / 2, y + TILE - def.h);
      }
    }
    switch (kind) {
      case "sword":
        return this.hasFlag("has_sword") ? null : new SwordPickup(x, y);
      case "sign":
        return new Sign(x + 2, y + 4, args[0] ?? "sign_spawn");
      case "npc_byte":
        return new Npc(x, y, "byte_dog", (w) => (w.hasFlag("met_byte") ? "byte_after" : "byte_intro"));
      case "npc_pete":
        return new Npc(x, y - 8, "pete", () => "pete_default");
      case "npc_doorkeeper":
        return new Npc(x - 8, y - 16, "doorkeeper", (w) =>
          w.hasFlag("riddle_door_open") ? "boss_door_locked" : "doorkeeper",
        );
      case "npc_byte_victory":
        return new Npc(x, y, "byte_dog", () => "victory", true, "victory_played");
      case "coin":
        return new Coin(x + 3, y + 3, args[0] ?? `coin-${x}-${y}`);
      case "cartridge":
        return new Cartridge(x + 1, y + 1, args[0] ?? `cart-${x}-${y}`);
      case "checkpoint":
        return new Checkpoint(x + 2, y, args[0] ?? `cp-${x}-${y}`, () => {
          this.save.checkpoint = this.room.id;
          this.save.hp = this.save.maxHp;
          this.player.hp = this.save.maxHp;
          writeSave(this.save);
          this.fx.showBanner("CHECKPOINT", null, 60);
        });
      case "boss": {
        const b = new BossBug(x, y + TILE - enemyDef("boss_bug").h);
        this.boss = b;
        return b;
      }
      case "flyswitch": {
        const groupId = args[0] ?? "g";
        const index = parseInt(args[1] ?? "0", 10);
        let group = this.switchGroups.get(groupId);
        if (!group) {
          group = { flag: `${this.room.id.startsWith("w1-04") ? "hollow_bridge" : `${groupId}_done`}`, total: 0, progress: 0 };
          this.switchGroups.set(groupId, group);
        }
        group.total = Math.max(group.total, index + 1);
        return new FireflySwitch(x, y, group, index);
      }
      default:
        console.warn(`unknown entity spec: ${spec}`);
        return null;
    }
  }

  private applyGates(): void {
    if (!this.map) return;
    for (const g of this.gates) {
      const solid = g.solidWhenSet ? this.hasFlag(g.flag) : !this.hasFlag(g.flag);
      for (const cell of g.cells) {
        this.map.setTile(cell.col, cell.row, solid ? { sprite: g.sprite, flags: TileFlag.SOLID } : null);
      }
    }
  }

  // ------------------------------------------------------------ update
  update(): void {
    const input = this.host.input;
    this.time++;

    if (this.deathT > 0) {
      this.deathT--;
      this.fx.update();
      if (this.deathT === 0) this.respawn();
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.update(input, {
        applyAction: (a) => this.applyAction(a),
        sfx: (n) => this.sfx(n),
      });
      this.fx.update();
      this.hud.update();
      return;
    }

    if (input.pressed("pause")) {
      this.paused = !this.paused;
      this.pauseCursor = 0;
      this.showingCode = null;
      this.sfx("select");
    }
    if (this.paused) {
      this.updatePause(input);
      return;
    }

    // fresh hitboxes each step
    this.playerHitboxes = [];
    this.enemyHitboxes = [];

    // interact detection: nearest NPC/sign
    this.player.nearInteract = null;
    for (const e of this.entities) {
      if (e instanceof Npc && e.isNear(this)) {
        this.player.nearInteract = e.interactScript(this);
        break;
      }
      if (e instanceof Sign && e.isNear(this)) {
        this.player.nearInteract = e.interactScript;
        break;
      }
    }
    if (this.player.nearInteract !== null && input.pressed("attack")) {
      input.consumeBuffer("attack");
      this.talk(this.player.nearInteract);
      return;
    }

    // sword needed to attack: without the Patch Blade, B does nothing
    if (!this.hasFlag("has_sword")) input.consumeBuffer("attack");

    this.player.update(input, this);

    // player hitboxes vs breakable tiles
    for (const hb of this.playerHitboxes) {
      const c0 = Math.floor(hb.rect.x / TILE);
      const c1 = Math.floor((hb.rect.x + hb.rect.w) / TILE);
      const r0 = Math.floor(hb.rect.y / TILE);
      const r1 = Math.floor((hb.rect.y + hb.rect.h) / TILE);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (this.map.flagsAt(c, r) & TileFlag.BREAKABLE) {
            this.breakTileAt(c * TILE + 8, r * TILE + 8);
            this.fx.showBanner("A SECRET CRUMBLES...", null, 60);
          }
        }
      }
    }

    // entities
    for (const e of this.entities) e.update(this);
    this.entities = this.entities.filter((e) => !e.dead);

    // riposte consumed on any landed hit (enemies read playerHitboxes damage)
    if (this.player.riposteReady && this.playerHitboxes.length > 0) {
      // consumed when a hit actually lands — enemies call back through onEnemyKilled/hurt;
      // simplest reliable signal: any enemy currently overlapping a hitbox
      for (const hb of this.playerHitboxes) {
        if (this.entities.some((e) => (e instanceof Enemy || e instanceof BossBug) && rectsOverlap(hb.rect, e.body))) {
          this.player.consumeRiposte();
          break;
        }
      }
    }

    // enemy hitboxes vs player
    for (const hb of this.enemyHitboxes) {
      if (rectsOverlap(hb.rect, this.player.body)) {
        const wasParried = this.player.parrying && hb.parryable;
        this.damagePlayer(hb.damage, hb.rect.x + hb.rect.w / 2, hb.parryable, hb.owner);
        if (wasParried && hb.owner instanceof Projectile) hb.owner.kill();
        break;
      }
    }

    // hazard tiles (spikes)
    const pb = this.player.body;
    const hc0 = Math.floor(pb.x / TILE);
    const hc1 = Math.floor((pb.x + pb.w) / TILE);
    const hr0 = Math.floor(pb.y / TILE);
    const hr1 = Math.floor((pb.y + pb.h) / TILE);
    outer: for (let r = hr0; r <= hr1; r++) {
      for (let c = hc0; c <= hc1; c++) {
        if (this.map.flagsAt(c, r) & TileFlag.HAZARD) {
          this.damagePlayer(1, this.player.centerX + (this.rng() - 0.5), false, null);
          this.player.body.vy = -3;
          break outer;
        }
      }
    }

    // fell into the void (the unfinished world's specialty)
    if (this.player.body.y > this.map.pixelHeight + 32) {
      this.damagePlayer(1, this.player.centerX, false, null);
      if (this.player.hp > 0) {
        // pop back to the last safe-ish spot: room re-entry at spawn edge
        this.player.body.x = 16;
        this.player.body.y = 16;
        this.unstickPlayer();
        this.player.body.vy = 0;
        this.fx.showBanner("THE VOID IS NOT A SHORTCUT", null, 90);
      }
    }

    // room exits
    if (this.player.body.x + this.player.body.w > this.map.pixelWidth - 2) {
      const exit = this.room.exits.find((e) => e.edge === "right");
      if (exit) {
        this.loadRoom(exit.to, "left");
        return;
      }
      this.player.body.x = this.map.pixelWidth - 2 - this.player.body.w;
    } else if (this.player.body.x < 2) {
      const exit = this.room.exits.find((e) => e.edge === "left");
      if (exit) {
        this.loadRoom(exit.to, "right");
        return;
      }
      this.player.body.x = 2;
    }

    this.camera.follow(this.player.centerX, this.player.centerY, this.player.facing);
    this.fx.update();
    this.hud.update();
    this.save.playTimeSec += 1 / 60;
  }

  private applyAction(a: GameAction): void {
    switch (a.do) {
      case "setFlag":
        this.setFlag(a.flag);
        if (a.flag === "has_sword") {
          this.fx.showBanner("THE PATCH BLADE IS YOURS", "B TO SWING. GO ABSORB SOMETHING.", 150);
        }
        break;
      case "heal":
        this.player.hp = this.save.maxHp;
        this.save.hp = this.save.maxHp;
        writeSave(this.save);
        break;
      case "giveItem":
        this.collect(a.item);
        break;
    }
  }

  private updatePause(input: Input): void {
    if (this.showingCode !== null) {
      if (input.pressed("attack") || input.pressed("jump")) this.showingCode = null;
      return;
    }
    if (input.pressed("down")) {
      this.pauseCursor = (this.pauseCursor + 1) % PAUSE_ITEMS.length;
      this.sfx("select");
    }
    if (input.pressed("up")) {
      this.pauseCursor = (this.pauseCursor + PAUSE_ITEMS.length - 1) % PAUSE_ITEMS.length;
      this.sfx("select");
    }
    if (input.pressed("attack") || input.pressed("jump")) {
      const item = PAUSE_ITEMS[this.pauseCursor];
      switch (item) {
        case "RESUME":
          this.paused = false;
          break;
        case "SAVE CODE": {
          const code = exportCode(this.save);
          this.showingCode = code;
          void navigator.clipboard?.writeText(code).catch(() => undefined);
          break;
        }
        case "MUTE":
          this.host.audio.setMuted(!this.host.audio.muted);
          break;
        case "NEW GAME":
          this.save = defaultSave();
          writeSave(this.save);
          this.player = undefined as unknown as Player;
          this.runtimeFlags.clear();
          this.loadRoom("w1-01", null);
          this.paused = false;
          break;
      }
      this.sfx("select");
    }
  }

  // ------------------------------------------------------------ render
  render(r: Renderer): void {
    const ctx = r.ctx;
    const bg = PALETTES.forest_bg;
    r.letterbox = bg[0];
    r.clear(bg[0]);
    const camX = this.camera.drawX;
    const camY = this.camera.drawY;

    // background: void grid + parallax hills
    this.drawBackground(ctx, camX);

    // tiles
    const c0 = Math.max(0, Math.floor(camX / TILE));
    const c1 = Math.min(this.map.map.cols - 1, Math.ceil((camX + VIEW_W) / TILE));
    const r0 = Math.max(0, Math.floor(camY / TILE));
    const r1 = Math.min(this.map.map.rows - 1, Math.ceil((camY + VIEW_H) / TILE));
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const sprite = this.map.map.sprites[row]?.[col];
        if (sprite) {
          this.sprites.draw(ctx, sprite, col * TILE - camX, row * TILE - camY);
        }
      }
    }

    // entities below player, player, entities above
    const sorted = [...this.entities].sort((a, b) => a.layer - b.layer);
    for (const e of sorted) {
      if (e.layer <= 0) e.draw(ctx, camX, camY, this);
    }
    this.player.draw(ctx, camX, camY, this);
    for (const e of sorted) {
      if (e.layer > 0) e.draw(ctx, camX, camY, this);
    }

    this.fx.drawWorld(ctx, camX, camY);

    // debug hitboxes
    if (this.host.debug) {
      ctx.strokeStyle = "#00ff88";
      for (const hb of this.playerHitboxes) {
        ctx.strokeRect(hb.rect.x - camX + 0.5, hb.rect.y - camY + 0.5, hb.rect.w, hb.rect.h);
      }
      ctx.strokeStyle = "#ff4488";
      for (const hb of this.enemyHitboxes) {
        ctx.strokeRect(hb.rect.x - camX + 0.5, hb.rect.y - camY + 0.5, hb.rect.w, hb.rect.h);
      }
      ctx.strokeStyle = "#ffff00";
      ctx.strokeRect(this.player.body.x - camX + 0.5, this.player.body.y - camY + 0.5, this.player.body.w, this.player.body.h);
    }

    // HUD (screen space, never shaken)
    this.hud.draw(
      ctx, this.sprites,
      this.player.hp, this.save.maxHp,
      this.save.swordTier, this.hasFlag("has_sword"),
      this.save.collected.filter((c) => c.includes("-c")).length,
    );

    // boss health bar
    if (this.boss && !this.boss.dead && this.hasFlag("bug_fight")) {
      const pct = Math.max(0, this.boss.hp / this.boss.maxHp);
      ctx.fillStyle = "#0b0f1a";
      ctx.fillRect(59, VIEW_H - 15, 202, 8);
      ctx.fillStyle = "#5c2020";
      ctx.fillRect(60, VIEW_H - 14, 200, 6);
      ctx.fillStyle = "#d84a5a";
      ctx.fillRect(60, VIEW_H - 14, Math.round(200 * pct), 6);
      drawText(ctx, "BUG, THE FOREST EATER", VIEW_W / 2, VIEW_H - 24, "#f8f8e8", { align: "center", shadow: "#0b0f1a" });
    }

    this.fx.drawOverlay(ctx, VIEW_W, VIEW_H);
    this.dialogue.draw(ctx);

    if (this.paused) this.drawPause(ctx);
    if (this.deathT > 0) {
      ctx.globalAlpha = Math.min(1, (90 - this.deathT) / 30);
      ctx.fillStyle = "#0b0f1a";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
      drawText(ctx, "OOF.", VIEW_W / 2, VIEW_H / 2 - 4, "#d84a5a", { align: "center" });
    }
  }

  private drawBackground(ctx: CanvasRenderingContext2D, camX: number): void {
    const bg = PALETTES.forest_bg;
    const grid = PALETTES.void_grid;
    // far layer: faint void grid, slow parallax — the world beneath the world
    ctx.strokeStyle = grid[1];
    ctx.lineWidth = 1;
    const gx = -((camX * 0.25) % 24);
    for (let x = gx; x < VIEW_W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, VIEW_H);
      ctx.stroke();
    }
    for (let y = 0; y < VIEW_H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(VIEW_W, y + 0.5);
      ctx.stroke();
    }
    // mid layer: rolling hill silhouettes
    ctx.fillStyle = bg[1];
    const hx = -((camX * 0.5) % 80);
    for (let x = hx - 80; x < VIEW_W + 80; x += 80) {
      ctx.beginPath();
      ctx.arc(x + 40, 190, 60, Math.PI, 0);
      ctx.fill();
    }
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "rgba(11,15,26,0.82)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawText(ctx, "PAUSED", VIEW_W / 2, 34, "#f8f8e8", { align: "center" });
    if (this.showingCode !== null) {
      drawText(ctx, "SAVE CODE (COPIED TO CLIPBOARD):", VIEW_W / 2, 60, "#7aa860", { align: "center" });
      // draw in chunks
      const code = this.showingCode;
      for (let i = 0; i < Math.min(6, Math.ceil(code.length / 44)); i++) {
        drawText(ctx, code.slice(i * 44, (i + 1) * 44), VIEW_W / 2, 74 + i * 8, "#e8e8d0", { align: "center" });
      }
      drawText(ctx, "B TO GO BACK", VIEW_W / 2, 140, "#f8e060", { align: "center" });
      return;
    }
    PAUSE_ITEMS.forEach((item, i) => {
      const y = 64 + i * 14;
      const sel = i === this.pauseCursor;
      if (sel) drawText(ctx, ">", VIEW_W / 2 - 46, y, "#f8e060");
      const label = item === "MUTE" ? (this.host.audio.muted ? "UNMUTE" : "MUTE") : item;
      drawText(ctx, label, VIEW_W / 2 - 36, y, sel ? "#f8f8e8" : "#7aa860");
    });
    drawText(ctx, `PLAYTIME: ${Math.floor(this.save.playTimeSec / 60)} MIN`, VIEW_W / 2, 150, "#3d6647", { align: "center" });
  }
}
