/**
 * The rules of fighting as a team: swapping heroes mid-fight, hit combos and
 * the TEAM gauge. Pure sums (no Phaser), so tests can load it.
 */
import { HEROES, HERO_ORDER, type HeroId } from '../characters/definitions';

/** A swap can't be repeated for this long, so its moment of safety can't be chained. */
export const TAG_COOLDOWN_MS = 1200;
/** The hero jumping in can't be hurt for this long. */
export const TAG_SAFE_MS = 350;

export const GAUGE_MAX = 100;
/** what fills the TEAM gauge */
export const GAUGE_GAIN = { hit: 4, kill: 8, gem: 6, secret: 15 } as const;

/** A boss takes half as much again from the hero it is weak to. */
export const WEAK_MULTIPLIER = 1.5;

/** The hero `step` places along the line-up, wrapping round. */
export function nextHero(from: HeroId, step: number): HeroId {
  const n = HERO_ORDER.length;
  return HERO_ORDER[(((HERO_ORDER.indexOf(from) + step) % n) + n) % n];
}

/**
 * The team shares its wounds. A hero with half their hearts left hands over
 * to a hero with half of theirs. `ratio` is the exact share left (0-1), kept
 * between swaps so that rounding never gives hearts away or takes them.
 */
export function heartsFor(ratio: number, id: HeroId): number {
  if (ratio <= 0) return 0;
  const max = HEROES[id].maxHealth;
  return Math.max(1, Math.min(max, Math.round(ratio * max)));
}

export function weakDamage(damage: number): number {
  return Math.ceil(damage * WEAK_MULTIPLIER);
}

export function fillGauge(gauge: number, gain: number): number {
  return Math.max(0, Math.min(GAUGE_MAX, gauge + gain));
}

const CHEERS: [number, string][] = [[5, 'NICE!'], [10, 'SMASHING!'], [20, 'HEROIC!'], [35, 'UNSTOPPABLE!'], [50, 'LEGENDARY!']];

/** Hits in a row without a long gap and without being hurt. */
export class Combo {
  count = 0;
  best = 0;
  private until = 0;

  constructor(readonly windowMs = 2400) {}

  /** Count one hit. Returns a cheer when a milestone is reached. */
  hit(now: number): string | null {
    if (now > this.until) this.count = 0;
    this.count++;
    this.best = Math.max(this.best, this.count);
    this.until = now + this.windowMs;
    return CHEERS.find(([n]) => n === this.count)?.[1] ?? null;
  }

  /** Hits in the combo still running now (0 once it has lapsed). */
  live(now: number): number {
    return now <= this.until ? this.count : 0;
  }

  /** How much of the time to land the next hit is left, 0-1. */
  left(now: number): number {
    return Math.max(0, Math.min(1, (this.until - now) / this.windowMs));
  }

  break(): void {
    this.count = 0;
    this.until = 0;
  }
}
