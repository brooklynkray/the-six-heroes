/**
 * The River of Lanterns: the Phaya Naga, king of the serpents who live under
 * the Mekong, and the two festivals of the twelfth full moon: Loy Krathong
 * (little boats of banana leaf and candles, set on the water to carry the
 * year's troubles away) and Yi Peng (paper lanterns, let go into the sky).
 *
 * The Naga is made of a head and a chain of body pieces, so he can swim.
 */
import { Pix, ramp, rng, mix, type Color } from './pix';

const INK = 0x06121a;
const JADE = ramp(0x1fa878, 0x052030, 0xb8ffd8);
const GOLD = ramp(0xf0b830, 0x5a2408, 0xfff4b0);

/** One curling flame, the shape everything on a Naga ends in. */
function kranok(p: Pix, x: number, y: number, dx: number, dy: number, w: number, c: readonly Color[]): void {
  p.poly([x - w, y, x + w, y, x + dx, y + dy], c[2]);
  p.line(x - w + 1, y, x + dx, y + dy, c[3]);
  p.line(x + w - 1, y, x + dx, y + dy, c[1]);
}

/** His head, looking right, mouth shut or open. */
function nagaHead(open: boolean): Pix {
  const p = new Pix(84, 78);
  // the neck, coming up out of the bottom left
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = 12 + t * 22 + Math.sin(t * 3.1) * 5;
    const y = 74 - t * 36;
    p.ellipse(x, y, 11 - t * 1.5, 7, JADE[2]);
    p.ellipse(x + 6, y + 1, 5, 5, GOLD[2]);
    if (i % 5 === 0) p.hline(x + 3, x + 11, y + 2, GOLD[1]);
    if (i % 4 === 0) { p.set(x - 6, y, JADE[3]); p.set(x - 3, y + 2, JADE[1]); p.set(x - 8, y + 2, JADE[1]); }
  }
  // the mane of gold down the back of it
  for (const [x, y, dx, dy] of [[8, 66, -8, -8], [12, 56, -9, -9], [17, 46, -11, -10], [22, 38, -14, -11]] as const) kranok(p, x, y, dx, dy, 4, GOLD);
  // the crest: five flames, the tallest at the front
  for (const [x, dx, dy] of [[26, -16, -16], [31, -14, -22], [36, -10, -27], [41, -5, -30], [45, 1, -24]] as const) kranok(p, x, 31, dx, dy, 4, GOLD);
  p.poly([33, 22, 39, 22, 34, 8], 0xd8303c);
  // skull and snout
  p.ellipse(38, 34, 14, 10, JADE[2]);
  p.poly([42, 25, 60, 28, 74, 27, 76, 33, 70, 37, 44, 40], JADE[2]);
  p.line(43, 26, 60, 28, JADE[3]); p.line(60, 28, 73, 27, JADE[3]);
  p.poly([69, 27, 76, 20, 77, 28], GOLD[2]); // the curl on his nose
  p.set(73, 29, INK); p.set(74, 29, INK);
  // jaw
  const drop = open ? 11 : 2;
  if (open) p.poly([46, 38, 70, 36, 66, 44, 46, 44], 0x6a1020);
  p.poly([38, 38, 46, 39 + drop * 0.4, 66, 38 + drop, 62, 43 + drop, 44, 46 + drop * 0.4], JADE[1]);
  p.line(46, 40 + drop * 0.4, 66, 38 + drop, GOLD[2]);
  p.line(46, 38, 72, 36, GOLD[2]);
  // teeth, tongue, beard
  for (const x of [52, 58, 64, 69]) { p.poly([x, 37, x + 3, 37, x + 1.5, 41], 0xffffff); if (open) p.set(x - 2, 37 + drop * 0.86, 0xffffff); }
  if (open) { p.line(50, 43, 70, 43, 0xff5060); p.line(70, 43, 76, 40, 0xff5060); p.line(70, 43, 77, 45, 0xff5060); }
  for (const [x, d] of [[48, 9], [53, 11], [58, 8]] as const) kranok(p, x, 45 + drop * 0.7, -5, d, 2, GOLD);
  // the eye: wide, bright and not missing anything
  p.ellipse(47, 31, 4, 3, 0xffffff); p.ellipse(48, 31, 2, 2, 0xd8303c); p.set(48, 31, INK); p.set(47, 30, 0xffffff);
  p.line(42, 27, 52, 27, GOLD[2]); p.line(42, 26, 47, 25, GOLD[3]);
  // gold leaf on the cheek
  p.ellipse(35, 37, 4, 4, GOLD[2]); p.ellipse(35, 37, 2, 2, GOLD[1]); p.set(34, 36, GOLD[3]);
  for (const [x, y] of [[30, 30], [34, 28], [38, 38], [41, 34], [29, 36]] as const) { p.set(x, y, JADE[3]); p.set(x + 1, y + 1, JADE[0]); }
  p.outline(INK);
  return p;
}

/** One piece of him, seen from the side; `r` gets smaller towards the tail. */
function nagaBody(r: number, crest: boolean): Pix {
  const p = new Pix(36, 44);
  const cy = 27;
  if (crest) kranok(p, 17, cy - r + 2, -7, -11, 5, GOLD);
  p.ellipse(18, cy, 12, r, JADE[2]);
  p.poly([6, cy + r * 0.35, 30, cy + r * 0.35, 27, cy + r, 9, cy + r], GOLD[2]);
  p.hline(8, 28, cy + r * 0.35, GOLD[3]);
  for (const x of [11, 17, 23]) p.vline(x, cy + r * 0.45, cy + r, GOLD[1]);
  // scales, each a little half moon
  for (let row = 0; row * 4 < r * 1.2; row++) for (let x = 7 + (row % 2) * 3; x < 30; x += 6) {
    const y = cy - r + 4 + row * 4;
    if (p.get(x, y) !== JADE[2]) continue;
    p.set(x, y, JADE[3]); p.paint(x - 1, y + 1, JADE[1]); p.paint(x, y + 2, JADE[0]); p.paint(x + 1, y + 1, JADE[1]);
  }
  p.hline(12, 24, cy - r, JADE[3]);
  p.outline(INK);
  return p;
}

function nagaTail(): Pix {
  const p = new Pix(36, 44);
  p.poly([32, 22, 32, 31, 14, 29, 14, 25], JADE[2]);
  for (const [dx, dy] of [[-12, -16], [-15, -8], [-15, 0], [-12, 8]] as const) kranok(p, 18, 27, dx, dy, 4, GOLD);
  p.outline(INK);
  return p;
}

export const NAGA_W = 36;
export const NAGA_H = 44;
export const nagaHeadFrames = (): Pix[] => [nagaHead(false), nagaHead(true)];
/** neck to tail: big with a crest, big, middling, small, the tail itself */
export const nagaBodyFrames = (): Pix[] => [nagaBody(11, true), nagaBody(11, false), nagaBody(9, true), nagaBody(7, false), nagaTail()];

/** A khom loi: a paper lantern, dark until somebody lights it. */
export function khomFrames(): Pix[] {
  return [0, 1, 2].map((f) => {
    const p = new Pix(24, 32);
    const lit = f > 0;
    const paper = lit ? [0xffb040, 0xffe08a, 0xfff8d0] : [0x3a3458, 0x4c4470, 0x6a6090];
    for (let y = 3; y < 25; y++) {
      const w = 7 + Math.sin(((y - 3) / 24) * 2.2) * 3.4;
      for (let x = -w; x <= w; x++) p.set(12 + x, y, lit ? mix(paper[2], paper[0], Math.min(1, Math.hypot(x / 9, (y - 21) / 18))) : mix(paper[2], paper[0], (x + w) / (2 * w)));
    }
    for (const x of [6, 12, 18]) for (let y = 4; y < 25; y++) p.paint(x, y, lit ? 0xf09830 : 0x2c2648);
    p.hline(5, 19, 25, lit ? 0xc86a20 : 0x241e3c);
    p.vline(12, 25, 28, 0x5a3a20);
    if (lit) { p.ellipse(12, 23, 2 + (f - 1), 3, 0xffffff); p.set(12, 20 - f, 0xffffff); } else p.rect(11, 26, 3, 2, 0x5a3a20);
    p.outline(lit ? 0x7a3408 : 0x120e24);
    return p;
  });
}

/** A krathong: a lotus of folded banana leaf, with a candle, three sticks of incense and good intentions. */
export function krathongFrames(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(32, 30);
    for (const [x, h] of [[4, 8], [9, 11], [23, 11], [28, 8]] as const) kranokLeaf(p, x, 23, h);
    p.poly([3, 20, 29, 20, 25, 27, 7, 27], 0x2a8a4a);
    p.hline(4, 28, 20, 0x8ae08a);
    for (const x of [7, 12, 17, 22, 26]) { p.ellipse(x, 19, 2, 2, x % 2 ? 0xff8ac8 : 0xffc83c); p.set(x, 19, 0xffffff); }
    for (const x of [11, 21]) { p.vline(x, 9, 17, 0xc06a3a); p.set(x, 8, 0xff6040); }
    p.rect(15, 9, 3, 9, 0xfff0c8);
    p.ellipse(16, 5, 1.5, 2.6 + f * 0.7, 0xffb030); p.set(16, 5, 0xffffff); p.set(16, 6, 0xffffff);
    p.outline(INK);
    return p;
  });
}
function kranokLeaf(p: Pix, x: number, y: number, h: number): void {
  p.poly([x - 4, y, x + 4, y, x, y - h], 0x1f7a40);
  p.line(x, y, x, y - h, 0x7ad87a);
}

/** The shadow on the river: every worry anybody ever had, in one coat. */
export function dreadFrames(): Pix[] {
  return [0, 1, 2, 3].map((f) => {
    const p = new Pix(112, 104);
    const s = Math.sin((f / 4) * Math.PI * 2);
    const cloth = [0x140a28, 0x20123e, 0x4a2c80] as const;
    p.poly([28, 34, 84, 34, 100 + s * 2, 84, 12 - s * 2, 84], cloth[1]);
    for (let i = 0; i < 9; i++) p.poly([12 + i * 10, 80, 23 + i * 10, 80, 17 + i * 10 + s * 3, 101 - ((i + f) % 3) * 6], cloth[1]);
    p.ellipse(56, 30, 27, 25, cloth[1]);
    for (let i = 0; i < 7; i++) p.line(30 + i * 9, 40 + (i % 2) * 6, 22 + i * 11 + s * 2, 88 - (i % 3) * 5, cloth[0]);
    p.line(31, 20, 48, 6, cloth[2]); p.line(29, 34, 14, 80, cloth[2]); p.line(66, 6, 82, 22, cloth[2]);
    p.ellipse(56, 34, 19, 17, 0x07040f);
    for (const d of [-1, 1]) {
      p.poly([56 + d * 5, 30, 56 + d * 15, 25, 56 + d * 13, 33 + (f % 2)], 0xd0a0ff);
      p.set(56 + d * 10, 29, 0xffffff); p.set(56 + d * 11, 29, 0xffffff);
      // arms, too long, with too many fingers
      const y = 58 + s * d * 4;
      p.thick(56 + d * 26, 44, 56 + d * 42, y, 6, cloth[1]);
      p.line(56 + d * 26, 42, 56 + d * 42, y - 2, cloth[2]);
      for (let k = 0; k < 5; k++) p.line(56 + d * 42, y + 2, 56 + d * (45 + k * 2), y + 16 - Math.abs(k - 1) * 3, 0x9a7ad0);
    }
    for (let i = 0; i < 6; i++) p.poly([44 + i * 4, 42, 48 + i * 4, 42, 46 + i * 4, 46 + (i + f) % 2 * 3], 0x9a5aff);
    p.outline(0x02010a);
    return p;
  });
}

/** A tear in the air between two worlds. */
export function riftFrames(): Pix[] {
  return [0, 1, 2, 3].map((f) => {
    const p = new Pix(40, 64);
    const c = [0x3a1a7a, 0x8a4aff, 0xd8b0ff, 0xffffff];
    for (let y = 0; y < 64; y++) {
      const mid = 20 + Math.sin(((y + f * 16) / 64) * Math.PI * 2) * 4 + Math.sin(((y + f * 16) / 64) * Math.PI * 6) * 1.6;
      const w = 5 + Math.sin(((y - f * 16) / 64) * Math.PI * 4) * 2;
      for (const [k, col] of c.entries()) { const r = w * (1 - k * 0.27); p.hline(mid - r, mid + r, y, col); }
      if ((y * 7 + f * 5) % 11 === 0) p.set(mid + (y % 2 ? 1 : -1) * (w + 4 + (y % 5)), y, c[2]);
    }
    return p;
  });
}

// ------------------------------------------------------------------ the river at night
export function riverSky(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(1212);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = Math.min(1, y / 300);
    const band = Math.floor((t + ((x * 3 + y * 5) % 7) * 0.006) * 14) / 14;
    p.set(x, y, mix(0x0a0c30, 0x3a2a68, band));
  }
  for (let i = 0; i < 170; i++) { const y = R() * R() * 250; p.set(R() * w, y, R() < 0.2 ? 0xffffff : 0x8a90d0); }
  // the full moon of the twelfth month
  for (let y = 0; y < 170; y++) for (let x = 380; x < 560; x++) {
    const d = Math.hypot(x - 470, y - 82);
    const c = p.get(x, y);
    if (d < 84 && c >= 0) p.set(x, y, mix(c, 0xb8a0e0, Math.pow(1 - (d - 34) / 50, 2) * 0.42));
  }
  p.ellipse(470, 82, 36, 36, 0xf4ecd0);
  p.ellipse(465, 77, 30, 30, 0xfffbe8);
  for (const [x, y, r] of [[456, 70, 7], [482, 92, 9], [478, 64, 4], [452, 96, 5], [494, 76, 4]] as const) p.ellipse(x, y, r, r * 0.8, 0xe8dcb8);
  return p;
}

/** A chedi: a bell with a very long opinion of itself. */
function chedi(p: Pix, x: number, base: number, s: number, c: readonly Color[]): void {
  p.rect(x - 22 * s, base - 8 * s, 44 * s, 8 * s, c[0]);
  p.rect(x - 17 * s, base - 15 * s, 34 * s, 8 * s, c[1]);
  for (let y = 0; y < 30 * s; y++) { const w = (6 + Math.pow(y / (30 * s), 1.6) * 9) * s; p.hline(x - w, x + w, base - 45 * s + y, c[1]); p.hline(x - w, x - w * 0.6, base - 45 * s + y, c[2]); }
  p.rect(x - 7 * s, base - 50 * s, 14 * s, 6 * s, c[0]);
  p.poly([x - 5 * s, base - 50 * s, x + 5 * s, base - 50 * s, x, base - 86 * s], c[1]);
  p.line(x - 4 * s, base - 50 * s, x, base - 86 * s, c[2]);
}

/** A temple hall: three roofs on top of each other, each with a flame on the end. */
function wat(p: Pix, x: number, base: number, s: number, c: readonly Color[], window: Color | null): void {
  p.rect(x - 34 * s, base - 24 * s, 68 * s, 24 * s, c[0]);
  for (let i = 0; i < 7; i++) {
    p.rect(x - 32 * s + i * 10 * s, base - 24 * s, 2 * s, 24 * s, c[1]);
    if (window !== null && i < 6) p.rect(x - 28 * s + i * 10 * s, base - 17 * s, 4 * s, 12 * s, window);
  }
  for (const [w, y, h] of [[46, 22, 18], [35, 34, 18], [23, 47, 22]] as const) {
    p.poly([x - w * s, base - y * s, x + w * s, base - y * s, x + w * 0.42 * s, base - (y + h) * s, x - w * 0.42 * s, base - (y + h) * s], c[1]);
    p.line(x - w * s, base - y * s, x - w * 0.42 * s, base - (y + h) * s, c[2]);
    p.hline(x - w * s, x + w * s, base - y * s, c[2]);
    for (const d of [-1, 1]) p.line(x + d * w * s, base - y * s, x + d * (w + 5) * s, base - (y + 8) * s, c[2]);
  }
  p.poly([x - 9 * s, base - 68 * s, x + 9 * s, base - 68 * s, x, base - 86 * s], c[1]);
}

/** The far bank. Drawn twice: asleep, and with everybody home. */
export function templesLayer(w: number, h: number, lit: boolean): Pix {
  const p = new Pix(w, h);
  const c = lit ? [0x7a3a58, 0xc87840, 0xffd878] : [0x1a1640, 0x241e50, 0x342c68];
  for (let x = 0; x < w; x++) { const y = h - 26 - Math.sin((x / w) * Math.PI * 6) * 9 - Math.sin((x / w) * Math.PI * 14) * 5; p.vline(x, y, h - 1, lit ? 0x4a2a58 : 0x141034); }
  const win = lit ? 0xfff2b0 : null;
  for (const [x, s] of [[90, 0.9], [420, 1.15], [745, 0.85]] as const) wat(p, x, h - 16, s, c, win);
  for (const [x, s] of [[200, 1.2], [258, 0.7], [560, 0.8], [620, 1.4], [880, 1.05]] as const) chedi(p, x, h - 14, s, c);
  return p;
}

/** Nearer: stilt houses and sugar palms, with or without somebody's supper on. */
export function villageLayer(w: number, h: number, lit: boolean): Pix {
  const p = new Pix(w, h);
  const R = rng(515);
  const dark = lit ? 0x2a1c40 : 0x0e0c28;
  const edge = lit ? 0x8a5a58 : 0x1c1842;
  const house = (x: number, s: number) => {
    const y = h - 30;
    for (const d of [-20, -7, 7, 20]) p.rect(x + d * s, y - 4, 2, 34, dark);
    p.rect(x - 24 * s, y - 24 * s, 48 * s, 22 * s, dark);
    p.poly([x - 32 * s, y - 23 * s, x + 32 * s, y - 23 * s, x + 12 * s, y - 48 * s, x - 12 * s, y - 48 * s], dark);
    p.line(x - 32 * s, y - 23 * s, x - 12 * s, y - 48 * s, edge); p.hline(x - 12 * s, x + 12 * s, y - 48 * s, edge);
    if (lit) for (const d of [-14, 6]) { p.rect(x + d * s, y - 18 * s, 9 * s, 10 * s, 0xffc850); p.vline(x + (d + 4) * s, y - 18 * s, y - 9 * s, dark); }
  };
  const palm = (x: number, tall: number) => {
    p.thick(x, h - 1, x + 3, h - tall, 3, dark);
    for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2; const r = 17 + R() * 5; p.thick(x + 3, h - tall, x + 3 + Math.cos(a) * r, h - tall + Math.sin(a) * r * 0.75, 2, dark); }
    if (lit) p.line(x - 1, h - 20, x + 2, h - tall + 8, edge);
  };
  for (const x of [60, 330, 540, 860]) house(x, 0.9 + R() * 0.3);
  for (const x of [128, 156, 262, 424, 455, 640, 700, 760, 930]) palm(x, 84 + R() * 46);
  for (let x = 0; x < w; x++) p.vline(x, h - 12 - Math.sin((x / w) * Math.PI * 10) * 3 - R() * 3, h - 1, dark);
  return p;
}

/** Reeds and lotus at the water's edge. */
export function reedsLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(88);
  for (let i = 0; i < 150; i++) {
    const x = R() * w; const tall = 14 + R() * 34; const lean = (R() - 0.4) * 12;
    p.line(x, h - 1, x + lean, h - tall, i % 3 ? 0x0c1a30 : 0x163048);
    if (i % 4 === 0) p.thick(x + lean, h - tall, x + lean, h - tall + 6, 2, 0x3a2438);
  }
  for (let i = 0; i < 26; i++) {
    const x = 12 + R() * (w - 24); const y = h - 8 - R() * 10;
    p.ellipse(x, y + 4, 9, 2, 0x1a4a4a);
    if (i % 2) for (const d of [-4, -2, 0, 2, 4]) p.poly([x + d - 2, y + 2, x + d + 2, y + 2, x + d * 1.5, y - 7 + Math.abs(d)], d ? 0xc85a98 : 0xff9ac8);
  }
  return p;
}
