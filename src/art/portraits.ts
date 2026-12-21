/**
 * Large select-screen portraits (80x96, shown at 2x), in the style of
 * classic console RPG portraits. These carry the likeness: built from each
 * person's reference photo, pushing their signature traits so friends
 * recognise themselves at a glance, the way a cap and moustache make a hero
 * iconic.
 *
 * Front-facing bust: face mask from a half-width profile, five-tone skin
 * shading lit from the upper left, almond eyes with iris, pupil and
 * catch-light, sculpted nose and lips, then hair and outfit on top.
 */
import { Pix, ramp, mix, rng, type Color } from './pix';
import type { HeroId } from '../characters/definitions';

export const PORTRAIT_W = 80;
export const PORTRAIT_H = 96;

const OUT = 0x1a1020;
const CX = 40;

type Profile = [number, number][];

const WOMAN: Profile = [[13, 0], [15, 9], [18, 13.5], [23, 16], [30, 17], [38, 17.2], [44, 16.4], [49, 14.4], [53, 11.4], [56, 7.6], [58, 4], [59, 0]];
const ROUND: Profile = [[13, 0], [15, 9.5], [18, 14], [23, 16.6], [30, 17.6], [38, 17.8], [44, 17], [48, 15.2], [52, 12], [55, 8.2], [57, 4.2], [58, 0]];
const MAN: Profile = [[12, 0], [14, 9], [17, 13.5], [22, 16], [30, 17], [38, 16.8], [45, 16.2], [50, 14.5], [55, 11], [59, 6.5], [60, 0]];

function halfWidth(profile: Profile, y: number, scale: number): number {
  if (y < profile[0][0] || y > profile[profile.length - 1][0]) return -1;
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, w0] = profile[i];
    const [y1, w1] = profile[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0);
      // smoothstep for rounder curves
      const s = t * t * (3 - 2 * t);
      return (w0 + (w1 - w0) * s) * scale;
    }
  }
  return -1;
}

interface Look {
  skin: Color;
  woman: boolean;
  scale: number;
  iris: Color;
  brow: Color;
  lip: Color;
  /** Michael's aviators cover the eyes. */
  shades?: boolean;
  /** Per-person face shaping so no two faces are the same face recoloured. */
  eyeW?: number;
  eyeH?: number;
  noseLen?: number;
  browThick?: number;
  softLid?: boolean;
  profile?: Profile;
  /** a child: no make-up, a toothy grin, freckles */
  child?: boolean;
}

const LOOKS: Record<HeroId, Look> = {
  brooklyn: { skin: 0xe8b493, woman: false, scale: 1, iris: 0x3d86d8, brow: 0x8a6a44, lip: 0xb06a5c },
  floyd: { skin: 0xa86c48, woman: false, scale: 1.0, iris: 0x3a2214, brow: 0x16100e, lip: 0x7a4232 },
  alisha: { skin: 0xa8684a, woman: true, scale: 1, iris: 0x3a1e12, brow: 0x1e1210, lip: 0xc04468, eyeW: 5.8, eyeH: 3.9, noseLen: 10, browThick: 2 },
  sofia: { skin: 0xe2ad86, woman: true, scale: 0.97, iris: 0x2a1610, brow: 0x1a1012, lip: 0xd8475a, eyeW: 6.2, eyeH: 2.9, noseLen: 7, browThick: 1, softLid: true, profile: ROUND },
  michael: { skin: 0x2c3358, woman: false, scale: 0.98, iris: 0x1a1a1a, brow: 0x0e0e14, lip: 0x5a2030, shades: true },
  mimi: { skin: 0xf2c6a6, woman: true, child: true, scale: 0.94, iris: 0x5a88bc, brow: 0xb89558, lip: 0xd87a7a, eyeW: 5.6, eyeH: 3.5, noseLen: 7, browThick: 1, profile: ROUND },
};

/** Five tones: deep shadow, shadow, base, light, highlight. */
function skinTones(id: HeroId, base: Color): Color[] {
  if (id === 'michael') return [0x131628, 0x1f2542, 0x2c3358, 0x46508a, 0x7484c4];
  const r = ramp(base, 0x3a1020, 0xfff0e0);
  return [r[0], r[1], r[2], r[3], mix(r[3], 0xffffff, 0.35)];
}

interface Ctx {
  p: Pix;
  id: HeroId;
  look: Look;
  sk: Color[];
  w: (y: number) => number;
}

// ---------------------------------------------------------------------------
// Face
// ---------------------------------------------------------------------------

function drawNeck(c: Ctx): void {
  const { p, sk } = c;
  const half = c.look.woman ? 8.5 : c.id === 'floyd' ? 14 : c.id === 'michael' ? 13 : 9;
  for (let y = 50; y < (c.look.woman ? 66 : 72); y++) {
    for (let x = CX - half; x <= CX + half; x++) {
      const nx = (x - CX) / half;
      let t = sk[2];
      if (y < 62) t = sk[1];
      if (y < 58 && Math.abs(nx) < 0.8) t = sk[0];
      if (nx > 0.55) t = sk[1];
      if (nx < -0.6 && y > 62) t = sk[3];
      p.set(x, y, t);
    }
  }
  // neck muscles for the big men
  if (c.id === 'floyd' || c.id === 'michael') {
    p.line(CX - half + 3, 60, CX - 2, 72, sk[1]);
    p.line(CX + half - 3, 60, CX + 2, 72, sk[1]);
  }
}

function drawFace(c: Ctx): void {
  const { p, sk, look } = c;
  for (let y = 10; y <= 61; y++) {
    const w = c.w(y);
    if (w <= 0) continue;
    for (let x = Math.floor(CX - w); x <= Math.ceil(CX + w); x++) {
      const nx = (x - CX) / w;
      if (Math.abs(nx) > 1) continue;
      let t = 2;
      const soft = look.woman;
      if (nx > (soft ? 0.8 : 0.62)) t = 1;
      if (nx > (soft ? 0.95 : 0.86)) t = 0;
      if (nx < (soft ? -0.93 : -0.84)) t = 1;
      // forehead and cheekbone light on the lit side
      if (y > 18 && y < 28 && nx > -0.55 && nx < 0.15) t = 3;
      if (y > 40 && y < 45 && nx > -0.72 && nx < -0.38) t = 3;
      if (y > 40 && y < 45 && nx > 0.35 && nx < 0.6) t = Math.max(t, 2);
      // under the jaw
      if (y > (look.woman ? 57 : 56)) t = Math.min(t, 1);
      p.set(x, y, sk[t]);
    }
  }
  // ears
  const earX = Math.round(c.w(38)) + 1;
  for (const s of [-1, 1]) {
    p.ellipse(CX + s * earX, 39, 2.5, 5, s < 0 ? sk[2] : sk[1]);
    p.vline(CX + s * (earX + (s < 0 ? -1 : 0)), 36, 42, sk[0]);
  }
  // jaw line for the men
  if (!look.woman) {
    for (let y = 46; y <= 59; y++) {
      const w = c.w(y);
      p.set(Math.round(CX + w), y, sk[0]);
    }
  }
}

function drawEye(c: Ctx, ex: number, ey: number, side: -1 | 1): void {
  const { p, look, sk } = c;
  const ew = look.eyeW ?? (look.woman ? 5.6 : 4.6);
  const eh = look.eyeH ?? (look.woman ? 3.6 : 2.5);
  // eye socket shadow above
  for (let dx = -6; dx <= 6; dx++) p.paint(ex + dx, ey - 4, sk[1]);
  // almond: sclera
  for (let dx = -Math.ceil(ew); dx <= Math.ceil(ew); dx++) {
    const k = 1 - Math.pow(Math.abs(dx) / (ew + 0.3), 2);
    if (k <= 0) continue;
    const h = eh * Math.pow(k, 0.6);
    for (let dy = Math.round(-h); dy <= Math.round(h * 0.75); dy++) p.set(ex + dx, ey + dy, 0xf6f0ea);
  }
  // iris and pupil (looking slightly toward the viewer's right)
  const ix = ex + 1;
  const ir = look.woman ? 2.9 : 2.2;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > ir + 0.4) continue;
      if (p.get(ix + dx, ey + dy) !== 0xf6f0ea) continue;
      p.set(ix + dx, ey + dy, d > ir - 0.6 ? mix(look.iris, 0x000000, 0.45) : dy > 0 ? mix(look.iris, 0xffffff, 0.18) : look.iris);
    }
  }
  p.rect(ix, ey - 1, 1, 2, 0x0a0608);
  p.set(ix - 1, ey - 1, 0x0a0608);
  // catch-lights
  p.set(ix - 1, ey - 2, 0xffffff);
  p.set(ix - 2, ey - 1, 0xffffff);
  if (look.woman) p.set(ix + 1, ey + 1, mix(look.iris, 0xffffff, 0.6));
  // upper lid / lashes
  const lash = 0x120a10;
  for (let dx = -Math.ceil(ew); dx <= Math.ceil(ew); dx++) {
    const k = 1 - Math.pow(Math.abs(dx) / (ew + 0.3), 2);
    if (k <= 0) continue;
    const top = Math.round(ey - eh * Math.pow(k, 0.6)) - 1;
    p.set(ex + dx, top, lash);
    if (look.woman) p.set(ex + dx, top - (Math.abs(dx) < ew - 1 ? 0 : 0), lash);
    if (look.woman && dx * side > 0) p.set(ex + dx, top + 1, p.get(ex + dx, top + 1) === 0xf6f0ea ? mix(lash, 0xf6f0ea, 0.6) : p.get(ex + dx, top + 1));
  }
  if (look.woman && !look.child) {
    // thick winged lash line and flicks at the outer corner
    const ox = ex + side * Math.ceil(ew);
    p.set(ox + side, ey - 2, lash);
    p.set(ox + side * 2, ey - 3, lash);
    p.set(ox, ey - 2, lash);
    p.set(ox - side, ey - 3, lash);
    if (!look.softLid) for (let dx = -3; dx <= 3; dx++) p.set(ex + dx, Math.round(ey - eh) - 2, lash);
    else p.set(ox + side * 2, ey - 2, lash);
    // lower lashes, soft
    p.set(ox - side, ey + 2, mix(lash, c.sk[2], 0.4));
    p.set(ox - side * 3, ey + 3, mix(lash, c.sk[2], 0.55));
    // a hint of eyeshadow
    for (let dx = -4; dx <= 4; dx++) p.paint(ex + dx, Math.round(ey - eh) - (look.softLid ? 2 : 3), mix(look.softLid ? sk[2] : sk[1], c.id === 'alisha' ? 0xd06a9a : 0xe07a80, look.softLid ? 0.25 : 0.35));
  } else {
    // crease and a lower-lid line
    for (let dx = -3; dx <= 3; dx++) p.paint(ex + dx, ey + Math.round(eh) + 1, sk[1]);
  }
}

function drawBrows(c: Ctx, ey: number): void {
  const { p, look } = c;
  for (const s of [-1, 1] as const) {
    const ex = CX + s * 9;
    if (look.woman) {
      // slim, groomed arch, a touch thicker toward the nose
      for (let dx = -5; dx <= 5; dx++) {
        const t = (dx * s + 5) / 10; // 0 at the inner end, 1 at the outer end
        const yy = ey - 6 - Math.round(Math.sin(Math.min(1, t * 1.25) * Math.PI) * 2);
        p.set(ex + dx, yy, look.brow);
        if (t < 0.45 || (look.browThick ?? 1) > 1) p.set(ex + dx, yy + 1, mix(look.brow, c.sk[2], t < 0.6 ? 0.2 : 0.45));
      }
    } else {
      const thick = c.id === 'floyd' ? 3 : 2;
      for (let dx = -5; dx <= 5; dx++) {
        const dy = dx * s < -2 ? 0 : -1;
        for (let k = 0; k < thick; k++) p.set(ex + dx, ey - 7 + dy + k, k === 0 ? look.brow : mix(look.brow, c.sk[1], 0.3));
      }
    }
  }
}

function drawNose(c: Ctx): void {
  const { p, sk, look } = c;
  const len = look.noseLen ?? (look.woman ? 9 : 11);
  const top = 36;
  // bridge light and shadow side
  for (let y = top; y < top + len; y++) {
    // a soft, low bridge for Sofia: only the lower part is shaded
    if (look.softLid && y < top + 3) continue;
    p.set(CX - 1, y, sk[3]);
    p.set(CX + 2, y, look.softLid ? mix(sk[1], sk[2], 0.5) : sk[1]);
  }
  const top2 = top;
  void top2;
  const ny = top + len;
  // tip and nostrils
  p.set(CX, ny - 1, sk[4]);
  p.set(CX - 1, ny - 1, sk[3]);
  p.hline(CX - (look.woman ? 2 : 3), CX + (look.woman ? 2 : 3), ny + 1, sk[1]);
  p.set(CX - (look.woman ? 2 : 3), ny, sk[0]);
  p.set(CX + (look.woman ? 2 : 3), ny, sk[0]);
  p.set(CX + 3, ny - 1, sk[1]);
  if (!look.woman) p.set(CX + 4, ny, sk[0]);
}

function drawMouth(c: Ctx): void {
  const { p, sk, look, id } = c;
  const my = look.woman ? 51 : 53;
  if (id === 'michael') {
    // the big J'ouvert grin
    p.ellipse(CX, my + 1, 7, 2.5, 0x3a0a14);
    p.hline(CX - 6, CX + 6, my, 0xffffff);
    p.hline(CX - 5, CX + 5, my + 1, 0xf0ece4);
    for (let x = CX - 4; x <= CX + 4; x += 2) p.set(x, my + 1, 0xd8d0c8);
    p.set(CX - 7, my - 1, 0x0a0a12);
    p.set(CX + 7, my - 1, 0x0a0a12);
    p.hline(CX - 3, CX + 3, my + 3, 0x7a2838);
    return;
  }
  if (look.child) {
    // the big toothy grin from her photos
    const dark = 0x6a1a24;
    p.ellipse(CX, my + 1, 6.5, 2.6, dark);
    p.hline(CX - 5, CX + 5, my, 0xffffff);
    p.hline(CX - 4, CX + 4, my + 1, 0xf4efe8);
    p.set(CX - 7, my - 1, mix(look.lip, 0x200010, 0.3));
    p.set(CX + 7, my - 1, mix(look.lip, 0x200010, 0.3));
    p.hline(CX - 4, CX + 4, my - 1, look.lip);
    p.hline(CX - 3, CX + 3, my + 3, look.lip);
    p.hline(CX - 2, CX + 2, my + 5, sk[1]);
    // freckles across the nose and cheeks
    for (const [fx, fy] of [[-8, 44], [-5, 45], [-11, 46], [6, 45], [9, 44], [12, 46], [-2, 43], [3, 43]]) p.set(CX + fx, fy, mix(sk[2], 0xa8683c, 0.4));
    return;
  }
  if (look.woman) {
    const dark = mix(look.lip, 0x200010, 0.35);
    const light = mix(look.lip, 0xffffff, 0.3);
    // upper lip with a cupid's bow
    p.hline(CX - 5, CX + 5, my, dark);
    p.set(CX - 2, my - 1, dark);
    p.set(CX + 2, my - 1, dark);
    p.set(CX - 3, my - 1, dark);
    p.set(CX + 3, my - 1, dark);
    p.hline(CX - 4, CX + 4, my - 1, look.lip);
    p.set(CX, my - 1, look.lip);
    p.set(CX - 2, my - 2, look.lip);
    p.set(CX + 2, my - 2, look.lip);
    // fuller lower lip
    p.hline(CX - 4, CX + 4, my + 1, look.lip);
    p.hline(CX - 3, CX + 3, my + 2, look.lip);
    p.hline(CX - 1, CX + 1, my + 1, light);
    p.set(CX + 2, my + 3, sk[1]);
    // smiling corners
    p.set(CX - 6, my - 1, dark);
    p.set(CX + 6, my - 1, dark);
    return;
  }
  // men: a confident half-smile
  p.hline(CX - 5, CX + 5, my, mix(look.lip, 0x000000, 0.3));
  p.set(CX + 6, my - 1, mix(look.lip, 0x000000, 0.3));
  p.set(CX - 6, my - 1, mix(look.lip, 0x000000, 0.2));
  p.hline(CX - 3, CX + 3, my + 1, look.lip);
  p.hline(CX - 2, CX + 2, my + 3, sk[1]);
}

function blush(c: Ctx): void {
  const pink = c.id === 'alisha' ? 0xe05a7a : 0xe86070;
  for (const s of [-1, 1]) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (Math.abs(dx) + Math.abs(dy) * 1.5 > 4) continue;
        const x = CX + s * 11 + dx;
        const y = 46 + dy;
        const cur = c.p.get(x, y);
        if (cur !== -1) c.p.set(x, y, mix(cur, pink, 0.34));
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Signature hair and facial hair
// ---------------------------------------------------------------------------

function stubble(c: Ctx, col: Color, density: number, from = 47): void {
  const R = rng(17);
  for (let y = from; y <= 61; y++) {
    const w = c.w(y);
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      if (c.p.get(x, y) === -1) continue;
      // keep the lips clear
      if (y >= 52 && y <= 55 && Math.abs(x - CX) < 5) continue;
      if (R() < density) c.p.set(x, y, mix(c.p.get(x, y), col, 0.65));
    }
  }
  // moustache shadow
  for (let x = CX - 5; x <= CX + 5; x++) if (R() < density) c.p.set(x, 50, mix(c.p.get(x, 50), col, 0.6));
}

function hairBrooklyn(c: Ctx): void {
  // freshly shaved head: blond-brown fuzz over the scalp, shine on the crown
  const { p, sk } = c;
  const fuzz = 0xa8875c;
  const R = rng(3);
  for (let y = 11; y <= 30; y++) {
    const w = c.w(y);
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      if (p.get(x, y) === -1) continue;
      const nx = (x - CX) / w;
      const hairline = 19 + Math.pow(Math.abs(nx), 2) * 10;
      if (y > hairline) continue;
      p.set(x, y, mix(p.get(x, y), fuzz, R() < 0.55 ? 0.6 : 0.35));
    }
  }
  p.ellipse(CX - 4, 16, 5, 2, mix(sk[4], fuzz, 0.2));
  p.hline(CX - 6, CX - 2, 15, 0xfff4e8);
  stubble(c, 0x8a6a44, 0.55);
}

function hairFloyd(c: Ctx): void {
  // long black hair slicked straight back into a ponytail; moustache and beard
  const { p } = c;
  const h = [0x0c0808, 0x1a1412, 0x2a2220, 0x4a403e, 0x6a5e5c];
  for (let y = 6; y <= 34; y++) {
    const w = c.w(Math.max(12, y)) + 1.5;
    for (let x = Math.floor(CX - w - 1); x <= CX + w + 1; x++) {
      const nx = (x - CX) / w;
      if (Math.abs(nx) > 1.05) continue;
      const hairline = 18 + Math.pow(Math.abs(nx), 1.6) * 16;
      if (y > hairline) continue;
      if (y < 9 && Math.abs(nx) > Math.sqrt(Math.max(0, (y - 5) / 4))) continue;
      // combed-back strands
      const strand = (x * 3 + Math.round(y * 0.4)) % 5;
      let t = strand === 0 ? 3 : strand === 3 ? 1 : 2;
      if (y < 13 && nx < 0) t = 4;
      if (nx > 0.7) t = 1;
      p.set(x, y, h[t]);
    }
  }
  // shine band
  for (let x = CX - 12; x <= CX + 4; x++) p.set(x, 10 + Math.round(Math.abs(x - CX + 4) * 0.15), h[4]);
  // ponytail glimpsed behind the neck on the shadow side
  p.thick(CX + 18, 30, CX + 22, 60, 5, h[1]);
  p.thick(CX + 19, 32, CX + 21, 56, 1, h[3]);
  p.rect(CX + 17, 30, 6, 3, 0xb8862a);
  // trimmed beard and moustache
  const beard = 0x1a1412;
  for (let y = 44; y <= 62; y++) {
    const w = c.w(y);
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      if (p.get(x, y) === -1) continue;
      const nx = (x - CX) / Math.max(1, w);
      const mouthZone = y >= 52 && y <= 55 && Math.abs(x - CX) <= 5;
      if (mouthZone) continue;
      const jaw = y >= 50 || Math.abs(nx) > 0.78;
      const moustache = y >= 49 && y <= 51 && Math.abs(x - CX) <= 7;
      if (moustache || (jaw && y >= 46)) p.set(x, y, (x + y) % 3 === 0 ? 0x2e2420 : beard);
    }
  }
  // lower lip shows through
  p.hline(CX - 3, CX + 3, 54, c.look.lip);
}

function hairAlisha(c: Ctx): void {
  // glossy dark bob with a side part, sparkling hair jewel
  const { p } = c;
  const h = [0x0a0606, 0x1a100e, 0x2c1c18, 0x4a3430, 0x7a5a52];
  // back mass falling to the jaw
  for (let y = 6; y <= 62; y++) {
    const w = (c.w(Math.min(40, Math.max(14, y))) + 5) * (y > 44 ? 1 - (y - 44) * 0.005 : 1);
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      const nx = (x - CX) / w;
      if (y < 12 && Math.abs(nx) > Math.sqrt(Math.max(0, (y - 5) / 7))) continue;
      const face = c.w(y) > 0 && Math.abs(x - CX) < c.w(y) - 0.5;
      // fringe swept from a left part across the forehead
      const fringeEdge = 20 + (x - CX + 8) * 0.28;
      if (face && y > Math.min(fringeEdge, 26) && Math.abs(nx) < 0.72) continue;
      if (face && y > 24 && Math.abs(x - CX) < c.w(y) - 3) continue;
      const strand = (x + Math.round(y * 0.3)) % 4;
      let t = strand === 0 ? 1 : 2;
      if (nx < -0.2 && y < 30 && y > 12) t = 3;
      if (y > 56) t = 1;
      p.set(x, y, h[t]);
    }
  }
  // glossy highlight arc
  for (let a = 0; a < 18; a++) {
    const ang = Math.PI * 1.1 + (a / 18) * 0.9;
    p.set(CX - 4 + Math.cos(ang) * 16, 26 + Math.sin(ang) * 16, h[4]);
    p.set(CX - 4 + Math.cos(ang) * 15, 26 + Math.sin(ang) * 15, h[3]);
  }
  // tucked tips curling under at the jaw
  p.hline(CX - 22, CX - 16, 62, h[0]);
  p.hline(CX + 16, CX + 22, 62, h[0]);
  // jewel (from her photo)
  const jx = CX + 12;
  const jy = 12;
  p.set(jx, jy - 2, 0xffffff);
  p.rect(jx - 1, jy - 1, 3, 3, 0xff9ccf);
  p.set(jx, jy, 0xffffff);
  p.set(jx - 2, jy, 0xffd0e8);
  p.set(jx + 2, jy, 0xffd0e8);
  p.set(jx + 3, jy + 2, 0xffffff);
  p.set(jx - 3, jy - 2, 0xffffff);
  // small sparkly stud earrings
  p.set(CX - 18, 44, 0xffffff);
  p.set(CX + 18, 44, 0xffe0f0);
}

function hairSofia(c: Ctx): void {
  // sleek hair drawn back into a high bun, gold Thai-style ornament, pearl earrings
  const { p } = c;
  const h = [0x080406, 0x161012, 0x261c1e, 0x40343a, 0x6a5a62];
  p.ellipse(CX + 2, 6, 9, 6, h[2]);
  for (let a = 0; a < 12; a++) p.set(CX - 3 + a, 3 + Math.round(Math.abs(a - 5) * 0.3), h[4]);
  p.ring(CX + 2, 6, 6, 3.5, h[1]);
  for (let y = 8; y <= 36; y++) {
    const w = c.w(Math.max(13, y)) + 1.5;
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      const nx = (x - CX) / w;
      if (y < 12 && Math.abs(nx) > Math.sqrt(Math.max(0, (y - 7) / 5))) continue;
      const hairline = 19 + Math.pow(Math.abs(nx), 1.5) * 15;
      if (y > hairline) continue;
      const strand = (x * 2 + y) % 6;
      let t = strand === 0 ? 1 : 2;
      if (nx < -0.1 && nx > -0.7 && y < 22) t = 3;
      p.set(x, y, h[t]);
    }
  }
  // shine across the crown
  for (let x = CX - 12; x <= CX + 2; x++) p.set(x, 14 - Math.round((x - CX + 12) * 0.1), h[4]);
  // soft strands framing the face
  p.line(CX - 15, 26, CX - 17, 44, h[1]);
  p.line(CX - 14, 27, CX - 15, 40, h[2]);
  // gold dok-mai ornament on the bun with a ruby
  const gx = CX + 10;
  const gy = 5;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    p.set(gx + Math.round(Math.cos(a) * 2), gy + Math.round(Math.sin(a) * 2), 0xf2c14e);
  }
  p.set(gx, gy, 0xd8243a);
  p.set(gx + 1, gy - 1, 0xfff0a0);
  p.line(gx + 2, gy + 2, gx + 6, gy + 6, 0xb8862a);
  // pearl earrings (from her photo)
  for (const s of [-1, 1]) {
    p.ellipse(CX + s * 18, 46, 1.5, 1.5, 0xf4f0ff);
    p.set(CX + s * 18 - 1, 45, 0xffffff);
  }
}

const MIMI_HAIR = [0x8a6a2e, 0xb8944a, 0xdcbc6a, 0xf0d890, 0xfff4c8];

/** Her ponytail falls forward over one shoulder (behind the face and neck). */
function ponytailMimi(c: Ctx): void {
  const { p } = c;
  const h = MIMI_HAIR;
  for (let y = 30; y <= 86; y++) {
    const t = (y - 30) / 56;
    const x0 = CX + 15 + t * 8;
    const w = 5 * (1 - t * 0.55);
    for (let x = Math.floor(x0 - w); x <= x0 + w; x++) {
      const strand = (x * 3 + y) % 5;
      p.set(x, y, strand === 0 ? h[1] : x < x0 - w * 0.3 ? h[3] : h[2]);
    }
  }
  p.set(CX + 22, 87, h[1]);
}

function hairMimi(c: Ctx): void {
  // blonde, pulled back into a ponytail with a red band, wisps by the ears
  const { p } = c;
  const h = MIMI_HAIR;
  for (let y = 10; y <= 40; y++) {
    const w = c.w(Math.max(18, y)) + 1.5;
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      const nx = (x - CX) / w;
      // a smoothly rounded crown
      if (y < 15 && Math.abs(nx) > Math.sqrt(Math.max(0, 1 - ((15 - y) / 6) ** 2))) continue;
      const hairline = 20 + Math.pow(Math.abs(nx), 1.6) * 16;
      if (y > hairline) continue;
      // strands combed back towards the crown
      const strand = (Math.round(x + (y - 7) * nx * 0.9)) % 4;
      let t = strand === 0 ? 1 : 2;
      if (nx < 0 && nx > -0.75 && y < 22 && y > 9) t = 3;
      p.set(x, y, h[t]);
    }
  }
  // loose wisps in front of the ears
  p.line(CX - 17, 30, CX - 18, 44, h[2]);
  p.line(CX + 17, 30, CX + 18, 42, h[2]);
  p.set(CX - 16, 32, h[3]);
  // red hair band at the back, just peeking out
  p.hline(CX + 13, CX + 16, 25, 0xd4202c);
  p.hline(CX + 13, CX + 16, 26, 0xa0141e);
}

function hairMichael(c: Ctx): void {
  // Jab Jab: horned headpiece over short twists, red band, green aviators, painted face
  const { p } = c;
  const cap = [0x0c0c12, 0x16161e, 0x22222c, 0x34344a];
  for (let y = 8; y <= 25; y++) {
    const w = c.w(Math.max(12, y)) + 1;
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      const nx = (x - CX) / w;
      if (y < 12 && Math.abs(nx) > Math.sqrt(Math.max(0, (y - 7) / 5))) continue;
      p.set(x, y, (x + y) % 3 === 0 ? cap[3] : cap[2]);
    }
  }
  // red cloth band with gold studs
  for (let x = CX - 18; x <= CX + 18; x++) {
    p.set(x, 22, 0xc4182e);
    p.set(x, 23, 0xc4182e);
    p.set(x, 24, 0x7d0f1f);
  }
  for (let x = CX - 15; x <= CX + 15; x += 5) p.set(x, 22, 0xfcd116);
  // bull horns sweeping out and up
  const horn = ramp(0xece0c4, 0x3a2a1a, 0xffffff);
  for (const s of [-1, 1]) {
    const pts: [number, number, number][] = [[14, 16, 5], [20, 12, 5], [25, 7, 4], [28, 2, 3], [29, -2, 2]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, w0] = pts[i];
      const [x1, y1] = pts[i + 1];
      p.thick(CX + s * x0, y0 + 2, CX + s * x1, y1 + 2, w0, i >= 3 ? 0x6b5a46 : horn[2]);
    }
    for (let i = 0; i < pts.length - 2; i++) p.set(CX + s * pts[i][0], pts[i][1], horn[3]);
    // ridges
    p.set(CX + s * 18, 14, horn[1]);
    p.set(CX + s * 23, 10, horn[1]);
  }
  // aviators
  const gold = 0xd9a93a;
  p.hline(CX - 17, CX + 17, 33, gold);
  for (const s of [-1, 1]) {
    const lx = CX + s * 9;
    p.ellipse(lx, 37, 6.5, 4.5, 0x2a8a56);
    for (let y = 33; y <= 41; y++) for (let x = lx - 7; x <= lx + 7; x++) if (p.get(x, y) === 0x2a8a56 && y > 38) p.set(x, y, 0x1d6a42);
    p.ring(lx, 37, 6.5, 4.5, gold);
    // reflections
    p.line(lx - 4, 35, lx - 1, 34, 0xb8f4d0);
    p.set(lx + 3, 39, 0x8ad8b0);
  }
  p.hline(CX - 2, CX + 2, 35, gold);
  // white paint accents on the cheeks and chin, catching the light
  p.set(CX - 13, 44, c.sk[4]);
  p.set(CX - 12, 45, c.sk[3]);
  p.set(CX + 1, 59, c.sk[4]);
  // a short goatee
  for (let x = CX - 2; x <= CX + 2; x++) p.set(x, 58, 0x0a0a10);
}

// ---------------------------------------------------------------------------
// Shoulders and outfits
// ---------------------------------------------------------------------------

function shoulders(c: Ctx, half: number, top: number, col: Color[], trap = 0): void {
  const { p } = c;
  for (let y = top - trap; y < PORTRAIT_H; y++) {
    const t = Math.min(1, (y - top + trap) / (c.look.woman ? 9 : 12));
    const w = (c.look.woman ? 12 : 13) + (half - (c.look.woman ? 12 : 13)) * Math.sqrt(t);
    for (let x = Math.floor(CX - w); x <= CX + w; x++) {
      const nx = (x - CX) / w;
      let k = 2;
      if (nx > 0.7) k = 1;
      if (nx < -0.75) k = 3;
      if (y < top + 2) k = Math.max(k, 3);
      p.set(x, y, col[k]);
    }
  }
}

function outfit(c: Ctx): void {
  const { p, id, sk } = c;
  switch (id) {
    case 'brooklyn': {
      // tattooed arms, black tunic with royal-blue trim, steel pauldron, crest
      shoulders(c, 34, 74, sk, 2);
      // his RIGHT arm (viewer's left): Japanese warrior woman above, Fijian tribal below
      // upper: red robe, black hair, blue waves
      p.ellipse(CX - 29, 80, 3, 2.5, 0x1a1414);
      p.ellipse(CX - 29, 82, 2, 2, mix(sk[2], 0xf0d8c8, 0.5));
      p.poly([CX - 33, 84, CX - 25, 84, CX - 24, 88, CX - 34, 88], 0xc0283a);
      p.set(CX - 29, 85, 0xf2c14e);
      for (let x = CX - 34; x <= CX - 24; x++) p.set(x, 89 + (x % 3 === 0 ? 0 : 1), 0x3a6ac0);
      // lower: bold black Fijian-style bands and triangles
      for (let y = 91; y < 96; y++) {
        for (let x = CX - 36; x <= CX - 23; x++) {
          if (p.get(x, y) === -1) continue;
          const band = y === 91 || y === 95;
          const tri = y > 91 && y < 95 && ((x + (y - 92)) % 4 === 0 || (x - (y - 92)) % 4 === 0);
          if (band || tri) p.set(x, y, 0x161214);
        }
      }
      // his LEFT arm (viewer's right): a visored helmet with a little green buddy and a beer
      const ax = CX + 29;
      p.ellipse(ax, 88, 3.5, 3.5, 0x6a7488);
      p.hline(ax - 2, ax + 2, 88, 0x161214);
      p.vline(ax, 88, 90, 0x161214);
      p.set(ax - 1, 86, 0xb8c4d4);
      p.ellipse(ax - 5, 93, 2, 1.5, 0x6aa04a);
      p.set(ax - 8, 92, 0x6aa04a);
      p.set(ax - 2, 92, 0x6aa04a);
      p.set(ax - 5, 93, 0x161214);
      p.rect(ax + 3, 92, 2, 3, 0xe0a030);
      p.set(ax + 3, 91, 0xffffff);
      const tun = ramp(0x2a2b38);
      p.poly([CX - 22, 76, CX + 22, 76, CX + 24, 96, CX - 24, 96], tun[2]);
      p.poly([CX - 8, 74, CX + 8, 74, CX, 84], sk[2]);
      p.line(CX - 9, 74, CX, 85, 0x3f7fe0);
      p.line(CX + 9, 74, CX, 85, 0x3f7fe0);
      p.line(CX - 10, 74, CX - 1, 86, 0x2a5aa8);
      p.vline(CX - 22, 77, 95, 0x3f7fe0);
      p.vline(CX + 22, 77, 95, 0x2a5aa8);
      for (let y = 78; y < 96; y++) p.set(CX + 21, y, tun[1]);
      // crest: red cross on white
      p.rect(CX + 8, 86, 7, 7, 0xf4f4f4);
      p.hline(CX + 8, CX + 14, 89, 0xc8202f);
      p.vline(CX + 11, 86, 92, 0xc8202f);
      // pauldron
      const st = ramp(0xaab4c4);
      p.ellipse(CX + 27, 80, 9, 6, st[2]);
      p.hline(CX + 21, CX + 32, 76, st[3]);
      p.hline(CX + 20, CX + 33, 83, st[1]);
      p.set(CX + 24, 79, 0xffffff);
      break;
    }
    case 'floyd': {
      // a mountain of a man: huge traps and delts, bare chest, navy vest, fur, sash
      shoulders(c, 41, 70, sk, 14);
      // pecs
      for (const s of [-1, 1]) {
        p.ellipse(CX + s * 11, 86, 12, 7, sk[2]);
        p.hline(CX + s * 11 - 10, CX + s * 11 + 10, 93, sk[0]);
        p.hline(CX + s * 10 - 6, CX + s * 10 + 2, 81, sk[3]);
      }
      p.vline(CX, 80, 96, sk[1]);
      // delts
      p.ellipse(CX - 31, 80, 11, 11, sk[3]);
      p.ellipse(CX + 31, 80, 11, 11, sk[1]);
      p.hline(CX - 36, CX - 28, 72, sk[4]);
      p.set(CX - 34, 74, sk[4]);
      // vest panels
      const vest = ramp(0x34457a);
      p.poly([CX - 26, 78, CX - 19, 78, CX - 21, 96, CX - 28, 96], vest[2]);
      p.poly([CX + 19, 78, CX + 26, 78, CX + 28, 96, CX + 21, 96], vest[1]);
      for (const y of [82, 88, 94]) p.set(CX - 24, y, 0xd8dce4);
      // fur mantle
      const fur = ramp(0x7a5534);
      for (let x = CX - 40; x <= CX + 40; x++) {
        if (Math.abs(x - CX) < 17) continue;
        const h = 3 + ((x * 7) % 4);
        p.vline(x, 70 + Math.round(Math.abs(x - CX) * 0.1), 70 + Math.round(Math.abs(x - CX) * 0.1) + h, x % 2 ? fur[2] : fur[1]);
      }
      // green and gold sash
      p.thick(CX - 30, 76, CX + 18, 96, 4, 0x1d7a3a);
      p.line(CX - 30, 74, CX + 20, 95, 0xf2b631);
      break;
    }
    case 'alisha': {
      // pink fitted tee, scooped neckline, laced pink corset, beaded strap
      const pink = ramp(0xee86b0);
      shoulders(c, 28, 70, pink, 0);
      p.ellipse(CX, 72, 12, 7, sk[2]);
      p.hline(CX - 9, CX + 9, 78, pink[1]);
      p.hline(CX - 9, CX + 9, 77, sk[1]);
      // curve of the bust
      p.line(CX - 14, 84, CX - 4, 88, pink[1]);
      p.line(CX + 4, 88, CX + 14, 84, pink[1]);
      p.line(CX - 12, 83, CX - 6, 85, pink[3]);
      // corset with white lacing
      p.poly([CX - 14, 90, CX + 14, 90, CX + 12, 96, CX - 12, 96], 0xf9c4d8);
      for (let y = 90; y < 96; y += 2) {
        p.set(CX - 2, y, 0xffffff);
        p.set(CX + 2, y, 0xffffff);
        p.set(CX - 1, y + 1, 0xb4577e);
        p.set(CX + 1, y + 1, 0xb4577e);
      }
      // green-and-gold beaded strap
      for (let i = 0; i < 26; i++) p.set(CX + 24 - i, 72 + Math.round(i * 0.75), i % 2 ? 0xf2b631 : 0x1d7a3a);
      // delicate necklace
      for (let a = 0; a <= 10; a++) p.set(CX - 6 + a * 1.2, 73 + Math.round(Math.sin((a / 10) * Math.PI) * 3), 0xfff0f8);
      break;
    }
    case 'sofia': {
      // bare shoulders, red halter dress with a gold collar
      shoulders(c, 28, 70, sk, 0);
      // collarbones
      p.line(CX - 18, 74, CX - 6, 76, sk[1]);
      p.line(CX + 6, 76, CX + 18, 74, sk[1]);
      const red = ramp(0xc8243a);
      p.poly([CX - 7, 70, CX + 7, 70, CX + 21, 86, CX + 19, 96, CX - 19, 96, CX - 21, 86], red[2]);
      p.poly([CX - 6, 70, CX + 6, 70, CX, 84], sk[2]);
      p.line(CX - 7, 70, CX, 85, 0xf2c14e);
      p.line(CX + 7, 70, CX, 85, 0xf2c14e);
      p.vline(CX, 78, 83, sk[1]);
      p.hline(CX - 7, CX + 7, 69, 0xf2c14e);
      p.hline(CX - 6, CX + 6, 68, 0xb8862a);
      // soft folds and curves
      p.line(CX - 16, 88, CX - 8, 94, red[1]);
      p.line(CX + 8, 94, CX + 16, 88, red[1]);
      p.line(CX - 12, 85, CX - 7, 88, red[3]);
      p.line(CX + 7, 88, CX + 13, 85, red[3]);
      for (let y = 88; y < 96; y++) p.set(CX + 18 - (y - 88) * 0.2, y, red[1]);
      break;
    }
    case 'mimi': {
      // red football shirt with a white V collar and trim, England badge, captain's armband
      const red = ramp(0xd4202c, 0x3a0010, 0xffd0c8);
      shoulders(c, 27, 70, [red[0], red[1], red[2], red[3]], 0);
      // V neck with white trim
      p.poly([CX - 7, 70, CX + 7, 70, CX, 81], sk[2]);
      p.line(CX - 8, 70, CX, 82, 0xf6f6f6);
      p.line(CX + 8, 70, CX, 82, 0xf6f6f6);
      p.line(CX - 9, 70, CX - 1, 82, 0xd8d8e0);
      // white piping over the shoulders
      p.line(CX - 14, 71, CX - 26, 77, 0xf6f6f6);
      p.line(CX + 14, 71, CX + 26, 77, 0xf6f6f6);
      // England badge: white shield, red cross
      p.poly([CX + 8, 83, CX + 15, 83, CX + 15, 88, CX + 11.5, 91, CX + 8, 88], 0xf8f8f8);
      p.hline(CX + 9, CX + 14, 86, 0xc8102e);
      p.vline(CX + 11, 84, 89, 0xc8102e);
      p.vline(CX + 12, 84, 89, 0xc8102e);
      // captain's armband on her arm
      p.rect(CX - 29, 86, 6, 5, 0xf4d020);
      p.vline(CX - 27, 87, 89, 0x1a1a20);
      p.hline(CX - 27, CX - 26, 87, 0x1a1a20);
      p.hline(CX - 27, CX - 26, 89, 0x1a1a20);
      // folds
      p.line(CX - 16, 90, CX - 10, 96, red[1]);
      p.line(CX + 6, 94, CX + 16, 90, red[1]);
      break;
    }
    case 'michael': {
      // powerful painted chest, chains, padlock, Grenada colours
      shoulders(c, 41, 70, sk, 14);
      for (const s of [-1, 1]) {
        p.ellipse(CX + s * 11, 86, 12, 7, sk[2]);
        p.hline(CX + s * 11 - 10, CX + s * 11 + 10, 93, sk[0]);
        p.hline(CX + s * 10 - 6, CX + s * 10 + 2, 81, sk[4]);
      }
      p.vline(CX, 80, 96, sk[0]);
      p.ellipse(CX - 31, 80, 11, 11, sk[3]);
      p.ellipse(CX + 31, 80, 11, 11, sk[1]);
      p.hline(CX - 36, CX - 28, 72, sk[4]);
      p.set(CX - 34, 74, sk[4]);
      // chains crossing the chest
      for (let i = 0; i < 46; i++) {
        const col = i % 2 ? 0xc9d0da : 0x6c7480;
        p.set(CX - 30 + i * 1.3, 75 + i * 0.45, col);
        p.set(CX + 30 - i * 1.3, 75 + i * 0.45, col);
      }
      p.rect(CX - 3, 88, 7, 7, 0xd9a93a);
      p.ring(CX, 87, 2.5, 2.5, 0x9aa3ad);
      p.set(CX, 91, 0x3a2a0a);
      p.set(CX - 2, 89, 0xffe9a0);
      // red, gold, green neck cord
      p.hline(CX - 10, CX + 10, 72, 0xce1126);
      p.hline(CX - 10, CX + 10, 73, 0xfcd116);
      p.hline(CX - 10, CX + 10, 74, 0x007a5e);
      break;
    }
  }
}

export function drawPortrait(id: HeroId): Pix {
  const look = LOOKS[id];
  const p = new Pix(PORTRAIT_W, PORTRAIT_H);
  const sk = skinTones(id, look.skin);
  const profile = look.profile ?? (look.woman ? WOMAN : MAN);
  const base: Ctx = { p, id, look, sk, w: (y) => halfWidth(profile, y, look.scale) };
  const DROP = 6;

  if (id === 'mimi') {
    const back = new Pix(PORTRAIT_W, PORTRAIT_H);
    ponytailMimi({ ...base, p: back });
    p.blit(back, 0, DROP);
  }
  if (id === 'alisha') {
    // her bob sits behind the face, neck and shoulders
    const back = new Pix(PORTRAIT_W, PORTRAIT_H);
    hairAlisha({ ...base, p: back });
    p.blit(back, 0, DROP);
  }
  outfit(base);

  const head = new Pix(PORTRAIT_W, PORTRAIT_H);
  const c: Ctx = { ...base, p: head };
  drawNeck(c);
  drawFace(c);
  const ey = 38;
  if (!look.shades) {
    drawEye(c, CX - 9, ey, -1);
    drawEye(c, CX + 9, ey, 1);
  }
  drawBrows(c, ey);
  drawNose(c);
  drawMouth(c);
  if (look.woman) blush(c);
  switch (id) {
    case 'brooklyn': hairBrooklyn(c); break;
    case 'floyd': hairFloyd(c); break;
    case 'alisha': {
      // front fringe over the face
      const front = new Pix(PORTRAIT_W, PORTRAIT_H);
      hairAlisha({ ...c, p: front });
      for (let y = 0; y < 34; y++) for (let x = 0; x < PORTRAIT_W; x++) {
        const v = front.get(x, y);
        if (v !== -1) head.set(x, y, v);
      }
      break;
    }
    case 'sofia': hairSofia(c); break;
    case 'michael': hairMichael(c); break;
    case 'mimi': hairMimi(c); break;
  }
  p.blit(head, 0, DROP);

  // necklines, collars and straps sit over the neck
  const top = new Pix(PORTRAIT_W, PORTRAIT_H);
  outfit({ ...base, p: top });
  for (let y = 70; y < PORTRAIT_H; y++) for (let x = 0; x < PORTRAIT_W; x++) {
    const v = top.get(x, y);
    if (v !== -1 && !sk.includes(v)) p.set(x, y, v);
  }
  if (id === 'mimi') {
    // the ponytail lies over her shoulder, in front of the shirt
    const tail = new Pix(PORTRAIT_W, PORTRAIT_H);
    ponytailMimi({ ...base, p: tail });
    for (let y = 58; y < PORTRAIT_H; y++) for (let x = 0; x < PORTRAIT_W; x++) {
      const v = tail.get(x, y - DROP);
      if (v !== -1) p.set(x, y, v);
    }
  }
  p.outline(OUT);
  return p;
}
