/**
 * The avalanche on the mountain: a wall of snow that chases the heroes
 * downhill. Pure functions, so its fairness can be tested without Phaser.
 *
 * It is always exciting and never hopeless: the closer it gets the slower it
 * comes, so even the slowest hero stays ahead by keeping moving, and it
 * hurries when it falls behind, so nobody can stroll.
 */

/** The rumble before it breaks loose. */
export const AVALANCHE_WARN_MS = 1100;
/** How far behind the hero it starts, and how far it falls back after catching someone, in pixels. */
export const AVALANCHE_START_GAP = 230;
export const AVALANCHE_RECOIL = 150;

const CLOSE = 50;
const FAR = 135;
const SLOWEST = 84;
const CRUISE = 138;
const FASTEST = 230;

/** Speed in px/s when the front is `gap` pixels behind the hero. */
export function avalancheSpeed(gap: number): number {
  if (gap <= CLOSE) return SLOWEST;
  if (gap <= FAR) return SLOWEST + ((gap - CLOSE) / (FAR - CLOSE)) * (CRUISE - SLOWEST);
  return Math.min(FASTEST, CRUISE + (gap - FAR) * 0.9);
}
