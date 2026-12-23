/**
 * Art for Level 4, The Sunken Isle: warm coral stone and palm trees under a
 * storm, wrecked galleons on the horizon, a glowing reef below, barracuda,
 * jellyfish and Captain Dredge, three hundred years drowned.
 *
 * Tile indices match TILE_IDS in world.ts, so levels use the same characters:
 *   #  sandy coral stone       I  wet slick rock (unused so far)
 *   D  ship's timber and dark reef rock      =  driftwood planks
 *   ^  sea urchins
 */
import { Pix, ramp, rng, mix, type Color } from './pix';
import { T, TILE_COUNT, TILE_IDS, bricks } from './world';
import type { SheetSpec } from './enemies';

const OUTLINE = 0x0a1018;
const CORAL = ramp(0xb08a6a, 0x2a1a30, 0xfff0d0);
const TIMBER = ramp(0x6a4a3a, 0x0c0a18, 0xd8b088);
const SAND = [0xb89050, 0xe0bc78, 0xf8e0a8] as const;
const WEED = [0x1a5a4a, 0x2f8a5a, 0x7ad88a] as const;
const GOLD = ramp(0xf0b830, 0x5a2a08, 0xfffce0);

function sandTop(p: Pix, seed: number): void {
  const R = rng(seed);
  for (let x = 0; x < T; x++) {
    const h = 3 + Math.round(R() * 1.6);
    for (let y = 0; y < h; y++) p.set(x, y, y === 0 ? SAND[2] : y === h - 1 ? SAND[0] : SAND[1]);
  }
  // a shell and a few grains
  p.set(5, 1, 0xffffff);
  p.set(6, 1, 0xffb0a0);
  p.set(11, 2, SAND[0]);
}

/** Ship's planks: long boards, nails and a bit of weed. */
function boards(t: Pix, seed: number, shift: number): void {
  const R = rng(seed);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const by = y % 8;
    let c = TIMBER[2];
    if (by === 7) c = TIMBER[0];
    else if (by === 0) c = TIMBER[3];
    else if (R() < 0.12) c = TIMBER[1];
    if ((x + shift + (y >= 8 ? 8 : 0)) % 16 === 0 && by !== 0) c = TIMBER[0];
    t.set(x, y, c);
  }
  for (const y of [3, 11]) t.set((2 + shift + (y > 8 ? 8 : 0)) % 16, y, 0xc8d0d8);
}

export function isleTileset(): Pix {
  const p = new Pix(T * TILE_COUNT, T);
  const tile = (i: number, fn: (t: Pix) => void) => {
    const t = new Pix(T, T);
    fn(t);
    p.blit(t, i * T, 0);
  };
  tile(TILE_IDS.stoneTop, (t) => { bricks(t, 0, 8, CORAL, 141); sandTop(t, 142); });
  tile(TILE_IDS.stone, (t) => { bricks(t, 0, 8, CORAL, 143); t.set(4, 11, 0xc87a68); });
  tile(TILE_IDS.stoneB, (t) => { bricks(t, 4, 12, CORAL, 144); t.set(9, 3, CORAL[1]); t.set(10, 4, CORAL[1]); });
  tile(TILE_IDS.iceTop, (t) => { t.rect(0, 0, T, T, 0x3a6a7a); t.hline(0, 15, 0, 0xd0f8ff); t.hline(0, 15, 1, 0x8ad0e0); });
  tile(TILE_IDS.ice, (t) => { t.rect(0, 0, T, T, 0x3a6a7a); t.line(3, 4, 7, 9, 0x5a8a9a); });
  tile(TILE_IDS.dungeonTop, (t) => {
    boards(t, 151, 0);
    for (let x = 0; x < T; x++) { t.set(x, 0, TIMBER[3]); t.set(x, 1, x % 6 === 2 ? WEED[2] : TIMBER[2]); if (x % 6 === 2) t.set(x, 2, WEED[1]); }
  });
  tile(TILE_IDS.dungeon, (t) => boards(t, 152, 4));
  tile(TILE_IDS.dungeonB, (t) => { boards(t, 154, 10); t.ellipse(8, 11, 1.5, 1.5, 0xc8c0b0); t.set(8, 11, 0x3a3030); });
  tile(TILE_IDS.dungeonUnder, (t) => { boards(t, 155, 2); for (let x = 1; x < T; x += 3) t.vline(x, 14 - (x % 2), T - 1, WEED[x % 3]); });
  tile(TILE_IDS.plank, (t) => {
    t.rect(0, 0, T, 5, TIMBER[2]);
    t.hline(0, 15, 0, TIMBER[3]);
    t.hline(0, 15, 4, TIMBER[0]);
    t.vline(7, 0, 4, TIMBER[0]);
    t.set(3, 2, 0xc8d0d8); t.set(12, 2, 0xc8d0d8);
    t.vline(10, 5, 7, WEED[1]); t.set(10, 8, WEED[2]);
  });
  // sea urchins: black spines, lit tips
  tile(TILE_IDS.spikes, (t) => {
    for (const cx of [4, 12]) {
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI + (k / 8) * Math.PI;
        const r = k % 2 ? 7 : 9;
        t.line(cx, 13, cx + Math.cos(a) * r * 0.55, 13 + Math.sin(a) * r, 0x3a1a4a);
        t.set(cx + Math.cos(a) * r * 0.55, 13 + Math.sin(a) * r, 0xff8ad0);
      }
      t.ellipse(cx, 14, 3, 2, 0x1a0a28);
      t.set(cx - 1, 13, 0x8a4aa8);
    }
  });
  tile(TILE_IDS.stoneUnder, (t) => { bricks(t, 0, 8, CORAL, 145); t.hline(0, 15, 15, CORAL[0]); for (const x of [3, 8, 13]) { t.set(x, 14, WEED[1]); t.set(x, 15, WEED[0]); } });
  tile(TILE_IDS.fake, (t) => { bricks(t, 0, 8, CORAL, 143); t.set(7, 7, CORAL[1]); });
  return p;
}

// ---------------------------------------------------------------- backgrounds

/** A tropical storm at last light: teal, bruised purple and one hot band of sun. */
export function stormSky(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const stops: [number, Color][] = [[0, 0x0e1638], [0.35, 0x2a3a6a], [0.5, 0x5a5a8a], [0.6, 0xe8866a], [0.66, 0xffc878], [0.72, 0x2a6a80], [1, 0x0c2c44]];
  const at = (t: number): Color => {
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return stops[stops.length - 1][1];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = (y / h) * 18;
    const d = (x + y) % 2 === 0 && f - Math.floor(f) > 0.6 ? 1 : 0;
    p.set(x, y, at(Math.min(1, (Math.floor(f) + d) / 18)));
  }
  // heavy cloud, stacked and lit from below
  const R = rng(404);
  for (let k = 0; k < 46; k++) {
    const cy = h * (0.02 + R() * 0.44);
    const cx = R() * w;
    const r = 22 + R() * 44;
    const dark = mix(0x141a3a, 0x3a3e68, cy / (h * 0.5));
    p.ellipse(cx, cy + 3, r, r * 0.26, mix(dark, 0xd88a7a, cy / h * 0.7));
    p.ellipse(cx, cy, r, r * 0.26, dark);
  }
  // far curtains of rain
  for (const [x0, ww] of [[90, 70], [430, 110]] as const) for (let x = x0; x < x0 + ww; x += 3) for (let y = Math.floor(h * 0.42); y < h * 0.82; y += 2) p.set(x - (y - h * 0.42) * 0.12, y, mix(p.get(x, y), 0x3a4a78, 0.45));
  return p;
}

/** Green volcanic islands across the water, one of them half under. */
export function islesLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(77);
  const isle = (cx: number, half: number, top: number, c: Color) => {
    for (let x = -half; x <= half; x++) {
      const t = Math.abs(x) / half;
      const y0 = h * 0.72 - top * Math.pow(1 - t, 1.3) - Math.sin(x * 0.19 + cx) * 3 * (1 - t);
      for (let y = Math.round(y0); y < h * 0.72; y++) p.set(((cx + x) % w + w) % w, y, x < 0 ? c : mix(c, 0x0a1430, 0.25));
      if (R() < 0.3) p.set(((cx + x) % w + w) % w, y0, mix(c, 0xffd09a, 0.4));
    }
  };
  isle(180, 170, 66, 0x2a5a6a);
  isle(500, 130, 90, 0x24506a);
  isle(790, 200, 52, 0x2e6272);
  // the sea, catching the last light
  for (let y = Math.round(h * 0.72); y < h; y++) for (let x = 0; x < w; x++) p.set(x, y, mix(0x3a8a9a, 0x123a5a, (y - h * 0.72) / (h * 0.28)));
  for (let k = 0; k < 420; k++) {
    const y = h * 0.73 + R() * h * 0.26;
    const x = R() * w;
    p.hline(x, x + 3 + R() * 9, y, R() < 0.35 ? 0xffc88a : 0x5ab0b8);
  }
  return p;
}

/** Drowned ships: masts at bad angles, torn sails, a lighthouse still lit. */
export function wrecksLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const hull = 0x1c2440;
  const sail = 0x4a5478;
  const base = Math.round(h * 0.8);
  const ship = (cx: number, lean: number, s: number) => {
    p.poly([cx - 60 * s, base - 22 * s, cx + 56 * s, base - 30 * s, cx + 42 * s, base + 14, cx - 44 * s, base + 14], hull);
    p.poly([cx + 30 * s, base - 28 * s, cx + 58 * s, base - 30 * s, cx + 58 * s, base - 46 * s, cx + 34 * s, base - 42 * s], hull);
    for (let k = 0; k < 4; k++) p.rect(cx - 34 * s + k * 18 * s, base - 12 * s, 4, 3, k === 1 ? 0x4affc8 : 0x0a1024);
    for (const [mx, mh] of [[-28, 78], [4, 98], [30, 66]] as const) {
      const x0 = cx + mx * s;
      const x1 = x0 + lean * mh * s;
      const y1 = base - 24 * s - mh * s;
      p.thick(x0, base - 20 * s, x1, y1, 3, hull);
      for (const f of [0.45, 0.8]) {
        const yx = x0 + (x1 - x0) * f;
        const yy = base - 20 * s + (y1 - base + 20 * s) * f;
        p.line(yx - 17 * s, yy, yx + 17 * s, yy - 3, hull);
        p.poly([yx - 15 * s, yy + 1, yx + 15 * s, yy - 2, yx + 11 * s, yy + 21 * s, yx + 2, yy + 13 * s, yx - 8 * s, yy + 23 * s], sail);
        p.poly([yx - 5 * s, yy + 4, yx + 2 * s, yy + 4, yx - 2, yy + 12 * s], -1);
      }
    }
  };
  ship(150, 0.16, 1);
  ship(560, -0.22, 1.1);
  ship(860, 0.1, 0.8);
  // the lighthouse on its rock
  p.poly([330, base + 14, 352, base - 26, 384, base - 24, 408, base + 14], hull);
  p.poly([358, base - 24, 380, base - 24, 376, base - 92, 362, base - 92], 0x8a90a8);
  for (let y = 0; y < 60; y += 24) p.rect(360, base - 84 + y, 18, 11, 0x8a3a4a);
  p.rect(361, base - 104, 16, 12, 0xffe08a);
  p.poly([357, base - 104, 381, base - 104, 369, base - 116], hull);
  // black water at their feet
  for (let x = 0; x < w; x++) for (let y = base + Math.round(Math.sin(x * 0.05) * 2); y < h; y++) p.set(x, y, y - base < 1 ? 0x5ab0b8 : 0x143a58);
  return p;
}

function palmInto(p: Pix, x: number, foot: number, th: number, lean: number, trunk: Color, leaf: Color, lit: Color): void {
  let px = x;
  let py = foot;
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    const nx = x + lean * t * t;
    const ny = foot - th * t;
    p.thick(px, py, nx, ny, t < 0.3 ? 4 : 3, trunk);
    if (k % 2) p.hline(nx - 1, nx + 1, ny, mix(trunk, 0x000000, 0.35));
    px = nx;
    py = ny;
  }
  const wind = -5;
  for (const [dx, dy] of [[-24, 5], [-19, -9], [-7, -15], [9, -14], [18, -6], [20, 7]] as const) {
    const ex = px + dx + wind;
    const ey = py + dy;
    const mx = px + dx * 0.5;
    const my = py + dy * 0.7 - 5;
    p.thick(px, py, mx, my, 2, leaf);
    p.thick(mx, my, ex, ey, 2, leaf);
    for (let f = 0.2; f <= 1; f += 0.14) {
      const qx = f < 0.5 ? px + (mx - px) * f * 2 : mx + (ex - mx) * (f - 0.5) * 2;
      const qy = f < 0.5 ? py + (my - py) * f * 2 : my + (ey - my) * (f - 0.5) * 2;
      p.line(qx, qy, qx + (dx > 0 ? 1 : -3), qy + 6 - f * 2, leaf);
      p.set(qx, qy - 1, lit);
    }
  }
  for (const [dx, dy] of [[-2, 2], [2, 3]] as const) p.ellipse(px + dx, py + dy, 2, 2, mix(trunk, 0x2a1408, 0.4));
}

export function palmsLayer(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(91);
  for (let x = 20; x < w; x += 58 + Math.floor(R() * 60)) palmInto(p, x, h, 58 + R() * 34, (R() - 0.65) * 30, 0x1c2438, 0x123a44, 0x2a6a6a);
  for (let x = 0; x < w; x++) p.vline(x, h - 8 + Math.round(Math.sin(x * 0.06) * 3 + Math.sin(x * 0.4)), h - 1, 0x10283a);
  return p;
}

/** The caves below: blue rock, coral fans and lights that are probably alive. */
export function reefWall(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(303);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = Math.sin(x * 0.049 + Math.sin(y * 0.05) * 2) + Math.sin(y * 0.07 + x * 0.0245);
    p.set(x, y, n > 0.9 ? 0x16405a : n > 0 ? 0x10304a : (x + y) % 2 && n > -0.3 ? 0x10304a : 0x0a2038);
  }
  // shafts of light from above
  for (const lx of [110, 330]) for (let y = 0; y < h * 0.8; y++) for (let x = -14; x < 14; x++) if ((x + y) % 2 === 0) { const q = lx + x - y * 0.3; p.paint(q, y, mix(p.get(q, y), 0x7af0e8, 0.22 * (1 - y / (h * 0.8)))); }
  const fan = (cx: number, cy: number, r: number, c: Color) => {
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (1.12 + k * 0.095);
      p.line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, c);
      p.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.6, 1.6, mix(c, 0xffffff, 0.25));
    }
  };
  for (let k = 0; k < 15; k++) fan(20 + R() * (w - 40), 60 + R() * (h - 70), 10 + R() * 16, [0x8a3a6a, 0x2a7a7a, 0x9a5a3a, 0x4a4a9a][k % 4]);
  for (let k = 0; k < 90; k++) p.set(R() * w, R() * h, [0x4affe0, 0x8ad0ff, 0xff8ad0][k % 3]);
  return p;
}

// ---------------------------------------------------------------- props

/** A golden nutmeg: the spice, its red mace, and a proper shine (4 frames). */
export function nutmegFrames(): Pix[] {
  return [0, 1, 2, 3].map((i) => {
    const p = new Pix(16, 18);
    p.ellipse(8, 10, 5, 6, GOLD[2]);
    p.ellipse(9, 12, 3.5, 4, GOLD[1]);
    p.ellipse(6, 8, 2, 2.5, GOLD[3]);
    for (const [x0, x1] of [[4, 3], [8, 9], [12, 12]] as const) { p.line(x0, 4, x1, 15, 0xd83a2a); p.set(x0, 5, 0xff8a6a); }
    p.line(8, 3, 9, 1, 0x3a5a2a);
    p.set(11, 1, WEED[2]); p.set(10, 1, WEED[1]);
    const s = [[4, 6], [7, 4], [11, 7], [12, 12]][i];
    p.set(s[0], s[1], 0xffffff);
    p.outline(OUTLINE);
    return p;
  });
}

export function palmFrame(): Pix {
  const p = new Pix(80, 96);
  palmInto(p, 44, 95, 72, -10, 0x8a5a3a, 0x2f8a4a, 0x9ae86a);
  p.outline(OUTLINE);
  return p;
}

/** A raft of barrels and boards. */
export function raftFrame(w: number): Pix {
  const p = new Pix(w * T, 14);
  for (let x = 1; x < w * T - 10; x += 12) { p.ellipse(x + 5, 9, 5, 3.5, TIMBER[1]); p.vline(x + 3, 6, 12, 0x8a90a0); p.vline(x + 8, 6, 12, 0x8a90a0); }
  p.rect(0, 0, w * T, 6, TIMBER[2]);
  p.hline(0, w * T - 1, 0, TIMBER[3]);
  p.hline(0, w * T - 1, 5, TIMBER[0]);
  for (let x = 7; x < w * T; x += 14) { p.vline(x, 0, 5, TIMBER[0]); p.set(x - 3, 2, 0xe8d8a8); }
  p.outline(OUTLINE);
  return p;
}

export function cannonballFrame(): Pix {
  const p = new Pix(20, 20);
  const s = ramp(0x3a4454, 0x04060c, 0xd0fff0);
  p.ellipse(10, 10, 8, 8, s[2]);
  p.ellipse(12, 12, 5.5, 5.5, s[1]);
  p.ellipse(6, 6, 2, 2, s[3]);
  // haunted, naturally
  p.set(9, 10, 0x4affc8); p.set(13, 10, 0x4affc8); p.hline(9, 13, 13, 0x4affc8);
  p.outline(OUTLINE);
  return p;
}

export function anchorFrame(): Pix {
  const p = new Pix(18, 28);
  drawAnchor(p, 9, 3, 0, 1, 20);
  p.outline(OUTLINE);
  return p;
}

export function rainFrame(): Pix {
  const p = new Pix(4, 12);
  p.line(3, 0, 0, 11, 0xa8d8f0);
  return p;
}

/** A barrel of rum: half empty, or half full, depending on who you ask. */
export function rumFrame(): Pix {
  const p = new Pix(24, 28);
  p.ellipse(12, 14, 10, 12, TIMBER[2]);
  for (const x of [6, 12, 18]) p.vline(x, 3, 25, TIMBER[1]);
  p.vline(8, 5, 23, TIMBER[3]);
  for (const y of [6, 21]) { p.hline(3, 21, y, 0x8a90a0); p.hline(3, 21, y + 1, 0x4a5060); }
  // XXX, so you know it's good
  for (const x of [6, 11, 16]) { p.line(x, 12, x + 3, 15, 0xfff0d0); p.line(x + 3, 12, x, 15, 0xfff0d0); }
  p.outline(OUTLINE);
  return p;
}

/** The rum shop for the closing film. */
export function rumShopFrame(): Pix {
  const p = new Pix(150, 104);
  p.rect(14, 38, 122, 66, 0x2a8a8a);
  for (let x = 14; x < 136; x += 8) p.vline(x, 38, 103, 0x1f6e74);
  p.poly([4, 40, 146, 40, 128, 16, 22, 16], 0xc84a3a);
  for (let x = 12; x < 142; x += 8) p.line(x, 39, 24 + (x - 12) * 0.79, 17, 0x8a2a2a);
  p.hline(4, 146, 40, 0xff9a7a);
  // the open counter, lit inside
  p.rect(26, 52, 64, 30, 0xffc860);
  p.rect(26, 52, 64, 5, 0x8a4a1a);
  for (let k = 0; k < 9; k++) { p.rect(30 + k * 6, 60, 3, 8, [0x8a2a1a, 0x2a7a3a, 0xf0e0b0][k % 3]); p.set(31 + k * 6, 58, 0x3a2010); }
  p.hline(26, 89, 69, 0x8a4a1a);
  p.rect(22, 82, 72, 5, TIMBER[3]);
  p.rect(104, 56, 22, 48, 0x5a2a1a);
  p.rect(107, 60, 16, 20, 0xffc860);
  // the sign
  p.rect(48, 4, 54, 17, 0xf4e4b8);
  const L: Record<string, string[]> = { R: ['110', '101', '110', '101', '101'], U: ['101', '101', '101', '101', '111'], M: ['101', '111', '111', '101', '101'] };
  [...'RUM'].forEach((ch, i) => L[ch].forEach((row, y) => [...row].forEach((b, x) => b === '1' && p.rect(56 + i * 14 + x * 3, 6 + y * 2.6, 3, 3, 0xa82a2a))));
  p.outline(OUTLINE);
  return p;
}

/** Dredge's ghost ship, for the films (and behind his harbour). */
export function ghostShipFrame(): Pix {
  const p = new Pix(220, 170);
  const wood = ramp(0x2a4a58, 0x040a14, 0x9affe0);
  const glow = 0x4affc8;
  p.poly([14, 112, 196, 112, 176, 158, 44, 158], wood[1]);
  p.poly([150, 112, 206, 112, 212, 82, 156, 88], wood[1]);
  p.poly([14, 112, 0, 98, 34, 112], wood[2]);
  for (const y of [120, 130, 140, 150]) p.hline(24 + (y - 112) * 0.6, 192 - (y - 112) * 0.4, y, wood[0]);
  p.hline(14, 196, 112, wood[3]);
  p.hline(156, 212, 86, wood[3]);
  for (let k = 0; k < 6; k++) { p.rect(48 + k * 20, 124, 8, 6, 0x040a14); p.rect(50 + k * 20, 126, 9, 3, k % 2 ? 0x5a6a78 : glow); }
  for (let k = 0; k < 3; k++) p.rect(164 + k * 14, 94, 7, 8, glow);
  for (const [x, top] of [[56, 34], [106, 8], [152, 40]] as const) {
    p.thick(x, 112, x, top, 4, wood[0]);
    for (const [f, half] of [[0.12, 20], [0.5, 27]] as const) {
      const y = top + (112 - top) * f;
      p.hline(x - half, x + half, y, wood[3]);
      const drop = (112 - top) * 0.3;
      p.poly([x - half + 2, y + 1, x + half - 2, y + 1, x + half + 5, y + drop, x + half * 0.4, y + drop - 6, x, y + drop + 3, x - half * 0.5, y + drop - 5, x - half + 6, y + drop], 0x7ab8b0);
      p.poly([x - half + 6, y + 2, x - 4, y + 2, x - 6, y + drop * 0.6, x - half + 10, y + drop * 0.7], 0xa8e0d0);
      p.ellipse(x + half * 0.5, y + drop * 0.5, 3, 4, -1);
    }
    p.line(x, top, x + 40, 112, wood[1]);
  }
  // the flag
  p.poly([106, 8, 134, 4, 128, 13, 134, 20, 106, 20], 0x0a0a14);
  p.ellipse(117, 11, 3, 3, 0xe8fff0);
  p.line(112, 17, 122, 15, 0xe8fff0);
  p.outline(0x02060c);
  return p;
}

// ---------------------------------------------------------------- sea life

function fishFrame(step: number, open: boolean, hurt: boolean): Pix {
  const p = new Pix(44, 20);
  const s = ramp(hurt ? 0xffa0a0 : 0x7a9ab0, 0x0a1a30, 0xf0ffff);
  const wag = Math.round(Math.sin(step) * 3);
  p.poly([9, 10, 1, 3 + wag, 4, 10 + wag, 1, 17 + wag], s[1]);
  p.ellipse(21, 10, 14, 4.5, s[2]);
  p.ellipse(21, 12, 12, 2.5, s[3]);
  p.hline(9, 31, 7, s[1]);
  for (let x = 12; x < 28; x += 4) p.line(x, 6, x + 1, 9, s[0]);
  p.poly([17, 6, 25, 6, 18, 1], s[1]);
  p.poly([18, 14, 23, 14, 17, 18], s[1]);
  // the long jaw, and far too many teeth
  if (open) {
    p.poly([31, 9, 42, 5, 33, 6], s[2]);
    p.poly([31, 11, 42, 15, 33, 14], s[2]);
    p.poly([32, 8, 38, 10, 32, 13], 0x8a1a2a);
    for (const x of [35, 38, 41]) { p.vline(x, 7, 8, 0xffffff); p.vline(x, 12, 13, 0xffffff); }
  } else {
    p.poly([31, 7, 42, 10, 31, 13], s[2]);
    p.hline(33, 41, 10, s[0]);
    for (const x of [34, 37, 40]) p.set(x, 11, 0xffffff);
  }
  p.ellipse(29, 8, 1.6, 1.6, 0xfff080);
  p.set(30, 8, 0x100808);
  p.outline(OUTLINE);
  return p;
}

export function fishSheet(): SheetSpec {
  const frames = [0, 1, 2, 3].map((i) => fishFrame((i / 4) * Math.PI * 2, false, false));
  frames.push(fishFrame(0, true, false), fishFrame(1.5, true, false), fishFrame(0, true, true));
  return {
    frameW: 44, frameH: 20, frames,
    anims: { move: { start: 0, count: 4, fps: 8, repeat: -1 }, dart: { start: 4, count: 2, fps: 14, repeat: -1 }, hurt: { start: 6, count: 1, fps: 1, repeat: 0 } },
  };
}

function jellyFrame(step: number, hurt: boolean): Pix {
  const p = new Pix(32, 40);
  const c = ramp(hurt ? 0xffffff : 0xd86ae8, 0x2a1050, 0xffe8ff);
  const sq = Math.sin(step);
  const rx = 11 + sq * 1.6;
  const ry = 9 - sq * 1.5;
  for (const [i, x] of [-8, -4, 0, 4, 8].entries()) {
    let px = 16 + x;
    for (let y = 13; y < 37 - (i % 2) * 5; y++) {
      const nx = 16 + x + Math.sin(y * 0.38 + step + i) * (y - 12) * 0.12;
      p.line(px, y - 1, nx, y, y % 5 === 0 ? 0xfff0a0 : c[i % 2 ? 1 : 2]);
      px = nx;
    }
  }
  p.ellipse(16, 11, rx, ry, c[2]);
  p.rect(0, 14, 32, 6, -1);
  for (let x = -Math.floor(rx); x <= rx; x += 4) p.rect(16 + x, 13, 3, 3, c[1]);
  for (const [i, x] of [-8, -4, 0, 4, 8].entries()) p.vline(16 + x, 16, 20, c[i % 2 ? 1 : 2]);
  p.ellipse(16, 10, rx * 0.55, ry * 0.5, c[3]);
  p.ellipse(11, 7, 2, 1.5, 0xffffff);
  p.outline(0x2a1050);
  return p;
}

export function jellySheet(): SheetSpec {
  const frames = [0, 1, 2, 3].map((i) => jellyFrame((i / 4) * Math.PI * 2, false));
  frames.push(jellyFrame(0, true));
  return { frameW: 32, frameH: 40, frames, anims: { move: { start: 0, count: 4, fps: 5, repeat: -1 }, hurt: { start: 4, count: 1, fps: 1, repeat: 0 } } };
}

// ---------------------------------------------------------------- the boss

/** An anchor hanging from (x, y) along direction (dx, dy). */
function drawAnchor(p: Pix, x: number, y: number, dx: number, dy: number, len: number): void {
  const s = ramp(0x5a6878, 0x080c14, 0xd8f0f8);
  const at = (a: number, b: number): [number, number] => [x + dx * a - dy * b, y + dy * a + dx * b];
  p.thick(...at(0, 0), ...at(len, 0), 3, s[2]);
  p.line(...at(1, -1), ...at(len, -1), s[3]);
  p.thick(...at(3, -5), ...at(3, 5), 2, s[2]);
  for (const d of [-1, 1]) {
    p.thick(...at(len, 0), ...at(len - 3, d * 6), 3, s[2]);
    p.thick(...at(len - 3, d * 6), ...at(len - 8, d * 8), 2, s[2]);
    p.set(...at(len - 9, d * 8), 0xffffff);
  }
  const [rx, ry] = at(-2, 0);
  p.ring(rx, ry, 2.5, 2.5, s[3]);
}

interface Pose { step: number; arm: 'shoulder' | 'raised' | 'slam' | 'fire' | 'limp'; mouth?: boolean; hurt?: boolean; rage?: boolean; low?: number }

/** Captain Dredge: a barnacled giant in a rotten blue coat, a beard of squid arms, and his own ship's anchor. */
function dredgeFrame(b: Pose): Pix {
  const p = new Pix(96, 96);
  const g = 95;
  const cx = 44;
  const low = b.low ?? 0;
  const glow = b.rage ? 0xff6a4a : 0x4affc8;
  const coat = ramp(b.rage ? 0x5a2a4a : 0x2a4a7a, 0x060a18, 0xa8d8f0);
  const skin = ramp(b.hurt ? 0xd0fff0 : 0x6ab0a0, 0x0a2a3a, 0xe8fff0);
  const lf = Math.round(Math.sin(b.step) * 5);
  // sea boots; one leg is a peg, of course
  p.thick(cx - 10 - lf, 72 + low, cx - 11 - lf, g - 5, 9, 0x3a2a28);
  p.rect(cx - 17 - lf, g - 6, 15, 6, 0x241a1c);
  p.hline(cx - 16 - lf, cx - 6 - lf, 78 + low / 2, 0x8a6a4a);
  p.thick(cx + 12 + lf, 72 + low, cx + 12 + lf, 80, 8, coat[1]);
  p.thick(cx + 12 + lf, 80, cx + 12 + lf, g - 1, 3, TIMBER[3]);
  // the coat: long tails, torn at the hem
  p.poly([cx - 21, 34 + low, cx + 20, 34 + low, cx + 27, 78 + low, cx - 28, 78 + low], coat[2]);
  p.poly([cx + 6, 36 + low, cx + 20, 34 + low, cx + 27, 78 + low, cx + 10, 78 + low], coat[1]);
  for (let x = cx - 28; x < cx + 26; x += 9) p.poly([x, 77 + low, x + 9, 77 + low, x + 4 + (x % 3), 86 + low], x > cx + 6 ? coat[1] : coat[2]);
  p.line(cx - 21, 35 + low, cx - 27, 77 + low, coat[3]);
  // waistcoat, belt, buttons
  p.poly([cx - 5, 36 + low, cx + 9, 36 + low, cx + 12, 66 + low, cx - 7, 66 + low], 0xb8a078);
  for (let y = 42; y < 64; y += 6) p.rect(cx + 1, y + low, 2, 2, GOLD[2]);
  p.rect(cx - 23, 62 + low, 47, 5, 0x3a2418);
  p.rect(cx - 2, 61 + low, 9, 7, GOLD[2]);
  p.rect(cx, 63 + low, 5, 3, 0x3a2418);
  // the chains he drowned in
  for (let k = 0; k < 13; k++) p.ellipse(cx - 18 + k * 3, 40 + low + k * 1.7, 1.6, 1.2, k % 2 ? 0xa8b8c8 : 0x5a6878);
  // epaulettes and barnacles
  for (const x of [cx - 21, cx + 19]) { p.ellipse(x, 35 + low, 7, 4, GOLD[2]); p.hline(x - 5, x + 5, 34 + low, GOLD[3]); for (let k = -5; k <= 5; k += 2) p.vline(x + k, 38 + low, 41 + low, GOLD[1]); }
  for (const [x, y] of [[-17, 56], [-19, 70], [18, 58], [21, 72], [-12, 73]] as const) { p.ellipse(cx + x, y + low, 2, 2, 0xd0c8b8); p.set(cx + x, y + low, 0x3a3040); }
  // the head
  const hy = 21 + low;
  p.ellipse(cx + 3, hy, 11, 11, skin[2]);
  p.ellipse(cx + 7, hy - 2, 6, 5, skin[3]);
  p.ellipse(cx + 12, hy + 2, 3, 2.5, skin[2]);
  // the eyes: one good, one patched
  p.rect(cx + 7, hy - 3, 5, 3, b.hurt ? 0xffffff : glow);
  p.set(cx + 10, hy - 2, 0xffffff);
  p.ellipse(cx, hy - 2, 3, 2.5, 0x0a0a14);
  p.line(cx - 8, hy - 8, cx + 4, hy - 1, 0x0a0a14);
  if (b.mouth) { p.ellipse(cx + 6, hy + 7, 5, 3.5, 0x08101a); p.hline(cx + 3, cx + 9, hy + 5, 0xf0f0d0); p.set(cx + 6, hy + 5, GOLD[2]); }
  // the beard of arms
  for (let k = 0; k < 7; k++) {
    let x = cx - 6 + k * 3;
    let y = hy + (b.mouth ? 11 : 8);
    for (let s = 0; s < 14 - Math.abs(k - 3); s++) {
      const nx = x + Math.sin(s * 0.55 + b.step + k) * 0.9;
      p.rect(nx, y, s < 8 ? 3 : 2, 2, s % 3 === 0 ? skin[3] : k % 2 ? skin[1] : skin[2]);
      x = nx;
      y += 1.4;
    }
  }
  // the tricorn, with a skull and a limp feather
  p.poly([cx - 19, hy - 8, cx + 23, hy - 10, cx + 14, hy - 17, cx + 3, hy - 21, cx - 9, hy - 17], 0x1a1a2c);
  p.line(cx - 19, hy - 8, cx + 23, hy - 10, GOLD[2]);
  p.ellipse(cx + 6, hy - 14, 3, 2.5, 0xe8f0e0);
  p.set(cx + 5, hy - 14, 0x0a0a14); p.set(cx + 7, hy - 14, 0x0a0a14);
  p.thick(cx - 8, hy - 16, cx - 19, hy - 19 + Math.round(Math.sin(b.step)), 2, b.rage ? 0xff8a5a : 0xc84a5a);
  // arms, hook and anchor
  const sleeve = (x0: number, y0: number, x1: number, y1: number, c: Color) => { p.thick(x0, y0, x1, y1, 8, c); p.ellipse(x1, y1, 4.5, 4.5, GOLD[1]); };
  const hook = (x: number, y: number) => { p.thick(x, y, x + 3, y + 4, 2, 0xd8e8f0); p.ring(x + 5, y + 7, 3, 3, 0xd8e8f0); };
  switch (b.arm) {
    case 'shoulder':
      sleeve(cx - 20, 40 + low, cx - 24, 58 + low, coat[1]);
      hook(cx - 26, 60 + low);
      drawAnchor(p, cx + 32, 50 + low, -0.34, -0.94, 34);
      sleeve(cx + 20, 40 + low, cx + 31, 52 + low, coat[2]);
      p.ellipse(cx + 33, 53 + low, 4, 4, skin[2]);
      break;
    case 'raised':
      sleeve(cx - 20, 40 + low, cx - 28, 26 + low, coat[1]);
      drawAnchor(p, cx + 14, 16 + low, -0.9, -0.42, 30);
      sleeve(cx + 20, 40 + low, cx + 16, 20 + low, coat[2]);
      p.ellipse(cx + 15, 17 + low, 4, 4, skin[2]);
      break;
    case 'slam':
      sleeve(cx - 18, 42 + low, cx + 18, 60 + low, coat[1]);
      drawAnchor(p, cx + 28, 64, 0.35, 0.94, 30);
      sleeve(cx + 20, 42 + low, cx + 28, 60, coat[2]);
      p.ellipse(cx + 28, 63, 4, 4, skin[2]);
      break;
    case 'fire':
      sleeve(cx - 20, 40 + low, cx - 26, 56 + low, coat[1]);
      sleeve(cx + 20, 40 + low, cx + 32, 40 + low, coat[2]);
      // a deck gun, carried like a pistol
      p.rect(cx + 28, 34 + low, 20, 9, 0x4a5464);
      p.hline(cx + 28, cx + 47, 34 + low, 0xa8b8c8);
      p.rect(cx + 45, 32 + low, 5, 13, 0x5a6878);
      p.rect(cx + 48, 35 + low, 3, 7, glow);
      break;
    case 'limp':
      sleeve(cx - 20, 42 + low, cx - 27, 66 + low, coat[1]);
      hook(cx - 29, 68 + low);
      sleeve(cx + 20, 42 + low, cx + 27, 66 + low, coat[2]);
      drawAnchor(p, cx + 30, 72 + low, 0.6, 0.5, 14);
      break;
  }
  p.outline(OUTLINE);
  return p;
}

/** Under water: stretched out, coat streaming, one arm reaching. */
function dredgeSwim(step: number, lunge: boolean, rage: boolean): Pix {
  const p = new Pix(96, 96);
  const glow = rage ? 0xff6a4a : 0x4affc8;
  const coat = ramp(rage ? 0x5a2a4a : 0x2a4a7a, 0x060a18, 0xa8d8f0);
  const skin = ramp(0x6ab0a0, 0x0a2a3a, 0xe8fff0);
  const y = 58;
  const w = Math.sin(step) * 4;
  p.thick(30, y + 6, 10, y + 6 + w, 8, 0x3a2a28);
  p.thick(30, y + 12, 8, y + 16 - w, 3, TIMBER[3]);
  p.poly([62, y - 13, 66, y + 15, 34, y + 20, 14, y + 24 + w, 20, y + 12, 4, y + 8 - w, 18, y, 6, y - 8 + w, 34, y - 13], coat[2]);
  p.poly([64, y + 4, 66, y + 15, 34, y + 20, 14, y + 24 + w, 26, y + 10], coat[1]);
  p.line(62, y - 13, 34, y - 13, coat[3]);
  p.ellipse(60, y - 11, 6, 4, GOLD[2]);
  for (let k = 0; k < 9; k++) p.ellipse(38 + k * 3, y - 8 + k * 2.2, 1.6, 1.2, k % 2 ? 0xa8b8c8 : 0x5a6878);
  p.ellipse(72, y - 4, 10, 10, skin[2]);
  p.ellipse(76, y - 6, 5, 4, skin[3]);
  p.rect(75, y - 7, 5, 3, glow);
  p.set(78, y - 6, 0xffffff);
  p.ellipse(68, y - 6, 2.5, 2.5, 0x0a0a14);
  if (lunge) { p.ellipse(78, y + 2, 4, 3, 0x08101a); p.hline(75, 80, y, 0xf0f0d0); }
  for (let k = 0; k < 6; k++) for (let s = 0; s < 15; s++) p.rect(72 - s * 1.7 + k, y + 5 + k * 1.2 + Math.sin(s * 0.6 + step + k) * 1.6, 2, 2, s % 3 ? skin[k % 2 ? 1 : 2] : skin[3]);
  p.poly([56, y - 11, 80, y - 14, 74, y - 20, 62, y - 21], 0x1a1a2c);
  p.line(56, y - 11, 80, y - 14, GOLD[2]);
  p.thick(60, y + 2, lunge ? 84 : 74, y + (lunge ? 7 : 14), 7, coat[2]);
  p.thick(lunge ? 86 : 76, y + (lunge ? 7 : 15), lunge ? 90 : 80, y + (lunge ? 7 : 18), 2, 0xd8e8f0);
  p.ring(lunge ? 91 : 80, y + (lunge ? 9 : 20), 3, 3, 0xd8e8f0);
  p.outline(OUTLINE);
  return p;
}

/** 0-1 idle, 2-5 walk, 6 windup, 7 slam (stuck), 8 fire, 9 roar, 10 hurt, 11-14 rage walk, 15-16 swim, 17-18 lunge. */
export function captainSheet(): SheetSpec {
  const TAU = Math.PI * 2;
  const frames: Pix[] = [dredgeFrame({ step: 0, arm: 'shoulder' }), dredgeFrame({ step: 0.45, arm: 'shoulder' })];
  for (let i = 0; i < 4; i++) frames.push(dredgeFrame({ step: (i / 4) * TAU, arm: 'shoulder' }));
  frames.push(dredgeFrame({ step: 0, arm: 'raised', mouth: true }));
  frames.push(dredgeFrame({ step: 0.6, arm: 'slam', low: 5 }));
  frames.push(dredgeFrame({ step: 0, arm: 'fire', mouth: true }));
  frames.push(dredgeFrame({ step: 0.6, arm: 'raised', mouth: true }));
  frames.push(dredgeFrame({ step: 0.3, arm: 'limp', mouth: true, hurt: true, low: 7 }));
  for (let i = 0; i < 4; i++) frames.push(dredgeFrame({ step: (i / 4) * TAU, arm: 'shoulder', rage: true, mouth: true }));
  frames.push(dredgeSwim(0, false, false), dredgeSwim(2.4, false, false), dredgeSwim(0, true, false), dredgeSwim(2.4, true, false));
  return {
    frameW: 96, frameH: 96, frames,
    anims: {
      idle: { start: 0, count: 2, fps: 2, repeat: -1 },
      move: { start: 0, count: 2, fps: 2, repeat: -1 },
      walk: { start: 2, count: 4, fps: 6, repeat: -1 },
      windup: { start: 6, count: 1, fps: 1, repeat: 0 },
      slam: { start: 7, count: 1, fps: 1, repeat: 0 },
      throw: { start: 8, count: 1, fps: 1, repeat: 0 },
      roar: { start: 9, count: 1, fps: 1, repeat: 0 },
      hurt: { start: 10, count: 1, fps: 1, repeat: 0 },
      rage: { start: 11, count: 4, fps: 8, repeat: -1 },
      swim: { start: 15, count: 2, fps: 4, repeat: -1 },
      lunge: { start: 17, count: 2, fps: 10, repeat: -1 },
    },
  };
}
