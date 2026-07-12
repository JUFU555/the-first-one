/**
 * Dialogue script interpreter. Scripts are typed node graphs; the runner pauses
 * gameplay, typewrites text, and moves an option cursor with the d-pad.
 * Riddles are answer SELECTION — never a text input (the iOS keyboard would
 * wreck the fullscreen game).
 */

import { drawText, wrapText, FONT_H } from "../engine/font";
import type { Input } from "../engine/input";
import { VIEW_W, VIEW_H } from "../engine/renderer";

export type GameAction =
  | { do: "setFlag"; flag: string }
  | { do: "heal" }
  | { do: "giveItem"; item: string };

export type DialogueNode =
  | { kind: "line"; who: string; text: string; next: string | null }
  | { kind: "choice"; who: string; text: string; options: { label: string; next: string }[] }
  | {
      kind: "riddle"; who: string; text: string;
      options: string[]; correct: number;
      onCorrect: string; onWrong: string;
    }
  | { kind: "action"; action: GameAction; next: string | null };

export interface DialogueScript {
  start: string;
  nodes: Record<string, DialogueNode>;
}

export interface DialogueHost {
  applyAction(action: GameAction): void;
  sfx(name: "talk" | "select" | "riddleRight" | "riddleWrong"): void;
}

const BOX_H = 52;
const TEXT_SPEED = 2; // chars per step

export class DialogueRunner {
  private script: DialogueScript | null = null;
  private nodeId: string | null = null;
  private charsShown = 0;
  private cursor = 0;

  get active(): boolean {
    return this.script !== null;
  }

  begin(script: DialogueScript): void {
    this.script = script;
    this.enter(script.start);
  }

  private node(): DialogueNode | null {
    if (!this.script || this.nodeId === null) return null;
    return this.script.nodes[this.nodeId] ?? null;
  }

  private enter(id: string | null, host?: DialogueHost): void {
    this.nodeId = id;
    this.charsShown = 0;
    this.cursor = 0;
    if (id === null) {
      this.script = null;
      return;
    }
    const n = this.node();
    if (!n) {
      this.script = null;
      return;
    }
    if (n.kind === "action") {
      host?.applyAction(n.action);
      this.enter(n.next, host);
    }
  }

  update(input: Input, host: DialogueHost): void {
    const n = this.node();
    if (!n || n.kind === "action") return;
    const fullText = n.text;
    if (this.charsShown < fullText.length) {
      this.charsShown = Math.min(fullText.length, this.charsShown + TEXT_SPEED);
      if (this.charsShown % 4 === 0) host.sfx("talk");
      // tap to skip typewriter
      if (input.pressed("attack") || input.pressed("jump")) {
        input.consumeBuffer("attack");
        input.consumeBuffer("jump");
        this.charsShown = fullText.length;
      }
      return;
    }
    const optCount = n.kind === "choice" ? n.options.length : n.kind === "riddle" ? n.options.length : 0;
    if (optCount > 0) {
      if (input.pressed("down") || input.pressed("right")) {
        this.cursor = (this.cursor + 1) % optCount;
        host.sfx("select");
      }
      if (input.pressed("up") || input.pressed("left")) {
        this.cursor = (this.cursor + optCount - 1) % optCount;
        host.sfx("select");
      }
    }
    if (input.pressed("attack") || input.pressed("jump")) {
      input.consumeBuffer("attack");
      input.consumeBuffer("jump");
      if (n.kind === "line") {
        this.enter(n.next, host);
      } else if (n.kind === "choice") {
        const opt = n.options[this.cursor];
        if (opt) this.enter(opt.next, host);
      } else if (n.kind === "riddle") {
        if (this.cursor === n.correct) {
          host.sfx("riddleRight");
          this.enter(n.onCorrect, host);
        } else {
          host.sfx("riddleWrong");
          this.enter(n.onWrong, host);
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const n = this.node();
    if (!n || n.kind === "action") return;
    const y = VIEW_H - BOX_H - 4;
    // box
    ctx.fillStyle = "#0b0f1a";
    ctx.fillRect(4, y, VIEW_W - 8, BOX_H);
    ctx.strokeStyle = "#7aa860";
    ctx.lineWidth = 1;
    ctx.strokeRect(4.5, y + 0.5, VIEW_W - 9, BOX_H - 1);
    // speaker
    drawText(ctx, ` ${n.who} `, 12, y - 3, "#f8f8e8", { shadow: "#0b0f1a" });
    // text (typewritten)
    const shown = n.text.slice(0, this.charsShown);
    const lines = wrapText(shown, VIEW_W - 28);
    lines.slice(0, 3).forEach((line, i) => {
      drawText(ctx, line, 12, y + 8 + i * (FONT_H + 3), "#e8e8d0");
    });
    // options
    const done = this.charsShown >= n.text.length;
    if (done && (n.kind === "choice" || n.kind === "riddle")) {
      const opts = n.kind === "choice" ? n.options.map((o) => o.label) : n.options;
      const baseY = y + 8 + Math.min(3, lines.length) * (FONT_H + 3) + 2;
      opts.forEach((label, i) => {
        const oy = baseY + i * (FONT_H + 2);
        if (i === this.cursor) {
          drawText(ctx, ">", 14, oy, "#f8e060");
        }
        drawText(ctx, label, 22, oy, i === this.cursor ? "#f8f8e8" : "#7aa860");
      });
    } else if (done) {
      // continue arrow
      if (Math.floor(performance.now() / 400) % 2 === 0) {
        drawText(ctx, ">", VIEW_W - 16, y + BOX_H - 9, "#f8e060");
      }
    }
  }
}
