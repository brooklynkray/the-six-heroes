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
  | 'bossTrigger'
  // Level 2 machinery
  | 'lift' // a gravity beam: floats you up from row y to row `to`, `w` columns wide
  | 'mover' // a floating platform `w` wide, top at row y, gliding (dx, dy) tiles and back
  | 'laser' // a beam in column x from row `to` down to row y, switching on and off
  | 'core' // a Star Core: collect them all to open the engine gate
  | 'barrier' // an energy wall in column x from row `to` down to row y: turns you back (the roof above the engine gate)
  | 'pylon' // a spot in the boss arena where a shield crystal can appear
  // Level 3: Mount Fuji
  | 'ghost' // a samurai ghost
  | 'ninja' // a shadow ninja
  | 'lantern' // a lantern ghost (flies; `range` is its drift in tiles)
  | 'crumble' // stone slabs `w` wide with their top at row y: stand on them and they fall (and come back)
  | 'drum' // a taiko drum standing in row y: land on it and it bounces you up to row `to`
  | 'wind' // gusts across columns x..x+w-1, rows `to`..y, blowing in direction `dx` (+1 right, -1 left)
  // Level 4: The Sunken Isle
  | 'water' // water across columns x..x+w-1, from its surface (row `to`) down to row y; `dy` is how many rows the tide drops it
  | 'fish' // a barracuda: patrols `range` tiles under water, then darts at you
  | 'jelly' // a jellyfish: drifts up and down `range` tiles
  | 'palm' // a palm tree (decoration)
  // Level 1: The Frozen Kingdom
  | 'penguin' // a penguin guard: marches, then slides at you on its belly
  | 'frostling' // hides in a snowdrift, pops up and lobs snowballs
  | 'avalanche' // crossing column x sets it off; it chases you for `dx` columns
  | 'climb' // a shaft `w` wide, from row y up to row `to`, narrow enough to wall jump up (drawn by the walls; tells the level checks)
  | 'decor' // scenery: `text` names the drawing
  // Level 5: The Hollow Castle
  | 'rift' // a tear in the air where one stolen world stops and the next begins (rows `to`..y)
  | 'brazier' // an unlit lamp in the Long Dark: touch it and it burns
  | 'shade' // lives in the dark: comes for you when your light is low (`range` is its drift in tiles)
  | 'river' // where Sofia calls the Naga: it carries her `dx` columns to the far bank
  | 'tree' // a big sakura tree (decoration); `variant` 0-2
  | 'torii'; // a torii gate (decoration)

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
  /** lift: top row. laser: top row. */
  to?: number;
  /** lift and mover: width in tiles */
  w?: number;
  /** mover: distance travelled in tiles */
  dx?: number;
  dy?: number;
  /** laser, wind and water: where in its cycle it starts, 0-1 */
  phase?: number;
  /** tree: which of the drawings */
  variant?: number;
}

export interface Section {
  name: string;
  x0: number;
  x1: number;
  /** Background set used while the camera is in this section. */
  bg: 'outside' | 'dungeon';
  /** a piece of somebody else's world: its ground, sky, weather, music and machinery (themes.ts, STOLEN) */
  world?: WorldName;
}

export type WorldName = 'winter' | 'stars' | 'spring' | 'sea' | 'dark' | 'river';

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
  /**
   * How far a required jump may be (tiles up, tiles across). Levels 1 and 2
   * stay inside a single jump; harder levels ask for the double jump.
   */
  rules?: { maxUp: number; maxAcross: number };
  width: number;
  height: number;
  layout: LevelLayout;
  grid: string[];
  entities: EntityDef[];
  sections: Section[];
}
