/**
 * Gliding platforms when friends share a level: where one is depends only on
 * the clock everybody shares, so it is in the same place on every screen.
 */
export const MOVER_SPEED = 55;
export const MOVER_WAIT = 700;

/** How far from its first end to its other end (0 to 1), for ends `length` pixels apart. */
export function moverAt(clock: number, length: number): number {
  if (length < 1) return 0;
  const leg = (length / MOVER_SPEED) * 1000;
  const half = leg + MOVER_WAIT;
  const t = ((clock % (half * 2)) + half * 2) % (half * 2);
  const there = Math.min(1, (t % half) / leg);
  return t < half ? there : 1 - there;
}
