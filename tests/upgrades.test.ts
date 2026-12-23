import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../src/art/font';
import { HERO_ORDER } from '../src/characters/definitions';
import { parseSettings } from '../src/systems/settings';
import { UPGRADES, canBuy, needs } from '../src/systems/upgrades';

describe('the rum shop', () => {
  it('has two moves for every hero and two for the team', () => {
    for (const who of [...HERO_ORDER, 'team']) expect(UPGRADES.filter((u) => u.who === who).length, who).toBe(2);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
  });
  it('fits its words on the cards, in letters the font has', () => {
    for (const u of UPGRADES) {
      expect(u.name.length).toBeLessThanOrEqual(22);
      for (const ch of (u.name + u.text).toUpperCase()) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
    }
  });
  it('only sells what you can afford, once, and in order', () => {
    expect(canBuy('riposte', 79, [])).toBe('poor');
    expect(canBuy('riposte', 80, [])).toBe('ok');
    expect(canBuy('riposte', 999, ['riposte'])).toBe('owned');
    expect(canBuy('beam', 999, [])).toBe('locked');
    expect(canBuy('beam', 999, ['riposte'])).toBe('ok');
    expect(needs('magnet')).toBeNull();
  });
  it('remembers every upgrade there is', () => {
    const all = UPGRADES.map((u) => u.id);
    expect(parseSettings(JSON.stringify({ upgrades: all })).upgrades).toEqual(all);
  });
  it('survives a damaged save file', () => {
    const s = parseSettings(JSON.stringify({ purse: -5, upgrades: ['beam', 'riposte', 'riposte', 'jetpack', 7] }));
    expect(s.purse).toBe(0);
    expect(s.upgrades).toEqual(['beam', 'riposte']);
    expect(parseSettings(JSON.stringify({ purse: 'lots', upgrades: 'all' }))).toMatchObject({ purse: 0, upgrades: [] });
  });
});
