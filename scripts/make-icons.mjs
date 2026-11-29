// Draws the app icons (a blocky "F" on Fergie green with a gold rule) as PNG and SVG.
// No dependencies and no AI: plain rectangles written to PNG with Node's zlib.
// Run: node scripts/make-icons.mjs
//  - always writes web/public/icons/ (the website and the installable PWA)
//  - if the Capacitor projects exist (web/ios, web/android), also replaces their icons and splash screens
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const WEB = path.join(ROOT, 'web');
const GREEN = [0x1f, 0x5a, 0x43];
const CREAM = [0xf6, 0xf0, 0xe1];
const GOLD = [0xe8, 0xb3, 0x3c];
const PAPER = [0xff, 0xfd, 0xf7];

// Shapes on a 100x100 grid. Everything sits inside the central circle (radius 40) that
// "maskable" icons keep, so phones can crop the icon to any shape.
const SHAPES = [
  { x: 34, y: 24, w: 10, h: 50, c: CREAM }, // stem
  { x: 34, y: 24, w: 34, h: 10, c: CREAM }, // top bar
  { x: 34, y: 45, w: 26, h: 9, c: CREAM }, // middle bar
  { x: 30, y: 78, w: 40, h: 4, c: GOLD }, // rule
];

/** Colour of the icon at (u, v) on the 100-grid. `scale` < 1 shrinks the letter towards the centre. */
function iconColour(u, v, scale = 1) {
  const x = 50 + (u - 50) / scale;
  const y = 50 + (v - 50) / scale;
  for (const s of SHAPES) if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return s.c;
  return GREEN;
}

/** Encodes an RGB image. `pixel(x, y)` returns [r, g, b]. */
function png(w, h, pixel) {
  const stride = w * 3 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0; // no filter
    for (let x = 0; x < w; x++) raw.set(pixel(x, y), y * stride + 1 + x * 3);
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
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const icon = (size, scale = 1) => png(size, size, (x, y) => iconColour(((x + 0.5) / size) * 100, ((y + 0.5) / size) * 100, scale));

/** Splash: the icon in the middle of a paper-coloured screen. */
function splash(w, h) {
  const side = Math.round(Math.min(w, h) * 0.28);
  const left = Math.floor((w - side) / 2);
  const top = Math.floor((h - side) / 2);
  return png(w, h, (x, y) => {
    const u = x - left;
    const v = y - top;
    if (u < 0 || v < 0 || u >= side || v >= side) return PAPER;
    return iconColour(((u + 0.5) / side) * 100, ((v + 0.5) / side) * 100);
  });
}

/** Width and height of an existing PNG, so a replacement keeps the same size. */
function sizeOf(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

// 1. Website / PWA
const hex = (c) => '#' + c.map((n) => n.toString(16).padStart(2, '0')).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18" fill="${hex(GREEN)}"/>${SHAPES.map((s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${hex(s.c)}"/>`).join('')}</svg>\n`;
const pub = path.join(WEB, 'public', 'icons');
for (const size of [180, 192, 512]) write(path.join(pub, `icon-${size}.png`), icon(size));
write(path.join(pub, 'icon.svg'), svg);
console.log('web icons written');

// 2. iOS app (Capacitor): one 1024px icon, and the splash images at their existing sizes.
const ios = path.join(WEB, 'ios', 'App', 'App', 'Assets.xcassets');
if (fs.existsSync(ios)) {
  write(path.join(ios, 'AppIcon.appiconset', 'AppIcon-512@2x.png'), icon(1024));
  const dir = path.join(ios, 'Splash.imageset');
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png'))) {
    const { w, h } = sizeOf(path.join(dir, f));
    write(path.join(dir, f), splash(w, h));
  }
  console.log('iOS icon and splash written');
}

// 3. Android app (Capacitor): launcher icons per density, the adaptive-icon foreground, and splashes.
const res = path.join(WEB, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(res)) {
  const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(DENSITY)) {
    write(path.join(res, `mipmap-${d}`, 'ic_launcher.png'), icon(48 * k));
    write(path.join(res, `mipmap-${d}`, 'ic_launcher_round.png'), icon(48 * k));
    // Adaptive icons keep only the middle 66 of 108 units, so the letter is drawn smaller.
    write(path.join(res, `mipmap-${d}`, 'ic_launcher_foreground.png'), icon(108 * k, 0.72));
  }
  write(path.join(res, 'values', 'ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${hex(GREEN).toUpperCase()}</color>\n</resources>\n`);
  for (const d of fs.readdirSync(res).filter((d) => d.startsWith('drawable'))) {
    const f = path.join(res, d, 'splash.png');
    if (!fs.existsSync(f)) continue;
    const { w, h } = sizeOf(f);
    write(f, splash(w, h));
  }
  console.log('Android icons and splash written');
}
