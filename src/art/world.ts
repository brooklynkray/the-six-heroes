/**
 * World art: the tileset, props, pickups, projectiles, effects, flags, UI
 * chrome and parallax backgrounds for The Frozen Kingdom. Palette follows the
 * user's reference: cold blue stone, snow caps, icicles, warm torchlight.
 */
import { Pix, ramp, rng, mix, type Color } from './pix';

const OUTLINE = 0x120c18;
export const T = 16;

/** Tile indices in the 'tiles' texture. 0 is always empty. */
export const TILE_IDS = {
  empty: 0,
  stoneTop: 1,
  stone: 2,
  stoneB: 3,
  iceTop: 4,
  ice: 5,
  dungeonTop: 6,
  dungeon: 7,
  dungeonB: 8,
  plank: 9,
  spikes: 10,
  stoneUnder: 11,
  dungeonUnder: 12,
  fake: 13,
} as const;
export const TILE_COUNT = 14;

const STONE = ramp(0x5f6f95, 0x141a33, 0xe8f4ff);
const DUN = ramp(0x3e3f5c, 0x0d0b1c, 0xb8c4ff);
const SNOW = [0x9fb6d8, 0xd2e2f4, 0xf4faff, 0xffffff];
const ICE = ramp(0x7cc8ec, 0x1a3a6a, 0xffffff);

export function bricks(p: Pix, ox: number, ox2: number, pal: readonly Color[], seed: number, rowsTop = 0): void {
  const R = rng(seed);
  for (let y = rowsTop; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const row = Math.floor(y / 8);
      const off = row % 2 ? ox2 : ox;
      const bx = (x + off) % 16;
      const by = y % 8;
      let c = pal[2];
      if (by === 7 || bx === 15) c = pal[0];
      else if (by === 0 || bx === 0) c = pal[3];
      else if (by === 6 || bx === 14) c = pal[1];
      else if (R() < 0.08) c = pal[1];
      else if (R() < 0.04) c = pal[3];
      p.set(x, y, c);
    }
  }
}

function snowCap(p: Pix, seed: number): void {
  const R = rng(seed);
  for (let x = 0; x < T; x++) {
    const h = 3 + Math.round(R() * 2);
    for (let y = 0; y < h; y++) p.set(x, y, y === 0 ? SNOW[3] : y === h - 1 ? SNOW[0] : y === 1 ? SNOW[2] : SNOW[1]);
    // icicles drip under the snow now and then
    if (R() < 0.15) {
      p.set(x, h, ICE[3]);
      p.set(x, h + 1, ICE[2]);
    }
  }
}

export function tileset(): Pix {
  const p = new Pix(T * TILE_COUNT, T);
  const tile = (i: number, fn: (t: Pix) => void) => {
    const t = new Pix(T, T);
    fn(t);
    p.blit(t, i * T, 0);
  };
  tile(TILE_IDS.stoneTop, (t) => { bricks(t, 0, 8, STONE, 1); snowCap(t, 2); });
  tile(TILE_IDS.stone, (t) => bricks(t, 0, 8, STONE, 3));
  tile(TILE_IDS.stoneB, (t) => { bricks(t, 4, 12, STONE, 4); t.set(6, 3, STONE[0]); t.set(7, 4, STONE[0]); t.set(8, 4, STONE[0]); });
  tile(TILE_IDS.iceTop, (t) => {
    t.rect(0, 0, T, T, ICE[2]);
    for (let i = 0; i < T; i++) { t.set(i, 0, 0xffffff); t.set(i, 1, ICE[3]); t.set(i, T - 1, ICE[1]); }
    t.line(2, 4, 7, 9, ICE[3]);
    t.line(9, 5, 13, 9, ICE[3]);
    t.set(12, 12, ICE[1]);
    t.vline(T - 1, 0, T - 1, ICE[1]);
  });
  tile(TILE_IDS.ice, (t) => {
    t.rect(0, 0, T, T, ICE[2]);
    t.line(3, 3, 8, 8, ICE[3]);
    t.line(10, 2, 14, 6, ICE[3]);
    t.hline(0, T - 1, T - 1, ICE[1]);
    t.vline(T - 1, 0, T - 1, ICE[1]);
    t.set(5, 12, ICE[1]);
  });
  tile(TILE_IDS.dungeonTop, (t) => {
    bricks(t, 2, 10, DUN, 5);
    for (let x = 0; x < T; x++) { t.set(x, 0, 0xc8dcff); if (x % 3 === 0) t.set(x, 1, 0x8aa0d0); }
  });
  tile(TILE_IDS.dungeon, (t) => bricks(t, 2, 10, DUN, 6));
  tile(TILE_IDS.dungeonB, (t) => { bricks(t, 6, 14, DUN, 7); t.set(9, 10, 0x4a7a5a); t.set(10, 10, 0x3a6a4a); });
  tile(TILE_IDS.plank, (t) => {
    const w = ramp(0x8a5a32);
    t.rect(0, 0, T, 6, w[2]);
    t.hline(0, T - 1, 0, w[3]);
    t.hline(0, T - 1, 5, w[0]);
    t.set(3, 2, w[1]); t.set(11, 3, w[1]);
    t.set(1, 2, 0x9aa3ad); t.set(14, 2, 0x9aa3ad);
    // a dusting of snow
    for (let x = 0; x < T; x += 2) t.set(x, 0, 0xffffff);
  });
  tile(TILE_IDS.spikes, (t) => {
    const s = ramp(0xb7c2d0);
    for (let i = 0; i < 4; i++) {
      const x = i * 4;
      t.poly([x, T, x + 4, T, x + 2, 5], s[2]);
      t.line(x + 2, 6, x + 1, T - 1, s[3]);
      t.set(x + 2, 5, 0xffffff);
    }
    t.rect(0, T - 2, T, 2, s[0]);
  });
  tile(TILE_IDS.stoneUnder, (t) => { bricks(t, 0, 8, STONE, 8); for (let x = 0; x < T; x++) t.set(x, T - 1, STONE[0]); });
  tile(TILE_IDS.dungeonUnder, (t) => { bricks(t, 2, 10, DUN, 9); for (let x = 0; x < T; x += 3) { t.set(x, T - 1, 0xa8d8ff); } });
  // fake wall: looks like stone, the game draws it in front and lets heroes walk through
  tile(TILE_IDS.fake, (t) => { bricks(t, 0, 8, STONE, 3); t.set(7, 7, STONE[1]); });
  return p;
}

// ---------------------------------------------------------------------------
// Props, pickups and effects. Each returns frames of equal size.
// ---------------------------------------------------------------------------

export function torchFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(16, 32);
    const w = ramp(0x6a4428);
    // iron bracket and wooden handle
    p.rect(5, 20, 6, 2, 0x5a6070);
    p.rect(7, 14, 3, 12, w[2]);
    p.vline(7, 14, 25, w[3]);
    p.rect(6, 12, 5, 3, 0x3a3a4a);
    // flame
    const sway = [0, 1, 0, -1][i];
    const h = [9, 11, 10, 12][i];
    p.poly([4, 12, 12, 12, 9 + sway, 12 - h], 0xff7a1a);
    p.poly([5, 12, 11, 12, 8 + sway, 12 - h + 3], 0xffc23a);
    p.poly([7, 12, 10, 12, 8 + sway, 12 - h + 6], 0xfff4c0);
    if (i % 2) p.set(10 + sway, 1 + i, 0xffc23a);
    return p;
  });
}

export function coinFrames(): Pix[] {
  const widths = [5, 4, 2, 1, 2, 4];
  return widths.map((w, i) => {
    const p = new Pix(12, 12);
    const g = ramp(0xf4c542, 0x5a3a00, 0xffffff);
    p.ellipse(6, 6, w, 5, g[2]);
    if (w > 2) {
      p.ellipse(6, 6, w - 2, 3, g[1]);
      p.vline(6, 4, 8, g[3]);
    }
    p.set(6 - Math.max(0, w - 2), 3, 0xffffff);
    if (i === 0) p.set(8, 2, 0xffffff);
    p.outline(OUTLINE);
    return p;
  });
}

export function gemFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(12, 12);
    const g = ramp(0x4ad6ff, 0x08244a, 0xffffff);
    p.poly([6, 1, 11, 5, 6, 11, 1, 5], g[2]);
    p.poly([6, 1, 11, 5, 6, 5], g[3]);
    p.poly([1, 5, 6, 11, 6, 5], g[1]);
    p.set(4 + (i % 2), 3, 0xffffff);
    p.outline(OUTLINE);
    return p;
  });
}

export function potionFrame(): Pix {
  const p = new Pix(12, 16);
  p.rect(4, 1, 4, 2, 0x8a5a32);
  p.rect(5, 3, 2, 2, 0xc8e0f0);
  p.ellipse(6, 10, 5, 5, 0xc8e0f0);
  p.ellipse(6, 11, 4, 3.5, 0xe0304a);
  p.hline(3, 9, 8, 0xff6a7a);
  p.set(4, 8, 0xffffff);
  p.set(4, 9, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

export function keyFrame(): Pix {
  const p = new Pix(16, 10);
  const g = ramp(0xf4c542, 0x5a3a00, 0xffffff);
  p.ring(4, 5, 3, 3, g[2]);
  p.ring(4, 5, 2, 2, g[1]);
  p.hline(7, 14, 5, g[2]);
  p.hline(7, 14, 4, g[3]);
  p.vline(12, 6, 8, g[2]);
  p.vline(14, 6, 7, g[2]);
  p.outline(OUTLINE);
  return p;
}

export function chestFrames(): Pix[] {
  return [false, true].map((open) => {
    const p = new Pix(24, 20);
    const w = ramp(0x8a5a32);
    const g = ramp(0xf4c542, 0x5a3a00, 0xffffff);
    p.rect(2, 9, 20, 10, w[2]);
    p.hline(2, 21, 9, w[3]);
    p.hline(2, 21, 18, w[0]);
    if (open) {
      p.rect(2, 3, 20, 5, w[1]);
      p.rect(4, 7, 16, 3, 0xffe080);
      p.set(8, 6, 0xffffff);
      p.set(15, 7, 0xffffff);
    } else {
      p.rect(2, 4, 20, 6, w[2]);
      p.hline(2, 21, 4, w[3]);
      p.ellipse(12, 6, 9, 2, w[3]);
    }
    p.vline(5, open ? 3 : 4, 18, g[1]);
    p.vline(18, open ? 3 : 4, 18, g[1]);
    p.rect(10, 9, 4, 4, g[2]);
    p.set(11, 10, 0x3a2a0a);
    p.outline(OUTLINE);
    return p;
  });
}

/** Checkpoint banner: lowered (grey) then raised and waving (gold). */
export function checkpointFrames(): Pix[] {
  const frames: Pix[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new Pix(20, 48);
    const pole = ramp(0x9aa3ad);
    p.rect(3, 4, 2, 44, pole[2]);
    p.vline(3, 4, 47, pole[3]);
    p.ellipse(4, 3, 2, 2, 0xf4c542);
    const raised = i > 0;
    const top = raised ? 6 : 30;
    const wave = raised ? [0, 1, 0][i - 1] : 0;
    const cloth = raised ? ramp(0xd8434e) : ramp(0x6a6a7a);
    p.poly([5, top, 18, top + 1 + wave, 18, top + 11 + wave, 11, top + 9, 5, top + 12], cloth[2]);
    p.hline(5, 17, top, cloth[3]);
    p.vline(17, top + 1 + wave, top + 10 + wave, cloth[1]);
    if (raised) {
      // gold crown emblem
      p.poly([8, top + 7, 14, top + 7, 14, top + 3, 12, top + 5, 11, top + 2, 10, top + 5, 8, top + 3], 0xf4c542);
    }
    p.rect(1, 46, 6, 2, pole[1]);
    p.outline(OUTLINE);
    frames.push(p);
  }
  return frames;
}

/** Locked portcullis gate, 16x48. Frame 1 is the open (raised) state. */
export function gateFrames(): Pix[] {
  return [0, 1].map((open) => {
    const p = new Pix(16, 48);
    const iron = ramp(0x5a6278);
    const bottom = open ? 10 : 47;
    for (let x = 2; x < 16; x += 4) {
      p.rect(x, 0, 2, bottom, iron[2]);
      p.vline(x, 0, bottom - 1, iron[3]);
      if (!open) p.poly([x - 1, bottom - 2, x + 3, bottom - 2, x + 1, bottom + 1], iron[1]);
    }
    for (let y = 6; y < bottom; y += 10) p.rect(0, y, 16, 2, iron[1]);
    if (!open) {
      const g = ramp(0xf4c542, 0x5a3a00, 0xffffff);
      p.rect(4, 20, 8, 8, g[2]);
      p.ring(8, 19, 2.5, 2.5, iron[3]);
      p.set(8, 23, 0x1a1a1a);
      p.set(8, 24, 0x1a1a1a);
    }
    p.outline(OUTLINE);
    return p;
  });
}

/** The exit: a great arched door with a glowing doorway. */
export function exitFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(40, 56);
    const st = ramp(0x8a93b0, 0x141a33, 0xffffff);
    p.rect(2, 14, 36, 42, st[2]);
    p.ellipse(20, 16, 18, 14, st[2]);
    p.rect(8, 20, 24, 36, 0x1a1030);
    p.ellipse(20, 20, 12, 10, 0x1a1030);
    const glow = [0xffe9a0, 0xfff4c8, 0xffd86a, 0xfff4c8][i];
    p.rect(10, 22, 20, 34, glow);
    p.ellipse(20, 22, 10, 8, glow);
    for (let y = 14; y < 56; y += 6) { p.hline(2, 7, y, st[1]); p.hline(32, 37, y, st[1]); }
    p.ellipse(20, 4, 4, 3, 0xf4c542);
    for (let k = 0; k < 4; k++) p.set(12 + ((k * 5 + i * 3) % 16), 30 + ((k * 7 + i * 2) % 22), 0xffffff);
    p.outline(OUTLINE);
    return p;
  });
}

export function icicleFrame(): Pix {
  const p = new Pix(10, 24);
  const ic = ramp(0x9fe3ff, 0x204060, 0xffffff);
  p.poly([0, 0, 10, 0, 5, 23], ic[2]);
  p.line(3, 1, 5, 18, ic[3]);
  p.hline(0, 9, 0, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

export function arrowFrame(): Pix {
  const p = new Pix(16, 5);
  p.hline(2, 12, 2, 0x9a6a3a);
  p.poly([12, 0, 16, 2.5, 12, 5], 0xd8e0ea);
  p.set(1, 1, 0xff8ac8); p.set(1, 3, 0xff8ac8); p.set(0, 1, 0xffffff); p.set(0, 3, 0xffffff);
  p.set(2, 1, 0xffffff); p.set(2, 3, 0xffffff);
  return p;
}

export function boltFrames(): Pix[] {
  return [0, 1, 2].map((i) => {
    const p = new Pix(16, 16);
    p.ellipse(8, 8, 6 - (i % 2), 6 - (i % 2), 0xff6ac0);
    p.ellipse(8, 8, 4, 4, 0xffb3e0);
    p.ellipse(8, 8, 2, 2, 0xffffff);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + i * 0.6;
      p.set(8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, 0xfff0a0);
    }
    return p;
  });
}

/** Mimi's football. */
export function footballFrame(): Pix {
  const p = new Pix(12, 12);
  p.ellipse(6, 6, 5, 5, 0xf6f6f6);
  for (const [x, y] of [[6, 6], [5, 6], [6, 5], [3, 3], [9, 3], [2, 8], [10, 8], [6, 10]]) p.set(x, y, 0x18181e);
  p.set(4, 3, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

export function boulderFrame(): Pix {
  const p = new Pix(20, 20);
  const ic = ramp(0x8fcfee, 0x1a3a6a, 0xffffff);
  p.ellipse(10, 10, 8, 8, ic[2]);
  p.ellipse(8, 8, 4, 3, ic[3]);
  p.line(5, 13, 12, 6, ic[1]);
  p.set(6, 6, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

export function shockwaveFrames(): Pix[] {
  return [0, 1, 2].map((i) => {
    const p = new Pix(32, 16);
    const h = [8, 13, 10][i];
    for (let x = 0; x < 32; x++) {
      const hh = Math.round(h * Math.sin((x / 32) * Math.PI));
      for (let y = 0; y < hh; y++) p.set(x, 15 - y, y > hh - 3 ? 0xffffff : (x + y + i) % 3 ? 0x9fe3ff : 0xd8f4ff);
    }
    return p;
  });
}

/** Melee swoosh arc. */
export function slashFrames(): Pix[] {
  return [0, 1, 2].map((i) => {
    const p = new Pix(40, 40);
    const a0 = -1.6 + i * 0.5;
    for (let k = 0; k < 24; k++) {
      const a = a0 + (k / 24) * 2.2;
      const r = 16 + (k % 2);
      const c = k < 4 + i * 4 ? 0x9fb6d8 : 0xffffff;
      p.set(14 + Math.cos(a) * r, 20 + Math.sin(a) * r, c);
      p.set(14 + Math.cos(a) * (r - 1), 20 + Math.sin(a) * (r - 1), c === 0xffffff ? 0xd8f4ff : c);
      if (i < 2) p.set(14 + Math.cos(a) * (r - 2), 20 + Math.sin(a) * (r - 2), 0xd8f4ff);
    }
    return p;
  });
}

export function sparkFrames(): Pix[] {
  return [0, 1, 2].map((i) => {
    const p = new Pix(16, 16);
    const r = 2 + i * 2;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      p.line(8 + Math.cos(a) * (r - 2), 8 + Math.sin(a) * (r - 2), 8 + Math.cos(a) * r, 8 + Math.sin(a) * r, i === 2 ? 0xffd86a : 0xffffff);
    }
    if (i === 0) p.rect(7, 7, 2, 2, 0xffffff);
    return p;
  });
}

export function ringFrames(color: Color): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(96, 96);
    const r = 12 + i * 11;
    p.ring(48, 48, r, r, color);
    p.ring(48, 48, r - 1, r - 1, i < 3 ? 0xffffff : color);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + i * 0.3;
      // lotus petals on the ring
      p.ellipse(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 2, 2, color);
    }
    return p;
  });
}

export function dot(color: Color, size = 2): Pix {
  const p = new Pix(size, size);
  p.rect(0, 0, size, size, color);
  return p;
}

// ---------------------------------------------------------------------------
// HUD icons
// ---------------------------------------------------------------------------

export function heartFrames(): Pix[] {
  // full, half, empty
  return [2, 1, 0].map((fill) => {
    const p = new Pix(11, 10);
    const shape = (c: Color, clipX = 11) => {
      const rows = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
      rows.forEach((r, y) => [...r].forEach((v, x) => { if (v === '#' && x < clipX) p.set(x + 1, y + 1, c); }));
    };
    shape(0x3a2a3a);
    if (fill > 0) shape(0xe8344a, fill === 2 ? 11 : 5);
    if (fill > 0) { p.set(2, 2, 0xffa0a8); p.set(3, 2, 0xffffff); }
    p.outline(OUTLINE);
    return p;
  });
}

export function flag(country: 'uk' | 'za' | 'th' | 'gd'): Pix {
  const W = 18;
  const H = 12;
  const p = new Pix(W, H);
  switch (country) {
    case 'uk': {
      p.rect(0, 0, W, H, 0x012169);
      for (let i = -1; i <= 1; i++) { p.line(0, i, W - 1, H - 1 + i, 0xffffff); p.line(0, H - 1 + i, W - 1, i, 0xffffff); }
      p.line(0, 0, W - 1, H - 1, 0xc8102e);
      p.line(0, H - 1, W - 1, 0, 0xc8102e);
      p.rect(0, 4, W, 4, 0xffffff);
      p.rect(7, 0, 4, H, 0xffffff);
      p.rect(0, 5, W, 2, 0xc8102e);
      p.rect(8, 0, 2, H, 0xc8102e);
      break;
    }
    case 'za': {
      p.rect(0, 0, W, 6, 0xe03c31);
      p.rect(0, 6, W, 6, 0x001489);
      p.rect(0, 4, W, 4, 0xffffff);
      p.rect(0, 5, W, 2, 0x007749);
      p.poly([0, -1, 8, 6, 0, 13], 0xffb81c);
      p.poly([0, 1, 6, 6, 0, 11], 0x007749);
      p.poly([0, 2, 5, 6, 0, 10], 0x000000);
      p.poly([0, 0, 7, 6, 0, 12], -1);
      p.poly([0, 1, 6, 6, 0, 11], 0xffb81c);
      p.poly([0, 2, 5, 6, 0, 10], 0x000000);
      p.hline(6, 8, 5, 0x007749);
      p.hline(6, 8, 6, 0x007749);
      break;
    }
    case 'th': {
      p.rect(0, 0, W, H, 0xa51931);
      p.rect(0, 2, W, 8, 0xf4f5f8);
      p.rect(0, 4, W, 4, 0x2d2a4a);
      break;
    }
    case 'gd': {
      p.rect(0, 0, W, H, 0xce1126);
      p.poly([2, 2, W - 2, 2, W / 2, H / 2], 0xfcd116);
      p.poly([2, H - 2, W - 2, H - 2, W / 2, H / 2], 0xfcd116);
      p.poly([2, 2, W / 2, H / 2, 2, H - 2], 0x007a5e);
      p.poly([W - 2, 2, W / 2, H / 2, W - 2, H - 2], 0x007a5e);
      p.ellipse(W / 2, H / 2, 1.5, 1.5, 0xce1126);
      p.set(W / 2, H / 2, 0xfcd116);
      // nutmeg on the hoist side
      p.set(4, 6, 0xfcd116);
      p.set(5, 5, 0xce1126);
      p.set(1, 0, 0xfcd116); p.set(W / 2, 0, 0xfcd116); p.set(W - 2, 0, 0xfcd116);
      p.set(1, H - 1, 0xfcd116); p.set(W / 2, H - 1, 0xfcd116); p.set(W - 2, H - 1, 0xfcd116);
      break;
    }
  }
  p.outline(OUTLINE);
  return p;
}

// ---------------------------------------------------------------------------
// UI panels
// ---------------------------------------------------------------------------

/** Stone-and-gold framed panel, like a castle plaque. */
export function panel(w: number, h: number, fill: Color = 0x1a1d38): Pix {
  const p = new Pix(w, h);
  const st = ramp(0x5f6f95, 0x141a33, 0xe8f4ff);
  p.rect(0, 0, w, h, OUTLINE);
  p.rect(1, 1, w - 2, h - 2, st[1]);
  p.rect(2, 2, w - 4, h - 4, st[2]);
  p.hline(2, w - 3, 2, st[3]);
  p.vline(2, 2, h - 3, st[3]);
  p.rect(4, 4, w - 8, h - 8, OUTLINE);
  p.rect(5, 5, w - 10, h - 10, fill);
  // subtle vertical gradient
  for (let y = 5; y < h - 5; y++) {
    const t = (y - 5) / Math.max(1, h - 10);
    p.hline(5, w - 6, y, mix(fill, 0x000000, t * 0.35));
  }
  // gold corner studs
  const g = ramp(0xf4c542, 0x5a3a00, 0xffffff);
  for (const [x, y] of [[1, 1], [w - 6, 1], [1, h - 6], [w - 6, h - 6]]) {
    p.rect(x, y, 5, 5, g[1]);
    p.rect(x + 1, y + 1, 3, 3, g[2]);
    p.set(x + 1, y + 1, g[3]);
  }
  return p;
}

// ---------------------------------------------------------------------------
// Parallax backgrounds
// ---------------------------------------------------------------------------

export function skyBackground(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const top = 0x0b0d26;
  const bot = 0x2b3a6e;
  // dithered bands, like 16-bit skies
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const band = Math.floor(t * 10) / 10;
    const next = Math.min(1, band + 0.1);
    const frac = t * 10 - Math.floor(t * 10);
    for (let x = 0; x < w; x++) {
      const dither = ((x + y) % 2 === 0 ? 0.5 : 0) + ((x % 4 === 0 && y % 2 === 1) ? 0.25 : 0);
      p.set(x, y, mix(top, bot, frac > 0.65 && dither > 0.3 ? next : band));
    }
  }
  // aurora ribbons
  const R = rng(42);
  for (let k = 0; k < 3; k++) {
    const base = 40 + k * 22;
    const col = [0x3affb0, 0x5ad0ff, 0xb07aff][k];
    for (let x = 0; x < w; x++) {
      const y = base + Math.sin(x * 0.012 + k) * 14 + Math.sin(x * 0.031 + k * 2) * 6;
      const len = 10 + Math.round(Math.sin(x * 0.05 + k) * 6);
      for (let i = 0; i < len; i++) {
        if ((x + i) % 2 === 0 && i > len * 0.5) continue;
        const prev = p.get(x, y + i);
        p.set(x, y + i, mix(prev, col, 0.28 * (1 - i / len)));
      }
    }
  }
  // stars
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(R() * w);
    const y = Math.floor(R() * h * 0.7);
    const c = R() < 0.2 ? 0xffffff : 0xa8b8e8;
    p.set(x, y, c);
    if (R() < 0.06) { p.set(x + 1, y, 0x6a7ab0); p.set(x - 1, y, 0x6a7ab0); p.set(x, y + 1, 0x6a7ab0); p.set(x, y - 1, 0x6a7ab0); }
  }
  // moon
  p.ellipse(w * 0.78, 52, 16, 16, 0xe8eeff);
  p.ellipse(w * 0.78 + 5, 48, 14, 14, mix(top, bot, 0.15));
  return p;
}

export function mountains(w: number, h: number, seed: number, col: Color, snow: Color, peaks: number): Pix {
  const p = new Pix(w, h);
  const R = rng(seed);
  const heights: number[] = [];
  const pts = peaks * 2;
  for (let i = 0; i <= pts; i++) heights.push(i % 2 ? h * (0.15 + R() * 0.3) : h * (0.55 + R() * 0.25));
  heights[pts] = heights[0];
  for (let x = 0; x < w; x++) {
    const f = (x / w) * pts;
    const i = Math.floor(f);
    const t = f - i;
    const top = Math.round(heights[i] * (1 - t) + heights[i + 1] * t + Math.sin(x * 0.3) * 1.5);
    for (let y = top; y < h; y++) {
      const depth = y - top;
      let c = col;
      if (depth < 6 + (x % 3)) c = snow;
      else if ((x + y) % 7 === 0 && depth < 20) c = mix(col, snow, 0.3);
      p.set(x, y, c);
    }
  }
  return p;
}

/** Distant castle silhouettes with warm windows. Tiles horizontally. */
export function castleLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(7);
  const body = 0x232a52;
  const edge = 0x3a4680;
  let x = 0;
  while (x < w) {
    const tw = 18 + Math.floor(R() * 26);
    const th = 50 + Math.floor(R() * (h - 70));
    const top = h - th;
    p.rect(x, top, tw, th, body);
    p.vline(x, top, h - 1, edge);
    // battlements
    for (let bx = x; bx < x + tw; bx += 4) p.rect(bx, top - 3, 2, 3, body);
    // conical roof on some towers
    if (R() < 0.5) {
      p.poly([x - 2, top, x + tw + 2, top, x + tw / 2, top - 18 - R() * 10], 0x1a1f40);
      p.set(x + tw / 2, top - 20, 0xd8434e);
    }
    // snow on roofs
    p.hline(x, x + tw - 1, top - 3, 0xb8c8e8);
    // lit windows
    for (let wy = top + 8; wy < h - 10; wy += 12) {
      for (let wx = x + 4; wx < x + tw - 4; wx += 7) {
        if (R() < 0.35) {
          p.rect(wx, wy, 2, 4, 0xffc85a);
          p.set(wx, wy, 0xfff0b0);
        }
      }
    }
    x += tw + Math.floor(R() * 10);
  }
  // wall between towers
  p.rect(0, h - 26, w, 26, body);
  for (let bx = 0; bx < w; bx += 6) p.rect(bx, h - 30, 3, 4, body);
  p.hline(0, w - 1, h - 30, 0xb8c8e8);
  return p;
}

/** Snowy pines in front of the castle. */
export function pineLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(99);
  let x = 0;
  while (x < w + 20) {
    const th = 40 + Math.floor(R() * 50);
    const tw = th * 0.45;
    const base = h;
    for (let k = 0; k < 4; k++) {
      const ty = base - th + k * (th / 5);
      const ww = tw * (0.4 + k * 0.2);
      p.poly([x - ww, ty + th / 4, x + ww, ty + th / 4, x, ty], 0x183040);
      p.hline(Math.round(x - ww * 0.6), Math.round(x + ww * 0.3), Math.round(ty + th / 4) - 1, 0xd8e8f8);
      p.set(x, ty, 0xffffff);
    }
    p.rect(x - 1, base - 8, 3, 8, 0x2a1e1e);
    x += 14 + Math.floor(R() * 30);
  }
  // snow ground
  for (let gx = 0; gx < w; gx++) p.vline(gx, h - 6 + Math.round(Math.sin(gx * 0.05) * 2), h - 1, 0xc8d8f0);
  return p;
}

/** Dungeon back wall: arches, iron bars and chains, after the user's reference. */
export function dungeonWall(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const st = ramp(0x2c2e4c, 0x08060f, 0x9aa8e0);
  const R = rng(5);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const row = Math.floor(y / 12);
      const bx = (x + (row % 2) * 12) % 24;
      const by = y % 12;
      let c = st[1];
      if (by === 11 || bx === 23) c = st[0];
      else if (by === 0 || bx === 0) c = mix(st[1], st[2], 0.5);
      else if (R() < 0.05) c = mix(st[1], st[0], 0.5);
      p.set(x, y, c);
    }
  }
  // arches with cells behind bars
  const aw = 96;
  for (let ax = 8; ax < w; ax += aw + 32) {
    const top = 40;
    p.rect(ax, top + 30, aw, h - top - 60, 0x0b0a18);
    p.ellipse(ax + aw / 2, top + 30, aw / 2, 30, 0x0b0a18);
    // arch stones
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI + (k / 12) * Math.PI;
      const x0 = ax + aw / 2 + Math.cos(a) * (aw / 2 + 3);
      const y0 = top + 30 + Math.sin(a) * 33;
      p.ellipse(x0, y0, 3, 3, st[2]);
      p.set(x0 - 1, y0 - 1, st[3]);
    }
    // pillars
    p.rect(ax - 8, top + 20, 8, h - top - 50, st[2]);
    p.vline(ax - 8, top + 20, h - 31, st[3]);
    // iron bars and a cross bar
    for (let bx = ax + 6; bx < ax + aw - 4; bx += 9) {
      p.vline(bx, top + 6, h - 31, 0x4a5270);
      p.vline(bx + 1, top + 6, h - 31, 0x2a3048);
    }
    p.rect(ax, top + 70, aw, 3, 0x4a5270);
    // padlock
    p.rect(ax + aw / 2 - 3, top + 74, 6, 6, 0x8a93b0);
    // frost on the ledge
    p.hline(ax - 8, ax + aw, h - 31, 0xc8dcff);
    // something watching from the dark
    if (R() < 0.8) {
      const ex = ax + 20 + Math.floor(R() * (aw - 40));
      const ey = top + 40 + Math.floor(R() * 30);
      const ec = [0x7dff6a, 0xffa424, 0x6affff][Math.floor(R() * 3)];
      p.set(ex, ey, ec);
      p.set(ex + 5, ey, ec);
    }
  }
  // hanging chains
  for (let cx = 60; cx < w; cx += 128) {
    for (let y = 0; y < 34; y++) p.set(cx + (y % 2), y, y % 2 ? 0x6a7290 : 0x3a4058);
  }
  return p;
}

export function signFrame(): Pix {
  const p = new Pix(20, 24);
  const w = ramp(0x8a5a32);
  p.rect(9, 10, 3, 14, w[1]);
  p.rect(1, 2, 18, 10, w[2]);
  p.hline(1, 18, 2, w[3]);
  p.hline(1, 18, 11, w[0]);
  p.hline(4, 15, 5, w[0]);
  p.hline(4, 12, 8, w[0]);
  for (let x = 1; x < 19; x += 2) p.set(x, 1, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

/** A cheerful snowman with a scarf in red, gold and green (a wink to the heroes' flags). */
export function snowmanFrame(): Pix {
  const p = new Pix(28, 36);
  const s = [0x9fb6d8, 0xd2e2f4, 0xf4faff];
  p.ellipse(14, 27, 10, 8, s[1]);
  p.ellipse(14, 14, 7, 6, s[1]);
  p.ellipse(12, 25, 6, 5, s[2]);
  p.ellipse(12, 12, 4, 3, s[2]);
  p.hline(5, 23, 34, s[0]);
  p.set(12, 13, 0x1a1a1a);
  p.set(16, 13, 0x1a1a1a);
  p.hline(17, 20, 15, 0xff8a2a);
  for (const y of [23, 27, 31]) p.set(14, y, 0x1a1a1a);
  p.hline(8, 20, 19, 0xce1126);
  p.hline(8, 20, 20, 0xfcd116);
  p.rect(17, 20, 3, 6, 0x007a5e);
  // little top hat
  p.rect(9, 3, 10, 2, 0x1a1a2a);
  p.rect(11, -1, 6, 5, 0x1a1a2a);
  p.hline(11, 16, 2, 0xd8434e);
  // stick arms
  p.line(4, 21, 0, 16, 0x6a4428);
  p.line(24, 21, 27, 17, 0x6a4428);
  p.outline(OUTLINE);
  return p;
}

/** Tall castle banner, red with a gold crown. */
export function bannerFrames(): Pix[] {
  return [0, 1, 2].map((i) => {
    const p = new Pix(16, 44);
    p.hline(0, 15, 1, 0x6a6a7a);
    p.rect(2, 2, 12, 36, 0xb3263a);
    p.vline(2, 2, 37, 0xd8434e);
    p.vline(13, 2, 37, 0x7a1626);
    const sway = [0, 1, 0][i];
    p.poly([2, 38, 14, 38, 14 + sway, 43, 8, 40, 2 + sway, 43], 0xb3263a);
    p.poly([4, 16, 12, 16, 12, 10, 10, 13, 8, 9, 6, 13, 4, 10], 0xf4c542);
    p.hline(4, 11, 20, 0xf4c542);
    p.hline(4, 11, 30, 0xf4c542);
    p.outline(OUTLINE);
    return p;
  });
}

/** Round shadow that warns where an icicle will land. */
export function shadowFrame(): Pix {
  const p = new Pix(24, 6);
  p.ellipse(12, 3, 11, 2.5, 0x101830);
  return p;
}

/** The star that flashes where a blow lands. */
export function impactFrame(): Pix {
  const p = new Pix(33, 33);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = i % 2 ? 9 : 16;
    const nx = -Math.sin(a) * 3;
    const ny = Math.cos(a) * 3;
    p.poly([16 + nx, 16 + ny, 16 + Math.cos(a) * len, 16 + Math.sin(a) * len, 16 - nx, 16 - ny], 0xffe27a);
  }
  p.ellipse(16, 16, 5, 5, 0xffffff);
  return p;
}
