/**
 * An adventure in progress, saved at every checkpoint so closing the tab (or
 * running out of lives) never loses it. Things in the level are remembered by
 * their place in its entity list, so nothing can be collected twice.
 */
import { isHeroId, type HeroId } from '../characters/definitions';

export interface RunSave {
  level: number;
  /** how many entities the level had: if it has been rebuilt since, the save no longer fits */
  size: number;
  hero: HeroId;
  /** set while only one hero has played the whole level */
  solo: HeroId | null;
  checkpoint: { x: number; y: number };
  /** entities already collected, opened or defeated */
  taken: number[];
  secrets: string[];
  hasKey: boolean;
  lives: number;
  coins: number;
  gems: number;
  score: number;
  kills: number;
  deaths: number;
  elapsed: number;
  gauge: number;
  bestCombo: number;
}

const KEY = 'six-heroes-run-v1';

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** A saved run, or null if it is missing or damaged in any way. */
export function parseRun(raw: string | null): RunSave | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<RunSave> | null;
    if (!o || typeof o !== 'object') return null;
    const counts = [o.level, o.size, o.lives, o.coins, o.gems, o.score, o.kills, o.deaths, o.elapsed, o.gauge, o.bestCombo];
    if (!counts.every(num) || !isHeroId(o.hero)) return null;
    if (!o.checkpoint || !num(o.checkpoint.x) || !num(o.checkpoint.y)) return null;
    if (!Array.isArray(o.taken) || !o.taken.every(num)) return null;
    if (!Array.isArray(o.secrets) || !o.secrets.every((s) => typeof s === 'string')) return null;
    if (o.lives! < 1 || o.level! < 1) return null;
    return { ...(o as RunSave), solo: isHeroId(o.solo) ? o.solo : null, hasKey: o.hasKey === true };
  } catch {
    return null;
  }
}

export function loadRun(): RunSave | null {
  try {
    return parseRun(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveRun(run: RunSave): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(run));
  } catch {
    /* storage blocked or full: the game still plays, it just can't be continued */
  }
}

export function clearRun(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

// ------------------------------------------------------------------ with friends
/** How far a party got. Everybody keeps a copy, so whoever opens the next party can carry on from it. */
export interface PartySave {
  level: number;
  size: number;
  taken: number[];
  /** checkpoints, lamps and the secret room, as Coop numbers them */
  flags: number[];
}

const PARTY_KEY = 'six-heroes-party-run-v1';

export function parsePartySave(raw: string | null): PartySave | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<PartySave> | null;
    const ids = (a: unknown, below: number): a is number[] => Array.isArray(a) && a.every((n) => Number.isInteger(n) && n >= 0 && n < below);
    if (!o || typeof o !== 'object' || !num(o.level) || o.level < 1 || !num(o.size) || !ids(o.taken, o.size) || !ids(o.flags, 100) || !o.flags.length) return null;
    return { level: o.level, size: o.size, taken: o.taken, flags: o.flags };
  } catch {
    return null;
  }
}

export function loadPartySave(level: number): PartySave | null {
  try {
    const s = parsePartySave(localStorage.getItem(PARTY_KEY));
    return s?.level === level ? s : null;
  } catch {
    return null;
  }
}

/** null: that level is finished, there is nothing left to carry on with. */
export function savePartySave(s: PartySave | null): void {
  try {
    if (s) localStorage.setItem(PARTY_KEY, JSON.stringify(s));
    else localStorage.removeItem(PARTY_KEY);
  } catch {
    /* storage blocked: next time starts from the beginning */
  }
}
