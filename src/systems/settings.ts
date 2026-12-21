/**
 * Player settings and progress, kept in localStorage. Every read is
 * defensive: a corrupt or missing value falls back to the default.
 */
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
}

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
};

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
    unlocked: typeof o.unlocked === 'number' && Number.isFinite(o.unlocked) && o.unlocked >= 1
      ? Math.floor(o.unlocked)
      : nonNeg(o.bestTimeMs, 0) > 0 ? 2 : 1,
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
