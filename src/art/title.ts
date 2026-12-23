/**
 * Title-screen art: the big frosted-gold logo, the red subtitle ribbon, and
 * the medieval castle skyline used behind the title and the first level.
 */
import { Pix, CLEAR, rng, type Color } from './pix';
import { drawText, textWidth } from './font';

export function silhouette(src: Pix, c: Color): Pix {
  const out = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.get(x, y) !== CLEAR) out.set(x, y, c);
  return out;
}

/** Bevelled gold letters with snow on top, a dark outline and a deep shadow. */
export function goldWords(text: string, scale: number, seed: number): Pix {
  const pad = 6;
  const bold = Math.max(1, Math.round(scale * 0.4));
  const w = textWidth(text, scale) + pad * 2 + bold;
  const h = 7 * scale + pad * 2 + 1;
  const mask = new Pix(w, h);
  // draw twice, shifted, for thick chunky strokes
  for (let b = 0; b <= bold; b++) drawText(mask, text, pad + b, pad, 1, scale);
  drawText(mask, text, pad, pad + 1, 1, scale);
  const out = new Pix(w, h);
  const bands = [0xfff6c8, 0xffe07a, 0xf4c542, 0xf0a830, 0xdd7a22, 0xb5531c];
  const R = rng(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask.get(x, y) === CLEAR) continue;
      const ty = (y - pad) / (7 * scale);
      // two-pixel dither between bands keeps it looking hand-pixelled
      const f = ty * (bands.length - 1) + ((x + y) % 2 ? 0.25 : -0.25);
      let c = bands[Math.max(0, Math.min(bands.length - 1, Math.round(f)))];
      const up = mask.get(x, y - 1) === CLEAR;
      const down = mask.get(x, y + 1) === CLEAR;
      const left = mask.get(x - 1, y) === CLEAR;
      const right = mask.get(x + 1, y) === CLEAR;
      if (left) c = 0xfff3b8;
      if (right) c = 0xa8481a;
      if (down) c = 0x7a3010;
      if (up) c = 0xffffff;
      out.set(x, y, c);
    }
  }
  // snow caps and icicle drips along the tops of the letters
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (mask.get(x, y) !== CLEAR && mask.get(x, y - 1) === CLEAR) {
        out.set(x, y, 0xffffff);
        out.set(x, y + 1, R() < 0.6 ? 0xe6f6ff : out.get(x, y + 1));
        if (R() < 0.12) {
          const len = 1 + Math.floor(R() * 3);
          for (let k = 2; k < 2 + len; k++) if (mask.get(x, y + k) !== CLEAR) out.set(x, y + k, k === 1 + len ? 0x9fdcff : 0xd8f0ff);
        }
      }
    }
  }
  return out;
}

export function logo(): Pix {
  const top = goldWords('THE', 3, 3);
  const main = goldWords('SIX HEROES', 5, 5);
  const W = main.w + 16;
  const H = top.h + main.h + 4;
  const body = new Pix(W, H);
  body.blit(top, Math.round((W - top.w) / 2), 0);
  body.blit(main, 8, top.h - 4);
  // little diamonds either side of THE
  for (const dx of [-26, 26 + top.w - 12]) {
    const cx = Math.round((W - top.w) / 2) + 6 + dx;
    const cy = 16;
    for (let k = 0; k < 4; k++) body.hline(cx - k, cx + k, cy - 3 + k, k === 0 ? 0xffffff : 0xf4c542);
    for (let k = 0; k < 3; k++) body.hline(cx - 2 + k, cx + 2 - k, cy + 1 + k, 0xdd7a22);
  }
  const outlined = body.clone();
  outlined.outline(0x1a0e1e, true);
  outlined.outline(0x1a0e1e, false);
  const out = new Pix(W + 6, H + 8);
  out.blit(silhouette(outlined, 0x3a1f6e), 4, 6);
  out.blit(silhouette(outlined, 0x24134a), 2, 3);
  out.blit(outlined, 0, 0);
  // re-lay the coloured letters over the outline
  for (let y = 0; y < body.h; y++) for (let x = 0; x < body.w; x++) {
    const c = body.get(x, y);
    if (c !== CLEAR) out.set(x, y, c);
  }
  return out;
}

/** A red cloth banner with folded tails, for the subtitle. */
export function ribbon(w: number): Pix {
  const h = 20;
  const p = new Pix(w, h + 6);
  const red = [0x5a0f1e, 0x8c1a2c, 0xc02a3a, 0xe25a58];
  // tails, behind and lower
  for (const side of [0, 1]) {
    const x0 = side ? w - 34 : 0;
    p.rect(x0, 6, 34, h, red[1]);
    for (let k = 0; k < 7; k++) {
      // the V notch
      const nx = side ? w - 1 - k : k;
      p.vline(nx, 6 + 3 + k, 6 + h - 4 - k, CLEAR);
    }
    for (let k = 0; k < 4; k++) p.vline(nx(side, k), 6 + 10 - k, 6 + 10 + k, CLEAR);
  }
  function nx(side: number, k: number) {
    return side ? w - 1 - k : k;
  }
  // fold shadows
  p.poly([24, 6 + h, 34, 6 + h, 34, h + 2], red[0]);
  p.poly([w - 24, 6 + h, w - 34, 6 + h, w - 34, h + 2], red[0]);
  // main band
  p.rect(20, 0, w - 40, h, red[2]);
  p.hline(20, w - 21, 1, red[3]);
  p.hline(20, w - 21, h - 2, red[1]);
  p.hline(20, w - 21, 3, 0xf4c542);
  p.hline(20, w - 21, h - 4, 0xf4c542);
  for (let x = 22; x < w - 22; x += 3) p.set(x, 2, red[3]);
  p.outline(0x1a0e1e);
  return p;
}

/** One castle: curtain wall, gatehouse, towers with conical roofs, central keep. */
function castle(p: Pix, cx: number, base: number, s: number, seed: number): void {
  const R = rng(seed);
  const body = 0x1f2650;
  const lit = 0x37427c;
  const dark = 0x161b3c;
  const roof = 0x2a2350;
  const roofLit = 0x463a78;
  const snow = 0xc8d8f0;
  const tower = (x: number, w: number, h: number, cone: boolean, flag: boolean) => {
    const top = base - h;
    p.rect(x, top, w, h, body);
    p.rect(x, top, 2, h, lit);
    p.rect(x + w - 3, top, 3, h, dark);
    // merlons
    if (!cone) {
      for (let bx = x; bx < x + w; bx += 5) {
        p.rect(bx, top - 4, 3, 4, body);
        p.hline(bx, bx + 2, top - 4, snow);
      }
    } else {
      const ch = Math.round(w * 1.3);
      p.poly([x - 3, top + 1, x + w + 2, top + 1, x + w / 2, top - ch], roof);
      p.poly([x - 3, top + 1, x + w / 2 - 1, top + 1, x + w / 2, top - ch], roofLit);
      p.hline(x - 3, x + w + 2, top + 1, snow);
      for (let k = 0; k < ch * 0.5; k += 3) p.set(x + w / 2 - k * 0.35, top - ch + k, snow);
      if (flag) {
        const fx = Math.round(x + w / 2);
        const fy = top - ch;
        p.vline(fx, fy - 12, fy, 0x8a8aa0);
        p.poly([fx + 1, fy - 12, fx + 10, fy - 9, fx + 1, fy - 6], 0xc02a3a);
        p.set(fx + 2, fy - 11, 0xe25a58);
      }
    }
    // band of stone and a few windows
    p.hline(x, x + w - 1, top + 6, dark);
    for (let wy = top + 12; wy < base - 16; wy += 18) {
      const wx = Math.round(x + w / 2 - 1);
      if (R() < 0.45) {
        p.rect(wx, wy, 3, 6, 0xffc85a);
        p.set(wx + 1, wy - 1, 0xffc85a);
        p.set(wx + 1, wy + 1, 0xfff0b0);
      } else p.rect(wx + 1, wy, 1, 5, dark);
    }
  };
  const W = Math.round(240 * s);
  const left = cx - W / 2;
  // curtain wall
  const wallH = Math.round(46 * s);
  p.rect(left, base - wallH, W, wallH, body);
  p.hline(left, left + W - 1, base - wallH, lit);
  for (let bx = left; bx < left + W; bx += 6) {
    p.rect(bx, base - wallH - 4, 3, 4, body);
    p.hline(bx, bx + 2, base - wallH - 4, snow);
  }
  // stone courses
  for (let y = base - wallH + 8; y < base; y += 8) for (let x = left + ((y / 8) % 2) * 6; x < left + W; x += 12) p.set(x, y, dark);
  // outer and inner towers
  const tw = Math.round(24 * s);
  tower(left - tw / 2, tw, Math.round(96 * s), true, true);
  tower(left + W - tw / 2, tw, Math.round(96 * s), true, true);
  tower(left + W * 0.22, Math.round(20 * s), Math.round(122 * s), true, false);
  tower(left + W * 0.72, Math.round(20 * s), Math.round(122 * s), true, false);
  // keep and tall central spire
  const kw = Math.round(64 * s);
  tower(cx - kw / 2, kw, Math.round(108 * s), false, false);
  tower(cx - Math.round(13 * s), Math.round(26 * s), Math.round(158 * s), true, true);
  // gatehouse arch with warm light
  const gw = Math.round(22 * s);
  const gh = Math.round(28 * s);
  p.rect(cx - gw / 2, base - gh, gw, gh, 0x0c0e22);
  p.ellipse(cx, base - gh, gw / 2, gw / 2.5, 0x0c0e22);
  p.rect(cx - gw / 2 + 3, base - gh + 6, gw - 6, gh - 6, 0x3a2410);
  for (let x = cx - gw / 2 + 4; x < cx + gw / 2 - 3; x += 3) p.vline(x, base - gh + 4, base - 1, 0x0c0e22);
}

/** The skyline strip (tiles every `w` pixels): two castles on snowy hills. */
export function castleSkyline(w: number, h: number): Pix {
  const p = new Pix(w, h);
  // rolling hills
  for (let x = 0; x < w; x++) {
    const y = Math.round(h - 34 + Math.sin((x / w) * Math.PI * 4) * 8 + Math.sin((x / w) * Math.PI * 10) * 3);
    p.vline(x, y, h - 1, 0x171b3c);
    p.set(x, y, 0xb8c8e8);
    if (x % 3 === 0) p.set(x, y + 1, 0x8fa2cc);
  }
  castle(p, Math.round(w * 0.27), h - 30, 1, 11);
  castle(p, Math.round(w * 0.77), h - 36, 0.7, 23);
  return p;
}
