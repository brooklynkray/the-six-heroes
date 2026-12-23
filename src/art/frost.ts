/**
 * Art for Level 1: The Frozen Kingdom, rebuilt. A snowed-in village under the
 * northern lights, a lake of cracking ice, an avalanche, blue ice caves and
 * the troll king's great hall. As everywhere: drawn in code, no image files.
 */
import { Pix, ramp, rng, mix, type Color } from './pix';
import { T, TILE_COUNT, TILE_IDS } from './world';
import type { SheetSpec } from './enemies';

const OUTLINE = 0x120c18;
const ROCK = ramp(0x47587f, 0x0e1430, 0xcfe4ff);
const CAVE = ramp(0x35548a, 0x0a1230, 0xbfeaff);
const ICE = ramp(0x7cc8ec, 0x1a3a6a, 0xffffff);
const TIMBER = ramp(0x6a4630, 0x1a0e14, 0xffe8c8);
const SNOW = [0x8fa8d0, 0xc4d8f0, 0xe8f2ff, 0xffffff] as const;

/** Rough rock: lumps with lit tops, no straight lines. */
function rock(p: Pix, pal: readonly Color[], seed: number): void {
  const R = rng(seed);
  p.rect(0, 0, T, T, pal[1]);
  for (let i = 0; i < 6; i++) {
    const x = R() * 16;
    const y = R() * 16;
    const w = 2.5 + R() * 3;
    // drawn again a tile away on every side, so lumps carry on into the next tile
    for (const ox of [-16, 0, 16]) for (const oy of [-16, 0, 16]) {
      p.ellipse(x + ox, y + oy, w, w * 0.7, pal[2]);
      p.hline(x + ox - w * 0.6, x + ox + w * 0.5, y + oy - w * 0.6, mix(pal[2], pal[3], 0.45));
      p.hline(x + ox - w * 0.5, x + ox + w * 0.6, y + oy + w * 0.7, pal[0]);
    }
  }
  for (let i = 0; i < 5; i++) p.set(R() * 16, R() * 16, pal[0]);
}

function drift(p: Pix, seed: number): void {
  const R = rng(seed);
  for (let x = 0; x < T; x++) {
    const h = 5 + Math.round(Math.sin((x / 16) * Math.PI * 2) * 1.2 + R());
    for (let y = 0; y < h; y++) p.set(x, y, y === 0 ? SNOW[3] : y < 3 ? SNOW[2] : y === h - 1 ? SNOW[0] : SNOW[1]);
  }
  for (const x of [4, 11]) { p.vline(x, 6, 8, SNOW[1]); p.set(x, 9, ICE[3]); }
}

export function frostTileset(): Pix {
  const p = new Pix(T * TILE_COUNT, T);
  const tile = (i: number, fn: (t: Pix) => void) => {
    const t = new Pix(T, T);
    fn(t);
    p.blit(t, i * T, 0);
  };
  tile(TILE_IDS.stoneTop, (t) => { rock(t, ROCK, 501); drift(t, 502); });
  tile(TILE_IDS.stone, (t) => rock(t, ROCK, 503));
  tile(TILE_IDS.stoneB, (t) => { rock(t, ROCK, 507); t.ellipse(10, 9, 2, 1, ICE[1]); t.set(10, 8, ICE[2]); });
  tile(TILE_IDS.stoneUnder, (t) => {
    rock(t, ROCK, 505);
    t.hline(0, 15, 15, ROCK[0]);
    for (const [x, h] of [[3, 4], [8, 2], [12, 5]]) t.vline(x, 15 - h, 15, ICE[2]);
  });
  tile(TILE_IDS.iceTop, (t) => {
    for (let y = 0; y < T; y++) t.hline(0, 15, y, mix(ICE[2], 0x2a5a9a, y / 22));
    t.hline(0, 15, 0, 0xffffff); t.hline(0, 15, 1, 0xd8f6ff);
    t.line(2, 4, 8, 10, ICE[3]); t.line(3, 4, 9, 10, mix(ICE[2], ICE[3], 0.5)); t.line(11, 3, 14, 6, ICE[3]);
  });
  tile(TILE_IDS.ice, (t) => {
    for (let y = 0; y < T; y++) t.hline(0, 15, y, mix(0x4a90c8, 0x2a5a9a, (Math.abs(y - 8) + 4) / 14));
    t.line(4, 2, 10, 8, ICE[2]); t.line(9, 11, 12, 14, ICE[2]); t.set(3, 11, 0xffffff);
  });
  tile(TILE_IDS.dungeonTop, (t) => {
    rock(t, CAVE, 511);
    for (let x = 0; x < T; x++) { t.set(x, 0, 0xe8fbff); t.set(x, 1, 0x9fdcff); if ((x * 7) % 5 < 2) t.set(x, 2, 0x6ab0e0); }
  });
  tile(TILE_IDS.dungeon, (t) => { rock(t, CAVE, 512); t.line(3, 12, 6, 8, 0x7ac8f0); });
  tile(TILE_IDS.dungeonB, (t) => {
    rock(t, CAVE, 513);
    // a cluster of crystals
    t.poly([5, 13, 7, 4, 9, 13], 0x7ad8ff); t.line(7, 5, 6, 12, 0xffffff); t.poly([9, 13, 12, 8, 13, 13], 0x4a9ad8);
  });
  tile(TILE_IDS.dungeonUnder, (t) => {
    rock(t, CAVE, 514);
    for (const [x, h] of [[1, 5], [5, 8], [9, 4], [13, 7]]) { t.poly([x - 1, 16 - h, x + 2, 16 - h, x + 0.5, 16], ICE[2]); t.vline(x, 16 - h, 14, 0xffffff); }
  });
  tile(TILE_IDS.plank, (t) => {
    t.rect(0, 0, T, 6, TIMBER[2]);
    t.hline(0, 15, 5, TIMBER[0]); t.hline(0, 15, 3, TIMBER[1]);
    for (let x = 0; x < T; x++) { t.set(x, 0, SNOW[3]); if ((x * 5) % 7 < 4) t.set(x, 1, SNOW[1]); }
    t.set(2, 4, 0xaab4c4); t.set(13, 4, 0xaab4c4);
  });
  tile(TILE_IDS.spikes, (t) => {
    for (const [x, h, lean] of [[1, 9, -1], [5, 13, 0], [9, 10, 1], [13, 12, 0]]) {
      t.poly([x - 2, 16, x + 3, 16, x + lean, 16 - h], ICE[2]);
      t.line(x - 1, 15, x + lean, 17 - h, 0xffffff);
      t.line(x + 2, 15, x + lean, 17 - h, ICE[1]);
    }
  });
  tile(TILE_IDS.fake, (t) => { rock(t, ROCK, 503); t.set(7, 7, ROCK[3]); });
  return p;
}

/** The caves and the great hall: columns where ice has met in the middle, over a glowing back wall. */
export function iceHall(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(530);
  // the back wall: rough, faintly lit from within around the middle
  for (let y = 0; y < h; y++) p.hline(0, w - 1, y, mix(0x0a1230, 0x1c3a70, Math.sin((y / h) * Math.PI) * 0.8));
  for (let i = 0; i < 240; i++) {
    const x = R() * w;
    const y = R() * h;
    const r = 4 + R() * 13;
    const lit = Math.sin((y / h) * Math.PI);
    p.ellipse(x, y, r, r * 0.6, mix(0x0b1534, 0x21457e, lit * (0.45 + R() * 0.4)));
    p.hline(x - r * 0.6, x + r * 0.4, y - r * 0.5, mix(0x122048, 0x3a6cae, lit));
  }
  const column = (cx: number, waist: number, flare: number, dark: Color, face: Color, edge: Color) => {
    for (let y = 0; y < h; y++) {
      const t = Math.abs(y / h - 0.52) * 2;
      const half = waist + flare * t ** 3 + Math.sin(y * 0.09 + cx) * 1.6;
      for (const ox of [-w, 0, w]) {
        p.hline(cx - half + ox, cx + half + ox, y, dark);
        p.hline(cx - half + 2 + ox, cx + half * 0.25 + ox, y, face);
        p.hline(cx - half + 1 + ox, cx - half + 2 + ox, y, edge);
      }
    }
  };
  for (const cx of [34, 162, 290, 418]) column(cx, 7, 34, 0x142854, 0x1b3568, 0x2c5490);
  for (const cx of [98, 354]) column(cx, 13, 52, 0x1a3466, 0x264a86, 0x5a9ad8);
  column(226, 10, 44, 0x182f5e, 0x22437a, 0x4a86c4);
  // teeth along the top
  for (let x = 0; x < w; x += 8) {
    const a = 10 + R() * 40;
    p.poly([x, 0, x + 9, 0, x + 4, a], 0x101c40);
    p.line(x + 1, 0, x + 4, a, 0x2f5c9c);
  }
  for (let i = 0; i < 40; i++) p.set(R() * w, R() * h, 0x7ac8f8);
  return p;
}

/** A cottage to stand in front of: timber, thatch deep in snow, a lit window and a smoking chimney. */
export function cottageFrame(): Pix {
  const p = new Pix(100, 84);
  const wall = ramp(0xb8a890, 0x2a2038, 0xfff4dc);
  p.rect(14, 40, 72, 44, wall[1]);
  for (let x = 14; x < 86; x += 3) p.vline(x, 44 + (x % 2), 82, mix(wall[1], wall[0], 0.3));
  for (const x of [14, 36, 62, 83]) p.rect(x, 40, 4, 44, TIMBER[1]);
  p.rect(14, 58, 72, 3, TIMBER[1]);
  p.line(18, 60, 35, 82, TIMBER[1]); p.line(19, 60, 36, 82, TIMBER[1]);
  // door
  p.rect(42, 58, 16, 26, TIMBER[2]); p.vline(47, 58, 83, TIMBER[0]); p.vline(52, 58, 83, TIMBER[0]); p.set(55, 71, 0xf4c542);
  // window with a warm light
  p.rect(66, 63, 14, 12, 0xffc860); p.rect(68, 65, 10, 8, 0xffe6a0); p.vline(72, 63, 74, TIMBER[0]); p.hline(66, 79, 68, TIMBER[0]); p.rect(65, 75, 16, 2, SNOW[2]);
  // chimney
  p.rect(68, 4, 11, 24, 0x5a5468); p.hline(68, 78, 12, 0x3a3448); p.hline(68, 78, 19, 0x3a3448); p.rect(66, 1, 15, 4, SNOW[3]);
  // roof under a thick quilt of snow
  p.poly([2, 46, 98, 46, 74, 14, 26, 14], TIMBER[1]);
  p.poly([2, 41, 98, 41, 76, 9, 24, 9], SNOW[2]);
  p.hline(26, 74, 9, SNOW[3]);
  p.poly([2, 41, 98, 41, 92, 33, 8, 33], SNOW[1]);
  for (let x = 4; x < 97; x += 6) p.vline(x, 41, 44 + ((x * 7) % 5), SNOW[2]);
  for (let x = 7; x < 97; x += 12) p.vline(x, 46, 50 + ((x * 3) % 4), ICE[3]);
  p.outline(OUTLINE);
  return p;
}

export function pineFrame(seed: number): Pix {
  const p = new Pix(46, 78);
  const R = rng(seed);
  const g = ramp(0x2c5a56, 0x0a1a2c, 0xbfeee0);
  p.rect(20, 64, 6, 14, TIMBER[1]);
  for (let i = 0; i < 5; i++) {
    const y = 66 - i * 12;
    const w = 21 - i * 3.6;
    p.poly([23 - w, y, 23 + w, y, 23, y - 22], g[i % 2 ? 2 : 1]);
    // snow lying on every branch
    for (let x = -w; x <= w; x += 1) {
      const lift = Math.abs(x) * 0.15;
      if (R() < 0.8) p.vline(23 + x, y - 3 - (w - Math.abs(x)) * 0.35 + lift, y - 1 - (w - Math.abs(x)) * 0.22, x < 0 ? SNOW[3] : SNOW[1]);
    }
    for (let x = -w; x < w; x += 4) p.vline(23 + x + 1, y, y + 1 + (x & 1), g[0]);
  }
  p.outline(OUTLINE);
  return p;
}

/** A village lantern on a post. */
export function lampFrame(): Pix {
  const p = new Pix(20, 48);
  p.rect(8, 14, 3, 34, 0x3a3448); p.vline(8, 14, 47, 0x6a6480);
  p.rect(5, 44, 9, 4, 0x3a3448);
  p.rect(5, 4, 9, 11, 0xffc860); p.rect(7, 6, 5, 7, 0xfff0b8);
  p.vline(5, 4, 14, 0x3a3448); p.vline(13, 4, 14, 0x3a3448); p.hline(5, 13, 15, 0x3a3448);
  p.poly([3, 4, 16, 4, 10, -1], 0x3a3448); p.hline(4, 14, 1, SNOW[3]); p.hline(3, 15, 2, SNOW[2]);
  p.outline(OUTLINE);
  return p;
}

/** One of Grimfrost's guards, frozen where they stood. */
export function statueFrame(): Pix {
  const p = new Pix(30, 60);
  p.rect(3, 50, 24, 10, ROCK[2]); p.hline(3, 26, 50, SNOW[3]); p.hline(3, 26, 51, SNOW[1]);
  p.rect(9, 24, 12, 27, ICE[1]); p.rect(11, 24, 5, 27, ICE[2]);
  p.ellipse(15, 15, 6, 7, ICE[1]); p.ellipse(13, 14, 3, 5, ICE[2]);
  p.poly([8, 11, 22, 11, 15, 1], ICE[2]); // helm
  p.hline(11, 19, 15, 0x1a3a6a);
  p.thick(8, 27, 5, 42, 4, ICE[1]); p.thick(22, 27, 25, 36, 4, ICE[1]);
  p.vline(26, 4, 50, ICE[2]); p.poly([23, 10, 30, 10, 26, 0], ICE[3]);
  p.line(12, 26, 10, 48, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

/** Beacon: cold and dark (frame 0), then burning (1-4). */
export function beaconFrames(): Pix[] {
  return [0, 1, 2, 3, 4].map((f) => {
    const p = new Pix(28, 44);
    const iron = ramp(0x55506a, 0x120c18, 0xe0e8ff);
    p.rect(12, 26, 4, 14, iron[1]); p.poly([6, 43, 22, 43, 17, 37, 11, 37], iron[2]);
    p.poly([4, 18, 24, 18, 19, 28, 9, 28], iron[2]); p.hline(4, 23, 18, iron[3]); p.hline(6, 21, 22, iron[0]);
    for (const x of [8, 14, 20]) p.vline(x, 19, 26, iron[0]);
    if (f === 0) {
      // choked with ice
      p.poly([6, 18, 22, 18, 18, 10, 13, 6, 9, 11], ICE[2]); p.line(12, 8, 9, 16, 0xffffff); p.line(16, 11, 19, 17, ICE[1]);
      for (const x of [6, 13, 21]) p.vline(x, 27, 31, ICE[3]);
    } else {
      const s = [0, 1.5, -1, 0.5][f - 1];
      p.poly([5, 18, 23, 18, 20 + s, 10, 14 + s, 1 + (f % 2) * 2, 9 + s * 0.5, 9], 0xff7a1c);
      p.poly([8, 18, 20, 18, 17 + s, 11, 14 + s * 0.8, 6, 11, 12], 0xffb83a);
      p.poly([10, 18, 18, 18, 14 + s * 0.4, 11], 0xfff4b8);
      p.set(8 + f * 3, 4 + f, 0xffd86a);
    }
    p.outline(OUTLINE);
    return p;
  });
}

/** Ice floes for the lake. */
export function floeFrame(w: number): Pix {
  const p = new Pix(w * T, 14);
  p.poly([1, 1, w * T - 1, 1, w * T - 7, 12, 9, 13], ICE[1]);
  p.rect(0, 0, w * T, 5, ICE[2]); p.hline(0, w * T - 1, 0, 0xffffff); p.hline(1, w * T - 2, 1, 0xe0f6ff);
  for (let x = 6; x < w * T - 4; x += 13) p.line(x, 4, x + 4, 9, ICE[2]);
  p.outline(OUTLINE);
  return p;
}

/** Thin ice: whole, then cracked. */
export function thinIceFrames(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(16, 16);
    for (let y = 0; y < 7; y++) p.hline(0, 15, y, y === 0 ? 0xffffff : mix(0xbfeaff, 0x5aa8dc, y / 7));
    p.line(3, 5, 7, 1, 0xf0fcff);
    if (f === 1) { p.line(2, 0, 6, 6, 0x1a3a6a); p.line(8, 0, 6, 4, 0x1a3a6a); p.line(13, 0, 10, 6, 0x1a3a6a); p.line(10, 3, 15, 4, 0x1a3a6a); }
    for (const x of [3, 9, 13]) p.vline(x, 7, 9 + (x % 3), 0x8ad0f4);
    return p;
  });
}

/** The face of the avalanche: a boiling wall of snow, taller than the screen. */
export function avalancheFrames(): Pix[] {
  return [0, 1, 2, 3].map((f) => {
    const w = 150;
    const h = 400;
    const p = new Pix(w, h);
    const R = rng(570);
    const blobs = Array.from({ length: 170 }, () => ({ y: R() * (h + 40) - 20, d: R(), r: 9 + R() * 17, s: R() * 6.28 }));
    p.poly([0, 0, 58, 0, 92, h, 0, h], SNOW[1]);
    for (const pass of [0, 1, 2]) {
      for (const b of blobs) {
        // billows roll outwards and fall down the face
        const y = ((b.y + f * 12 + 20) % (h + 40)) - 20;
        const lean = (y / h) * 34;
        const x = 34 + lean + b.d * 40 + Math.sin(b.s + f * 1.57) * 5;
        const r = b.r - pass * 2.6;
        if (r < 2) continue;
        p.ellipse(x - pass * 1.6, y - pass * 2.4, r, r * 0.85, pass === 0 ? SNOW[0] : pass === 1 ? SNOW[1] : SNOW[2]);
      }
    }
    for (const b of blobs) if (b.d > 0.4) { const y = ((b.y + f * 12 + 20) % (h + 40)) - 20; p.ellipse(28 + (y / h) * 34 + b.d * 40, y - b.r * 0.4, 3, 2, SNOW[3]); }
    return p;
  });
}

/** Grimfrost, rolled up: horns, a foot and a furious face going round in the snow. */
export function trollballFrame(): Pix {
  const p = new Pix(84, 84);
  const skin = ramp(0x7fa6c4, 0x101830, 0xf0ffff);
  // bits of troll sticking out
  p.thick(42, 42, 14, 10, 9, skin[1]); p.ellipse(12, 9, 6, 6, skin[2]);
  p.thick(42, 42, 74, 66, 10, skin[1]); p.rect(68, 62, 13, 9, 0x3a2a3a);
  p.ellipse(42, 42, 33, 33, SNOW[1]);
  p.ellipse(38, 37, 27, 26, SNOW[2]);
  p.ellipse(33, 30, 14, 11, SNOW[3]);
  const R = rng(577);
  for (let i = 0; i < 26; i++) { const a = R() * 6.28; const r = R() * 28; p.hline(42 + Math.cos(a) * r - 2, 42 + Math.cos(a) * r + 2, 42 + Math.sin(a) * r, SNOW[0]); }
  // the face
  p.ellipse(50, 46, 13, 11, skin[2]);
  p.line(41, 38, 48, 42, skin[0]); p.line(41, 39, 48, 43, skin[0]); p.line(60, 38, 53, 42, skin[0]); p.line(60, 39, 53, 43, skin[0]);
  p.rect(44, 43, 4, 3, 0xffffff); p.rect(54, 43, 4, 3, 0xffffff); p.set(46, 44, 0x1a1030); p.set(55, 44, 0x1a1030);
  p.rect(45, 50, 12, 5, 0x2a0a18); p.hline(46, 55, 50, 0xffffff);
  for (const x of [66, 58, 50]) p.poly([x - 3, 14 + (66 - x) / 4, x + 4, 14 + (66 - x) / 4, x + 3, 4], ICE[2]);
  p.outline(OUTLINE);
  return p;
}

export function snowballFrame(): Pix {
  const p = new Pix(12, 12);
  p.ellipse(5.5, 5.5, 4.4, 4.4, SNOW[1]); p.ellipse(4.5, 4.5, 3, 3, SNOW[2]); p.set(3, 3, SNOW[3]); p.set(4, 3, SNOW[3]);
  p.outline(OUTLINE);
  return p;
}

// ---------------------------------------------------------------------------
// The locals
// ---------------------------------------------------------------------------

type PenguinPose = 'walk' | 'point' | 'slide' | 'dizzy' | 'hurt';

function penguinFrame(pose: PenguinPose, step: number): Pix {
  const p = new Pix(36, 32);
  const coat = ramp(0x26304e, 0x0a0c1c, 0xb0c8f0);
  const steel = ramp(0x9aa8bc);
  const g = 31;
  if (pose === 'slide') {
    p.ellipse(17, 23, 13, 6, coat[2]); p.ellipse(18, 26, 12, 4, 0xf4f8ff);
    p.ellipse(28, 20, 6, 5, coat[2]); p.poly([33, 20, 33, 23, 36, 22], 0xffa030);
    p.ellipse(28, 16, 5, 3, steel[2]); p.vline(28, 10, 14, 0xd4202c); p.vline(27, 10, 13, 0xd4202c);
    p.set(30, 20, 0xffffff); p.set(31, 20, 0x0a0a12); p.line(28, 18, 32, 19, coat[0]);
    p.thick(14, 20, 4, 14 + step, 3, coat[1]); p.poly([5, 24, 0, 21, 0, 28], 0xffa030);
  } else {
    const lift = pose === 'walk' ? Math.sin(step) * 2 : 0;
    const lean = pose === 'point' ? 2 : pose === 'hurt' ? -2 : Math.round(lift * 0.6);
    p.rect(10 + lift, g - 2, 6, 3, 0xffa030); p.rect(18 - lift, g - 2, 6, 3, 0xe08020);
    p.ellipse(17, 21, 8.5, 9, coat[2]); p.ellipse(19, 23, 6, 7, 0xf4f8ff);
    const hx = 18 + lean;
    p.ellipse(hx, 10, 7, 6.5, coat[2]); p.ellipse(hx + 3, 11, 4, 4, 0xf4f8ff);
    // the tin hat of a very small army
    p.ellipse(hx - 0.5, 6, 7.5, 3.5, steel[2]); p.hline(hx - 9, hx + 8, 8, steel[1]); p.hline(hx - 5, hx, 4, steel[3]);
    p.rect(hx - 2, -1, 3, 5, 0xd4202c);
    if (pose === 'dizzy') { p.line(hx + 1, 10, hx + 3, 12, 0x0a0a12); p.line(hx + 3, 10, hx + 1, 12, 0x0a0a12); p.line(hx + 5, 10, hx + 7, 12, 0x0a0a12); p.line(hx + 7, 10, hx + 5, 12, 0x0a0a12); }
    else { p.set(hx + 3, 11, 0x0a0a12); p.set(hx + 6, 11, 0x0a0a12); p.line(hx + 1, 9, hx + 3, 10, coat[0]); p.line(hx + 8, 9, hx + 6, 10, coat[0]); }
    p.poly([hx + 6, 12, hx + 6, 15, hx + 12, 14], 0xffa030);
    const wing = pose === 'point' ? -6 : pose === 'hurt' || pose === 'dizzy' ? -2 : 8 + lift;
    p.thick(11, 18, 5, 18 + wing, 3, coat[1]);
    if (pose === 'point') p.thick(24, 18, 32, 17, 3, coat[1]);
  }
  p.outline(OUTLINE);
  return p;
}

export function penguinSheet(): SheetSpec {
  const frames = [0, 1, 2, 3].map((i) => penguinFrame('walk', (i / 4) * Math.PI * 2));
  frames.push(penguinFrame('point', 0), penguinFrame('slide', 0), penguinFrame('slide', 2), penguinFrame('dizzy', 0), penguinFrame('hurt', 0));
  return {
    frameW: 36, frameH: 32, frames,
    anims: {
      move: { start: 0, count: 4, fps: 8, repeat: -1 },
      point: { start: 4, count: 1, fps: 1, repeat: 0 },
      slide: { start: 5, count: 2, fps: 12, repeat: -1 },
      dizzy: { start: 7, count: 1, fps: 1, repeat: 0 },
      hurt: { start: 8, count: 1, fps: 1, repeat: 0 },
    },
  };
}

/** Frostling: a fluffy lump of snow with big eyes and a good throwing arm. */
function frostlingFrame(rise: number, arm: 'down' | 'up' | 'throw', hurt: boolean): Pix {
  const p = new Pix(36, 34);
  const g = 33;
  const top = g - rise;
  const R = rng(590);
  const body = [0x7fa0d8, 0xb4cdf4, 0xdcebff, 0xffffff];
  if (rise > 8) {
    p.ellipse(17, top + 12, 11, 12, body[1]); p.ellipse(16, top + 10, 9, 9, body[2]);
    for (let i = 0; i < 16; i++) { const a = -Math.PI + (i / 15) * Math.PI; p.line(17 + Math.cos(a) * 9, top + 12 + Math.sin(a) * 10, 17 + Math.cos(a) * (12 + R() * 2), top + 12 + Math.sin(a) * (13 + R() * 2), body[i % 2 ? 2 : 3]); }
    for (const [x, d] of [[9, -1], [25, 1]]) p.poly([x - 2, top + 4, x + 2, top + 4, x + d * 3, top - 4], 0x5a78b8);
    p.ellipse(18, top + 11, 8, 6, 0x2a3a6a);
    if (hurt) { p.hline(13, 16, top + 11, 0x9ff0ff); p.hline(20, 23, top + 11, 0x9ff0ff); }
    else for (const x of [14, 21]) { p.ellipse(x, top + 10, 2, 2.4, 0x9ff0ff); p.set(x + 1, top + 10, 0x0a1230); p.set(x, top + 9, 0xffffff); }
    p.hline(15, 21, top + 15, 0xffffff); p.set(16, top + 16, 0xffffff); p.set(20, top + 16, 0xffffff);
    const [hx, hy] = arm === 'up' ? [7, top - 1] : arm === 'throw' ? [31, top + 10] : [6, top + 19];
    p.thick(10, top + 14, hx, hy, 4, body[1]);
    if (arm === 'up') { p.ellipse(hx, hy - 3, 4, 4, body[3]); p.set(hx + 2, hy - 1, body[1]); }
    p.thick(26, top + 15, arm === 'throw' ? 28 : 30, top + 20, 4, body[1]);
  }
  // the drift it lives in
  p.ellipse(17, g, 16, 5, SNOW[2]); p.hline(5, 27, g - 4, SNOW[3]);
  if (rise > 0 && rise <= 8) { p.set(14, g - 6, 0x2a3a6a); p.set(20, g - 6, 0x2a3a6a); }
  p.outline(OUTLINE);
  return p;
}

export function frostlingSheet(): SheetSpec {
  const frames = [
    frostlingFrame(2, 'down', false), frostlingFrame(6, 'down', false), frostlingFrame(16, 'down', false),
    frostlingFrame(27, 'down', false), frostlingFrame(26, 'down', false),
    frostlingFrame(28, 'up', false), frostlingFrame(25, 'throw', false), frostlingFrame(24, 'down', true),
  ];
  return {
    frameW: 36, frameH: 34, frames,
    anims: {
      hide: { start: 0, count: 2, fps: 2, repeat: -1 },
      rise: { start: 1, count: 3, fps: 14, repeat: 0 },
      move: { start: 3, count: 2, fps: 4, repeat: -1 },
      aim: { start: 5, count: 1, fps: 1, repeat: 0 },
      throw: { start: 6, count: 1, fps: 1, repeat: 0 },
      hurt: { start: 7, count: 1, fps: 1, repeat: 0 },
    },
  };
}
