/** The three stars of a level. Each can be won on a different run and is kept for good. */
export const STAR = { cleared: 1, secrets: 2, flawless: 4 } as const;
export const ALL_STARS = STAR.cleared | STAR.secrets | STAR.flawless;

export function starsFor(run: { secrets: number; secretsTotal: number; deaths: number }): number {
  return STAR.cleared | (run.secrets >= run.secretsTotal ? STAR.secrets : 0) | (run.deaths === 0 ? STAR.flawless : 0);
}

export function countStars(mask: number): number {
  return [STAR.cleared, STAR.secrets, STAR.flawless].filter((b) => mask & b).length;
}
