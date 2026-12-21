/**
 * Art for Level 3, Mount Fuji: a climb from a cherry-blossom village to the
 * snowy summit crater. Mossy stone and pink petals, bamboo, a volcano's
 * glowing insides, a dusk sky with the great mountain itself, ramen pots,
 * little potted sakura trees, samurai ghosts, shadow ninjas, lantern ghosts
 * and Kagemaru, the Oni Shogun.
 *
 * Tile indices match TILE_IDS in world.ts, so levels use the same characters:
 *   #  mossy mountain stone (petals on top)    I  summit ice
 *   D  volcanic basalt with magma cracks        =  bamboo bridge
 *   ^  sharpened bamboo stakes
 */
import { Pix, ramp, rng, mix, type Color } from './pix';
import { T, TILE_COUNT, TILE_IDS, bricks } from './world';
import type { SheetSpec } from './enemies';

const OUTLINE = 0x120c18;
const ROCK = ramp(0x6e6a78, 0x161226, 0xf0e8f0);
const BASALT = ramp(0x3a2a30, 0x0a0408, 0xa88a90);
const ICE = ramp(0xa8d8f0, 0x2a4a7a, 0xffffff);
const PINK = [0xb8436e, 0xe8719a, 0xffa8c8, 0xffe0ec] as const;
const MOSS = [0x2a5a3a, 0x3f8a4a, 0x7ac86a] as const;
const BAMBOO = ramp(0x8ab84a, 0x1a3a10, 0xf0ffd0);
const LAVA = [0x8a1a0a, 0xe8501a, 0xffa030, 0xfff0a0] as const;

/** Moss along the top of a stone tile, with fallen petals in it. */
function mossTop(p: Pix, seed: number): void {
  const R = rng(seed);
  for (let x = 0; x < T; x++) {
    const h = 2 + Math.round(R() * 1.5);
    for (let y = 0; y < h; y++) p.set(x, y, y === 0 ? MOSS[2] : y === h - 1 ? MOSS[0] : MOSS[1]);
    if (R() < 0.12) p.set(x, h, MOSS[0]);
  }
  for (let i = 0; i < 3; i++) {
    const x = Math.floor(R() * (T - 1));
    p.set(x, Math.floor(R() * 2), PINK[2]);
    if (R() < 0.5) p.set(x + 1, 0, PINK[3]);
  }
}

function magma(t: Pix, seed: number): void {
  const R = rng(seed);
  let x = Math.floor(R() * 10) + 3;
  let y = 3 + Math.floor(R() * 4);
  for (let i = 0; i < 6; i++) {
    t.set(x, y, i % 3 === 0 ? LAVA[2] : LAVA[1]);
    x += R() < 0.5 ? 1 : -1;
    y += 1;
  }
}

export function sakuraTileset(): Pix {
  const p = new Pix(T * TILE_COUNT, T);
  const tile = (i: number, fn: (t: Pix) => void) => {
    const t = new Pix(T, T);
    fn(t);
    p.blit(t, i * T, 0);
  };
  tile(TILE_IDS.stoneTop, (t) => { bricks(t, 0, 8, ROCK, 41); mossTop(t, 42); });
  tile(TILE_IDS.stone, (t) => { bricks(t, 0, 8, ROCK, 43); t.set(4, 11, MOSS[0]); t.set(5, 11, MOSS[1]); });
  tile(TILE_IDS.stoneB, (t) => { bricks(t, 4, 12, ROCK, 44); t.set(10, 4, MOSS[1]); t.set(3, 12, PINK[1]); });
  // the summit: packed snow and ice, slippery
  tile(TILE_IDS.iceTop, (t) => {
    t.rect(0, 0, T, T, ICE[2]);
    for (let i = 0; i < T; i++) { t.set(i, 0, 0xffffff); t.set(i, 1, 0xffffff); t.set(i, 2, ICE[3]); t.set(i, T - 1, ICE[1]); }
    t.line(3, 6, 7, 11, ICE[3]);
    t.set(12, 9, 0xffffff);
  });
  tile(TILE_IDS.ice, (t) => {
    t.rect(0, 0, T, T, ICE[2]);
    t.line(2, 3, 7, 9, ICE[3]);
    t.line(10, 5, 14, 10, ICE[3]);
    t.hline(0, T - 1, T - 1, ICE[1]);
    t.vline(T - 1, 0, T - 1, ICE[1]);
  });
  // inside the volcano: dark basalt with glowing cracks
  tile(TILE_IDS.dungeonTop, (t) => {
    bricks(t, 0, 8, BASALT, 51);
    for (let x = 0; x < T; x++) { t.set(x, 0, LAVA[2]); t.set(x, 1, x % 5 === 0 ? LAVA[3] : LAVA[1]); }
  });
  tile(TILE_IDS.dungeon, (t) => { bricks(t, 0, 8, BASALT, 52); magma(t, 53); });
  tile(TILE_IDS.dungeonB, (t) => { bricks(t, 4, 12, BASALT, 54); });
  tile(TILE_IDS.dungeonUnder, (t) => { bricks(t, 2, 10, BASALT, 55); for (let x = 1; x < T; x += 4) t.set(x, T - 1, LAVA[1]); });
  // a bamboo bridge: three lashed poles
  tile(TILE_IDS.plank, (t) => {
    for (const y of [0, 2, 4]) {
      t.hline(0, T - 1, y, BAMBOO[2]);
      t.hline(0, T - 1, y + 1, BAMBOO[1]);
      t.set(5, y, BAMBOO[0]);
      t.set(12, y, BAMBOO[0]);
    }
    t.hline(0, T - 1, 0, BAMBOO[3]);
    t.vline(5, 0, 5, 0x6a4a2a);
    t.vline(12, 0, 5, 0x6a4a2a);
  });
  // sharpened bamboo stakes
  tile(TILE_IDS.spikes, (t) => {
    for (let i = 0; i < 4; i++) {
      const x = i * 4;
      const h = 4 + (i % 2) * 2;
      t.rect(x + 1, h + 2, 2, T - h - 2, BAMBOO[2]);
      t.vline(x + 1, h + 2, T - 1, BAMBOO[3]);
      t.poly([x + 1, h + 3, x + 3, h + 3, x + 3, h], BAMBOO[3]);
      t.set(x + 3, h, 0xffffff);
      t.set(x + 2, 11, BAMBOO[0]);
    }
    t.rect(0, T - 2, T, 2, BAMBOO[0]);
  });
  tile(TILE_IDS.stoneUnder, (t) => { bricks(t, 0, 8, ROCK, 45); for (let x = 0; x < T; x++) t.set(x, T - 1, ROCK[0]); for (const x of [3, 9, 13]) t.set(x, T - 2, MOSS[0]); });
  tile(TILE_IDS.fake, (t) => { bricks(t, 0, 8, ROCK, 43); t.set(4, 11, MOSS[0]); t.set(7, 7, ROCK[1]); });
  return p;
}

// ---------------------------------------------------------------- backgrounds

/** Dusk over Japan: violet to rose to gold, a huge pale sun, long clouds. */
export function duskSky(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const stops: [number, Color][] = [[0, 0x2a1050], [0.35, 0x8a3a8a], [0.62, 0xf07a8a], [0.85, 0xffb87a], [1, 0xffe0a0]];
  const at = (t: number): Color => {
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    }
    return stops[stops.length - 1][1];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = y / h;
      const band = Math.floor(t * 14) / 14;
      const dither = (x + y) % 2 === 0 && t * 14 - Math.floor(t * 14) > 0.6;
      p.set(x, y, at(dither ? Math.min(1, band + 1 / 14) : band));
    }
  }
  // the sun, low and soft, with a glow
  const sx = w * 0.68;
  const sy = h * 0.58;
  for (let y = -60; y <= 60; y++) for (let x = -60; x <= 60; x++) {
    const d = Math.hypot(x, y);
    if (d > 60) continue;
    const c = p.get(sx + x, sy + y);
    if (d < 30) p.set(sx + x, sy + y, mix(0xfff4d8, 0xffd08a, d / 34));
    else if ((x + y) % 2 === 0 || d < 44) p.set(sx + x, sy + y, mix(c, 0xffe0b0, (1 - (d - 30) / 30) * 0.45));
  }
  // long thin clouds across the sun
  const R = rng(31);
  for (let i = 0; i < 9; i++) {
    const cy = Math.floor(h * 0.3 + R() * h * 0.5);
    const cx = Math.floor(R() * w);
    const len = 60 + Math.floor(R() * 120);
    const col = mix(at(cy / h), 0x5a2a6a, 0.45);
    for (let k = 0; k < 3; k++) p.hline(cx - len / 2 + k * 6, cx + len / 2 - k * 9, cy + k, k === 0 ? mix(col, 0xffd0a0, 0.5) : col);
  }
  // first stars, top
  for (let i = 0; i < 70; i++) p.set(Math.floor(R() * w), Math.floor(R() * h * 0.3), R() < 0.3 ? 0xffffff : 0xd8b8ff);
  // a few birds
  for (let i = 0; i < 6; i++) {
    const bx = Math.floor(w * 0.2 + R() * w * 0.5);
    const by = Math.floor(h * 0.25 + R() * 50);
    p.set(bx - 1, by - 1, 0x2a1030); p.set(bx, by, 0x2a1030); p.set(bx + 1, by - 1, 0x2a1030);
  }
  return p;
}

/** The great mountain in the distance, snow-capped, between lower blue ranges. */
export function fujiLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(17);
  // low far ranges
  for (let x = 0; x < w; x++) {
    const top = Math.round(h * 0.62 + Math.sin((x / w) * Math.PI * 8) * 9 + Math.sin((x / w) * Math.PI * 19 + 2) * 4);
    for (let y = top; y < h; y++) p.set(x, y, y - top < 1 ? 0x8a6aa8 : 0x5a3a7a);
  }
  // Fuji: a wide cone with a flat, notched top and a ragged snow cap
  const cx = w * 0.42;
  const base = h;
  const topY = 26;
  const topHalf = 26;
  const baseHalf = 300;
  for (let y = topY; y < base; y++) {
    const t = (y - topY) / (base - topY);
    // concave sides, like the real one
    const half = topHalf + (baseHalf - topHalf) * Math.pow(t, 1.6);
    for (let x = Math.floor(cx - half); x <= cx + half; x++) {
      const lit = x < cx;
      let c: Color = lit ? 0x6a4a9a : 0x4a3278;
      // the snow: down the gullies further on some columns
      const snowLine = topY + 30 + Math.abs(Math.sin(x * 0.21)) * 26 + Math.sin(x * 0.07) * 6;
      if (y < snowLine) c = lit ? 0xfff0f8 : 0xc8b8e8;
      else if (y < snowLine + 2 && (x + y) % 2 === 0) c = lit ? 0xd8c8f0 : 0x8a78b8;
      const xx = ((x % w) + w) % w;
      p.set(xx, y, c);
    }
  }
  // the notch in the crater rim
  for (let x = -6; x <= 6; x++) p.set(cx + x, topY, mix(0xffd0e0, 0xfff0f8, 0.5));
  p.hline(cx - 8, cx - 3, topY - 1, 0xfff0f8);
  p.hline(cx + 4, cx + 9, topY - 1, 0xfff0f8);
  // a band of mist round its waist
  for (let x = 0; x < w; x++) {
    const y = Math.round(h * 0.7 + Math.sin(x * 0.03) * 3);
    if ((x + Math.floor(R() * 2)) % 3) p.set(x, y, 0xe8c8e0);
    if (x % 2) p.set(x, y + 1, 0xc8a8d0);
  }
  return p;
}

/** Pagodas, a torii gate and blossom-dotted hills (the middle layer). */
export function pagodaLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(23);
  const hill = 0x3a1e4a;
  const roof = 0x2a1238;
  const glow = 0xffb87a;
  for (let x = 0; x < w; x++) {
    const top = Math.round(h * 0.72 + Math.sin((x / w) * Math.PI * 4) * 12 + Math.sin((x / w) * Math.PI * 11) * 5);
    for (let y = top; y < h; y++) p.set(x, y, hill);
  }
  // pink blossom dots across the hills
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(R() * w);
    const y = Math.floor(h * 0.7 + R() * h * 0.3);
    if (p.get(x, y) === hill) p.set(x, y, R() < 0.5 ? 0x8a3a6a : 0xb0507a);
  }
  const pagoda = (cx: number, by: number, tiers: number) => {
    let y = by;
    let half = 18;
    for (let k = 0; k < tiers; k++) {
      const hgt = 12;
      p.rect(cx - half + 6, y - hgt, (half - 6) * 2, hgt, roof);
      // lit windows
      if (k < tiers - 1) for (let wx = cx - half + 9; wx < cx + half - 8; wx += 5) p.rect(wx, y - 8, 2, 3, glow);
      // the curving roof
      p.poly([cx - half - 4, y - hgt, cx + half + 4, y - hgt, cx + half - 4, y - hgt - 5, cx - half + 4, y - hgt - 5], roof);
      p.set(cx - half - 4, y - hgt - 1, roof);
      p.set(cx + half + 4, y - hgt - 1, roof);
      p.hline(cx - half - 3, cx + half + 3, y - hgt, 0x6a3a5a);
      y -= hgt + 5;
      half -= 3;
    }
    p.vline(cx, y - 12, y, roof);
    for (let k = 0; k < 4; k++) p.hline(cx - 2, cx + 2, y - 3 - k * 3, roof);
  };
  pagoda(140, Math.round(h * 0.74), 5);
  pagoda(620, Math.round(h * 0.78), 3);
  pagoda(850, Math.round(h * 0.75), 4);
  // a torii on a hill
  const tx = 380;
  const ty = Math.round(h * 0.72);
  const red = 0xa82a3a;
  p.rect(tx - 16, ty - 34, 3, 34, red);
  p.rect(tx + 13, ty - 34, 3, 34, red);
  p.rect(tx - 22, ty - 36, 44, 4, red);
  p.hline(tx - 24, tx + 23, ty - 37, 0x2a1238);
  p.rect(tx - 18, ty - 28, 36, 2, red);
  return p;
}

/** A row of sakura in full bloom (the near layer, where level 1 has pines). */
export function blossomLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(61);
  let x = 10;
  while (x < w + 30) {
    const th = 50 + Math.floor(R() * 40);
    const trunk = 0x3a1e2a;
    // a bent trunk with two limbs
    p.thick(x, h, x + 4, h - th * 0.55, 4, trunk);
    p.thick(x + 4, h - th * 0.55, x - 10, h - th * 0.8, 2, trunk);
    p.thick(x + 4, h - th * 0.55, x + 16, h - th * 0.85, 2, trunk);
    // clouds of blossom
    for (let k = 0; k < 14; k++) {
      const bx = x + 3 + (R() - 0.5) * 46;
      const by = h - th * 0.82 + (R() - 0.5) * 26;
      const r = 6 + R() * 8;
      const c = R() < 0.3 ? 0xa83a6a : R() < 0.6 ? 0xd85a8a : 0xf08ab0;
      p.ellipse(bx, by, r, r * 0.8, c);
      p.set(bx - r * 0.4, by - r * 0.5, 0xffc8dc);
    }
    x += 46 + Math.floor(R() * 40);
  }
  for (let gx = 0; gx < w; gx++) p.vline(gx, h - 5 + Math.round(Math.sin(gx * 0.07) * 2), h - 1, 0x2a1430);
  for (let i = 0; i < 160; i++) p.set(Math.floor(R() * w), h - 1 - Math.floor(R() * 4), 0xf08ab0);
  return p;
}

/** Inside the volcano: basalt walls, lava falls and glowing cracks. */
export function volcanoWall(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(71);
  const m = ramp(0x2a1a20, 0x050204, 0x7a5a5a);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // big irregular rock blocks
      const bx = (x + Math.floor(y / 30) * 17) % 40;
      const by = y % 30;
      let c = m[1];
      if (by === 29 || bx === 39) c = m[0];
      else if (by === 0 || bx === 0) c = mix(m[1], m[2], 0.4);
      else if (R() < 0.04) c = mix(m[1], m[0], 0.6);
      p.set(x, y, c);
    }
  }
  // glowing cracks
  for (let i = 0; i < 14; i++) {
    let x = Math.floor(R() * w);
    let y = Math.floor(R() * h);
    for (let k = 0; k < 30; k++) {
      p.set(x, y, k % 4 === 0 ? LAVA[2] : LAVA[1]);
      x += Math.round((R() - 0.5) * 2);
      y += 1;
    }
  }
  // lava falls, far back
  for (const lx of [90, 300, 440]) {
    for (let y = 0; y < h; y++) {
      const wob = Math.round(Math.sin(y * 0.2 + lx) * 1.5);
      for (let k = -4; k <= 4; k++) {
        const e = Math.abs(k);
        p.set(lx + k + wob, y, e > 3 ? LAVA[0] : e > 1 ? LAVA[1] : (y + k) % 7 === 0 ? LAVA[3] : LAVA[2]);
      }
    }
    for (let k = -14; k <= 14; k++) p.vline(lx + k, h - 14 + Math.abs(k) / 2, h - 1, Math.abs(k) < 6 ? LAVA[2] : LAVA[1]);
  }
  // hanging red paper charms (ofuda) on ropes: someone has been here
  for (let x = 40; x < w; x += 110) {
    p.hline(x - 30, x + 30, 30 + Math.round(Math.sin(x) * 4), 0x8a6a4a);
    for (let k = -20; k <= 20; k += 20) p.rect(x + k - 2, 32, 5, 10, k === 0 ? 0xf0e0c0 : 0xc83a3a);
  }
  return p;
}

// ---------------------------------------------------------------- props

/** A stone lantern (toro) with a warm flickering light (4 frames). */
export function toroFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(16, 32);
    const s = ramp(0x8a8494);
    p.rect(4, 28, 8, 4, s[1]);
    p.rect(6, 19, 4, 9, s[2]);
    p.vline(6, 19, 27, s[3]);
    p.rect(3, 17, 10, 2, s[1]);
    // the fire box
    p.rect(4, 10, 8, 7, s[2]);
    const f = [0xffb040, 0xffd060, 0xffc050, 0xffe080][i];
    p.rect(6, 12, 4, 4, f);
    p.set(7 + (i % 2), 13, 0xfff4c0);
    // the roof
    p.poly([1, 10, 15, 10, 11, 6, 5, 6], s[1]);
    p.hline(1, 15, 10, s[3]);
    p.rect(7, 3, 2, 3, s[2]);
    p.outline(OUTLINE);
    return p;
  });
}

/** A steaming pot of ramen: the level's coins (4 frames of steam). */
export function ramenFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(14, 14);
    const red = ramp(0xd83a3a, 0x3a0a0a, 0xffd0c0);
    // bowl
    p.poly([1, 7, 13, 7, 11, 12, 3, 12], red[2]);
    p.hline(3, 11, 12, red[0]);
    p.rect(4, 13, 6, 1, red[1]);
    p.hline(2, 12, 8, 0xffffff);
    for (const x of [4, 7, 10]) p.set(x, 10, 0xffffff);
    // broth, noodles, an egg and a slice of narutomaki
    p.hline(1, 13, 6, 0xf0c070);
    p.hline(2, 12, 7, 0xe8a850);
    for (const x of [3, 5, 9, 11]) p.set(x, 6, 0xfff0b0);
    p.set(5, 5, 0xffffff); p.set(6, 5, 0xffd040);
    p.set(9, 5, 0xffffff); p.set(10, 5, 0xff8ab0);
    // chopsticks
    p.line(8, 6, 13, 0, 0x8a5a2a);
    p.line(9, 6, 14, 1, 0xb07a3a);
    // steam
    const sway = [0, 1, 0, -1][i];
    p.set(4 + sway, 3, 0xffffff);
    p.set(5 + sway, 2, 0xe8f0ff);
    p.set(4 - sway, 1, 0xd8e0f0);
    p.set(7 - sway, 2, 0xffffff);
    p.set(7 + sway, 0, 0xd8e0f0);
    p.outline(OUTLINE);
    return p;
  });
}

/** A little sakura tree in a pot: five of them open the summit gate (4 frames, petals twinkle). */
export function saplingFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(16, 20);
    const pot = ramp(0x3a5a9a, 0x0a1430, 0xd0e0ff);
    p.poly([3, 14, 13, 14, 12, 19, 4, 19], pot[2]);
    p.hline(3, 13, 14, pot[3]);
    p.hline(5, 11, 17, 0xffffff);
    p.thick(8, 14, 8, 8, 2, 0x5a2a2a);
    p.line(8, 10, 4, 7, 0x5a2a2a);
    p.line(8, 9, 12, 6, 0x5a2a2a);
    for (const [x, y, r] of [[5, 5, 3], [11, 5, 3], [8, 3, 3.5], [4, 8, 2], [12, 8, 2]] as [number, number, number][]) p.ellipse(x, y, r, r * 0.85, PINK[1]);
    for (const [x, y] of [[4, 4], [8, 2], [11, 4], [6, 6]]) p.set(x, y, PINK[2]);
    const tw = [[6, 3], [10, 2], [12, 6], [4, 7]][i];
    p.set(tw[0], tw[1], 0xffffff);
    p.outline(OUTLINE);
    return p;
  });
}

/** A big sakura tree to stand among (decoration). */
export function treeFrame(seed: number): Pix {
  const p = new Pix(80, 88);
  const R = rng(seed);
  const bark = ramp(0x5a3040, 0x140810, 0xc8a0a0);
  const lean = (R() - 0.5) * 10;
  // trunk with a twist, and roots
  p.thick(40, 87, 40 + lean * 0.4, 60, 7, bark[1]);
  p.thick(40 + lean * 0.4, 60, 40 + lean, 40, 5, bark[1]);
  p.line(38, 86, 39 + lean * 0.4, 62, bark[2]);
  p.thick(36, 86, 28, 87, 3, bark[1]);
  p.thick(44, 86, 53, 87, 3, bark[1]);
  // limbs
  const limbs: [number, number][] = [[14, 30], [66, 28], [26, 18], [56, 16], [40, 12]];
  for (const [lx, ly] of limbs) p.thick(40 + lean, 42, lx + lean * 0.5, ly, 2, bark[1]);
  // blossom clouds: dark under, bright over
  for (let k = 0; k < 26; k++) {
    const bx = 8 + R() * 64 + lean * 0.5;
    const by = 8 + R() * 34;
    const r = 6 + R() * 7;
    p.ellipse(bx, by + 2, r, r * 0.75, PINK[0]);
  }
  for (let k = 0; k < 26; k++) {
    const bx = 10 + R() * 60 + lean * 0.5;
    const by = 6 + R() * 30;
    const r = 5 + R() * 6;
    p.ellipse(bx, by, r, r * 0.75, R() < 0.5 ? PINK[1] : PINK[2]);
  }
  for (let k = 0; k < 40; k++) p.set(8 + R() * 64, 4 + R() * 36, R() < 0.5 ? PINK[3] : 0xffffff);
  // petals fallen at its feet
  for (let k = 0; k < 14; k++) p.set(18 + R() * 44, 85 + R() * 2, PINK[2]);
  p.outline(OUTLINE);
  return p;
}

/** A red torii gate (decoration over checkpoints and the summit path). */
export function toriiFrame(): Pix {
  const p = new Pix(64, 56);
  const red = ramp(0xc8303a, 0x2a0408, 0xffc0b0);
  p.rect(12, 14, 5, 42, red[2]);
  p.rect(47, 14, 5, 42, red[2]);
  p.vline(12, 14, 55, red[3]);
  p.vline(47, 14, 55, red[3]);
  p.rect(10, 52, 9, 4, 0x2a1a20);
  p.rect(45, 52, 9, 4, 0x2a1a20);
  // kasagi (the curving top beam) and nuki (the lower beam)
  p.poly([0, 6, 64, 6, 60, 11, 4, 11], 0x2a1a20);
  p.poly([0, 6, 64, 6, 62, 3, 2, 3], 0x2a1a20);
  p.rect(4, 11, 56, 4, red[2]);
  p.hline(4, 59, 11, red[3]);
  p.rect(6, 22, 52, 4, red[2]);
  p.rect(29, 15, 6, 7, red[1]);
  p.rect(30, 16, 4, 5, 0xf0d890);
  p.outline(OUTLINE);
  return p;
}

/** A cloud to ride (the floating platform). */
export function cloudFrame(w: number): Pix {
  const W = w * 16;
  const p = new Pix(W, 14);
  for (let i = 0; i < w * 2 + 1; i++) {
    const x = (i * W) / (w * 2);
    p.ellipse(x, 6, 7, 5, 0xf0e8f8);
  }
  p.rect(2, 4, W - 4, 6, 0xf0e8f8);
  for (let x = 0; x < W; x++) {
    p.paint(x, 9, 0xc8b0e0);
    p.paint(x, 10, 0xa890c8);
    p.paint(x, 11, 0xa890c8);
    p.paint(x, 1, 0xffffff);
    p.paint(x, 2, 0xffffff);
  }
  for (let x = 6; x < W - 4; x += 9) p.set(x, 3, 0xffc8e0);
  p.outline(0x3a2050);
  return p;
}

/** One tile of a warm updraft from a volcanic vent (tiled and scrolled). */
export function updraftFrame(): Pix {
  const p = new Pix(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const edge = Math.min(x, 15 - x);
    p.set(x, y, edge < 1 ? 0xffc890 : edge < 3 ? 0x8a3a2a : 0x3a1418);
  }
  // rising wisps and a petal
  for (let i = 0; i < 4; i++) p.set(5 + Math.round(Math.sin(i) * 2), 12 - i * 3, 0xffd8a0);
  p.set(10, 4, 0xffa8c8);
  p.set(11, 3, 0xffe0ec);
  return p;
}

export function ventFrame(): Pix {
  const p = new Pix(16, 6);
  p.rect(0, 1, 16, 5, BASALT[1]);
  p.hline(0, 15, 1, BASALT[3]);
  for (let x = 2; x < 15; x += 3) p.rect(x, 3, 2, 2, LAVA[2]);
  p.outline(OUTLINE);
  return p;
}

/** A crumbling block: a stone slab on bamboo props (0 whole, 1 cracking). */
export function crumbleFrames(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(16, 16);
    const s = ramp(0xa89aa0, 0x2a1a24, 0xffffff);
    p.rect(0, 0, 16, 7, s[2]);
    p.hline(0, 15, 0, s[3]);
    p.hline(0, 15, 6, s[0]);
    p.set(4, 2, s[1]); p.set(11, 3, s[1]);
    for (const x of [2, 12]) { p.rect(x, 7, 2, 9, BAMBOO[1]); p.vline(x, 7, 15, BAMBOO[2]); }
    if (f === 1) {
      p.line(3, 0, 6, 6, 0x2a1a24);
      p.line(9, 0, 8, 4, 0x2a1a24);
      p.line(13, 1, 11, 6, 0x2a1a24);
    }
    p.outline(OUTLINE);
    return p;
  });
}

/** A taiko drum: land on it and it bounces you sky-high (0 still, 1 struck). */
export function drumFrames(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(28, 22);
    const wood = ramp(0xa8302a, 0x2a0606, 0xffc0a0);
    const sq = f === 1 ? 2 : 0;
    // the stand
    p.line(4, 21, 9, 12, 0x3a2418);
    p.line(23, 21, 18, 12, 0x3a2418);
    p.hline(6, 21, 18, 0x3a2418);
    // the barrel, seen from the side, skin on top
    p.ellipse(14, 12 + sq / 2, 11, 7 - sq / 2, wood[2]);
    p.rect(3, 6 + sq, 22, 6 - sq, wood[2]);
    p.ellipse(14, 6 + sq, 11, 3, 0xf0e4c8);
    p.ellipse(14, 6 + sq, 6, 1.5, 0xd8c8a0);
    // the tomoe crest, simply
    p.set(14, 6 + sq, 0xc8303a);
    p.set(13, 6 + sq, 0xc8303a);
    for (let x = 5; x < 24; x += 3) p.set(x, 9 + sq, 0xf2c14e);
    p.hline(3, 24, 11, wood[1]);
    p.outline(OUTLINE);
    return p;
  });
}

/** A basalt spike that hangs from the cave roof and drops (the level's "icicle"). */
export function rockFrame(): Pix {
  const p = new Pix(10, 24);
  p.poly([0, 0, 10, 0, 5, 23], BASALT[2]);
  p.line(3, 1, 5, 18, BASALT[3]);
  p.set(5, 10, LAVA[2]);
  p.set(4, 6, LAVA[1]);
  p.outline(OUTLINE);
  return p;
}

export function shurikenFrame(): Pix {
  const p = new Pix(14, 14);
  const s = ramp(0x8a90a0, 0x101018, 0xffffff);
  p.poly([7, 0, 9, 5, 14, 7, 9, 9, 7, 14, 5, 9, 0, 7, 5, 5], s[2]);
  p.line(7, 1, 7, 5, s[3]);
  p.line(1, 7, 5, 7, s[3]);
  p.ellipse(7, 7, 1.5, 1.5, 0x101018);
  p.outline(OUTLINE);
  return p;
}

/** A bolt of lightning from the storm (the boss's rain). */
export function lightningFrame(): Pix {
  const p = new Pix(12, 28);
  const pts = [6, 0, 9, 0, 6, 10, 10, 10, 3, 27, 5, 14, 1, 14];
  p.poly(pts, 0xfff8a0);
  p.line(7, 1, 5, 12, 0xffffff);
  p.line(8, 11, 4, 24, 0xffffff);
  p.outline(0x6a50d0);
  return p;
}

/** A ghost-fire ball the lantern spits (onibi). */
export function onibiFrame(): Pix {
  const p = new Pix(12, 12);
  p.ellipse(6, 7, 5, 4, 0x4ad8ff);
  p.poly([2, 6, 10, 6, 6, 0], 0x4ad8ff);
  p.ellipse(6, 7, 3, 2.5, 0xc8f8ff);
  p.set(6, 7, 0xffffff);
  p.outline(0x0a2a5a);
  return p;
}

// ---------------------------------------------------------------- enemies

/**
 * Samurai ghost: a pale, see-through armoured warrior with a katana. It
 * fades away and drifts towards you, then flickers back and strikes.
 */
function ghostFrame(step: number, pose: 'walk' | 'wind' | 'slash', hurt: boolean): Pix {
  const p = new Pix(48, 48);
  const spirit = ramp(0x9ad8e8, 0x102a40, 0xffffff);
  const armour = ramp(0x4a6a8a, 0x0a1428, 0xc8e8ff);
  const cx = 22;
  const bob = Math.round(Math.sin(step) * 1);
  // a wispy tail instead of legs
  for (let y = 32; y < 47; y++) {
    const w = Math.max(1, 7 - (y - 32) * 0.45);
    const sway = Math.sin(step + y * 0.4) * 2;
    p.hline(Math.round(cx - w + sway), Math.round(cx + w + sway), y, y > 42 ? spirit[1] : spirit[2]);
  }
  // armour: kusazuri skirt plates, breastplate, shoulder guards (sode)
  p.rect(cx - 8, 28 + bob, 17, 5, armour[1]);
  for (let x = cx - 8; x <= cx + 8; x += 3) p.vline(x, 28 + bob, 32 + bob, armour[0]);
  p.rect(cx - 6, 17 + bob, 13, 11, armour[2]);
  for (let y = 19 + bob; y < 28 + bob; y += 3) p.hline(cx - 6, cx + 6, y, armour[1]);
  p.rect(cx - 11, 16 + bob, 6, 8, armour[1]);
  p.rect(cx + 6, 16 + bob, 6, 8, armour[1]);
  // head: a kabuto helmet with crescent crest, a pale face with hollow eyes
  p.ellipse(cx + 1, 12 + bob, 5, 5, spirit[2]);
  p.rect(cx - 5, 5 + bob, 13, 4, armour[1]);
  p.poly([cx - 6, 9 + bob, cx + 8, 9 + bob, cx + 9, 11 + bob, cx - 7, 11 + bob], armour[0]);
  p.line(cx - 4, 4 + bob, cx - 6, 0 + bob, 0xf2c14e);
  p.line(cx + 6, 4 + bob, cx + 8, 0 + bob, 0xf2c14e);
  const eye = hurt ? 0xffffff : 0x4af0ff;
  p.set(cx + 1, 12 + bob, 0x0a1428); p.set(cx + 4, 12 + bob, 0x0a1428);
  p.set(cx + 2, 12 + bob, eye); p.set(cx + 5, 12 + bob, eye);
  p.hline(cx + 1, cx + 5, 15 + bob, spirit[1]);
  // arms and the katana
  const steel = 0xe8f0ff;
  if (pose === 'walk') {
    p.thick(cx + 7, 20 + bob, cx + 9, 27 + bob, 2, spirit[2]);
    p.line(cx + 9, 27 + bob, cx + 22, 33 + bob, steel);
    p.line(cx + 9, 26 + bob, cx + 21, 32 + bob, 0xa8c8e8);
  } else if (pose === 'wind') {
    // sword raised high behind the head, glinting
    p.thick(cx + 6, 18 + bob, cx + 2, 8 + bob, 2, spirit[2]);
    p.line(cx + 2, 8 + bob, cx - 12, -1 + bob, steel);
    p.line(cx + 2, 7 + bob, cx - 11, -1 + bob, 0xffffff);
    p.set(cx - 12, 0 + bob, 0xffffff);
  } else {
    // the slash: blade swept out in front
    p.thick(cx + 7, 20 + bob, cx + 13, 22 + bob, 2, spirit[2]);
    p.line(cx + 13, 22 + bob, cx + 26, 18 + bob, steel);
    p.line(cx + 13, 23 + bob, cx + 26, 19 + bob, 0xffffff);
    for (let k = 0; k < 4; k++) p.set(cx + 18 + k * 2, 14 + bob - k, 0xc8f8ff);
  }
  p.outline(0x0a1a30);
  return p;
}

export function ghostSheet(): SheetSpec {
  const frames: Pix[] = [];
  for (let i = 0; i < 4; i++) frames.push(ghostFrame((i / 4) * Math.PI * 2, 'walk', false));
  frames.push(ghostFrame(0, 'wind', false));
  frames.push(ghostFrame(0, 'slash', false));
  frames.push(ghostFrame(0, 'walk', true));
  return {
    frameW: 48, frameH: 48, frames,
    anims: {
      move: { start: 0, count: 4, fps: 6, repeat: -1 },
      hurt: { start: 6, count: 1, fps: 1, repeat: 0 },
    },
  };
}

/** Shadow ninja: black garb, a red scarf that streams behind, quick and acrobatic. */
function ninjaFrame(step: number, pose: 'run' | 'throw' | 'aim' | 'jump', hurt: boolean): Pix {
  const p = new Pix(40, 40);
  const cloth = ramp(0x2a2438, 0x050408, 0x8a80a8);
  const cx = 18;
  const g = 39;
  const lf = Math.round(Math.sin(step) * 5);
  const crouch = pose === 'jump' ? 4 : 0;
  // scarf streaming behind
  const flap = Math.round(Math.sin(step * 2) * 2);
  p.thick(cx - 2, 15 + crouch, cx - 14, 13 + flap + crouch, 2, 0xc82a3a);
  p.thick(cx - 12, 13 + flap + crouch, cx - 18, 16 - flap + crouch, 2, 0xe84a5a);
  // legs
  if (pose === 'jump') {
    p.thick(cx - 1, 28, cx - 6, 32, 3, cloth[1]);
    p.thick(cx + 2, 28, cx + 7, 31, 3, cloth[2]);
  } else {
    for (const [dx, c] of [[-lf, cloth[1]], [lf, cloth[2]]] as [number, Color][]) {
      p.thick(cx, 28, cx + dx, 34, 3, c);
      p.thick(cx + dx, 34, cx + dx, g - 1, 3, c);
      p.rect(cx + dx - 1, g - 1, 4, 1, 0x1a1420);
    }
  }
  // body, belt
  p.rect(cx - 4, 16 + crouch, 9, 13 - crouch, cloth[2]);
  p.vline(cx - 4, 16 + crouch, 28, cloth[3]);
  p.hline(cx - 4, cx + 4, 25, 0x5a2a6a);
  // head: hood with only the eyes showing
  p.ellipse(cx + 1, 10 + crouch, 5, 5, cloth[2]);
  p.rect(cx - 1, 9 + crouch, 7, 3, 0xe8c8a8);
  p.set(cx + 2, 10 + crouch, hurt ? 0xffffff : 0x1a1420);
  p.set(cx + 5, 10 + crouch, hurt ? 0xffffff : 0x1a1420);
  p.hline(cx - 1, cx + 6, 8 + crouch, cloth[1]);
  // arms
  if (pose === 'throw') {
    p.thick(cx + 3, 18, cx + 13, 16, 2, cloth[2]);
    p.set(cx + 14, 16, 0xe8c8a8);
  } else if (pose === 'aim') {
    // arm drawn back with a glinting star in hand: the tell
    p.thick(cx - 2, 18, cx - 8, 12, 2, cloth[2]);
    p.poly([cx - 10, 9, cx - 9, 11, cx - 7, 12, cx - 9, 13, cx - 10, 15, cx - 11, 13, cx - 13, 12, cx - 11, 11], 0xe8f0ff);
    p.set(cx - 10, 12, 0xffffff);
  } else {
    p.thick(cx + 3, 18 + crouch, cx + 8, 24 - lf / 2 + crouch, 2, cloth[2]);
    p.thick(cx - 3, 18 + crouch, cx - 7, 24 + lf / 2 + crouch, 2, cloth[1]);
  }
  // a short sword on the back
  p.line(cx - 6, 14 + crouch, cx + 2, 26 + crouch, 0x3a3048);
  p.set(cx - 6, 14 + crouch, 0xe8f0ff);
  p.outline(OUTLINE);
  return p;
}

export function ninjaSheet(): SheetSpec {
  const frames: Pix[] = [];
  for (let i = 0; i < 4; i++) frames.push(ninjaFrame((i / 4) * Math.PI * 2, 'run', false));
  frames.push(ninjaFrame(0, 'aim', false)); // 4
  frames.push(ninjaFrame(0, 'throw', false)); // 5
  frames.push(ninjaFrame(0, 'jump', false)); // 6
  frames.push(ninjaFrame(0, 'run', true)); // 7
  return {
    frameW: 40, frameH: 40, frames,
    anims: {
      move: { start: 0, count: 4, fps: 10, repeat: -1 },
      hurt: { start: 7, count: 1, fps: 1, repeat: 0 },
    },
  };
}

/** Chochin-obake: a paper lantern come alive, one big eye and a lolling tongue. */
function lanternFrame(step: number, spit: boolean, hurt: boolean): Pix {
  const p = new Pix(32, 32);
  const paper = ramp(0xf0d8a8, 0x5a2a10, 0xfffff0);
  const bob = Math.round(Math.sin(step) * 1);
  p.rect(12, 2 + bob, 8, 3, 0x2a1a1a);
  p.ellipse(16, 15 + bob, 10, 11, paper[2]);
  // ribs of the lantern
  for (const y of [8, 12, 16, 20, 24]) p.hline(7, 25, y + bob, paper[1]);
  for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) {
    const c = p.get(x, y);
    if (c === paper[2] && (x - 16) ** 2 / 100 + (y - 15 - bob) ** 2 / 121 > 0.6) p.set(x, y, paper[1]);
  }
  // a tear in the paper, glowing inside
  p.line(8, 10 + bob, 11, 14 + bob, 0xff8a2a);
  p.rect(12, 25 + bob, 8, 3, 0x2a1a1a);
  // the eye
  p.ellipse(18, 12 + bob, 4, 3.5, 0xffffff);
  p.ellipse(19, 12 + bob, 2, 2, hurt ? 0xff3a3a : 0x1a1420);
  p.set(18, 11 + bob, 0xffffff);
  // the mouth, open wide when it spits
  if (spit) {
    p.ellipse(17, 20 + bob, 5, 3, 0x5a0a1a);
    p.ellipse(17, 20 + bob, 3, 1.5, 0x4ad8ff);
  } else {
    p.hline(13, 21, 19 + bob, 0x5a0a1a);
    p.thick(18, 20 + bob, 20, 25 + bob, 2, 0xe84a6a);
  }
  // spirit flames licking from the bottom
  for (const [x, h] of [[11, 3], [16, 4], [21, 3]] as [number, number][]) p.vline(x, 28 + bob, 28 + bob + h - (step > 3 ? 1 : 0), 0x4ad8ff);
  p.outline(OUTLINE);
  return p;
}

export function lanternSheet(): SheetSpec {
  const frames: Pix[] = [];
  for (let i = 0; i < 4; i++) frames.push(lanternFrame((i / 4) * Math.PI * 2, false, false));
  frames.push(lanternFrame(0, true, false));
  frames.push(lanternFrame(0, false, true));
  return {
    frameW: 32, frameH: 32, frames,
    anims: {
      move: { start: 0, count: 4, fps: 6, repeat: -1 },
      hurt: { start: 5, count: 1, fps: 1, repeat: 0 },
    },
  };
}

// ---------------------------------------------------------------- the boss

type OniPose = {
  step: number;
  sword: 'guard' | 'raised' | 'lunge' | 'planted' | 'down' | 'throw';
  mouth: boolean;
  hurt: boolean;
  enraged: boolean;
};

/**
 * Kagemaru, the Oni Shogun: a towering red oni in black samurai armour with
 * gold trim, two horns, a wild white mane, tusks, and an enormous katana.
 */
function oniFrame(b: OniPose): Pix {
  const S = 96;
  const p = new Pix(S, S);
  const skin = ramp(b.enraged ? 0x8a2ad8 : 0xd8402a, 0x2a0408, 0xffd8c0);
  const armour = ramp(0x2a2a3a, 0x050508, 0x8a8aa8);
  const gold = 0xf2c14e;
  const hair = 0xf0ecf0;
  const g = 95;
  const cx = 44;
  const lunge = b.sword === 'lunge' ? 6 : 0;
  const low = b.sword === 'planted' || b.sword === 'lunge' ? 6 : 0;
  const lf = Math.round(Math.sin(b.step) * 4);
  // legs: wide stance, armoured shin guards
  for (const [dx, shade] of [[-12 - lf - lunge, 1], [10 + lf + lunge, 2]] as [number, number][]) {
    p.thick(cx + dx, 66 + low, cx + dx + 1, 80, 10, armour[shade]);
    p.thick(cx + dx + 1, 80, cx + dx, g - 4, 9, skin[shade]);
    p.rect(cx + dx - 6, g - 4, 13, 4, 0x1a1420);
    p.vline(cx + dx - 3, 82, g - 6, gold);
  }
  // hakama skirt plates
  p.poly([cx - 22, 58 + low, cx + 22, 58 + low, cx + 26, 74 + low, cx - 26, 74 + low], armour[1]);
  for (let x = cx - 22; x <= cx + 22; x += 6) p.vline(x, 60 + low, 73 + low, armour[0]);
  p.hline(cx - 24, cx + 24, 73 + low, gold);
  // body: lacquered breastplate with gold lacing
  p.ellipse(cx, 44 + low, 22, 18, armour[2]);
  for (let y = 34; y < 58; y += 4) p.hline(cx - 18, cx + 18, y + low, armour[1]);
  for (let x = cx - 14; x <= cx + 14; x += 7) p.vline(x, 34 + low, 56 + low, gold);
  // a great crest on the chest
  p.ellipse(cx + 2, 44 + low, 5, 5, b.enraged ? 0x8a2ad8 : 0xc8303a);
  p.ring(cx + 2, 44 + low, 5, 5, gold);
  // sode: big square shoulder plates
  for (const sx of [cx - 24, cx + 22]) {
    p.rect(sx - 8, 28 + low, 16, 14, armour[1]);
    for (let y = 30; y < 42; y += 3) p.hline(sx - 8, sx + 7, y + low, armour[3]);
    p.hline(sx - 8, sx + 7, 28 + low, gold);
  }
  // the head
  const hy = 18 + low;
  // the wild white mane behind
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.65 + k * 0.1);
    p.thick(cx - 2, hy, cx - 2 + Math.cos(a) * 20, hy + Math.sin(a) * 6 + 10, 3, hair);
  }
  p.ellipse(cx + 2, hy, 13, 12, skin[2]);
  p.ellipse(cx + 6, hy - 4, 6, 4, skin[3]);
  // horns
  p.poly([cx - 8, hy - 8, cx - 3, hy - 10, cx - 12, hy - 24], 0xf0e8d0);
  p.poly([cx + 8, hy - 10, cx + 13, hy - 8, cx + 16, hy - 26], 0xf0e8d0);
  p.line(cx - 6, hy - 11, cx - 10, hy - 20, 0xb0a890);
  // brows and fierce eyes
  const eye = b.hurt ? 0xffffff : b.enraged ? 0xfff04a : 0xffd04a;
  p.thick(cx - 2, hy - 4, cx + 6, hy - 2, 2, skin[0]);
  p.thick(cx + 8, hy - 2, cx + 15, hy - 5, 2, skin[0]);
  p.rect(cx + 1, hy - 1, 4, 2, eye);
  p.rect(cx + 9, hy - 1, 4, 2, eye);
  p.set(cx + 3, hy - 1, 0x1a0404);
  p.set(cx + 11, hy - 1, 0x1a0404);
  // the mouth: snarl with tusks
  if (b.mouth) {
    p.ellipse(cx + 7, hy + 7, 6, 3.5, 0x2a0408);
    p.hline(cx + 2, cx + 12, hy + 4, 0xffffff);
  } else {
    p.hline(cx + 2, cx + 12, hy + 6, skin[0]);
  }
  p.poly([cx + 2, hy + 7, cx + 4, hy + 7, cx + 3, hy + 2], 0xf4f0e0);
  p.poly([cx + 10, hy + 7, cx + 12, hy + 7, cx + 11, hy + 2], 0xf4f0e0);
  // a white beard
  for (let x = cx; x <= cx + 13; x += 2) p.line(x, hy + 9, x - 1, hy + 15 + (x % 3), hair);
  // arms and the katana
  const steel = ramp(0xc8d0e0, 0x202830, 0xffffff);
  const hand = (x: number, y: number) => p.ellipse(x, y, 4, 4, skin[2]);
  const blade = (x0: number, y0: number, x1: number, y1: number) => {
    p.thick(x0, y0, x1, y1, 3, steel[2]);
    p.line(x0, y0 - 1, x1, y1 - 1, steel[3]);
    p.set(x1, y1, 0xffffff);
  };
  const ay = 34 + low;
  switch (b.sword) {
    case 'guard':
      // both hands on the hilt, blade held out and up in front: he blocks from the front
      p.thick(cx - 18, ay, cx + 14, 50 + low, 6, skin[1]);
      p.thick(cx + 20, ay, cx + 18, 50 + low, 6, skin[2]);
      hand(cx + 18, 50 + low);
      p.thick(cx + 12, 54 + low, cx + 20, 46 + low, 3, 0x3a1a2a);
      blade(cx + 21, 46 + low, cx + 42, 6 + low);
      p.rect(cx + 17, 45 + low, 7, 2, gold);
      break;
    case 'raised':
      // the wind-up: the blade swung up over his head, glinting
      p.thick(cx + 20, ay, cx + 10, 10 + low, 6, skin[2]);
      p.thick(cx - 18, ay, cx + 6, 12 + low, 6, skin[1]);
      hand(cx + 8, 10 + low);
      blade(cx + 6, 8 + low, cx - 30, -4 + low);
      p.rect(cx + 4, 6 + low, 2, 7, gold);
      break;
    case 'lunge':
      // the dash: blade swept low and forward
      p.thick(cx + 20, ay, cx + 34, 52 + low, 6, skin[2]);
      p.thick(cx - 18, ay, cx + 28, 50 + low, 6, skin[1]);
      hand(cx + 34, 52 + low);
      blade(cx + 36, 52 + low, cx + 51, 62 + low);
      for (let k = 0; k < 5; k++) p.set(cx - 30 - k * 4, 40 + k * 3, 0xffffff);
      break;
    case 'planted':
      // blade stuck in the ground after a dash: his opening
      p.thick(cx + 20, ay, cx + 30, 62, 6, skin[2]);
      p.thick(cx - 18, ay, cx + 26, 60, 6, skin[1]);
      hand(cx + 30, 62);
      blade(cx + 32, 64, cx + 38, g);
      p.rect(cx + 28, 62, 7, 2, gold);
      break;
    case 'throw':
      p.thick(cx + 20, ay, cx + 36, 22 + low, 6, skin[2]);
      hand(cx + 36, 22 + low);
      p.thick(cx - 18, ay, cx - 24, 54 + low, 6, skin[1]);
      blade(cx - 24, 56 + low, cx - 30, 80 + low);
      break;
    case 'down':
      p.thick(cx + 20, ay, cx + 22, 58 + low, 6, skin[2]);
      p.thick(cx - 18, ay, cx - 22, 58 + low, 6, skin[1]);
      hand(cx + 22, 60 + low);
      blade(cx + 22, 62 + low, cx + 44, 84 + low);
      break;
  }
  p.outline(OUTLINE);
  return p;
}

/**
 * Frames: 0-1 idle, 2-5 walk, 6 guard, 7 wind-up, 8 dash, 9 sword planted,
 * 10 throw, 11 roar, 12 hurt, 13-16 enraged walk. The generic boss names
 * (slam, throw, rage) map onto these too.
 */
export function oniSheet(): SheetSpec {
  const frames: Pix[] = [];
  const base = { mouth: false, hurt: false, enraged: false };
  frames.push(oniFrame({ ...base, step: 0, sword: 'guard' }));
  frames.push(oniFrame({ ...base, step: 0.5, sword: 'guard' }));
  for (let i = 0; i < 4; i++) frames.push(oniFrame({ ...base, step: (i / 4) * Math.PI * 2, sword: 'guard' }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'guard', mouth: true }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'raised', mouth: true }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'lunge', mouth: true }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'planted' }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'throw', mouth: true }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'raised', mouth: true, enraged: true }));
  frames.push(oniFrame({ ...base, step: 0, sword: 'down', hurt: true }));
  for (let i = 0; i < 4; i++) frames.push(oniFrame({ ...base, step: (i / 4) * Math.PI * 2, sword: 'guard', enraged: true }));
  return {
    frameW: 96, frameH: 96, frames,
    anims: {
      idle: { start: 0, count: 2, fps: 3, repeat: -1 },
      move: { start: 0, count: 2, fps: 3, repeat: -1 },
      walk: { start: 2, count: 4, fps: 7, repeat: -1 },
      guard: { start: 6, count: 1, fps: 1, repeat: 0 },
      windup: { start: 7, count: 1, fps: 1, repeat: 0 },
      dash: { start: 8, count: 1, fps: 1, repeat: 0 },
      planted: { start: 9, count: 1, fps: 1, repeat: 0 },
      slam: { start: 7, count: 3, fps: 6, repeat: 0 },
      throw: { start: 10, count: 1, fps: 1, repeat: 0 },
      roar: { start: 11, count: 1, fps: 1, repeat: 0 },
      hurt: { start: 12, count: 1, fps: 1, repeat: 0 },
      rage: { start: 13, count: 4, fps: 10, repeat: -1 },
    },
  };
}
