/**
 * Draws the moving banners on Brooklyn's GitHub pages with the game's own art.
 * Writes raw RGB frames; build.sh turns them into animated WebP pictures.
 *   node banner.mjs <night|dawn> <out.rgb>
 */
import { openSync, writeSync, closeSync } from 'node:fs';
import { Pix, CLEAR, rng, mix, type Color } from '../../src/art/pix';
import { drawText } from '../../src/art/font';
import { eclipseSky, dawnSky, castleLayer, thornLayer } from '../../src/art/hollow';
import { catalog } from '../../src/art/catalog';
import { goldWords, silhouette } from '../../src/art/title';

export const W = 640;
export const H = 216;
const FRAMES = 60;
const S = 2; // each game pixel becomes this many real ones
/** the ground repeats after this many pixels, which is one loop */
const LOOP = 240;
const GROUND = 192;

const night = process.argv[2] !== 'dawn';
const catalogue = new Map(catalog().map((s) => [s.name, s]));

function crop(src: Pix, x0: number, y0: number, w: number, h: number): Pix {
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.set(x, y, src.get(x0 + x, y0 + y));
  return p;
}
const recolour = (src: Pix, f: (c: Color, x: number, y: number) => Color): Pix => {
  const p = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const c = src.get(x, y); if (c !== CLEAR) p.set(x, y, f(c, x, y)); }
  return p;
};

// ---- everything that stands still
const SUN_X = 470;
const back = new Pix(W, H);
const sky = night ? eclipseSky(700, 330) : dawnSky(940, 330);
back.blit(crop(sky, night ? 700 * 0.68 - SUN_X : 470 - SUN_X, night ? 4 : 96, W, H), 0, 0);
let castle = castleLayer(960, 220);
if (!night) castle = recolour(castle, (c, _x, y) => mix(c, 0xc88a86, 0.62 - (y / 220) * 0.2));
// the tall keep stands beside it; on the left, only the wall, so the name has room
for (let x = 0; x < W; x++) for (let y = 0; y < 220; y++) {
  const c = castle.get((x - 292 + 960) % 960, y);
  if (c !== CLEAR && (x > 515 || y > 168)) back.set(x, H - 196 + y, c);
}

// ---- the strip that rolls by
const strip = new Pix(LOOP, 90);
const R = rng(77);
const soil = night ? 0x0b0616 : 0x3c5a34;
const thorns = crop(thornLayer(960, 130), 470, 40, LOOP, 90);
if (night) {
  // a wood of bare trees that joins up with itself
  for (let y = 0; y < 90; y++) for (let x = 0; x < LOOP; x++) if (thorns.get(x, y) !== CLEAR && x > 8 && x < LOOP - 8) strip.set(x, y, 0x150b26);
} else {
  // the same trees, in blossom
  for (let k = 0; k < 6; k++) {
    const x = 20 + k * 40 + Math.floor(R() * 14 - 7);
    const top = 34 + Math.floor(R() * 14);
    strip.rect(x - 1, top, 3, 60, 0x6a4038);
    for (let i = 0; i < 60; i++) {
      const a = R() * Math.PI * 2;
      const r = R() * 19;
      const cx = Math.round(x + Math.cos(a) * r);
      const cy = Math.round(top + Math.sin(a) * r * 0.7);
      strip.rect(cx - 2, cy - 2, 5, 4, [0xf49ab8, 0xffbfd2, 0xe07a9c][i % 3]);
    }
  }
}
const path = new Pix(LOOP, H - GROUND);
for (let y = 0; y < path.h; y++) for (let x = 0; x < LOOP; x++) path.set(x, y, y < 2 ? (night ? 0x3a2458 : 0x8cc06a) : mix(soil, 0x000000, y / 60));
for (let i = 0; i < 90; i++) path.rect(Math.floor(R() * (LOOP - 6)), 4 + Math.floor(R() * 18), 2 + Math.floor(R() * 4), 1, night ? 0x1e1232 : 0x54783e);
for (let i = 0; i < 40; i++) path.set(Math.floor(R() * LOOP), 0, night ? 0x54387a : 0xb4e08a);

// ---- the name
function plate(word: string, scale: number, seed: number): Pix {
  const body = goldWords(word, scale, seed);
  const lined = new Pix(body.w + 4, body.h + 4);
  lined.blit(body, 2, 2);
  lined.outline(0x1a0e1e, true);
  lined.outline(0x1a0e1e, false);
  const out = new Pix(lined.w + 6, lined.h + 8);
  out.blit(silhouette(lined, 0x3a1f6e), 4, 6);
  out.blit(silhouette(lined, 0x24134a), 2, 3);
  out.blit(lined, 0, 0);
  out.blit(body, 2, 2);
  return out;
}
const name = plate('BROOKLYN', 6, 9);
const NAME_X = 22;
const NAME_Y = 14;
const tag = ['LEARNING CYBERSECURITY AND AI.', 'BUILDING THINGS TO SEE HOW THEY WORK.'];

const CAST = ['michael', 'sofia', 'mimi', 'alisha', 'floyd', 'brooklyn'];
const runs = CAST.map((id) => {
  const spec = catalogue.get(`hero-${id}`)!;
  return spec;
});
if (!runs[0]) throw new Error('no heroes: ' + [...catalogue.keys()].slice(0, 20).join());
const sheetOf = (i: number, frame: number): Pix => {
  const s = runs[i];
  const cols = Math.floor(s.pix.w / s.frameW);
  return crop(s.pix, (frame % cols) * s.frameW, Math.floor(frame / cols) * s.frameH, s.frameW, s.frameH);
};
const frames = runs.map((_, i) => Array.from({ length: 10 }, (_, k) => sheetOf(i, 8 + k)));

const motes = Array.from({ length: 46 }, () => ({ x: R() * W, y: R() * 150 + 20, turns: 1 + Math.floor(R() * 2), size: R() < 0.25 ? 2 : 1, phase: R() }));
const lightAt = (p: Pix, cx: number, cy: number, r: number, c: Color, a: number) => {
  for (let y = Math.max(0, cy - r); y < Math.min(H, cy + r); y++) for (let x = Math.max(0, cx - r); x < Math.min(W, cx + r); x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d >= 1) continue;
    // banded and dithered, like everything else
    const v = (1 - d) * (1 - d) * 5;
    const step = (Math.floor(v) + ((x + y) % 2 === 0 && v - Math.floor(v) > 0.5 ? 1 : 0)) / 5;
    const o = p.get(x, y);
    if (o !== CLEAR && step > 0) p.set(x, y, mix(o, c, step * a));
  }
};

const fd = openSync(process.argv[3], 'w');
for (let f = 0; f < FRAMES; f++) {
  const t = f / FRAMES;
  const p = back.clone();
  // the crown of fire round the black sun breathes
  if (night) lightAt(p, SUN_X, 85, 86, 0xff7a9a, 0.16 + 0.12 * Math.sin(t * Math.PI * 4));
  if (night) { // it stays black in the middle
    for (let y = -39; y <= 39; y++) for (let x = -39; x <= 39; x++) if (x * x + y * y < 38 * 38) p.set(SUN_X + x, 85 + y, 0x05030a);
  }
  const roll = Math.round(t * LOOP);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < 90; y++) { const c = strip.get((x + roll) % LOOP, y); if (c !== CLEAR) p.set(x, GROUND - 88 + y, c); }
  }
  for (let x = 0; x < W; x++) for (let y = 0; y < path.h; y++) p.set(x, GROUND + y, path.get((x + roll) % LOOP, y));
  // embers rise at night, petals fall in the morning
  for (const m of motes) {
    const u = (t * m.turns + m.phase) % 1;
    const y = night ? 190 - u * 170 : u * 180 + 6;
    const x = (m.x + Math.sin((t * m.turns + m.phase) * Math.PI * 2) * 9 + W) % W;
    if (Math.sin(u * Math.PI) > 0.25) p.rect(Math.round(x), Math.round(y), m.size, m.size, night ? 0xffa060 : 0xffc4d6);
  }
  if (night) lightAt(p, 205, 168, 150, 0xffb050, 0.24 + 0.03 * Math.sin(t * Math.PI * 12));
  frames.forEach((set, i) => p.blit(set[(f + i * 3) % 10], 14 + i * 56 - 20, GROUND - 63));
  // the name, with a shine running through it once a loop
  p.blit(name, NAME_X, NAME_Y);
  const shine = -60 + t * 2.2 * (name.w + 120);
  for (let y = 2; y < name.h - 9; y++) for (let x = 2; x < name.w - 7; x++) {
    const c = name.get(x, y);
    const d = x + y * 0.7 - shine;
    if (d > 0 && d < 16 && c !== CLEAR && c !== 0x1a0e1e && c !== 0x24134a && c !== 0x3a1f6e) p.set(NAME_X + x, NAME_Y + y, mix(c, 0xffffff, d > 4 && d < 12 ? 0.85 : 0.4));
  }
  tag.forEach((line, i) => {
    const y = NAME_Y + name.h + 3 + i * 11;
    const ink = night ? 0x120820 : 0xfff4dc;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) drawText(p, line, NAME_X + 7 + dx, y + dy, ink);
    drawText(p, line, NAME_X + 7, y, night ? (i ? 0xbfeeff : 0xffffff) : 0x3a1f4e);
  });
  // rounded corners would need see-through edges: a pixel frame does the job
  p.rect(0, 0, W, 1, 0x1a0e1e); p.rect(0, H - 1, W, 1, 0x1a0e1e); p.rect(0, 0, 1, H, 0x1a0e1e); p.rect(W - 1, 0, 1, H, 0x1a0e1e);
  const buf = Buffer.alloc(W * S * H * S * 3);
  for (let y = 0; y < H * S; y++) for (let x = 0; x < W * S; x++) {
    const c = p.get((x / S) | 0, (y / S) | 0);
    const o = (y * W * S + x) * 3;
    buf[o] = (c >> 16) & 255; buf[o + 1] = (c >> 8) & 255; buf[o + 2] = c & 255;
  }
  writeSync(fd, buf);
}
closeSync(fd);

