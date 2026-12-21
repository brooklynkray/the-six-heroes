/**
 * Art for Level 2, The Star Citadel: a castle floating in space. Moon-stone
 * bricks with glowing crystal rims, star-crystal floors, alien metal vaults,
 * a nebula sky with a ringed planet, and Vorlax, the Star Devourer.
 *
 * Tile indices match TILE_IDS in world.ts, so levels use the same characters.
 */
import { Pix, ramp, rng, mix, type Color } from './pix';
import { T, TILE_COUNT, TILE_IDS, bricks, torchFrames } from './world';
import type { SheetSpec } from './enemies';

const OUTLINE = 0x120c18;
const MOON = ramp(0x6b6290, 0x120c2a, 0xf0e8ff);
const VAULT = ramp(0x34405c, 0x07081a, 0x9ad8ff);
const CRYSTAL = ramp(0xc77dff, 0x2a0a5a, 0xffffff);
const GLOW = 0x6affe8;

/** Glowing cyan crystal moss along the top of a moon-stone tile. */
function crystalRim(p: Pix, seed: number): void {
  const R = rng(seed);
  for (let x = 0; x < T; x++) {
    const h = 2 + Math.round(R() * 1.4);
    for (let y = 0; y < h; y++) p.set(x, y, y === 0 ? 0xd8fff8 : y === h - 1 ? 0x2a8a90 : GLOW);
    // little crystal shards poking up
    if (R() < 0.12) p.set(x, h, 0x3ac8c8);
  }
}

export function spaceTileset(): Pix {
  const p = new Pix(T * TILE_COUNT, T);
  const tile = (i: number, fn: (t: Pix) => void) => {
    const t = new Pix(T, T);
    fn(t);
    p.blit(t, i * T, 0);
  };
  const crater = (t: Pix, x: number, y: number) => {
    t.set(x, y, MOON[0]);
    t.set(x + 1, y, MOON[1]);
    t.set(x, y + 1, MOON[1]);
    t.set(x + 1, y + 1, MOON[3]);
  };
  tile(TILE_IDS.stoneTop, (t) => { bricks(t, 0, 8, MOON, 21); crystalRim(t, 22); });
  tile(TILE_IDS.stone, (t) => { bricks(t, 0, 8, MOON, 23); crater(t, 4, 10); });
  tile(TILE_IDS.stoneB, (t) => { bricks(t, 4, 12, MOON, 24); crater(t, 9, 3); t.set(3, 12, 0x6affe8); });
  // star crystal: slippery like ice, glowing violet
  tile(TILE_IDS.iceTop, (t) => {
    t.rect(0, 0, T, T, CRYSTAL[2]);
    for (let i = 0; i < T; i++) { t.set(i, 0, 0xffffff); t.set(i, 1, CRYSTAL[3]); t.set(i, T - 1, CRYSTAL[1]); }
    t.line(2, 4, 6, 10, CRYSTAL[3]);
    t.line(9, 3, 13, 8, CRYSTAL[3]);
    t.set(11, 12, 0xffffff);
    t.vline(T - 1, 0, T - 1, CRYSTAL[1]);
  });
  tile(TILE_IDS.ice, (t) => {
    t.rect(0, 0, T, T, CRYSTAL[2]);
    t.line(3, 2, 8, 9, CRYSTAL[3]);
    t.line(10, 4, 14, 9, CRYSTAL[3]);
    t.hline(0, T - 1, T - 1, CRYSTAL[1]);
    t.vline(T - 1, 0, T - 1, CRYSTAL[1]);
    t.set(5, 13, 0xffffff);
  });
  // vault metal: riveted panels with a lit seam on top
  const panel = (t: Pix, seed: number) => {
    const R = rng(seed);
    t.rect(0, 0, T, T, VAULT[2]);
    t.hline(0, T - 1, 0, VAULT[3]);
    t.vline(0, 0, T - 1, VAULT[3]);
    t.hline(0, T - 1, T - 1, VAULT[0]);
    t.vline(T - 1, 0, T - 1, VAULT[0]);
    t.hline(1, T - 2, 8, VAULT[1]);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) t.set(x, y, VAULT[3]);
    if (R() < 0.5) t.set(7 + Math.floor(R() * 3), 11, 0x3a5a7a);
  };
  tile(TILE_IDS.dungeonTop, (t) => {
    panel(t, 31);
    for (let x = 0; x < T; x++) { t.set(x, 0, GLOW); t.set(x, 1, x % 4 === 0 ? 0x2a8a90 : 0x9afff0); }
  });
  tile(TILE_IDS.dungeon, (t) => panel(t, 32));
  tile(TILE_IDS.dungeonB, (t) => { panel(t, 33); t.rect(5, 4, 6, 2, 0x1a2a3e); t.set(6, 4, 0xff6a9a); t.set(9, 4, 0x6affe8); });
  // floating grate platform with running lights
  tile(TILE_IDS.plank, (t) => {
    const m = ramp(0x5a6a8a, 0x0a0a20, 0xe0f0ff);
    t.rect(0, 0, T, 6, m[2]);
    t.hline(0, T - 1, 0, m[3]);
    t.hline(0, T - 1, 5, m[0]);
    for (let x = 1; x < T; x += 3) t.vline(x, 2, 4, m[1]);
    t.set(2, 1, GLOW); t.set(13, 1, 0xff8ac8);
  });
  // energy crystal spikes
  tile(TILE_IDS.spikes, (t) => {
    for (let i = 0; i < 4; i++) {
      const x = i * 4;
      t.poly([x, T, x + 4, T, x + 2, 5], i % 2 ? 0xff6ad8 : 0x6affe8);
      t.line(x + 2, 6, x + 1, T - 1, 0xffffff);
      t.set(x + 2, 5, 0xffffff);
    }
    t.rect(0, T - 2, T, 2, 0x3a2a5a);
  });
  tile(TILE_IDS.stoneUnder, (t) => { bricks(t, 0, 8, MOON, 28); for (let x = 0; x < T; x++) t.set(x, T - 1, MOON[0]); });
  tile(TILE_IDS.dungeonUnder, (t) => { panel(t, 34); for (let x = 1; x < T; x += 3) t.set(x, T - 1, GLOW); });
  tile(TILE_IDS.fake, (t) => { bricks(t, 0, 8, MOON, 23); crater(t, 4, 10); t.set(8, 7, MOON[1]); });
  return p;
}

// ---------------------------------------------------------------- backgrounds

/** Deep space: purple nebula, a big ringed planet and a crowd of stars. */
export function spaceSky(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const top = 0x05031a;
  const bot = 0x2a1050;
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const band = Math.floor(t * 10) / 10;
    const frac = t * 10 - Math.floor(t * 10);
    for (let x = 0; x < w; x++) {
      const dither = (x + y) % 2 === 0;
      p.set(x, y, mix(top, bot, frac > 0.65 && dither ? Math.min(1, band + 0.1) : band));
    }
  }
  // nebula clouds: soft, dithered blobs of pink and teal
  const R = rng(77);
  const clouds: [number, number, number, number, Color][] = [
    [w * 0.2, 90, 150, 50, 0xff5ab8], [w * 0.38, 120, 120, 40, 0x7a5aff], [w * 0.62, 70, 170, 45, 0x3ad8d0], [w * 0.9, 140, 110, 40, 0xff5ab8],
  ];
  for (const [cx, cy, rx, ry, col] of clouds) {
    for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + Math.sin(x * 0.07 + y * 0.11) * 0.18;
        if (d >= 1) continue;
        const a = (1 - d) * 0.42;
        if ((x + y) % 2 === 0 && a < 0.15) continue;
        const xx = ((x % w) + w) % w;
        p.set(xx, y, mix(p.get(xx, y), col, a));
      }
    }
  }
  // stars, some with a twinkle cross
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(R() * w);
    const y = Math.floor(R() * h * 0.8);
    const c = R() < 0.25 ? 0xffffff : R() < 0.5 ? 0xffd8f8 : 0xa8c8ff;
    p.set(x, y, c);
    if (R() < 0.07) { const d = 0x7a6ab8; p.set(x + 1, y, d); p.set(x - 1, y, d); p.set(x, y + 1, d); p.set(x, y - 1, d); }
  }
  // the ringed planet
  const px = w * 0.76;
  const py = 66;
  const pr = 30;
  const ring = (front: boolean) => {
    for (let a = 0; a < Math.PI * 2; a += 0.004) {
      const behind = Math.sin(a) < 0;
      if (behind === front) continue;
      for (let k = 0; k < 4; k++) {
        const rx = pr * 1.9 + k * 2;
        const x = px + Math.cos(a) * rx;
        const y = py + Math.sin(a) * rx * 0.24 - Math.cos(a) * 6;
        p.set(x, y, [0xffd8a0, 0xe8a870, 0xffe8c8, 0xb07850][k]);
      }
    }
  };
  ring(false);
  for (let y = -pr; y <= pr; y++) {
    for (let x = -pr; x <= pr; x++) {
      if (x * x + y * y > pr * pr) continue;
      const stripe = Math.sin((y + x * 0.25) * 0.35) > 0.2;
      const light = (-x - y) / (pr * 2) + 0.5;
      let c = mix(stripe ? 0xe07a5a : 0xf0a070, 0x2a0a30, Math.max(0, 0.7 - light));
      if ((x + y) % 2 === 0 && light < 0.25) c = mix(c, 0x10061a, 0.5);
      p.set(px + x, py + y, c);
    }
  }
  ring(true);
  // a small blue moon
  p.ellipse(w * 0.18, 44, 9, 9, 0x8ab8ff);
  p.ellipse(w * 0.18 + 3, 42, 7, 7, mix(top, bot, 0.2));
  return p;
}

/** The moon's surface in the distance: low hills, craters, a glowing rim. */
export function moonscape(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(13);
  const body = 0x2a2350;
  const rim = 0x9a8ad8;
  for (let x = 0; x < w; x++) {
    const top = Math.round(h * 0.55 + Math.sin((x / w) * Math.PI * 6) * 16 + Math.sin((x / w) * Math.PI * 14 + 1) * 7);
    for (let y = top; y < h; y++) {
      const d = y - top;
      p.set(x, y, d < 2 ? rim : d < 5 && (x + y) % 2 === 0 ? mix(body, rim, 0.4) : body);
    }
  }
  // craters
  for (let i = 0; i < 18; i++) {
    const cx = Math.floor(R() * w);
    const cy = Math.floor(h * 0.75 + R() * h * 0.2);
    const r = 4 + Math.floor(R() * 10);
    p.ellipse(cx, cy, r, Math.max(2, r * 0.35), 0x1a1538);
    p.hline(cx - r + 2, cx + r - 2, Math.round(cy + r * 0.35), mix(body, rim, 0.5));
  }
  // floating rocks above the horizon
  for (let i = 0; i < 9; i++) {
    const cx = Math.floor(R() * w);
    const cy = Math.floor(h * 0.12 + R() * h * 0.3);
    const r = 3 + Math.floor(R() * 6);
    p.ellipse(cx, cy, r, r * 0.7, body);
    p.hline(cx - r + 1, cx + r - 2, Math.round(cy - r * 0.6), rim);
  }
  return p;
}

/** Tall alien crystals in front of the castle (where level 1 has pines). */
export function crystalLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(55);
  let x = 0;
  while (x < w + 20) {
    const n = 1 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const th = 30 + Math.floor(R() * 60);
      const tw = 5 + Math.floor(R() * 5);
      const bx = x + k * 7 - 7;
      const lean = (k - 1) * 6;
      const tip = h - th;
      const col = R() < 0.5 ? 0x3a1a6a : 0x1a3a5a;
      p.poly([bx - tw, h, bx + tw, h, bx + lean, tip], col);
      p.line(bx + lean, tip, bx - tw + 2, h - 1, mix(col, 0xffffff, 0.25));
      p.set(bx + lean, tip, 0xffffff);
      p.set(bx + lean, tip + 1, 0x9afff0);
    }
    x += 26 + Math.floor(R() * 40);
  }
  for (let gx = 0; gx < w; gx++) p.vline(gx, h - 5 + Math.round(Math.sin(gx * 0.06) * 2), h - 1, 0x2a2350);
  return p;
}

/** Inside the citadel: metal walls, round windows onto space, pipes, lights. */
export function stationWall(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(9);
  const m = ramp(0x232a44, 0x05050f, 0x8ab0e0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const bx = x % 32;
      const by = y % 24;
      let c = m[1];
      if (by === 23 || bx === 31) c = m[0];
      else if (by === 0 || bx === 0) c = mix(m[1], m[2], 0.45);
      else if (R() < 0.03) c = mix(m[1], m[0], 0.5);
      p.set(x, y, c);
    }
  }
  // big round windows with stars and a slice of planet
  for (let wx = 64; wx < w; wx += 128) {
    const wy = 120;
    const r = 34;
    p.ellipse(wx, wy, r + 5, r + 5, m[2]);
    p.ellipse(wx, wy, r + 2, r + 2, m[0]);
    p.ellipse(wx, wy, r, r, 0x07041a);
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2;
      const d = R() * (r - 2);
      p.set(wx + Math.cos(a) * d, wy + Math.sin(a) * d, R() < 0.3 ? 0xffffff : 0x9ab0ff);
    }
    // a planet passing by
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      const qx = x + r * 0.7;
      const qy = y - r * 0.6;
      if (qx * qx + qy * qy < (r * 0.6) ** 2) p.set(wx + x, wy + y, (x + y) % 3 ? 0x3a7ad8 : 0x5aa0ff);
    }
    // bolts around the frame
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      p.set(wx + Math.cos(a) * (r + 3), wy + Math.sin(a) * (r + 3), m[3]);
    }
  }
  // pipes and glowing strips
  p.rect(0, 40, w, 4, m[2]);
  p.hline(0, w - 1, 40, m[3]);
  p.rect(0, 220, w, 3, 0x1a4a5a);
  for (let x = 0; x < w; x += 6) p.set(x, 221, GLOW);
  for (let x = 0; x < w; x += 128) {
    p.rect(x + 2, 44, 5, 176, m[0]);
    p.vline(x + 3, 44, 219, m[2]);
  }
  // alien eyes in the dark, low down
  for (let i = 0; i < 6; i++) {
    const ex = Math.floor(R() * w);
    const ey = 250 + Math.floor(R() * 60);
    p.set(ex, ey, 0x8aff6a);
    p.set(ex + 4, ey, 0x8aff6a);
  }
  return p;
}

// ---------------------------------------------------------------- props

/** Wall torches with cold blue star-fire. */
export function spaceTorchFrames(): Pix[] {
  return torchFrames().map((f) => {
    f.swap(0xff7a1a, 0x3a7aff);
    f.swap(0xffc23a, 0x6affe8);
    f.swap(0xfff4c0, 0xe8ffff);
    f.swap(0x6a4428, 0x4a4a6a);
    return f;
  });
}

/** A violet crystal hanging from a ledge; falls like an icicle. */
export function crystalFrame(): Pix {
  const p = new Pix(10, 24);
  p.poly([0, 0, 10, 0, 5, 23], CRYSTAL[2]);
  p.poly([5, 0, 10, 0, 5, 23], CRYSTAL[1]);
  p.line(3, 1, 5, 18, CRYSTAL[3]);
  p.hline(0, 9, 0, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

/** A small meteor falling, its fiery tail above it. */
export function meteorFrame(): Pix {
  const p = new Pix(10, 24);
  p.poly([3, 0, 7, 0, 8, 14, 2, 14], 0xff7a1a);
  p.poly([4, 4, 6, 4, 7, 15, 3, 15], 0xffd23a);
  const r = ramp(0x7a5a6a, 0x1a0a1a, 0xffe0c0);
  p.ellipse(5, 18, 4, 4, r[2]);
  p.set(4, 17, r[3]);
  p.set(6, 20, r[1]);
  p.outline(OUTLINE);
  return p;
}

/** Vorlax's plasma orb. */
export function plasmaFrame(): Pix {
  const p = new Pix(20, 20);
  p.ellipse(10, 10, 8, 8, 0x3ad84a);
  p.ellipse(10, 10, 6, 6, 0x8aff6a);
  p.ellipse(9, 9, 3, 3, 0xe8ffd8);
  p.set(7, 7, 0xffffff);
  p.outline(0x0a3a12);
  return p;
}

// ---------------------------------------------------------------- the boss

type AlienPose = { step: number; arms: 'down' | 'up' | 'slam' | 'throw'; mouth: boolean; hurt: boolean; enraged: boolean };

/**
 * Vorlax, the Star Devourer: a towering alien warlord. A great domed head
 * with three glowing eyes, feelers for a beard, violet armour with a glowing
 * star-core in the chest, a tattered cape and long clawed arms.
 */
function alienFrame(b: AlienPose): Pix {
  const S = 96;
  const p = new Pix(S, S);
  const skin = ramp(b.enraged ? 0xc0584a : 0x5ec04a, 0x0a1a20, 0xf0ffe0);
  const armour = ramp(0x5a3a9a, 0x0a0620, 0xe8d8ff);
  const gold = 0xf2c14e;
  const g = 95;
  const cx = 46;
  const lf = Math.round(Math.sin(b.step) * 4);
  // cape behind everything
  p.poly([cx - 22, 30, cx + 6, 30, cx - 4, 88, cx - 30, 90], b.enraged ? 0x6a0a2a : 0x3a0a4a);
  for (let x = cx - 30; x < cx - 4; x += 4) p.vline(x, 84, 90 + (x % 3), 0x200428);
  // legs: armoured, bent, with clawed feet
  for (const [dx, shade] of [[-10 - lf, 1], [8 + lf, 2]] as [number, number][]) {
    p.thick(cx + dx, 64, cx + dx + 2, 78, 10, armour[shade]);
    p.thick(cx + dx + 2, 78, cx + dx - 1, g - 5, 8, skin[shade]);
    p.rect(cx + dx - 6, g - 6, 14, 6, armour[0]);
    p.poly([cx + dx + 8, g - 1, cx + dx + 12, g, cx + dx + 8, g - 4], 0xe8e8d0);
    p.set(cx + dx - 2, 70, armour[3]);
  }
  // armoured belt and kilt
  p.poly([cx - 19, 58, cx + 19, 58, cx + 15, 70, cx - 15, 70], armour[1]);
  p.hline(cx - 19, cx + 19, 58, gold);
  // torso: a broad breastplate
  p.ellipse(cx, 44, 23, 18, armour[2]);
  p.ellipse(cx + 4, 40, 12, 9, mix(armour[2], armour[3], 0.35));
  p.hline(cx - 18, cx + 18, 30, gold);
  // shoulder pads with spikes
  for (const sx of [cx - 21, cx + 19]) {
    p.ellipse(sx, 32, 9, 7, armour[1]);
    p.hline(sx - 7, sx + 7, 27, armour[3]);
    p.poly([sx - 3, 27, sx + 3, 27, sx, 18], gold);
  }
  // the glowing star-core in the chest
  const core = b.hurt ? 0xffffff : b.enraged ? 0xff5a3a : 0x8aff6a;
  p.ellipse(cx + 2, 46, 5, 5, 0x10301a);
  p.ellipse(cx + 2, 46, 3, 3, core);
  p.set(cx + 1, 45, 0xffffff);
  // arms: long, muscular, three claws
  const armSets: Record<AlienPose['arms'], [number, number, number, number]> = {
    down: [cx - 31, 72, cx + 33, 72],
    up: [cx - 30, 16, cx + 32, 16],
    slam: [cx - 34, 86, cx + 36, 86],
    throw: [cx - 30, 68, cx + 34, 18],
  };
  const [lx, ly, rx, ry] = armSets[b.arms];
  const claws = (x: number, y: number, c: Color) => {
    p.ellipse(x, y, 6, 5, c);
    const up = y < 40;
    for (const k of [-4, 0, 4]) p.line(x + k, y + (up ? -4 : 4), x + k * 1.4, y + (up ? -8 : 8), 0xe8e8d0);
  };
  const arm = (sx: number, ex: number, ey: number, c: Color, hi: Color) => {
    const mx = Math.round((sx + ex) / 2);
    const my = Math.round((36 + ey) / 2);
    p.thick(sx, 36, mx, my, 10, c); // big upper arm
    p.thick(mx, my, ex, ey, 8, c);
    p.line(sx + 1, 35, mx, my - 2, hi);
    claws(ex, ey, c);
  };
  arm(cx - 20, lx, ly, skin[1], skin[2]);
  arm(cx + 20, rx, ry, skin[2], skin[3]);
  if (b.arms === 'throw') {
    p.ellipse(rx, ry - 11, 7, 7, 0x3ad84a);
    p.ellipse(rx, ry - 11, 4, 4, 0xc8ffb0);
  }
  // neck and the head: a great dome, leaning forward
  const hy = 18 + (b.arms === 'slam' ? 6 : 0);
  p.rect(cx, hy + 8, 10, 8, skin[1]);
  p.ellipse(cx + 6, hy, 16, 14, skin[2]);
  p.ellipse(cx + 2, hy - 6, 9, 6, mix(skin[2], skin[3], 0.4));
  // ridges on the dome
  for (const k of [-7, 0, 7]) p.line(cx + 6 + k, hy - 13, cx + 6 + k * 0.6, hy - 6, skin[1]);
  // two huge slanted alien eyes and a third eye on the brow
  const eye = b.hurt ? 0xffffff : b.enraged ? 0xff3a2a : 0xf8ff6a;
  for (const [ex, ey, dir] of [[cx + 1, hy + 1, -1], [cx + 13, hy + 1, 1]] as [number, number, number][]) {
    p.poly([ex - 4 * dir, ey - 3, ex + 4 * dir, ey - 1, ex + 3 * dir, ey + 2, ex - 2 * dir, ey + 3], 0x0a0a10);
    p.rect(ex - 1, ey - 1, 2, 2, eye);
    p.set(ex + dir, ey - 2, 0xffffff);
  }
  p.ellipse(cx + 7, hy - 6, 2, 2, 0x0a0a10);
  p.set(cx + 7, hy - 6, eye);
  // jaw with fangs, feelers hanging like a beard
  if (b.mouth) {
    p.ellipse(cx + 7, hy + 9, 6, 4, 0x2a0a18);
    for (const fx of [cx + 3, cx + 6, cx + 9, cx + 12]) {
      p.vline(fx, hy + 6, hy + 8, 0xf4f0e0);
      p.vline(fx + 1, hy + 11, hy + 12, 0xf4f0e0);
    }
  } else {
    p.hline(cx + 2, cx + 13, hy + 8, skin[0]);
    p.vline(cx + 4, hy + 8, hy + 10, 0xf4f0e0);
    p.vline(cx + 11, hy + 8, hy + 10, 0xf4f0e0);
  }
  for (const [fx, len] of [[cx + 1, 8], [cx + 5, 11], [cx + 10, 10], [cx + 14, 7]] as [number, number][]) {
    const sway = Math.round(Math.sin(b.step + fx) * 2);
    p.line(fx, hy + 12, fx + sway, hy + 12 + len, skin[1]);
    p.set(fx + sway, hy + 12 + len, skin[3]);
  }
  p.outline(OUTLINE);
  return p;
}

/** Same frame layout and animations as Grimfrost, so the Boss class drives both. */
export function alienSheet(): SheetSpec {
  const frames: Pix[] = [];
  const base = { mouth: false, hurt: false, enraged: false };
  frames.push(alienFrame({ ...base, step: 0, arms: 'down' }));
  frames.push(alienFrame({ ...base, step: 0.6, arms: 'down' }));
  for (let i = 0; i < 4; i++) frames.push(alienFrame({ ...base, step: (i / 4) * Math.PI * 2, arms: 'down' }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'up', mouth: true }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'slam', mouth: true }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'down' }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'down' }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'throw', mouth: true }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'up', mouth: true, enraged: true }));
  frames.push(alienFrame({ ...base, step: 0, arms: 'down', hurt: true }));
  for (let i = 0; i < 4; i++) frames.push(alienFrame({ ...base, step: (i / 4) * Math.PI * 2, arms: 'down', enraged: true }));
  return {
    frameW: 96, frameH: 96, frames,
    anims: {
      idle: { start: 0, count: 2, fps: 3, repeat: -1 },
      walk: { start: 2, count: 4, fps: 7, repeat: -1 },
      slam: { start: 6, count: 3, fps: 6, repeat: 0 },
      throw: { start: 9, count: 2, fps: 5, repeat: 0 },
      roar: { start: 11, count: 1, fps: 1, repeat: 0 },
      hurt: { start: 12, count: 1, fps: 1, repeat: 0 },
      rage: { start: 13, count: 4, fps: 10, repeat: -1 },
    },
  };
}

// ------------------------------------------------------- level 2 machinery

/** One tile of a gravity lift's beam: soft cyan light with chevrons pointing up (tiled and scrolled). */
export function liftBeamFrame(): Pix {
  const p = new Pix(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const edge = Math.min(x, 15 - x);
      if (edge < 1) p.set(x, y, 0x9ffcff);
      else if (edge < 3) p.set(x, y, 0x2a8aa8);
      else p.set(x, y, 0x123a5a);
    }
  }
  // a chevron
  for (let i = 0; i < 5; i++) {
    p.set(8 - i, 6 + i, 0xc8ffff);
    p.set(7 + i, 6 + i, 0xc8ffff);
    p.set(8 - i, 7 + i, 0x5ad8f0);
    p.set(7 + i, 7 + i, 0x5ad8f0);
  }
  return p;
}

/** The glowing pad a lift rises from. */
export function liftPadFrame(): Pix {
  const p = new Pix(16, 6);
  p.rect(0, 2, 16, 4, 0x34405c);
  p.hline(0, 15, 2, 0x9ad8ff);
  p.rect(2, 0, 12, 2, 0x6affe8);
  p.hline(4, 11, 0, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

/** A floating platform `w` tiles wide: a hull with lights and a thruster glow under it. */
export function moverFrame(w: number): Pix {
  const W = w * 16;
  const p = new Pix(W, 12);
  const hull = ramp(0x7a6aa8, 0x120c2a, 0xf0e8ff);
  p.rect(0, 0, W, 6, hull[2]);
  p.hline(0, W - 1, 0, 0xf0e8ff);
  p.hline(0, W - 1, 1, hull[3]);
  p.hline(0, W - 1, 5, hull[1]);
  for (let x = 4; x < W - 2; x += 8) p.set(x, 3, x % 16 === 4 ? 0x6affe8 : 0xffd86a);
  // the thrusters
  for (const x of [5, W - 6]) {
    p.rect(x - 2, 6, 4, 2, hull[1]);
    p.rect(x - 1, 8, 2, 2, 0x6affe8);
    p.set(x - 1, 10, 0xc8ffff);
  }
  p.outline(OUTLINE);
  return p;
}

/** A Star Core: a bright star in a spinning ring (4 frames). */
export function coreFrames(): Pix[] {
  const out: Pix[] = [];
  for (let f = 0; f < 4; f++) {
    const p = new Pix(16, 16);
    const rx = [7, 5, 2, 5][f];
    p.ring(8, 8, rx, 7, 0x5ad8f0);
    // the star
    p.poly([8, 2, 10, 6, 14, 8, 10, 10, 8, 14, 6, 10, 2, 8, 6, 6], 0xffd86a);
    p.poly([8, 4, 9, 7, 12, 8, 9, 9, 8, 12, 7, 9, 4, 8, 7, 7], 0xfff4c0);
    p.set(8, 8, 0xffffff);
    p.outline(OUTLINE);
    out.push(p);
  }
  return out;
}

/** Vorlax's shield crystal on a little floating base (4 frames, it pulses). */
export function pylonFrames(): Pix[] {
  const out: Pix[] = [];
  for (let f = 0; f < 4; f++) {
    const p = new Pix(16, 30);
    const glow = [0x6affe8, 0x9ffcff, 0xc8ffff, 0x9ffcff][f];
    p.poly([8, 0, 14, 10, 8, 22, 2, 10], 0x2a8aa8);
    p.poly([8, 0, 14, 10, 8, 22], 0x5ad8f0);
    p.line(8, 3, 8, 18, glow);
    p.line(5, 9, 8, 4, 0xffffff);
    // the base
    p.rect(3, 23, 10, 3, 0x34405c);
    p.hline(3, 12, 23, 0x9ad8ff);
    p.rect(6, 26, 4, 2, glow);
    p.outline(OUTLINE);
    out.push(p);
  }
  return out;
}

/** The black hole Vorlax opens: a dark core in a swirl of violet light. */
export function vortexFrame(): Pix {
  const S = 48;
  const p = new Pix(S, S);
  const c = S / 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x - c + 0.5;
      const dy = y - c + 0.5;
      const r = Math.hypot(dx, dy);
      if (r > 23) continue;
      const a = Math.atan2(dy, dx);
      // spiral arms
      const arm = Math.sin(a * 3 + r * 0.45);
      if (r < 7) p.set(x, y, 0x05020c);
      else if (r < 9) p.set(x, y, 0xffd86a);
      else if (arm > 0.55) p.set(x, y, r < 16 ? 0xc77dff : 0x7a3ad8);
      else if (arm > 0.1 && r < 19) p.set(x, y, 0x3a1a6a);
    }
  }
  return p;
}
