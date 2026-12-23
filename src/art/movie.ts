/**
 * Sets for the films: Brooklyn's kitchen, the pot that travels with them, and
 * the map of the five worlds.
 */
import { Pix, CLEAR, rng, mix, type Color } from './pix';

const INK = 0x160c18;

/** The hole in the kitchen wall where the window is: the sky goes behind it. */
export const WINDOW = { x: 262, y: 44, w: 116, h: 84 } as const;

/** Brooklyn's kitchen, as wide as the screen. The window is a real hole. */
export function kitchenRoom(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(711);
  const counter = h - 62;
  // walls: warm plaster above, white tiles behind the worktop
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (y < counter - 46) p.set(x, y, mix(0xe8b070, 0xc88450, y / (counter - 46) + (R() - 0.5) * 0.05));
    else if (y < counter) p.set(x, y, x % 16 === 0 || (y - counter + 46) % 12 === 0 ? 0xc8b8a0 : mix(0xf8ecd8, 0xe8d4b8, R() * 0.5));
    else p.set(x, y, mix(0x8a4a30, 0x6a3424, (y - counter) / 62));
  }
  // cupboard doors under a thick worktop
  for (let x = 6; x < w; x += 58) {
    p.rect(x, counter + 12, 52, 44, 0x3a6a78);
    p.rect(x + 3, counter + 15, 46, 38, 0x4a8290);
    p.hline(x + 3, x + 48, counter + 15, 0x7ab8c0);
    p.rect(x + 24, counter + 30, 4, 8, 0xf0c860);
  }
  p.rect(0, counter - 2, w, 10, 0xb87848);
  p.hline(0, w - 1, counter - 2, 0xf0c088);
  p.hline(0, w - 1, counter + 7, 0x5a2c1c);
  // the window and its frame
  const W = WINDOW;
  p.rect(W.x - 6, W.y - 6, W.w + 12, W.h + 12, 0xfff4e0);
  p.rect(W.x - 10, W.y + W.h + 4, W.w + 20, 5, 0xfff4e0);
  p.hline(W.x - 10, W.x + W.w + 9, W.y + W.h + 9, 0xa87048);
  for (let y = W.y; y < W.y + W.h; y++) for (let x = W.x; x < W.x + W.w; x++) p.px[y * p.w + x] = CLEAR;
  p.rect(W.x + W.w / 2 - 2, W.y, 4, W.h, 0xfff4e0);
  p.rect(W.x, W.y + 38, W.w, 3, 0xfff4e0);
  // herbs on the sill
  for (const dx of [6, 92]) {
    p.rect(W.x + dx, W.y + W.h - 9, 14, 12, 0xc85a30);
    for (let i = 0; i < 16; i++) p.ellipse(W.x + dx + 1 + R() * 12, W.y + W.h - 12 - R() * 10, 2, 2, i % 3 ? 0x3a8a3a : 0x6ac050);
  }
  // a rail of pans, a shelf of jars
  p.hline(96, 236, 52, 0x4a3a40); p.hline(96, 236, 53, 0x8a7a80);
  for (const [x, r, c] of [[116, 13, 0x4a4a58], [150, 10, 0xc87a3a], [180, 12, 0x5a5a68], [212, 9, 0xc87a3a]] as const) {
    p.vline(x, 54, 66, 0x2a2028);
    p.ellipse(x, 66 + r, r, r, INK);
    p.ellipse(x, 66 + r, r - 1, r - 1, c);
    p.ellipse(x - 2, 64 + r, r * 0.6, r * 0.6, mix(c, 0xffffff, 0.25));
  }
  p.rect(414, 82, 150, 5, 0x7a4428); p.hline(414, 563, 82, 0xc08850);
  for (const [i, c] of ([0xd84a30, 0xf0b030, 0x5aa040, 0xe8d8b0, 0x8a4ab0, 0xe87a30, 0x4a90c0] as Color[]).entries()) {
    const x = 421 + i * 20;
    p.rect(x, 64, 13, 18, INK); p.rect(x + 1, 67, 11, 14, c); p.rect(x + 1, 65, 11, 3, 0xf4f0e0); p.vline(x + 3, 68, 79, mix(c, 0xffffff, 0.5));
  }
  // a United scarf, pinned up where everyone can see it
  p.rect(420, 34, 132, 11, INK); p.rect(421, 35, 130, 9, 0xd01c2c);
  for (let x = 434; x < 550; x += 26) p.rect(x, 35, 8, 9, 0xffffff);
  for (let y = 35; y < 44; y += 2) { p.set(419, y, 0xffffff); p.set(552, y, 0xffffff); }
  return p;
}

/** The cooker, with something good on it (2 frames of flame). */
export function cookerFrames(): Pix[] {
  return [0, 1].map((f) => {
    const p = new Pix(76, 84);
    p.rect(4, 32, 68, 50, 0x2a2a34);
    p.rect(4, 32, 68, 4, 0x8a8a98);
    p.rect(12, 46, 52, 26, 0x14141c);
    p.rect(15, 49, 46, 20, f ? 0xe8782c : 0xf09034);
    for (let i = 0; i < 5; i++) p.ellipse(20 + i * 9, 64, 4, 3 + ((i + f) % 2), 0xffc860);
    p.ellipse(38, 60, 12, 6, 0xb05a24); p.ellipse(35, 58, 7, 3, 0xe8a050); p.thick(48, 58, 55, 53, 3, 0xe8a050); // the chicken
    p.rect(14, 42, 48, 2, 0xc8c8d4);
    for (const x of [14, 26, 50, 62]) p.ellipse(x, 38, 2, 2, 0xd8d8e4);
    // a big pot, and rice boiling over a bit
    p.rect(8, 30, 22, 2, f ? 0x5ab0ff : 0x8ad0ff);
    p.rect(8, 12, 24, 18, 0xb83a30); p.hline(8, 31, 12, 0xf08a70); p.rect(5, 16, 3, 5, 0x3a2020); p.rect(32, 16, 3, 5, 0x3a2020);
    p.ellipse(20, 11, 12, 3, 0xf8f4e4);
    p.rect(44, 30, 22, 2, f ? 0x8ad0ff : 0x5ab0ff);
    p.rect(42, 24, 26, 6, 0x3a3a46); p.hline(42, 67, 24, 0x8a8a98); p.thick(67, 26, 75, 23, 2, 0x3a3a46);
    for (const [x, c] of [[47, 0x5aa040], [53, 0xd84a30], [59, 0xf0b030], [64, 0x5aa040]] as const) p.ellipse(x, 23 - ((x + f) % 2), 2, 2, c);
    p.outline(INK);
    return p;
  });
}

/** A table laid for six, and there is never enough room on it. */
export function tableFrame(): Pix {
  const p = new Pix(250, 60);
  p.rect(4, 26, 242, 7, 0xa8683c); p.hline(4, 245, 26, 0xe8a868); p.hline(4, 245, 32, 0x5a2c1c);
  for (const x of [14, 226]) p.rect(x, 33, 8, 26, 0x7a4428);
  for (let i = 0; i < 6; i++) {
    const x = 26 + i * 40;
    p.ellipse(x, 25, 12, 2.5, 0xf8f4f0);
    p.ellipse(x, 23, 8, 2.5, [0xd8883c, 0xf4ecd4, 0x6ab04a, 0xd8883c, 0xf4ecd4, 0xc84a34][i]);
  }
  // a roast, plantain, a pie and a bottle of something red
  p.ellipse(66, 15, 15, 8, 0xb8682c); p.ellipse(62, 12, 9, 4, 0xe8a858); p.thick(78, 13, 88, 7, 4, 0xe8a858); p.rect(87, 4, 4, 4, 0xf8f4f0);
  for (let i = 0; i < 6; i++) p.ellipse(116 + (i % 3) * 8, 20 - Math.floor(i / 3) * 5, 5, 2.5, i % 2 ? 0xf0b840 : 0xd89030);
  p.poly([148, 24, 186, 24, 181, 14, 153, 14], 0xd89848); p.ellipse(167, 14, 14, 4, 0xf0bc68);
  p.rect(206, 5, 8, 20, 0x8a1c24); p.rect(208, 0, 4, 6, 0x8a1c24); p.rect(206, 11, 8, 6, 0xfff0d0);
  p.outline(INK);
  return p;
}

/** A campfire with the big pot over it (4 frames). */
export function campFrames(): Pix[] {
  return [0, 1, 2, 3].map((f) => {
    const p = new Pix(84, 72);
    p.thick(8, 70, 30, 6, 3, 0x5a3420); p.thick(76, 70, 54, 6, 3, 0x5a3420); p.thick(24, 8, 60, 8, 3, 0x7a4a2c);
    p.vline(42, 9, 24, 0x4a4a58);
    for (const [x, h, c] of [[34, 22, 0xd8501c], [48, 24, 0xd8501c], [42, 28, 0xf08c28], [37, 15, 0xffc848], [46, 17, 0xffc848], [42, 11, 0xfff4c0]] as const) {
      const wob = Math.sin(f * 1.7 + x) * 3;
      p.poly([x - 7, 68, x + 7, 68, x + wob, 68 - h - (f % 2) * 2], c);
    }
    p.thick(22, 68, 62, 63, 5, 0x4a2a1c); p.thick(22, 63, 62, 68, 5, 0x6a3c24);
    p.poly([24, 26, 60, 26, 56, 46, 28, 46], 0x2c2c38); p.rect(22, 24, 40, 4, 0x4a4a5a); p.hline(22, 61, 24, 0x9a9aac);
    p.ellipse(42, 24, 17, 3, 0xd89040);
    for (let i = 0; i < 4; i++) p.ellipse(31 + i * 7, 23 - ((i + f) % 3 === 0 ? 2 : 0), 2, 1.5, [0xf8d880, 0x6ab04a, 0xe86a3c, 0xf8d880][i]);
    p.thick(52, 24, 58, 12, 2, 0xc89058);
    p.outline(INK);
    return p;
  });
}

/** Where everything is on the map: home first, then the five worlds. */
export const MAP_NODES: readonly { x: number; y: number }[] = [
  { x: 70, y: 214 }, { x: 178, y: 168 }, { x: 288, y: 82 }, { x: 398, y: 160 }, { x: 494, y: 216 }, { x: 574, y: 88 },
];

/** An old chart of the five worlds. */
export function mapFrame(w: number, h: number): Pix {
  const p = new Pix(w, h);
  const R = rng(733);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = Math.max(Math.abs(x / w - 0.5), Math.abs(y / h - 0.5)) * 2;
    const blot = Math.sin(x * 0.021 + 2) * Math.sin(y * 0.033) * 0.12;
    p.set(x, y, mix(0xe8cc94, 0x9a6a3c, Math.min(1, Math.max(0, edge * edge * edge * 0.9 + blot + (R() - 0.5) * 0.07))));
  }
  const ink = 0x5a3420;
  // rings of an old compass, and a sea with waves drawn in
  for (const r of [26, 24]) p.ring(60, 70, r, r, ink);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.line(60, 70, 60 + Math.cos(a) * (k % 2 ? 14 : 32), 70 + Math.sin(a) * (k % 2 ? 14 : 32), ink); }
  for (let i = 0; i < 60; i++) {
    const x = R() * w; const y = 20 + R() * (h - 40);
    if (MAP_NODES.some((n) => Math.hypot(n.x - x, n.y - y) < 52)) continue;
    for (let k = 0; k < 10; k++) p.set(x + k, y + Math.round(Math.sin(k * 0.7) * 1.4), 0xb08858);
  }
  const land = (n: { x: number; y: number }, c: Color) => {
    for (let a = 0; a < 6.29; a += 0.01) { const r = 34 + Math.sin(a * 3 + n.x) * 4 + Math.sin(a * 7) * 2; p.line(n.x, n.y + 6, n.x + Math.cos(a) * r, n.y + 6 + Math.sin(a) * r * 0.55, c); }
    for (let a = 0; a < 6.29; a += 0.01) { const r = 34 + Math.sin(a * 3 + n.x) * 4 + Math.sin(a * 7) * 2; p.set(n.x + Math.cos(a) * r, n.y + 6 + Math.sin(a) * r * 0.55, ink); }
  };
  const [home, frost, star, fuji, isle, king] = MAP_NODES;
  land(home, 0xa8b860); land(frost, 0xe8f0f8); land(star, 0x8a78b8); land(fuji, 0xe8a8b8); land(isle, 0xe8d088); land(king, 0x5a4468);
  // home: a house with the oven on
  p.rect(home.x - 9, home.y - 8, 18, 14, 0xc85a3c); p.poly([home.x - 13, home.y - 8, home.x + 13, home.y - 8, home.x, home.y - 20], 0x6a3424); p.rect(home.x - 2, home.y - 2, 5, 8, 0xffd860);
  for (const [dx, hh] of [[-14, 18], [2, 26], [17, 16]] as const) { p.poly([frost.x + dx - 11, frost.y + 8, frost.x + dx + 11, frost.y + 8, frost.x + dx, frost.y + 8 - hh], 0x7a98c0); p.poly([frost.x + dx - 4, frost.y + 16 - hh, frost.x + dx + 4, frost.y + 16 - hh, frost.x + dx, frost.y + 8 - hh], 0xffffff); }
  p.ellipse(star.x, star.y - 2, 12, 12, 0x4a3a88); p.ellipse(star.x - 3, star.y - 5, 5, 5, 0x9a88d8); p.ring(star.x, star.y - 2, 21, 5, 0xf0c860); p.set(star.x + 20, star.y - 18, 0xffffff); p.set(star.x - 18, star.y - 14, 0xffffff);
  p.poly([fuji.x - 25, fuji.y + 9, fuji.x + 25, fuji.y + 9, fuji.x + 5, fuji.y - 20, fuji.x - 5, fuji.y - 20], 0x7a4a88); p.poly([fuji.x - 10, fuji.y - 9, fuji.x + 10, fuji.y - 9, fuji.x + 5, fuji.y - 20, fuji.x - 5, fuji.y - 20], 0xffffff);
  p.thick(isle.x, isle.y + 8, isle.x + 5, isle.y - 14, 3, 0x7a4a2c); for (const a of [-2.8, -2.1, -1.2, -0.4, 0.2]) p.thick(isle.x + 5, isle.y - 14, isle.x + 5 + Math.cos(a) * 15, isle.y - 14 + Math.sin(a) * 9 + 3, 3, 0x3a8a4a);
  for (const [dx, hh] of [[-12, 18], [0, 30], [12, 21]] as const) { p.rect(king.x + dx - 4, king.y + 8 - hh, 9, hh, 0x241638); p.poly([king.x + dx - 6, king.y + 8 - hh, king.x + dx + 7, king.y + 8 - hh, king.x + dx, king.y - 6 - hh], 0x241638); }
  p.rect(king.x - 2, king.y - 14, 2, 3, 0xffd86a); p.rect(king.x + 2, king.y - 14, 2, 3, 0xffd86a);
  return p;
}
