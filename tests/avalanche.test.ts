import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/characters/definitions';
import { AVALANCHE_START_GAP, avalancheSpeed } from '../src/systems/avalanche';

const slowest = Math.min(...Object.values(HEROES).map((h) => h.speed));

/** Seconds until it catches a hero moving at `speed`, or null if it hasn't after a minute. */
function caughtAfter(speed: number): number | null {
  let gap = AVALANCHE_START_GAP;
  for (let t = 0; t < 60; t += 1 / 60) {
    gap += (speed - avalancheSpeed(gap)) / 60;
    if (gap <= 0) return t;
  }
  return null;
}

describe('the avalanche', () => {
  it('never catches a hero who keeps running, even the slowest', () => {
    expect(caughtAfter(slowest)).toBeNull();
  });
  it('still leaves room for stumbles: three quarters of full speed survives', () => {
    expect(caughtAfter(slowest * 0.75)).toBeNull();
  });
  it('does catch anyone who stops', () => {
    expect(caughtAfter(0)).toBeLessThan(4);
  });
  it('gets faster the further it falls behind', () => {
    for (let g = -100; g < 800; g += 10) expect(avalancheSpeed(g + 10)).toBeGreaterThanOrEqual(avalancheSpeed(g));
  });
});
