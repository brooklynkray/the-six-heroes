/**
 * The Hollow King: a tall, empty robe with a crown and burning eyes. He only
 * appears in the story films for now.
 */
import { Pix } from './pix';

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

function drawKing(breath: number): Pix {
  const p = new Pix(KING_W, KING_H);
  const cx = 48;
  const b = breath;
  // the robe: narrow shoulders falling to a wide ragged hem
  p.poly([cx - 20, 44 + b, cx + 20, 44 + b, cx + 40, 108, cx - 40, 108], ROBE);
  for (let x = cx - 40; x <= cx + 40; x += 8) p.poly([x, 104, x + 8, 104, x + 4, 111], ROBE);
  // folds, lit from the left
  for (const [top, foot, c] of [[-13, -28, ROBE_LIT], [-5, -10, ROBE_LIT], [8, 16, INK], [15, 30, INK]] as const) p.thick(cx + top, 52 + b, cx + foot, 106, 2, c);
  p.line(cx - 20, 45 + b, cx - 40, 108, ROBE_EDGE);
  // a high collar behind the head
  p.poly([cx - 24, 48 + b, cx - 30, 22 + b, cx - 10, 40 + b], ROBE_LIT);
  p.poly([cx + 24, 48 + b, cx + 30, 22 + b, cx + 10, 40 + b], ROBE);
  // the hood, and nothing inside it
  p.ellipse(cx, 32 + b, 15, 17, ROBE_LIT);
  p.ellipse(cx + 1, 33 + b, 13, 16, ROBE);
  p.ellipse(cx, 35 + b, 10, 12, VOID);
  // the eyes
  for (const d of [-1, 1]) {
    p.rect(cx + d * 5 - 2, 33 + b, 4, 2, EYE);
    p.set(cx + d * 5, 33 + b, EYE_HOT);
    p.set(cx + d * 7, 32 + b, EYE);
  }
  // the crown, with one broken point
  p.rect(cx - 14, 14 + b, 28, 6, GOLD);
  p.hline(cx - 14, cx + 13, 14 + b, GOLD_LIT);
  p.hline(cx - 14, cx + 13, 19 + b, GOLD_DARK);
  for (const [x, h] of [[-12, 9], [-5, 12], [2, 13], [9, 4]] as const) {
    p.poly([cx + x - 2, 14 + b, cx + x + 4, 14 + b, cx + x + 1, 14 - h + b], GOLD);
    p.line(cx + x - 1, 13 + b, cx + x + 1, 14 - h + b, GOLD_LIT);
  }
  for (const x of [-9, 0, 9]) p.rect(cx + x - 1, 16 + b, 3, 2, 0x8a3aff);
  // the clasp: empty settings where the five Dawn Stones should be
  p.rect(cx - 12, 48 + b, 24, 4, GOLD_DARK);
  for (let i = -2; i <= 2; i++) p.rect(cx + i * 5 - 1, 49 + b, 2, 2, INK);
  // long bony hands
  for (const d of [-1, 1]) {
    p.thick(cx + d * 19, 52 + b, cx + d * 27, 72 + b, 7, d < 0 ? ROBE_LIT : ROBE);
    for (let f = 0; f < 4; f++) p.line(cx + d * (24 + f * 2), 75 + b, cx + d * (22 + f * 3), 86 + b - (f === 3 ? 4 : 0), f % 2 ? BONE_DARK : BONE);
    p.rect(cx + d * 27 - 4, 73 + b, 8, 4, BONE);
  }
  p.outline(INK);
  return p;
}

/** Two frames: he breathes, though there is nothing in there to breathe. */
export function kingFrames(): Pix[] {
  return [drawKing(0), drawKing(1)];
}
