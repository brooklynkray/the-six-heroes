/** Layout of the on-screen buttons and which button a touch means (no Phaser, so tests can load it). */
import type { Action } from '../systems/controls';
import { VIEW_W, VIEW_H } from '../config';

const W = VIEW_W;
const H = VIEW_H;

export interface Btn {
  action: Action;
  x: number;
  y: number;
  r: number;
  label: string;
  tint: number;
}


/** Where the pause button sits (the HUD puts the fullscreen button next to it). */
export const TOUCH_PAUSE = { x: W - 24, y: 52, r: 15 };

const MOVE_SPLIT_X = 92; // left of this = left, right of it = right
const MOVE_ZONE_MAX_X = 215; // the move pad reaches this far right
const ACTION_ZONE_MIN_X = 400; // touches right of this go to the action buttons
const ZONE_MIN_Y = 110; // touches above this (the HUD and the sky) are ignored

export const BUTTONS: Btn[] = [
  { action: 'left', x: 50, y: H - 58, r: 36, label: '', tint: 0xffffff },
  { action: 'right', x: 134, y: H - 58, r: 36, label: '', tint: 0xffffff },
  { action: 'jump', x: W - 56, y: H - 66, r: 42, label: 'JUMP', tint: 0x9fe3ff },
  { action: 'attack', x: W - 146, y: H - 44, r: 33, label: 'HIT', tint: 0xffd86a },
  { action: 'special', x: W - 122, y: H - 138, r: 27, label: 'POW', tint: 0xff8ac8 },
  { action: 'tag', x: W - 208, y: H - 100, r: 22, label: 'SWAP', tint: 0x9ff0a8 },
  { action: 'team', x: W - 44, y: H - 152, r: 26, label: 'TEAM', tint: 0xffa040 },
  { action: 'pause', x: TOUCH_PAUSE.x, y: TOUCH_PAUSE.y, r: TOUCH_PAUSE.r, label: '', tint: 0xffffff },
];

const RIGHT_SIDE: ReadonlySet<Action> = new Set<Action>(['jump', 'attack', 'special', 'tag', 'team']);

/**
 * Which action a touch at game coordinates (x, y) means. The TEAM button only
 * exists while the TEAM gauge is full; until then its space belongs to its neighbours.
 */
export function actionAt(x: number, y: number, teamReady = false): Action | null {
  if (Math.hypot(x - TOUCH_PAUSE.x, y - TOUCH_PAUSE.y) <= TOUCH_PAUSE.r + 10) return 'pause';
  if (y < ZONE_MIN_Y) return null;
  if (x < MOVE_ZONE_MAX_X) return x < MOVE_SPLIT_X ? 'left' : 'right';
  if (x > ACTION_ZONE_MIN_X) {
    let best: Btn | null = null;
    let bestD = Infinity;
    for (const b of BUTTONS) {
      if (!RIGHT_SIDE.has(b.action) || (b.action === 'team' && !teamReady)) continue;
      // distance relative to the button's size, so the big JUMP button wins ties
      const d = Math.hypot(x - b.x, y - b.y) / b.r;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best?.action ?? null;
  }
  return null;
}

