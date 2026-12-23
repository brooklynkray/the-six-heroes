import { describe, it, expect } from 'vitest';
import { parseRun, type RunSave } from '../src/systems/runSave';
import { ALL_STARS, STAR, countStars, starsFor } from '../src/systems/stars';
import { parseSettings } from '../src/systems/settings';

const run: RunSave = {
  level: 2, size: 200, hero: 'mimi', solo: null, checkpoint: { x: 100, y: 200 }, taken: [3, 9], secrets: ['wall', 'e9'], hasKey: true,
  lives: 2, coins: 10, gems: 1, score: 900, kills: 4, deaths: 1, elapsed: 60000, gauge: 40, bestCombo: 7,
};

describe('saved runs', () => {
  it('come back exactly as they were', () => {
    expect(parseRun(JSON.stringify(run))).toEqual(run);
  });
  it('are thrown away if anything is damaged', () => {
    const bad: object[] = [{ hero: 'mario' }, { lives: 0 }, { taken: 'all' }, { taken: ['x'] }, { checkpoint: null }, { checkpoint: { x: 'a', y: 1 } }, { score: null }, { level: 0 }, { secrets: [1] }];
    for (const b of bad) expect(parseRun(JSON.stringify({ ...run, ...b })), JSON.stringify(b)).toBeNull();
    for (const raw of [null, '', 'nope', '[]', 'null', '7']) expect(parseRun(raw)).toBeNull();
  });
});

describe('stars', () => {
  it('has one for finishing, one for every secret, one for losing no lives', () => {
    expect(starsFor({ secrets: 1, secretsTotal: 3, deaths: 2 })).toBe(STAR.cleared);
    expect(starsFor({ secrets: 3, secretsTotal: 3, deaths: 1 })).toBe(STAR.cleared | STAR.secrets);
    expect(countStars(starsFor({ secrets: 3, secretsTotal: 3, deaths: 0 }))).toBe(3);
  });
});

describe('records in the settings', () => {
  it('older saves without any records still load', () => {
    const s = parseSettings(JSON.stringify({ unlocked: 3, bestScore: 5 }));
    expect(s.unlocked).toBe(3);
    expect(s.stars).toEqual({});
  });
  it('keeps good records and drops nonsense', () => {
    const s = parseSettings(JSON.stringify({ stars: { 1: 7, 2: 99, x: 1 }, times: { 1: 1234, 2: -4 }, solo: { 1: ['mimi', 'mario', 'mimi'] }, films: ['1-intro', 4] }));
    expect(s.stars[1]).toBe(ALL_STARS);
    expect(s.stars[2]).toBe(99 & ALL_STARS);
    expect(Object.keys(s.stars)).toEqual(['1', '2']);
    expect(s.times).toEqual({ 1: 1234 });
    expect(s.solo[1]).toEqual(['mimi']);
    // the list of films already seen, from before they always played, is dropped
    expect(s).not.toHaveProperty('films');
  });
});
