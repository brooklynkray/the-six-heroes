/**
 * The Long Dark, as numbers. The heroes carry a little light that runs down
 * when they are away from a burning lamp and comes back quickly beside one.
 * Pure functions, so its fairness can be tested without Phaser.
 */
export const GLOOM = {
  /** from full to nothing */
  drainMs: 6500,
  /** from nothing to full, standing by a lamp */
  fillMs: 550,
  /** how far a burning lamp keeps the dark off, in pixels */
  lamp: 104,
  /** how far you see, with a full light and with none */
  bright: 138,
  dim: 30,
  /** with no light at all: how long before the dark bites, and how often after that */
  graceMs: 1500,
  biteMs: 2300,
} as const;

/** The light after `dt` ms, 0-1. */
export function stepLight(light: number, byLamp: boolean, dt: number): number {
  return Math.min(1, Math.max(0, light + (byLamp ? dt / GLOOM.fillMs : -dt / GLOOM.drainMs)));
}

/** How far you can see. It holds up well at first, then closes in. */
export function lightRadius(light: number): number {
  return GLOOM.dim + (GLOOM.bright - GLOOM.dim) * Math.pow(light, 0.7);
}

export const byLamp = (x: number, y: number, lamps: readonly { x: number; y: number; lit: boolean }[]): boolean =>
  lamps.some((l) => l.lit && Math.hypot(l.x - x, l.y - y) < GLOOM.lamp);
