// Draws the app icons (a blocky "F" on Fergie green with a gold rule) as PNG and SVG.
// No dependencies and no AI: plain rectangles written to PNG with Node's zlib.
// Run: node scripts/make-icons.mjs   (writes to web/public/icons/)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'web', 'public', 'icons');
const GREEN = [0x1f, 0x5a, 0x43];
const CREAM = [0xf6, 0xf0, 0xe1];
const GOLD = [0xe8, 0xb3, 0x3c];

// Shapes on a 100x100 grid. Everything sits inside the central circle (radius 40) that
// "maskable" icons keep, so phones can crop the icon to any shape.
const SHAPES = [
  { x: 34, y: 24, w: 10, h: 50, c: CREAM }, // stem
  { x: 34, y: 24, w: 34, h: 10, c: CREAM }, // top bar
  { x: 34, y: 45, w: 26, h: 9, c: CREAM }, // middle bar
  { x: 30, y: 78, w: 40, h: 4, c: GOLD }, // rule
];

function colourAt(u, v) {
  for (const s of SHAPES) if (u >= s.x && u < s.x + s.w && v >= s.y && v < s.y + s.h) return s.c;
  return GREEN;
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0; // no filter
    for (let x = 0; x < size; x++) {
      const c = colourAt(((x + 0.5) / size) * 100, ((y + 0.5) / size) * 100);
      raw.set(c, row + 1 + x * 3);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const hex = (c) => '#' + c.map((n) => n.toString(16).padStart(2, '0')).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18" fill="${hex(GREEN)}"/>${SHAPES.map((s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${hex(s.c)}"/>`).join('')}</svg>\n`;

fs.mkdirSync(OUT, { recursive: true });
for (const size of [180, 192, 512]) fs.writeFileSync(path.join(OUT, `icon-${size}.png`), png(size));
fs.writeFileSync(path.join(OUT, 'icon.svg'), svg);
console.log(`icons written to ${OUT}`);
