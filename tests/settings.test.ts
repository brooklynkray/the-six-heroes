import { describe, it, expect } from 'vitest';
import { parseSettings } from '../src/systems/settings';

describe('settings', () => {
  it('falls back to defaults for missing or broken data', () => {
    for (const raw of [null, '', 'not json', '[]', '42', '{"music":"loud"}']) {
      const s = parseSettings(raw);
      expect(s.music).toBeGreaterThanOrEqual(0);
      expect(s.music).toBeLessThanOrEqual(1);
      expect(s.lastHero).toBe('brooklyn');
      expect(s.touch).toBe('auto');
    }
  });
  it('clamps volumes and rejects unknown heroes', () => {
    const s = parseSettings(JSON.stringify({ music: 7, sfx: -2, lastHero: 'mario', bestScore: 900 }));
    expect(s.music).toBeLessThanOrEqual(1);
    expect(s.sfx).toBeGreaterThanOrEqual(0);
    expect(s.lastHero).toBe('brooklyn');
    expect(s.bestScore).toBe(900);
  });
  it('keeps valid choices', () => {
    const s = parseSettings(JSON.stringify({ lastHero: 'sofia', muted: true, touch: 'on' }));
    expect(s.lastHero).toBe('sofia');
    expect(s.muted).toBe(true);
    expect(s.touch).toBe('on');
  });
  it('unlocks level 2 for players who already beat level 1 (they have a best time)', () => {
    expect(parseSettings(JSON.stringify({ bestTimeMs: 0 })).unlocked).toBe(1);
    expect(parseSettings(JSON.stringify({ bestTimeMs: 250000 })).unlocked).toBe(2);
  });
  it('opens a new level for players who had already beaten the one before it', () => {
    expect(parseSettings(JSON.stringify({ unlocked: 3, stars: { 1: 1, 2: 1, 3: 5 } })).unlocked).toBe(4);
    expect(parseSettings(JSON.stringify({ unlocked: 3, stars: { 1: 1, 2: 1 } })).unlocked).toBe(3);
  });
  it('keeps a saved unlock and rejects nonsense', () => {
    expect(parseSettings(JSON.stringify({ unlocked: 2 })).unlocked).toBe(2);
    expect(parseSettings(JSON.stringify({ unlocked: -3 })).unlocked).toBe(1);
    expect(parseSettings(JSON.stringify({ unlocked: 'x' })).unlocked).toBe(1);
  });
});
