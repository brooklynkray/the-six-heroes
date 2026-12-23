/**
 * Level QA: a conservative reachability search over standing spots.
 *
 * A hero needs 3 free rows of headroom. From a standing spot they can walk,
 * drop off ledges, or jump to any standing spot up to MAX_UP rows higher and
 * MAX_ACROSS columns away. These limits sit well inside the real jump (about
 * 4.3 tiles high, 5.8 across for the slowest hero), so a level that passes
 * this check is comfortably completable by every hero.
 *
 * Harder levels (LevelData.rules) allow longer jumps that need the double
 * jump: still well inside it (about 7.5 tiles high, 9 across).
 *
 * Level 3: crumbling slabs count as planks, and a taiko drum throws you from
 * beside or on top of it up to its apex, where you can still jump.
 *
 * Level 4: under water you can swim to any open space next to you, and leap
 * out from the surface at high tide (the tide always comes back in).
 *
 * Level 5: the Naga carries you from one bank of the river to the other.
 *
 * Level 2 machinery counts too: a gravity lift carries you from its foot to
 * its top (where you hover and can step sideways, but not jump again), and a
 * moving platform is something to stand on at either end of its trip, riding
 * from one end to the other.
 */
import { SOLID, STANDABLE, type LevelData } from './types';

export const MAX_UP = 3;
export const MAX_ACROSS = 4;
const HEAD = 3;

/** Platforms drawn into the grid at both ends of their trip, as planks. */
const overlays = new WeakMap<LevelData, Map<number, string>>();

function overlay(l: LevelData): Map<number, string> {
  let m = overlays.get(l);
  if (!m) {
    m = new Map();
    for (const e of l.entities) {
      if (e.type === 'crumble') for (let i = 0; i < (e.w ?? 1); i++) m.set(key(e.x + i, e.y), '=');
      if (e.type !== 'mover') continue;
      for (let i = 0; i < (e.w ?? 1); i++) {
        m.set(key(e.x + i, e.y), '=');
        m.set(key(e.x + i + (e.dx ?? 0), e.y + (e.dy ?? 0)), '=');
      }
    }
    overlays.set(l, m);
  }
  return m;
}

function cell(l: LevelData, x: number, y: number): string {
  if (x < 0 || x >= l.width || y < 0) return '#';
  if (y >= l.height) return '.';
  const c = l.grid[y][x];
  return c === '.' ? (overlay(l).get(key(x, y)) ?? c) : c;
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

/** Is a hero with feet in row y under water here, at high tide? 'top' is near enough the surface to leap out. */
function water(l: LevelData, x: number, y: number): 'deep' | 'top' | null {
  for (const e of l.entities) {
    if (e.type !== 'water' || x < e.x || x >= e.x + (e.w ?? 1) || y > e.y || y < e.to! + 1) continue;
    return y <= e.to! + 1 ? 'top' : 'deep';
  }
  return null;
}

const key = (x: number, y: number) => y * 10000 + x;

/** All standing spots reachable from (sx, sy). */
export function reachable(l: LevelData, sx: number, sy: number): Set<number> {
  const seen = new Set<number>();
  /** spots where you hover (top of a lift) rather than stand: no jumping from them */
  const hover = new Set<number>();
  const queue: [number, number][] = [];
  const push = (x: number, y: number) => {
    const k = key(x, y);
    if (!seen.has(k)) {
      seen.add(k);
      queue.push([x, y]);
    }
  };
  // rides: from a spot to where the machine takes you
  const rides = new Map<number, [number, number][]>();
  const ride = (fx: number, fy: number, tx: number, ty: number) => {
    const k = key(fx, fy);
    if (!rides.has(k)) rides.set(k, []);
    rides.get(k)!.push([tx, ty]);
  };
  for (const e of l.entities) {
    const w = e.w ?? 1;
    if (e.type === 'mover') {
      for (let i = 0; i < w; i++) {
        const ax = e.x + i;
        const ay = e.y - 1;
        const bx = ax + (e.dx ?? 0);
        const by = ay + (e.dy ?? 0);
        ride(ax, ay, bx, by);
        ride(bx, by, ax, ay);
      }
    } else if (e.type === 'climb') {
      // wall jumps carry you from anywhere in the shaft to its top
      for (let i = 0; i < w; i++) for (let y = e.to!; y <= e.y; y++) {
        ride(e.x + i, y, e.x + i, Math.max(e.to!, y - 1));
        hover.add(key(e.x + i, y));
      }
    } else if (e.type === 'river') {
      ride(e.x, e.y, e.x + e.dx!, e.y);
    } else if (e.type === 'drum') {
      for (const dx of [-1, 0, 1]) ride(e.x + dx, e.y, e.x, e.to!);
    } else if (e.type === 'lift') {
      // anywhere in the beam floats you to the top
      for (let i = 0; i < w; i++) {
        for (let y = e.to!; y <= e.y; y++) ride(e.x + i, y, e.x + i, e.to!);
        hover.add(key(e.x + i, e.to!));
      }
    }
  }

  const MAX_U = l.rules?.maxUp ?? MAX_UP;
  const MAX_A = l.rules?.maxAcross ?? MAX_ACROSS;
  if (canStand(l, sx, sy)) push(sx, sy);
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [tx, ty] of rides.get(key(x, y)) ?? []) push(tx, ty);
    const wet = water(l, x, y);
    if (wet) for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (water(l, nx, ny) && free(l, nx, ny)) push(nx, ny);
    if (wet === 'deep') continue;
    // clear space above for a jump? (none when hovering at the top of a lift)
    let up = 0;
    const maxUp = hover.has(key(x, y)) && !canStand(l, x, y) ? 1 : MAX_U;
    while (up < maxUp && free(l, x, y - up - 1)) up++;
    for (let dx = -MAX_A; dx <= MAX_A; dx++) {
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
        if (canStand(l, nx, ny)) {
          push(nx, ny);
          if (ny >= y) break; // first landing spot when falling
        }
        // falling into water: from there you swim
        if (ny > y && free(l, nx, ny) && water(l, nx, ny)) {
          push(nx, ny);
          break;
        }
        // falling through a lift beam carries you up instead
        if (ny > y && free(l, nx, ny)) {
          for (const [rx, ry] of rides.get(key(nx, ny)) ?? []) if (rx === nx && ry < ny && hover.has(key(rx, ry))) push(rx, ry);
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
