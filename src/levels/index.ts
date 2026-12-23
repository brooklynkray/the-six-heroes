/**
 * Every level in play order. Level n unlocks when level n-1 is beaten.
 */
import type { LevelData } from './types';
import { FROZEN, SPACE, SAKURA, ISLE, HOLLOW, type LevelTheme } from './themes';
import { buildFrozenKingdom } from './frozenKingdom';
import { buildStarCitadel } from './starCitadel';
import { buildMountFuji } from './mountFuji';
import { buildSunkenIsle } from './sunkenIsle';
import { buildHollowCastle } from './hollowCastle';

export interface LevelDef {
  /** 1-based */
  n: number;
  name: string;
  /** one line for the level select card */
  blurb: string;
  build: () => LevelData;
  theme: LevelTheme;
}

export const LEVELS: readonly LevelDef[] = [
  { n: 1, name: 'THE FROZEN KINGDOM', blurb: 'SNOW, ICE AND A TROLL KING', build: buildFrozenKingdom, theme: FROZEN },
  { n: 2, name: 'THE STAR CITADEL', blurb: 'A CASTLE IN SPACE. AND AN ALIEN', build: buildStarCitadel, theme: SPACE },
  { n: 3, name: 'MOUNT FUJI', blurb: 'SAKURA, NINJAS AND AN ONI', build: buildMountFuji, theme: SAKURA },
  { n: 4, name: 'THE SUNKEN ISLE', blurb: 'RUM, TIDES AND A DEAD CAPTAIN', build: buildSunkenIsle, theme: ISLE },
  { n: 5, name: 'THE HOLLOW CASTLE', blurb: 'THE LAST STONE. THE LONG DARK. HIM', build: buildHollowCastle, theme: HOLLOW },
];

export function levelDef(n: number): LevelDef {
  return LEVELS[Math.min(LEVELS.length, Math.max(1, Math.round(n))) - 1];
}
