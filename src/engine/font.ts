/**
 * 4x6 chunky pixel font (uppercase + digits + punctuation), rendered from
 * string-art glyph data. Very GBC. Baked per color on demand.
 */

const GLYPHS: Record<string, string[]> = {
  A: ["0110", "1001", "1111", "1001", "1001"],
  B: ["1110", "1001", "1110", "1001", "1110"],
  C: ["0111", "1000", "1000", "1000", "0111"],
  D: ["1110", "1001", "1001", "1001", "1110"],
  E: ["1111", "1000", "1110", "1000", "1111"],
  F: ["1111", "1000", "1110", "1000", "1000"],
  G: ["0111", "1000", "1011", "1001", "0111"],
  H: ["1001", "1001", "1111", "1001", "1001"],
  I: ["111", "010", "010", "010", "111"],
  J: ["0011", "0001", "0001", "1001", "0110"],
  K: ["1001", "1010", "1100", "1010", "1001"],
  L: ["1000", "1000", "1000", "1000", "1111"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  N: ["1001", "1101", "1011", "1001", "1001"],
  O: ["0110", "1001", "1001", "1001", "0110"],
  P: ["1110", "1001", "1110", "1000", "1000"],
  Q: ["0110", "1001", "1001", "1010", "0101"],
  R: ["1110", "1001", "1110", "1010", "1001"],
  S: ["0111", "1000", "0110", "0001", "1110"],
  T: ["111", "010", "010", "010", "010"],
  U: ["1001", "1001", "1001", "1001", "0110"],
  V: ["101", "101", "101", "101", "010"],
  W: ["10001", "10001", "10101", "11011", "10001"],
  X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"],
  Z: ["1111", "0001", "0110", "1000", "1111"],
  "0": ["0110", "1011", "1101", "1001", "0110"],
  "1": ["01", "11", "01", "01", "01"],
  "2": ["1110", "0001", "0110", "1000", "1111"],
  "3": ["1110", "0001", "0110", "0001", "1110"],
  "4": ["1001", "1001", "1111", "0001", "0001"],
  "5": ["1111", "1000", "1110", "0001", "1110"],
  "6": ["0111", "1000", "1110", "1001", "0110"],
  "7": ["1111", "0001", "0010", "0100", "0100"],
  "8": ["0110", "1001", "0110", "1001", "0110"],
  "9": ["0110", "1001", "0111", "0001", "1110"],
  " ": ["000", "000", "000", "000", "000"],
  ".": ["0", "0", "0", "0", "1"],
  ",": ["00", "00", "00", "01", "10"],
  "!": ["1", "1", "1", "0", "1"],
  "?": ["1110", "0001", "0110", "0000", "0100"],
  ":": ["0", "1", "0", "1", "0"],
  "'": ["1", "1", "0", "0", "0"],
  "-": ["000", "000", "111", "000", "000"],
  "+": ["000", "010", "111", "010", "000"],
  "/": ["001", "001", "010", "100", "100"],
  "(": ["01", "10", "10", "10", "01"],
  ")": ["10", "01", "01", "01", "10"],
  '"': ["101", "101", "000", "000", "000"],
  ">": ["100", "010", "001", "010", "100"],
  "<": ["001", "010", "100", "010", "001"],
  "[": ["11", "10", "10", "10", "11"],
  "]": ["11", "01", "01", "01", "11"],
  "_": ["000", "000", "000", "000", "111"],
  "*": ["101", "010", "101", "000", "000"],
  "♥": ["01010", "11111", "11111", "01110", "00100"],
};

export const FONT_H = 5;
const CACHE = new Map<string, HTMLCanvasElement>();

function glyphCanvas(ch: string, color: string): HTMLCanvasElement | null {
  const rows = GLYPHS[ch.toUpperCase()];
  if (!rows) return null;
  const key = `${ch.toUpperCase()}:${color}`;
  let c = CACHE.get(key);
  if (c) return c;
  const w = rows[0]?.length ?? 0;
  c = document.createElement("canvas");
  c.width = w;
  c.height = FONT_H;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = color;
  for (let y = 0; y < FONT_H; y++) {
    const row = rows[y] ?? "";
    for (let x = 0; x < w; x++) {
      if (row[x] === "1") ctx.fillRect(x, y, 1, 1);
    }
  }
  CACHE.set(key, c);
  return c;
}

export function textWidth(text: string): number {
  let w = 0;
  for (const ch of text.toUpperCase()) {
    const rows = GLYPHS[ch];
    w += (rows ? (rows[0]?.length ?? 3) : 3) + 1;
  }
  return Math.max(0, w - 1);
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  opts: { align?: "left" | "center" | "right"; shadow?: string } = {},
): void {
  let px = Math.round(x);
  if (opts.align === "center") px -= Math.round(textWidth(text) / 2);
  else if (opts.align === "right") px -= textWidth(text);
  const py = Math.round(y);
  if (opts.shadow) {
    let sx = px;
    for (const ch of text.toUpperCase()) {
      const g = glyphCanvas(ch, opts.shadow);
      if (g) {
        ctx.drawImage(g, sx, py + 1);
        sx += g.width + 1;
      } else sx += 4;
    }
  }
  for (const ch of text.toUpperCase()) {
    const g = glyphCanvas(ch, color);
    if (g) {
      ctx.drawImage(g, px, py);
      px += g.width + 1;
    } else px += 4;
  }
}

/** Word-wrap text to a pixel width; returns lines. */
export function wrapText(text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (textWidth(candidate) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}
