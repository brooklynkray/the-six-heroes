/**
 * What comes down the River of Lanterns, and when. Plain data, so the ride
 * can be checked for long gaps and impossible bits without Phaser.
 */
export interface Wave {
  /** seconds into the ride */
  at: number;
  kind: 'lanterns' | 'shades' | 'divers' | 'casters' | 'hands';
  n: number;
  /** how high: 0 is the top of the sky, 1 is the water */
  y: number;
  /** lanterns: how they are strung out */
  shape?: 'line' | 'arc' | 'climb' | 'wave';
}

export const WAVES: readonly Wave[] = [
  { at: 1, kind: 'lanterns', n: 3, y: 0.75, shape: 'line' },
  { at: 5, kind: 'lanterns', n: 4, y: 0.5, shape: 'arc' },
  { at: 9, kind: 'shades', n: 3, y: 0.45 },
  { at: 13, kind: 'lanterns', n: 4, y: 0.75, shape: 'climb' },
  { at: 17, kind: 'hands', n: 2, y: 1 },
  { at: 20, kind: 'lanterns', n: 3, y: 0.3, shape: 'line' },
  { at: 22, kind: 'divers', n: 2, y: 0.15 },
  { at: 27, kind: 'lanterns', n: 5, y: 0.5, shape: 'wave' },
  { at: 30, kind: 'casters', n: 1, y: 0.4 },
  { at: 34, kind: 'hands', n: 3, y: 1 },
  { at: 36, kind: 'lanterns', n: 4, y: 0.45, shape: 'arc' },
  { at: 40, kind: 'shades', n: 5, y: 0.55 },
  { at: 45, kind: 'lanterns', n: 4, y: 0.6, shape: 'line' },
  { at: 47, kind: 'casters', n: 2, y: 0.45 },
  { at: 53, kind: 'divers', n: 3, y: 0.15 },
  { at: 55, kind: 'lanterns', n: 6, y: 0.5, shape: 'wave' },
];

/** When the shadow at the end of the river turns up. */
export const DREAD_AT = 63;
export const DREAD_HP = 42;
export const LANTERNS = WAVES.reduce((n, w) => n + (w.kind === 'lanterns' ? w.n : 0), 0);

/** Where the nth lantern of a wave hangs: x in pixels after the first, y as a share of the sky. */
export function strung(w: Wave, i: number): { x: number; y: number } {
  const t = w.n > 1 ? i / (w.n - 1) : 0;
  const dy = w.shape === 'arc' ? -Math.sin(t * Math.PI) * 0.28 : w.shape === 'climb' ? -t * 0.5 : w.shape === 'wave' ? Math.sin(t * Math.PI * 2) * 0.28 : 0;
  return { x: i * 46, y: w.y + dy };
}
