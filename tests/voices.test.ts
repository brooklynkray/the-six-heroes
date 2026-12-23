import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../src/art/font';
import { HERO_ORDER } from '../src/characters/definitions';
import { MAX_BARK, MOMENTS, VOICES, pickBark } from '../src/story/voices';

describe('what the heroes shout', () => {
  it('gives every hero at least three lines for every moment, all short enough to read in a fight', () => {
    for (const id of HERO_ORDER) for (const m of MOMENTS) {
      const lines = VOICES[id][m];
      expect(new Set(lines).size, `${id} ${m}`).toBeGreaterThanOrEqual(3);
      for (const l of lines) {
        expect(l.length, l).toBeLessThanOrEqual(MAX_BARK);
        for (const ch of l.toUpperCase()) if (ch !== ' ') expect(FONT_CHARS, `${ch} in ${l}`).toContain(ch);
      }
    }
  });
  it('gives everyone their own voice: no line is shared', () => {
    const all = HERO_ORDER.flatMap((id) => [...new Set(MOMENTS.flatMap((m) => VOICES[id][m]))]);
    expect(new Set(all).size).toBe(all.length);
  });
  it('never says the same thing twice in a row', () => {
    for (const id of HERO_ORDER) for (const m of MOMENTS) for (const last of VOICES[id][m]) for (const r of [0, 0.5, 0.999]) expect(pickBark(id, m, last, r)).not.toBe(last);
  });
});
