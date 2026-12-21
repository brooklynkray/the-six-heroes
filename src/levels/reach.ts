/**
 * Level QA: a conservative reachability search over standing spots.
 *
 * A hero needs 3 free rows of headroom. From a standing spot they can walk,
 * drop off ledges, or jump to any standing spot up to MAX_UP rows higher and
 * MAX_ACROSS columns away. These limits sit well inside the real jump (about
 * 4.3 tiles high, 5.8 across for the slowest hero), so a level that passes
 * this check is comfortably completable by every hero.
 */
import { SOLID, STANDABLE, type LevelData } from './types';

export const MAX_UP = 3;
export const MAX_ACROSS = 4;
const HEAD = 3;

function cell(l: LevelData, x: number, y: number): string {
  if (x < 0 || x >= l.width || y < 0) return '#';
  if (y >= l.height) return '.';
  return l.grid[y][x];
}

/** Can a hero's body occupy column x with feet in row y? */
export function free(l: LevelData, x: number, y: number): boolean {
  for (let k = 0; k < HEAD; k++) {
    const c = cell(l, x, y - k);
    if (SOLID.has(c) || c === '^') return false;
  }
  return true;
}

export function canStand(l: LevelData, x: number, y: number): boolean {
  return free(l, x, y) && STANDABLE.has(cell(l, x, y + 1)) && cell(l, x, y) !== '=';
}

const key = (x: number, y: number) => y * 10000 + x;

/** All standing spots reachable from (sx, sy). */
export function reachable(l: LevelData, sx: number, sy: number): Set<number> {
  const seen = new Set<number>();
  const queue: [number, number][] = [];
  const push = (x: number, y: number) => {
    const k = key(x, y);
    if (!seen.has(k)) {
      seen.add(k);
      queue.push([x, y]);
    }
  };
  if (canStand(l, sx, sy)) push(sx, sy);
  while (queue.length) {
    const [x, y] = queue.shift()!;
    // clear space above for a jump?
    let up = 0;
    while (up < MAX_UP && free(l, x, y - up - 1)) up++;
    for (let dx = -MAX_ACROSS; dx <= MAX_ACROSS; dx++) {
      const nx = x + dx;
      if (nx < 0 || nx >= l.width) continue;
      // the column we fly through must be open at our height or above
      let blocked = false;
      const step = Math.sign(dx);
      for (let cx = x + step; cx !== nx + step && dx !== 0; cx += step) {
        let open = false;
        for (let h = 0; h <= up; h++) if (free(l, cx, y - h)) open = true;
        if (!open) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      // land anywhere from `up` rows above down to the bottom of the map
      for (let ny = y - up; ny < l.height; ny++) {
        if (ny < y - up) continue;
        if (canStand(l, nx, ny)) {
          push(nx, ny);
          if (ny >= y) break; // first landing spot when falling
        }
        if (ny >= y && !free(l, nx, ny)) break;
      }
    }
  }
  return seen;
}

export function isReachable(set: Set<number>, x: number, y: number): boolean {
  return set.has(key(x, y));
}
