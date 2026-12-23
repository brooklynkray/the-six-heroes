import { describe, expect, it } from 'vitest';
import { THEMES, parseLine } from '../src/audio/music';
import { BLIZZARD, blizzardAt } from '../src/systems/storm-times';

describe('the music', () => {
  it('has verses exactly as long as the tune they stand in for', () => {
    for (const [name, t] of Object.entries(THEMES)) if (t.verse) expect(parseLine(t.verse).steps, name).toBe(parseLine(t.lead).steps);
  });
  it('never lets a tune and its bass drift apart', () => {
    for (const [name, t] of Object.entries(THEMES)) expect(parseLine(t.bass).steps, name).toBe(parseLine(t.lead).steps);
  });
});

describe('blizzards', () => {
  it('always lean over before they blow, and leave plenty of calm', () => {
    let last = blizzardAt(0);
    let calm = 0;
    for (let t = 0; t < BLIZZARD.every * 2; t += 100) {
      const s = blizzardAt(t);
      if (s === 'blow' && last !== 'blow') expect(last).toBe('warn');
      if (s === 'calm') calm++;
      last = s;
    }
    expect(calm * 100).toBeGreaterThan(BLIZZARD.every * 2 * 0.7);
  });
});
