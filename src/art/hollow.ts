/**
 * Art for Level 5, The Hollow Castle: a dead sun, a road that has come to
 * pieces, a castle like a row of broken teeth, lamps nobody has lit for years
 * and the things that live between them. The wings inside are built from the
 * worlds he stole, so they borrow their own worlds' tiles and walls.
 */
import { Pix, ramp, rng, mix, type Color } from './pix';
import { T, TILE_COUNT, TILE_IDS, bricks } from './world';
import type { SheetSpec } from './enemies';

const INK = 0x07040f;
const ASH = ramp(0x4a3f68, 0x0c0816, 0xc8b8f0);
const DEEP = ramp(0x2e2548, 0x07040f, 0x9a86d0);
const VEIN = [0x5a2aa8, 0x9a5aff, 0xe0c8ff] as const;

function vein(t: Pix, pts: readonly number[]): void {
  for (let i = 0; i + 3 < pts.length; i += 2) t.line(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], VEIN[0]);
  t.set(pts[2], pts[3], VEIN[1]);
}

export function hollowTileset(): Pix {
  const p = new Pix(T * TILE_COUNT, T);
  const tile = (i: number, fn: (t: Pix) => void) => {
    const t = new Pix(T, T);
    fn(t);
    p.blit(t, i * T, 0);
  };
  const top = (t: Pix, c: readonly Color[], seed: number) => {
    const R = rng(seed);
    for (let x = 0; x < T; x++) { t.set(x, 0, c[3]); t.set(x, 1, c[2]); if (R() < 0.35) t.set(x, 2, c[2]); }
    // ash, gathered in the joints
    for (const x of [2, 3, 9, 13]) t.set(x, 0, 0xe8e0ff);
  };
  tile(TILE_IDS.stoneTop, (t) => { bricks(t, 0, 8, ASH, 501); top(t, ASH, 502); });
  tile(TILE_IDS.stone, (t) => bricks(t, 0, 8, ASH, 503));
  tile(TILE_IDS.stoneB, (t) => { bricks(t, 4, 12, ASH, 504); vein(t, [3, 2, 6, 6, 5, 10, 9, 14]); });
  tile(TILE_IDS.iceTop, (t) => { bricks(t, 0, 8, DEEP, 505); t.hline(0, 15, 0, VEIN[2]); t.hline(0, 15, 1, VEIN[1]); });
  tile(TILE_IDS.ice, (t) => { bricks(t, 0, 8, DEEP, 506); vein(t, [2, 12, 8, 7, 13, 9]); });
  tile(TILE_IDS.dungeonTop, (t) => { bricks(t, 0, 8, DEEP, 507); top(t, DEEP, 508); });
  tile(TILE_IDS.dungeon, (t) => bricks(t, 0, 8, DEEP, 509));
  tile(TILE_IDS.dungeonB, (t) => { bricks(t, 4, 12, DEEP, 510); vein(t, [12, 1, 9, 6, 11, 11, 7, 15]); });
  tile(TILE_IDS.dungeonUnder, (t) => { bricks(t, 0, 8, DEEP, 511); t.hline(0, 15, 15, INK); for (const x of [4, 11]) t.vline(x, 13, 15, DEEP[1]); });
  tile(TILE_IDS.stoneUnder, (t) => { bricks(t, 0, 8, ASH, 512); t.hline(0, 15, 15, ASH[0]); });
  tile(TILE_IDS.plank, (t) => {
    // a slab of the castle, held up by nothing
    t.rect(0, 0, T, 5, ASH[2]);
    t.hline(0, 15, 0, ASH[3]);
    t.hline(0, 15, 4, ASH[0]);
    t.vline(15, 1, 4, ASH[1]);
    for (const x of [3, 8, 12]) t.set(x, 6 + (x % 3), VEIN[x % 2]);
  });
  tile(TILE_IDS.spikes, (t) => {
    for (const [x, h] of [[1, 9], [6, 13], [11, 10]] as const) {
      t.poly([x, 15, x + 4, 15, x + 2, 15 - h], 0x2a1a4a);
      t.line(x + 1, 14, x + 2, 15 - h, VEIN[1]);
      t.set(x + 2, 15 - h, VEIN[2]);
    }
  });
  tile(TILE_IDS.fake, (t) => bricks(t, 0, 8, ASH, 503));
  return p;
}

/** The sky with the sun put out: a black disc, and a thin ring of light that never got away. */
export function eclipseSky(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(515);
  const sx = w * 0.68;
  const sy = h * 0.27;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - sx, y - sy);
    const glow = Math.max(0, 1 - d / 210);
    const base = mix(0x0a0618, 0x3a1c4e, Math.min(1, Math.max(0, y / h - 0.1) * 1.1));
    const steps = 14;
    const g = glow * glow * 0.8 * steps;
    const dith = (x + y) % 2 === 0 && g - Math.floor(g) > 0.5 ? 1 : 0;
    p.set(x, y, mix(base, 0xc87a8a, (Math.floor(g) + dith) / steps));
  }
  for (let i = 0; i < 90; i++) p.set(R() * w, R() * h * 0.6, mix(0x4a3a6a, 0x9a86c0, R()));
  // the corona, ragged
  for (let a = 0; a < Math.PI * 2; a += 0.012) {
    const len = 4 + 9 * Math.abs(Math.sin(a * 5) * Math.sin(a * 3 + 1)) + R() * 4;
    for (let r = 37; r < 37 + len; r++) p.set(sx + Math.cos(a) * r, sy + Math.sin(a) * r, mix(0xfff0d0, 0xc85a7a, (r - 37) / len));
  }
  p.ellipse(sx, sy, 38, 38, 0x07040f);
  for (let a = 2.4; a < 4.6; a += 0.02) p.set(sx + Math.cos(a) * 37, sy + Math.sin(a) * 37, 0xfffbe8);
  // long thin clouds
  for (let k = 0; k < 16; k++) {
    const y = h * (0.35 + R() * 0.4);
    const x = R() * w;
    p.ellipse(x, y, 40 + R() * 70, 2 + R() * 2, mix(0x1c1030, 0x5a2c58, R() * 0.6));
  }
  return p;
}

/** The same sky, the morning after. */
export function dawnSky(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(516);
  const stops: [number, Color][] = [[0, 0x3a6ac8], [0.3, 0x7ab0e8], [0.5, 0xffd8a8], [0.66, 0xffb070], [0.8, 0xffe8b0], [1, 0xfff6d8]];
  const at = (t: number): Color => {
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return stops[stops.length - 1][1];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = (y / h) * 26;
    p.set(x, y, at(Math.min(1, (Math.floor(f) + ((x + y) % 2 === 0 && f - Math.floor(f) > 0.6 ? 1 : 0)) / 26)));
  }
  const sx = w / 2;
  const sy = h * 0.6;
  // rays, then the sun
  for (let k = 0; k < 18; k++) {
    const a = Math.PI + (k / 17) * Math.PI;
    for (let r = 50; r < 330; r += 1) for (let s = -r * 0.03; s <= r * 0.03; s++) {
      const x = Math.round(sx + Math.cos(a) * r - Math.sin(a) * s);
      const y = Math.round(sy + Math.sin(a) * r + Math.cos(a) * s);
      if (x >= 0 && y >= 0 && x < w && y < h && (x + y) % 2) p.set(x, y, mix(p.get(x, y), 0xfff4c0, 0.35 * (1 - r / 330)));
    }
  }
  p.ellipse(sx, sy, 46, 46, 0xffe890);
  p.ellipse(sx, sy, 40, 40, 0xfffbe0);
  for (let k = 0; k < 18; k++) {
    const y = h * (0.12 + R() * 0.42);
    const x = R() * w;
    p.ellipse(x, y + 2, 26 + R() * 40, 4, 0xffc8a0);
    p.ellipse(x, y, 24 + R() * 40, 4, 0xfff0dc);
  }
  return p;
}

/** Bits of other places, floating where he left them. */
export function ruinsLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(517);
  const rock = (cx: number, cy: number, r: number, c: Color) => {
    for (let x = -r; x <= r; x++) {
      const t = Math.abs(x) / r;
      const deep = r * 0.9 * Math.pow(1 - t, 0.7) * (0.75 + 0.25 * Math.sin(x * 0.7 + cx));
      for (let y = 0; y < deep; y++) p.set(((cx + x) % w + w) % w, cy + y, mix(c, 0x120a24, y / (r * 0.9)));
      p.set(((cx + x) % w + w) % w, cy - 1, mix(c, 0xe8d8ff, 0.4));
    }
  };
  const C = 0x3a2a58;
  rock(110, 96, 46, C);
  rock(300, 60, 34, C);
  rock(520, 110, 54, C);
  rock(700, 70, 30, C);
  rock(860, 104, 44, C);
  for (let k = 0; k < 24; k++) rock(R() * w, 40 + R() * 120, 3 + R() * 7, 0x30224c);
  // a snowy gable, a rocket fin, a torii and a mast: what is left of four worlds
  p.poly([88, 95, 134, 95, 111, 70], 0x4a3a6c); p.poly([84, 96, 111, 68, 138, 96, 132, 96, 111, 75, 90, 96], 0x7a6aa0); p.rect(107, 84, 8, 11, 0x241638);
  p.poly([288, 59, 312, 59, 306, 26, 300, 14, 294, 26], 0x4a3a6c); p.ellipse(300, 34, 3, 3, 0x8a7ab8);
  p.rect(494, 78, 4, 31, 0x5a2a4c); p.rect(542, 78, 4, 31, 0x5a2a4c); p.rect(484, 72, 72, 5, 0x6a3458); p.rect(490, 83, 60, 3, 0x5a2a4c);
  p.thick(860, 103, 876, 46, 3, 0x3e2c50); p.poly([866, 82, 872, 58, 900, 84], 0x5a4a78);
  return p;
}

/** His castle: too tall, too thin, and not one light on, except his. */
export function castleLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(518);
  const spire = (cx: number, half: number, top: number, c: Color) => {
    p.rect(cx - half, top, half * 2, h - top, c);
    p.poly([cx - half - 4, top + 2, cx + half + 4, top + 2, cx + 1, top - half * 4.4], c);
    p.vline(cx - half, top, h - 1, mix(c, 0x9a7ad0, 0.35));
    p.line(cx - half - 3, top + 1, cx, top - half * 4.4 + 2, mix(c, 0x9a7ad0, 0.35));
    for (let y = top + 10; y < h - 20; y += 22) if (R() < 0.4) p.rect(cx - 1, y, 3, 6, 0x0a0616);
  };
  for (let k = 0; k < 11; k++) spire(30 + k * 88 + R() * 30, 7 + R() * 6, 110 + R() * 50, 0x1e1434);
  for (const [x, s, t] of [[240, 13, 76], [300, 20, 52], [356, 12, 82], [720, 14, 84], [772, 18, 64], [826, 11, 92]] as const) spire(x, s, t, 0x160e28);
  // buttresses and the great wall
  for (let x = 0; x < w; x++) for (let y = Math.round(178 + Math.sin(x * 0.02) * 4 - ((x % 16) < 8 ? 5 : 0)); y < h; y++) p.set(x, y, 0x120a20);
  // two windows he looks out of
  for (const x of [294, 303]) { p.rect(x, 66, 4, 7, 0xffd86a); p.set(x + 1, 67, 0xffffff); }
  return p;
}

/** What the forest turned into. */
export function thornLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(519);
  const branch = (x: number, y: number, a: number, len: number, wide: number) => {
    const x1 = x + Math.cos(a) * len;
    const y1 = y + Math.sin(a) * len;
    p.thick(x, y, x1, y1, wide, 0x0d0719);
    if (len < 9) return;
    for (const d of [-0.55, 0.45]) branch(x1, y1, a + d + (R() - 0.5) * 0.4, len * (0.6 + R() * 0.15), Math.max(1, wide - 1));
  };
  for (let k = 0; k < 9; k++) branch(50 + k * 104 + R() * 34, h, -Math.PI / 2 + (R() - 0.5) * 0.4, 30 + R() * 12, 5);
  for (let x = 0; x < w; x++) for (let y = Math.round(h - 14 - Math.sin(x * 0.05) * 4 - R() * 4); y < h; y++) p.set(x, y, 0x0d0719);
  return p;
}

/** The throne room. The tall windows show the sky: dead, or (`dawn`) not. */
export function throneHall(w: number, h: number, dawn = false): Pix {
  const p = new Pix(w, h);
  const R = rng(520);
  const wall = dawn ? ramp(0x8a6a78, 0x3a2a4a, 0xffe8c8) : ramp(0x261c3e, 0x07040f, 0x8a76c0);
  bricksWall(p, wall, R);
  for (let wx = 64; wx < w; wx += 128) {
    // a pointed window, 44 wide
    const inside = (x: number, y: number) => y < 236 && y > 62 + Math.pow(Math.abs(x) / 22, 2.2) * 46 && Math.abs(x) < 22;
    for (let y = 40; y < 244; y++) for (let x = -28; x <= 28; x++) {
      if (inside(x, y)) {
        const t = (y - 62) / 174;
        p.set(wx + x, y, dawn ? mix(0x9ad0f8, 0xffd890, Math.min(1, t * 1.25)) : mix(0x180c30, 0x5a2648, t));
      } else if (inside(x * 0.84, y + 5) || inside(x * 0.84, y - 3)) p.set(wx + x, y, wall[2]);
    }
    const sx = wx;
    const sy = dawn ? 176 : 120;
    const r = 14;
    for (let y = -r - 5; y <= r + 5; y++) for (let x = -r - 5; x <= r + 5; x++) {
      const d = Math.hypot(x, y);
      if (d > r + 4 || !inside(x, sy + y)) continue;
      p.set(sx + x, sy + y, dawn ? (d < r ? 0xfffbe0 : 0xffe890) : d < r ? 0x07040f : mix(0xfff0d0, 0xa8466a, (d - r) / 4));
    }
    // leading
    p.vline(wx, 62, 235, wall[1]);
    for (const y of [100, 146, 192]) p.hline(wx - 21, wx + 21, y, wall[1]);
    // what comes through it
    for (let y = 236; y < h; y++) for (let x = -20; x <= 20; x++) if ((x + y) % 2) p.set(((wx + x + (y - 236) * 0.3) % w + w) % w, y, mix(p.get(((wx + x + Math.floor((y - 236) * 0.3)) % w + w) % w, y), dawn ? 0xfff0b0 : 0x7a3a6a, dawn ? 0.5 : 0.22));
  }
  // columns between them, with chains
  for (let cx = 0; cx < w; cx += 128) {
    for (let x = -9; x <= 9; x++) p.vline(((cx + x) % w + w) % w, 0, h - 1, mix(wall[2], x < 0 ? wall[3] : wall[0], Math.abs(x) / 12));
    for (const y of [28, 252]) for (let x = -13; x <= 13; x++) p.vline(((cx + x) % w + w) % w, y, y + 6, x < 2 ? wall[3] : wall[1]);
  }
  return p;
}

function bricksWall(p: Pix, c: readonly Color[], R: () => number): void {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const row = Math.floor(y / 14);
    const bx = (x + (row % 2) * 16) % 32;
    p.set(x, y, y % 14 === 13 || bx === 31 ? c[0] : y % 14 === 0 ? mix(c[1], c[2], 0.4) : R() < 0.04 ? c[0] : c[1]);
  }
}

// ---------------------------------------------------------------- props

/** A standing lamp: cold (frame 0), then burning (1-4). */
export function brazierFrames(): Pix[] {
  return [0, 1, 2, 3, 4].map((f) => {
    const p = new Pix(24, 40);
    p.rect(11, 20, 3, 17, 0x4a3a5a);
    p.vline(11, 20, 36, 0x8a76a8);
    p.poly([4, 39, 20, 39, 15, 35, 9, 35], 0x4a3a5a);
    p.poly([3, 14, 21, 14, 17, 22, 7, 22], 0x5a4668);
    p.hline(3, 21, 14, 0xb8a0d8);
    if (f === 0) p.rect(7, 12, 11, 2, 0x241a30);
    else {
      const h = [0, 12, 10, 13, 11][f];
      const lean = [0, -1, 1, 0, 2][f];
      p.poly([5, 14, 19, 14, 12 + lean, 14 - h], 0xe8701c);
      p.poly([7, 14, 17, 14, 12 + lean, 17 - h], 0xffb43c);
      p.poly([9, 14, 15, 14, 12, 20 - h], 0xfff4c0);
    }
    p.outline(INK);
    return p;
  });
}

/** A spark of the fifth stone: a little piece of morning (4 frames). */
export function sparkFrames(): Pix[] {
  return [0, 1, 2, 3].map((f) => {
    const p = new Pix(20, 20);
    const long = [9, 8, 7, 8][f];
    const side = [5, 6, 7, 6][f];
    p.poly([10, 10 - long, 12, 10, 10, 10 + long, 8, 10], 0xffc23c);
    p.poly([10 - side, 10, 10, 8, 10 + side, 10, 10, 12], 0xffc23c);
    p.ellipse(10, 10, 3, 3, 0xffe890);
    p.ellipse(10, 10, 1.6, 1.6, 0xffffff);
    p.outline(0x7a3a08);
    return p;
  });
}

/** What he throws: cold fire. */
export function soulfireFrame(): Pix {
  const p = new Pix(20, 20);
  p.ellipse(10, 10, 7, 7, 0x5a2aa8);
  p.ellipse(10, 10, 5, 5, 0xa86aff);
  p.ellipse(9, 9, 2.6, 2.6, 0xf4e8ff);
  for (const [x, y] of [[3, 4], [16, 3], [17, 15], [4, 17]] as const) p.set(x, y, 0x9a5aff);
  return p;
}

/** A hand coming up out of the floor. */
export function handFrame(): Pix {
  const p = new Pix(36, 52);
  p.thick(18, 51, 18, 26, 10, 0x180c2c);
  p.vline(13, 26, 51, 0x5a3a90);
  p.ellipse(18, 24, 8, 7, 0x241440);
  for (const [x1, y1, x2, y2] of [[11, 21, 5, 8], [15, 18, 12, 2], [20, 18, 22, 1], [24, 20, 30, 7], [25, 26, 33, 20]] as const) {
    p.thick(x1, y1, x2, y2, 3, 0x241440);
    p.line(x1, y1, x2, y2, 0x6a45a8);
    p.set(x2, y2, 0xe0c8ff);
  }
  p.outline(INK);
  return p;
}

/** A shade: a torn rag of night with somebody's eyes in it. */
export function shadeSheet(): SheetSpec {
  const draw = (f: number, reach: boolean): Pix => {
    const p = new Pix(36, 40);
    const s = Math.sin((f / 4) * Math.PI * 2);
    p.ellipse(18, 13, 9, 10, 0x1c1036);
    p.poly([9, 14, 27, 14, 30 + s, 34, 6 - s, 34], 0x1c1036);
    for (let i = 0; i < 5; i++) p.poly([7 + i * 5, 32, 12 + i * 5, 32, 9.5 + i * 5 + s * 2, 38 - ((i + f) % 2) * 3], 0x1c1036);
    p.line(9, 14, 6 - s, 33, 0x5a3a90);
    p.line(10, 8, 15, 4, 0x5a3a90);
    p.ellipse(19, 14, 6, 6, 0x0a0516);
    for (const d of [-1, 1]) {
      const y = reach ? 13 : 20;
      p.thick(18 + d * 8, 18, 18 + d * (reach ? 14 : 12), y, 3, 0x2a1a4c);
      p.set(18 + d * (reach ? 16 : 13), y - 1, 0x9a7ad0);
      p.set(18 + d * (reach ? 16 : 13), y + 1, 0x9a7ad0);
    }
    p.outline(INK);
    return p;
  };
  return {
    frameW: 36, frameH: 40,
    frames: [draw(0, false), draw(1, false), draw(2, false), draw(3, false), draw(0, true), draw(2, true)],
    anims: { move: { start: 0, count: 4, fps: 6, repeat: -1 }, reach: { start: 4, count: 2, fps: 10, repeat: -1 } },
  };
}

/** Just the eyes: all you see of a shade in the dark. */
export function shadeEyesFrame(): Pix {
  const p = new Pix(14, 6);
  for (const x of [2, 9]) { p.rect(x, 2, 3, 2, 0xd0a0ff); p.set(x + 1, 2, 0xffffff); }
  return p;
}
