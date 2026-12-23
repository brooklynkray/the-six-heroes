import { describe, it, expect } from 'vitest';
import { Combo, fillGauge, heartsFor, nextHero, weakDamage, GAUGE_MAX, TAG_COOLDOWN_MS, TAG_SAFE_MS } from '../src/systems/team';
import { HEROES, HERO_ORDER } from '../src/characters/definitions';

describe('swapping heroes', () => {
  it('goes round all six and back', () => {
    let id = HERO_ORDER[0];
    const seen = new Set([id]);
    for (let i = 0; i < 5; i++) seen.add((id = nextHero(id, 1)));
    expect(seen.size).toBe(6);
    expect(nextHero(id, 1)).toBe(HERO_ORDER[0]);
    expect(nextHero(HERO_ORDER[0], -1)).toBe(HERO_ORDER[5]);
  });
  it('shares wounds: full stays full, gone stays gone, and nobody jumps in with no hearts', () => {
    for (const id of HERO_ORDER) {
      expect(heartsFor(1, id)).toBe(HEROES[id].maxHealth);
      expect(heartsFor(0, id)).toBe(0);
      expect(heartsFor(0.01, id)).toBe(1);
    }
  });
  it('gives each hero back exactly the hearts they left with', () => {
    for (const id of HERO_ORDER) for (let h = 1; h <= HEROES[id].maxHealth; h++) expect(heartsFor(h / HEROES[id].maxHealth, id)).toBe(h);
  });
  it('cannot be chained to stay safe for ever', () => {
    expect(TAG_COOLDOWN_MS).toBeGreaterThan(TAG_SAFE_MS * 2);
  });
});

describe('team gauge and weaknesses', () => {
  it('stays between empty and full', () => {
    expect(fillGauge(98, 8)).toBe(GAUGE_MAX);
    expect(fillGauge(3, -8)).toBe(0);
  });
  it('a weak spot always hurts more, even for the lightest hit', () => {
    for (const d of [1, 2, 3, 6]) expect(weakDamage(d)).toBeGreaterThan(d);
  });
});

describe('combos', () => {
  it('counts hits, cheers at five, and lapses after a gap', () => {
    const c = new Combo(1000);
    const cheers = [0, 100, 200, 300, 400].map((t) => c.hit(t));
    expect(cheers).toEqual([null, null, null, null, 'NICE!']);
    expect(c.live(1300)).toBe(5);
    expect(c.live(1401)).toBe(0);
    c.hit(3000);
    expect(c.count).toBe(1);
    expect(c.best).toBe(5);
  });
  it('is broken by being hurt, but remembers the best', () => {
    const c = new Combo();
    c.hit(0);
    c.hit(10);
    c.break();
    expect(c.live(20)).toBe(0);
    expect(c.best).toBe(2);
  });
});
