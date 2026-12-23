/**
 * The Hollow King: a tall, empty robe with a crown and burning eyes. He haunts
 * the story films, and at the end of the last level he is the last boss.
 */
import { Pix } from './pix';
import type { SheetSpec } from './enemies';

export const KING_W = 96;
export const KING_H = 112;

const INK = 0x07040f;
const ROBE = 0x1d1136;
const ROBE_LIT = 0x38225f;
const ROBE_EDGE = 0x6a45a8;
const VOID = 0x0b0616;
const GOLD = 0xd9a032;
const GOLD_LIT = 0xffe08a;
const GOLD_DARK = 0x7a4a12;
const BONE = 0xb9b2d6;
const BONE_DARK = 0x6f6797;
const EYE = 0xffd86a;
const EYE_HOT = 0xffffff;

interface Pose {
  /** pixels the shoulders have sunk: 0-1 breathing, 24 on his knees */
  low?: number;
  arms?: 'down' | 'up' | 'point' | 'wide';
  eyes?: 'calm' | 'hot' | 'dim';
  /** daylight coming out through the holes in him (0-2) */
  cracks?: number;
  /** the hem streams sideways */
  sway?: number;
  /** the crown is off: the man who was under it all along */
  man?: 'tired' | 'awake';
}

function hand(p: Pix, x: number, y: number, dx: number, dy: number): void {
  // four long fingers, fanned about the way the arm points
  const a = Math.atan2(dy, dx);
  for (let f = 0; f < 4; f++) {
    const b = a + (f - 1.5) * 0.28;
    p.line(x, y, x + Math.cos(b) * (f === 3 ? 9 : 13), y + Math.sin(b) * (f === 3 ? 9 : 13), f % 2 ? BONE_DARK : BONE);
  }
  p.rect(x - 3, y - 2, 7, 5, BONE);
}

function drawKing({ low = 0, arms = 'down', eyes = 'calm', cracks = 0, sway = 0, man }: Pose): Pix {
  const p = new Pix(KING_W, KING_H);
  const cx = 48;
  const b = low;
  // the robe: narrow shoulders falling to a wide ragged hem
  p.poly([cx - 20, 44 + b, cx + 20, 44 + b, cx + 40 + sway, 108, cx - 40 + sway, 108], ROBE);
  for (let x = cx - 40; x <= cx + 40; x += 8) p.poly([x + sway, 104, x + 8 + sway, 104, x + 4 + sway * 1.4, 111], ROBE);
  // folds, lit from the left
  for (const [top, foot, c] of [[-13, -28, ROBE_LIT], [-5, -10, ROBE_LIT], [8, 16, INK], [15, 30, INK]] as const) p.thick(cx + top, 52 + b, cx + foot + sway, 106, 2, c);
  p.line(cx - 20, 45 + b, cx - 40 + sway, 108, ROBE_EDGE);
  // a high collar behind the head
  p.poly([cx - 24, 48 + b, cx - 30, 22 + b, cx - 10, 40 + b], ROBE_LIT);
  p.poly([cx + 24, 48 + b, cx + 30, 22 + b, cx + 10, 40 + b], ROBE);
  // the hood, and nothing inside it
  p.ellipse(cx, 32 + b, 15, 17, ROBE_LIT);
  p.ellipse(cx + 1, 33 + b, 13, 16, ROBE);
  p.ellipse(cx, 35 + b, 10, 12, VOID);
  if (man) {
    // no crown, no dark: only an old man who has not slept, or been spoken to, for a very long time
    const y = 33 + b;
    p.ellipse(cx, y - 2, 13, 14, 0xd8d4e8);
    p.ellipse(cx, y, 10, 12, 0xe0b898);
    p.ellipse(cx - 2, y - 2, 7, 8, 0xf0ccac);
    p.poly([cx - 10, y + 2, cx + 10, y + 2, cx + 6, y + 17, cx, y + 23, cx - 6, y + 17], 0xece8f4);
    p.poly([cx + 3, y + 5, cx + 10, y + 2, cx + 6, y + 17, cx, y + 23], 0xb8b0d0);
    p.hline(cx - 3, cx + 3, y + 7, 0x8a4a40);
    for (const d of [-1, 1]) {
      p.hline(cx + d * 5 - 2, cx + d * 5 + 1, y - 5, 0xece8f4);
      if (man === 'tired') p.hline(cx + d * 5 - 2, cx + d * 5 + 1, y - 1, 0x4a3040);
      else { p.rect(cx + d * 5 - 1, y - 2, 2, 3, 0x3a5a8a); p.set(cx + d * 5 - 1, y - 2, 0xffffff); }
    }
    p.rect(cx - 1, y, 3, 4, 0xd09a78);
  } else {
    // the eyes
    for (const d of [-1, 1]) {
      if (eyes === 'dim') {
        p.hline(cx + d * 5 - 2, cx + d * 5 + 1, 35 + b, GOLD_DARK);
        continue;
      }
      const h = eyes === 'hot' ? 4 : 2;
      p.rect(cx + d * 5 - 2, 33 + b - (h - 2) / 2, 4, h, EYE);
      p.rect(cx + d * 5 - (h > 2 ? 1 : 0), 33 + b, h > 2 ? 2 : 1, h / 2, EYE_HOT);
      p.set(cx + d * 7, 32 + b, EYE);
      if (h > 2) for (let k = 1; k < 5; k++) p.set(cx + d * (7 + k), 32 + b - k, EYE);
    }
    if (arms === 'wide' || arms === 'up') p.ellipse(cx, 43 + b, 3, 3, 0x5a2aa8);
    // the crown, with one broken point
    p.rect(cx - 14, 14 + b, 28, 6, GOLD);
    p.hline(cx - 14, cx + 13, 14 + b, GOLD_LIT);
    p.hline(cx - 14, cx + 13, 19 + b, GOLD_DARK);
    for (const [x, h] of [[-12, 9], [-5, 12], [2, 13], [9, 4]] as const) {
      p.poly([cx + x - 2, 14 + b, cx + x + 4, 14 + b, cx + x + 1, 14 - h + b], GOLD);
      p.line(cx + x - 1, 13 + b, cx + x + 1, 14 - h + b, GOLD_LIT);
    }
    for (const x of [-9, 0, 9]) p.rect(cx + x - 1, 16 + b, 3, 2, 0x8a3aff);
  }
  // the clasp: empty settings where the five Dawn Stones should be
  p.rect(cx - 12, 48 + b, 24, 4, GOLD_DARK);
  for (let i = -2; i <= 2; i++) p.rect(cx + i * 5 - 1, 49 + b, 2, 2, INK);
  // long bony hands
  for (const d of [-1, 1]) {
    const sleeve = d < 0 ? ROBE_LIT : ROBE;
    const reach: [number, number] = arms === 'up' ? [30, 24 + b] : arms === 'wide' ? [34, 50 + b] : arms === 'point' && d > 0 ? [34, 46 + b] : [27, Math.min(96, 72 + b)];
    p.thick(cx + d * 19, 52 + b, cx + d * reach[0], reach[1], 7, sleeve);
    const down = reach[1] > 60 + b;
    hand(p, cx + d * reach[0], reach[1] + (down ? 3 : 0), down ? 0 : d, arms === 'up' ? -1.6 : down ? 1 : arms === 'wide' ? 0.5 : 0);
  }
  if (cracks) {
    const zig = [[-6, 58, -12, 70, -7, 80, -16, 98], [7, 56, 12, 68, 6, 82, 14, 100], [0, 60, 3, 76, -3, 90, 1, 104]];
    for (const z of zig.slice(0, cracks + 1)) for (let i = 0; i + 3 < z.length; i += 2) {
      const squash = (y: number) => 44 + b + ((y - 44) * (64 - b)) / 64;
      p.thick(cx + z[i], squash(z[i + 1]), cx + z[i + 2], squash(z[i + 3]), 2, 0xffb84a);
      p.line(cx + z[i], squash(z[i + 1]), cx + z[i + 2], squash(z[i + 3]), 0xfff6d0);
    }
    p.ellipse(cx, 38 + b, 5, 5, 0xffc860);
    p.ellipse(cx, 38 + b, 3, 3, 0xfffbe0);
  }
  p.outline(INK);
  return p;
}

/** He breathes, though there is nothing in there to breathe; he casts, he points, and in daylight he kneels. */
export function kingSheet(): SheetSpec {
  const frames = [
    drawKing({}), drawKing({ low: 1 }),
    drawKing({ sway: 5 }), drawKing({ low: 1, sway: 3 }),
    drawKing({ arms: 'up', eyes: 'hot' }), drawKing({ arms: 'up', eyes: 'hot', low: 2 }),
    drawKing({ arms: 'point', eyes: 'hot' }),
    drawKing({ arms: 'wide', eyes: 'hot' }), drawKing({ arms: 'wide', eyes: 'hot', low: 2 }),
    drawKing({ low: 24, eyes: 'dim', cracks: 1 }), drawKing({ low: 26, eyes: 'dim', cracks: 2 }),
    drawKing({ low: 24, man: 'tired' }), drawKing({ man: 'awake' }), drawKing({ man: 'awake', low: 1 }),
  ];
  return {
    frameW: KING_W, frameH: KING_H, frames,
    anims: {
      idle: { start: 0, count: 2, fps: 2, repeat: -1 },
      move: { start: 0, count: 2, fps: 2, repeat: -1 },
      walk: { start: 2, count: 2, fps: 3, repeat: -1 },
      cast: { start: 4, count: 2, fps: 6, repeat: -1 },
      throw: { start: 6, count: 1, fps: 1, repeat: 0 },
      roar: { start: 7, count: 2, fps: 8, repeat: -1 },
      hurt: { start: 9, count: 2, fps: 5, repeat: -1 },
      bare: { start: 11, count: 1, fps: 1, repeat: -1 },
      man: { start: 12, count: 2, fps: 2, repeat: -1 },
    },
  };
}

/** What is left of him. */
export function crownFrame(): Pix {
  const p = new Pix(34, 24);
  p.rect(3, 14, 28, 7, GOLD);
  p.hline(3, 30, 14, GOLD_LIT);
  p.hline(3, 30, 20, GOLD_DARK);
  for (const [x, h] of [[5, 9], [12, 12], [19, 13], [26, 4]] as const) {
    p.poly([x - 2, 14, x + 4, 14, x + 1, 14 - h], GOLD);
    p.line(x - 1, 13, x + 1, 14 - h, GOLD_LIT);
  }
  for (const x of [8, 17, 26]) p.rect(x - 1, 16, 3, 3, 0x8a3aff);
  p.outline(INK);
  return p;
}
