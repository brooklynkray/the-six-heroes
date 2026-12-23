/** When blizzards blow. Pure sums (no Phaser), so tests can load it. */
export const BLIZZARD = { every: 24000, warn: 1500, blow: 4200, push: 34 } as const;

/** What a blizzard is up to at this moment of its cycle. */
export function blizzardAt(ms: number): 'calm' | 'warn' | 'blow' {
  const t = ms % BLIZZARD.every;
  const start = BLIZZARD.every - BLIZZARD.warn - BLIZZARD.blow;
  return t < start ? 'calm' : t < start + BLIZZARD.warn ? 'warn' : 'blow';
}
