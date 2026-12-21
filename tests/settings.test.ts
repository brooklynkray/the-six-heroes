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
});
