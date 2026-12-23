import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/config';
import { SWIM, TIDE_PERIOD, depthIn, stepSwim, strokeTiles, surfaceY, tideAt, type WaterArea } from '../src/systems/water';

const sea: WaterArea = { x0: 0, x1: 160, high: 100, low: 180, bottom: 300, phase: 0 };
const idle = { pressed: false, held: false, sinceStroke: 9999, depth: 60 };
const DT = 1 / 60;

function settle(vy: number, held = false, seconds = 2): number {
  for (let i = 0; i < seconds * 60; i++) vy = stepSwim(vy, { ...idle, held }, DT).vy;
  return vy;
}

describe('the tide', () => {
  it('goes from high to low and back, and stays in range', () => {
    expect(tideAt(0)).toBe(0);
    expect(tideAt(TIDE_PERIOD * 0.6)).toBe(1);
    expect(tideAt(TIDE_PERIOD)).toBe(0);
    for (let i = 0; i <= 500; i++) {
      const t = tideAt((TIDE_PERIOD * i) / 250);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(1);
    }
  });

  it('never jumps: slow enough to keep your feet', () => {
    let last = surfaceY(sea, 0);
    for (let ms = 16; ms <= TIDE_PERIOD; ms += 16) {
      const y = surfaceY(sea, ms);
      expect(Math.abs(y - last)).toBeLessThan(1.5);
      last = y;
    }
  });

  it('waits long enough at low tide to walk across', () => {
    let low = 0;
    for (let ms = 0; ms < TIDE_PERIOD; ms += 50) if (tideAt(ms) === 1) low += 50;
    expect(low).toBeGreaterThan(5000);
  });

  it('leaves still water alone', () => {
    const pool = { ...sea, low: sea.high };
    expect(surfaceY(pool, 0)).toBe(surfaceY(pool, TIDE_PERIOD * 0.6));
  });
});

describe('depth', () => {
  it('knows inside from outside', () => {
    expect(depthIn(sea, 80, 130, 0)).toBe(30);
    expect(depthIn(sea, 80, 90, 0)).toBe(-10);
    expect(depthIn(sea, 200, 130, 0)).toBeNull();
    expect(depthIn(sea, 80, 301, 0)).toBeNull();
  });
});

describe('swimming', () => {
  it('sinks gently, and more gently holding jump', () => {
    expect(settle(0)).toBeCloseTo(SWIM.maxSink, 0);
    expect(settle(0, true)).toBeCloseTo(SWIM.floatSink, 0);
  });

  it('slows a fast dive without stopping it dead', () => {
    const one = stepSwim(PHYSICS.maxFallSpeed, idle, DT).vy;
    expect(one).toBeGreaterThan(PHYSICS.maxFallSpeed * 0.8);
    expect(settle(PHYSICS.maxFallSpeed)).toBeCloseTo(SWIM.maxSink, 0);
  });

  it('strokes as often as you like, but not faster than the gap', () => {
    const go = stepSwim(50, { ...idle, pressed: true }, DT);
    expect(go).toEqual({ vy: -SWIM.stroke, stroke: true, leap: false });
    expect(stepSwim(50, { ...idle, pressed: true, sinceStroke: 20 }, DT).stroke).toBe(false);
  });

  it('rises between one and eight tiles a stroke', () => {
    expect(strokeTiles()).toBeGreaterThan(1);
    expect(strokeTiles()).toBeLessThan(8);
  });

  it('leaps out at the surface with a full jump', () => {
    const out = stepSwim(0, { ...idle, pressed: true, depth: 6 }, DT);
    expect(out.leap).toBe(true);
    expect(out.vy).toBe(-PHYSICS.jumpVelocity);
  });
});
