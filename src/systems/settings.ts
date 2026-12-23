/**
 * Player settings and progress, kept in localStorage. Every read is
 * defensive: a corrupt or missing value falls back to the default.
 */
import { ALL_STARS } from './stars';
import { isHeroId, type HeroId } from '../characters/definitions';

export interface Settings {
  music: number; // 0..1
  sfx: number; // 0..1
  muted: boolean;
  lastHero: HeroId;
  bestScore: number;
  bestTimeMs: number; // 0 = never finished
  touch: 'auto' | 'on' | 'off';
  /** highest level the player may start (beating level n unlocks n + 1) */
  unlocked: number;
  /** per level: which stars have been won (see stars.ts), the best time, and heroes who finished it alone */
  stars: Record<number, number>;
  times: Record<number, number>;
  solo: Record<number, HeroId[]>;
  /** coins brought home and not yet spent, and what they have bought (see upgrades.ts) */
  purse: number;
  upgrades: string[];
  /** what friends see over your hero; missing until you have been asked */
  friendName?: string;
}

/** Every upgrade there is (kept here so this file needs nothing from upgrades.ts; a test keeps the two in step). */
const KNOWN = new Set(['riposte', 'beam', 'aftershock', 'quake', 'pierce', 'double', 'twin', 'bloom', 'longchain', 'carnival', 'blazer', 'fivestar', 'breakfast', 'magnet']);

const KEY = 'five-heroes-settings-v1';

export const DEFAULTS: Settings = {
  music: 0.55,
  sfx: 0.8,
  muted: false,
  lastHero: 'brooklyn',
  bestScore: 0,
  bestTimeMs: 0,
  touch: 'auto',
  unlocked: 1,
  stars: {},
  times: {},
  solo: {},
  purse: 0,
  upgrades: [],
};

/** Keep only the entries of a saved per-level table that make sense. */
function byLevel<T>(v: unknown, ok: (x: unknown) => T | null): Record<number, T> {
  const out: Record<number, T> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, x] of Object.entries(v)) {
    const n = Number(k);
    const good = ok(x);
    if (Number.isInteger(n) && n >= 1 && good !== null) out[n] = good;
  }
  return out;
}

const clamp01 = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const nonNeg = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);

export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULTS };
  let o: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULTS };
    o = parsed as Record<string, unknown>;
  } catch {
    return { ...DEFAULTS };
  }
  const stars = byLevel(o.stars, (x) => (typeof x === 'number' && Number.isInteger(x) && x > 0 ? x & ALL_STARS : null));
  // beating what was the last level unlocks the next one, even if it was added to the game later
  const beaten = Math.max(0, ...Object.keys(stars).map(Number));
  return {
    music: clamp01(o.music, DEFAULTS.music),
    sfx: clamp01(o.sfx, DEFAULTS.sfx),
    muted: typeof o.muted === 'boolean' ? o.muted : DEFAULTS.muted,
    lastHero: isHeroId(o.lastHero) ? o.lastHero : DEFAULTS.lastHero,
    bestScore: nonNeg(o.bestScore, 0),
    bestTimeMs: nonNeg(o.bestTimeMs, 0),
    touch: o.touch === 'on' || o.touch === 'off' ? o.touch : 'auto',
    // players who beat level 1 before progress was saved (they have a best
    // time) get level 2 straight away
    unlocked: Math.max(beaten + 1, typeof o.unlocked === 'number' && Number.isFinite(o.unlocked) && o.unlocked >= 1
      ? Math.floor(o.unlocked)
      : nonNeg(o.bestTimeMs, 0) > 0 ? 2 : 1),
    stars,
    times: byLevel(o.times, (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null)),
    solo: byLevel(o.solo, (x) => (Array.isArray(x) ? [...new Set(x.filter(isHeroId))] : null)),
    purse: Math.floor(nonNeg(o.purse, 0)),
    upgrades: Array.isArray(o.upgrades) ? [...new Set(o.upgrades.filter((x): x is string => typeof x === 'string' && KNOWN.has(x)))] : [],
    ...(typeof o.friendName === 'string' && { friendName: o.friendName.slice(0, 12) }),
  };
}

let cache: Settings | null = null;

export function settings(): Settings {
  if (!cache) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      /* private mode: keep defaults */
    }
    cache = parseSettings(raw);
  }
  return cache;
}

export function saveSettings(patch: Partial<Settings>): Settings {
  cache = { ...settings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: settings still apply for this session */
  }
  return cache;
}
