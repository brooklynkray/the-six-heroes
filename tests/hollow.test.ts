import { describe, expect, it } from 'vitest';
import { GLOOM, byLamp, lightRadius, stepLight } from '../src/systems/gloom';
import { DREAD_AT, LANTERNS, WAVES, strung } from '../src/systems/river';
import { THAI_MEANING } from '../src/ui/thaiMeaning';
import { THAI_PHRASES } from '../src/art/thai';
import { LEVELS } from '../src/levels';
import { FONT_CHARS } from '../src/art/font';

describe('the Long Dark', () => {
  it('drains slowly, fills quickly and never leaves 0 to 1', () => {
    expect(stepLight(1, false, GLOOM.drainMs / 2)).toBeCloseTo(0.5);
    expect(stepLight(0, true, GLOOM.fillMs)).toBe(1);
    expect(stepLight(0.01, false, 9999)).toBe(0);
  });
  it('always lets you see yourself, and closes in as the light goes', () => {
    expect(lightRadius(0)).toBeGreaterThanOrEqual(26);
    expect(lightRadius(1)).toBeGreaterThan(lightRadius(0.5));
  });
  it('only a burning lamp keeps the dark off', () => {
    expect(byLamp(0, 0, [{ x: 10, y: 0, lit: false }])).toBe(false);
    expect(byLamp(0, 0, [{ x: 10, y: 0, lit: true }])).toBe(true);
  });
  it('every lamp can be reached from the one before with light to spare', () => {
    const lamps = LEVELS[4].build().entities.filter((e) => e.type === 'brazier' && e.text !== 'throne');
    expect(lamps.length).toBeGreaterThan(4);
    // a hero runs about nine tiles a second; allow twice the straight line for climbing
    lamps.slice(1).forEach((l, i) => expect(((Math.abs(l.x - lamps[i].x) + Math.abs(l.y - lamps[i].y)) * 2) / 9).toBeLessThan((GLOOM.drainMs + GLOOM.graceMs) / 1000));
  });
});

describe('the River of Lanterns', () => {
  it('never goes quiet for long, and is over before the Dread arrives', () => {
    WAVES.slice(1).forEach((w, i) => expect(w.at - WAVES[i].at).toBeLessThanOrEqual(7));
    expect(WAVES[WAVES.length - 1].at).toBeLessThan(DREAD_AT - 5);
  });
  it('hangs every lantern where a Naga can get to it', () => {
    for (const w of WAVES) for (let i = 0; i < w.n; i++) {
      const { y } = strung(w, i);
      if (w.kind === 'lanterns') { expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(0.95); }
    }
    expect(LANTERNS).toBeGreaterThan(20);
  });
});

describe("Sofia's Thai", () => {
  it('always comes with how to say it and what it means', () => {
    for (const k of THAI_PHRASES) {
      const m = THAI_MEANING[k];
      expect(m.say.length).toBeGreaterThan(2);
      expect(m.means.length).toBeGreaterThan(2);
      for (const c of (m.say + m.means).toUpperCase()) expect(FONT_CHARS).toContain(c);
    }
  });
});
