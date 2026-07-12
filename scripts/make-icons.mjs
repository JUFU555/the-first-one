/**
 * Generates the app icons as PNGs with zero dependencies (node zlib + manual
 * PNG chunks). The icon: the Patch Blade over the void grid.
 * Run: node scripts/make-icons.mjs
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---- tiny PNG encoder ------------------------------------------------------
const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- the icon art (32x32 pixel grid, scaled up) -----------------------------
const PAL = {
  ".": [0x0b, 0x0f, 0x1a, 255], // void
  "g": [0x16, 0x21, 0x3e, 255], // grid line
  "s": [0xc8, 0xc8, 0xc8, 255], // blade silver
  "w": [0xf8, 0xf8, 0xe8, 255], // blade glint
  "h": [0x8a, 0x4a, 0x2e, 255], // hilt brown
  "y": [0xf8, 0xe0, 0x60, 255], // gold guard
  "G": [0x7a, 0xa8, 0x60, 255], // forest green accent
};

// 32x32: the Patch Blade planted in the void grid
const ART = [
  "................................",
  ".g......g.......g.......g......g",
  "................w...............",
  "...............wsw..............",
  "...............wsw..............",
  "...............wsw..............",
  ".g......g......wsw......g......g",
  "...............wsw..............",
  "...............wsw..............",
  "...............wsw..............",
  "...............wsw..............",
  ".g......g......wsw......g......g",
  "...............wsw..............",
  "...............wsw..............",
  "...............wsw..............",
  "..............ywswy.............",
  ".g......g..yyyywswyyyy..g......g",
  "................h...............",
  "................h...............",
  "................h...............",
  "...............hhh..............",
  ".g......g.......h.......g......g",
  "................................",
  "..........GG......GG............",
  ".........G..G....G..G...........",
  "..........GG..GG..GG............",
  ".g......g....G..G.......g......g",
  "..............GG................",
  "................................",
  "................................",
  ".g......g.......g.......g......g",
  "................................",
  "................................",
];

function renderIcon(size) {
  const grid = 32;
  const scale = Math.floor(size / grid);
  const pad = Math.floor((size - grid * scale) / 2);
  const rgba = Buffer.alloc(size * size * 4);
  const bg = PAL["."];
  // fill background
  for (let i = 0; i < size * size; i++) {
    rgba[i * 4] = bg[0]; rgba[i * 4 + 1] = bg[1]; rgba[i * 4 + 2] = bg[2]; rgba[i * 4 + 3] = 255;
  }
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const px = PAL[ART[gy][gx]] ?? bg;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const x = pad + gx * scale + sx;
          const y = pad + gy * scale + sy;
          const i = (y * size + x) * 4;
          rgba[i] = px[0]; rgba[i + 1] = px[1]; rgba[i + 2] = px[2]; rgba[i + 3] = 255;
        }
      }
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(join(root, "public/icons"), { recursive: true });
for (const size of [180, 192, 512]) {
  writeFileSync(join(root, `public/icons/icon-${size}.png`), renderIcon(size));
  console.log(`icon-${size}.png`);
}
