/**
 * Level data format. Levels are plain data (a character grid plus entities)
 * so they can be checked by tests without Phaser.
 *
 * Grid characters:
 *   .  air
 *   #  castle stone (snow-capped when exposed)
 *   I  ice (slippery)
 *   D  dungeon brick
 *   =  wooden plank (one-way: jump up through, stand on top)
 *   ^  spikes (hurt on touch)
 *   F  fake stone wall (looks solid, walk through it: secrets)
 *   G  fake dungeon wall
 */
export type Cell = '.' | '#' | 'I' | 'D' | '=' | '^' | 'F' | 'G';

export const SOLID: ReadonlySet<string> = new Set(['#', 'I', 'D']);
export const STANDABLE: ReadonlySet<string> = new Set(['#', 'I', 'D', '=']);

export type EntityType =
  | 'start'
  | 'checkpoint'
  | 'coin'
  | 'gem'
  | 'potion'
  | 'key'
  | 'chest'
  | 'gate'
  | 'exit'
  | 'torch'
  | 'sign'
  | 'snowman'
  | 'banner'
  | 'snake'
  | 'frostSnake'
  | 'skeleton'
  | 'bat'
  | 'spider'
  | 'icicle'
  | 'boss'
  | 'bossTrigger';

/** Entity position: tile column, and the tile row its feet stand in. */
export interface EntityDef {
  type: EntityType;
  x: number;
  y: number;
  text?: string;
  /** For spiders: hang from the ceiling. For bats: patrol width in tiles. */
  range?: number;
  /** Mark coins and chests that are part of a secret (for the secrets counter). */
  secret?: boolean;
}

export interface Section {
  name: string;
  x0: number;
  x1: number;
  /** Background set used while the camera is in this section. */
  bg: 'outside' | 'dungeon';
}

/**
 * The shape every level shares: an outside part on a surface, a shaft down,
 * and an underground part with a floor and a ceiling. The game uses these to
 * blend the backgrounds and music, and to frame the boss arena.
 */
export interface LevelLayout {
  /** first solid row of the outside surface */
  surface: number;
  /** ceiling row of the underground part */
  dungeonTop: number;
  /** first solid row of the underground floor */
  floor: number;
  /** column where the outside ends and the underground begins (the shaft) */
  undergroundX: number;
}

export interface LevelData {
  id: string;
  name: string;
  width: number;
  height: number;
  layout: LevelLayout;
  grid: string[];
  entities: EntityDef[];
  sections: Section[];
}
