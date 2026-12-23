/**
 * How each level looks and sounds. The level engine (GameScene) is shared;
 * a theme only swaps textures, tints, weather, music and the boss. Kept free
 * of Phaser so tests can load it.
 */
import type { HeroId } from '../characters/definitions';
import type { WorldName } from './types';

export type MusicName = 'title' | 'outside' | 'dungeon' | 'boss' | 'space' | 'station' | 'alien' | 'sakura' | 'cave' | 'oni' | 'isle' | 'reef' | 'captain' | 'hollow' | 'dark' | 'river' | 'king' | 'camp';

export interface BossTheme {
  /** how the fight plays: the troll's stomp-and-charge, Vorlax's shield, the Oni's sword duel, Dredge's tides, or the King and everything he stole */
  fight?: 'troll' | 'frost' | 'shield' | 'oni' | 'tide' | 'king';
  /** sprite sheet; animations are `${texture}-idle`, `-walk`, ... */
  texture: string;
  /** shown on the health bar and as a toast when the fight starts */
  title: string;
  defeated: string;
  hp: number;
  /** the hero whose hits hurt him half as much again */
  weakTo: HeroId;
  /** where he can be hit, in his picture (the usual boss shape, unless it says) */
  body?: { w: number; h: number; ox: number; oy: number };
  /** multiplies his walking speed */
  speed: number;
  /** what he throws, and what rains from the ceiling */
  projectile: string;
  rain: string;
  /** colour of the health bar */
  barColor: number;
  /** particle burst when he dies and when his hazards break */
  burst: 'snowburst' | 'plasma' | 'petals' | 'splash' | 'soul';
  deathTint: number;
}

export interface LevelTheme {
  tiles: string;
  sky: string;
  far: string;
  /** the middle background layer (a castle skyline, pagodas, ...) */
  castle: string;
  castleTint: number;
  near: string;
  inside: string;
  insideTint: number;
  cameraColor: number;
  weather: 'snow' | 'stars' | 'petals' | 'rain' | 'ash';
  /** how deep the shadows are, outside and in, and their colour */
  dark: { outside: number; inside: number; colour: number };
  /** your light runs down in here (systems/gloom.ts) */
  gloom?: boolean;
  /** water so cold that staying in it hurts */
  coldWater?: boolean;
  /** what crumbling slabs look like (Mount Fuji's stone, unless it says) */
  crumble?: string;
  /**
   * A climbing level: the backgrounds stay in view as you go up (rather than
   * sinking away below a fixed horizon), and a section's own `bg` decides
   * when you are inside.
   */
  climb?: boolean;
  /** what you collect instead of coins, and what it is called */
  coin: { texture: string; name: string };
  /** what opens the locked gate when the level has no key (Star Cores, sakura trees) */
  relic: { texture: string; name: string; plural: string; gate: string };
  /** textures for the floating platforms (`${mover}-3`) and the lifts */
  mover: string;
  liftBeam: string;
  liftPad: string;
  /** particles drifting in the underground part */
  motes: string;
  torch: string;
  torchGlow: string;
  bannerTint: number;
  /** hanging hazards placed in the level (falling icicles, crystals) */
  hanging: string;
  /** tint applied to each enemy kind (by texture key), so old foes look new */
  enemyTint: Record<string, number>;
  shockwaveTint: number;
  music: { outside: MusicName; inside: MusicName; boss: MusicName };
  /** "<HERO> HAS ..." on the victory screen */
  victory: string;
  boss: BossTheme;
}

export const FROZEN: LevelTheme = {
  tiles: 'tiles-frost',
  sky: 'bg-sky',
  far: 'bg-mountains-far',
  castle: 'bg-castle',
  castleTint: 0xffffff,
  near: 'bg-pines',
  inside: 'bg-icehall',
  insideTint: 0xffffff,
  cameraColor: 0x0b0d26,
  dark: { outside: 0.2, inside: 0.5, colour: 0x050a20 },
  weather: 'snow',
  climb: true,
  coldWater: true,
  crumble: 'thin-ice',
  coin: { texture: 'coin', name: 'COINS' },
  relic: { texture: 'beacon', name: 'BEACON LIT', plural: 'BEACONS', gate: 'ICE GATE' },
  mover: 'floe',
  liftBeam: 'lift-beam',
  liftPad: 'lift-pad',
  motes: 'dot-ice',
  torch: 'torch',
  torchGlow: 'glow-torch',
  bannerTint: 0xffffff,
  hanging: 'icicle',
  enemyTint: {},
  shockwaveTint: 0xffffff,
  music: { outside: 'outside', inside: 'dungeon', boss: 'boss' },
  victory: 'HAS SAVED THE FROZEN KINGDOM!',
  boss: {
    fight: 'frost',
    texture: 'boss',
    title: 'GRIMFROST, THE FROST TROLL KING',
    defeated: 'GRIMFROST IS DEFEATED!',
    hp: 130,
    weakTo: 'floyd',
    speed: 1,
    projectile: 'boulder',
    rain: 'icicle',
    barColor: 0x4ad6ff,
    burst: 'snowburst',
    deathTint: 0x9fe3ff,
  },
};

export const SPACE: LevelTheme = {
  tiles: 'tiles-space',
  sky: 'bg-space',
  far: 'bg-moonscape',
  castle: 'bg-castle',
  castleTint: 0xb39cff,
  near: 'bg-crystals',
  inside: 'bg-station',
  insideTint: 0xffffff,
  cameraColor: 0x07041a,
  dark: { outside: 0.14, inside: 0.55, colour: 0x040818 },
  weather: 'stars',
  coin: { texture: 'coin', name: 'COINS' },
  relic: { texture: 'core', name: 'STAR CORE', plural: 'STAR CORES', gate: 'ENGINE GATE' },
  mover: 'mover',
  liftBeam: 'lift-beam',
  liftPad: 'lift-pad',
  motes: 'dot-cyan',
  torch: 'torch-space',
  torchGlow: 'glow-ice',
  bannerTint: 0xa890ff,
  hanging: 'crystal',
  // the same enemies as the Frozen Kingdom, glowing with star-light
  enemyTint: { skeleton: 0xa8ffd8, bat: 0xe8a8ff, 'snake-frost': 0xb0ffb8, spider: 0xa8f0ff },
  shockwaveTint: 0x9cff8a,
  music: { outside: 'space', inside: 'station', boss: 'alien' },
  victory: 'HAS SAVED THE STAR CITADEL!',
  boss: {
    texture: 'alien',
    fight: 'shield',
    title: 'VORLAX, THE STAR DEVOURER',
    defeated: 'VORLAX IS DEFEATED!',
    hp: 60,
    weakTo: 'mimi',
    speed: 1.15,
    projectile: 'plasma',
    rain: 'meteor',
    barColor: 0x8aff6a,
    burst: 'plasma',
    deathTint: 0xb8ff9a,
  },
};

export const SAKURA: LevelTheme = {
  tiles: 'tiles-sakura',
  sky: 'bg-dusk',
  far: 'bg-fuji',
  castle: 'bg-pagodas',
  castleTint: 0xffffff,
  near: 'bg-blossoms',
  inside: 'bg-volcano',
  insideTint: 0xffffff,
  cameraColor: 0x1a0a20,
  dark: { outside: 0.12, inside: 0.55, colour: 0x140408 },
  weather: 'petals',
  climb: true,
  coin: { texture: 'ramen', name: 'RAMEN' },
  relic: { texture: 'sapling', name: 'SAKURA TREE', plural: 'SAKURA TREES', gate: 'SUMMIT GATE' },
  mover: 'cloud',
  liftBeam: 'updraft',
  liftPad: 'vent',
  motes: 'dot-ember',
  torch: 'toro',
  torchGlow: 'glow-torch',
  bannerTint: 0xffffff,
  hanging: 'rock',
  // the old foes, dressed for the mountain
  enemyTint: { snake: 0x9aff9a, 'snake-frost': 0xffb0d0, bat: 0xffa0c8, spider: 0xff9a7a, skeleton: 0xffd0d0 },
  shockwaveTint: 0xff9ac8,
  music: { outside: 'sakura', inside: 'cave', boss: 'oni' },
  victory: 'HAS CONQUERED MOUNT FUJI!',
  boss: {
    texture: 'oni',
    fight: 'oni',
    title: 'KAGEMARU, THE ONI SHOGUN',
    defeated: 'KAGEMARU IS DEFEATED!',
    hp: 66,
    weakTo: 'sofia',
    speed: 1,
    projectile: 'shuriken',
    rain: 'lightning',
    barColor: 0xff5a7a,
    burst: 'petals',
    deathTint: 0xff9ac8,
  },
};

export const ISLE: LevelTheme = {
  tiles: 'tiles-isle',
  sky: 'bg-storm',
  far: 'bg-isles',
  castle: 'bg-wrecks',
  castleTint: 0xffffff,
  near: 'bg-palms',
  inside: 'bg-reef',
  insideTint: 0xffffff,
  cameraColor: 0x061a2a,
  dark: { outside: 0.24, inside: 0.5, colour: 0x04101c },
  weather: 'rain',
  climb: true,
  coin: { texture: 'coin', name: 'DOUBLOONS' },
  relic: { texture: 'nutmeg', name: 'GOLDEN NUTMEG', plural: 'GOLDEN NUTMEGS', gate: 'HARBOUR GATE' },
  mover: 'raft',
  liftBeam: 'updraft',
  liftPad: 'vent',
  motes: 'dot-cyan',
  torch: 'torch',
  torchGlow: 'glow-torch',
  bannerTint: 0xffffff,
  hanging: 'rock',
  // drowned sailors and wreck-dwellers
  enemyTint: { skeleton: 0x9affd8, snake: 0xffb07a, bat: 0x9ad0ff, spider: 0xff9a7a },
  shockwaveTint: 0x7ae8ff,
  music: { outside: 'isle', inside: 'reef', boss: 'captain' },
  victory: 'HAS RAISED THE SUNKEN ISLE!',
  boss: {
    texture: 'captain',
    fight: 'tide',
    title: 'CAPTAIN DREDGE, THE DROWNED',
    defeated: 'CAPTAIN DREDGE IS SUNK!',
    hp: 130,
    weakTo: 'michael',
    speed: 1,
    projectile: 'cannonball',
    rain: 'anchor',
    barColor: 0x4affc8,
    burst: 'splash',
    deathTint: 0x9affe0,
  },
};

export const HOLLOW: LevelTheme = {
  tiles: 'tiles-hollow',
  sky: 'bg-eclipse',
  far: 'bg-ruins',
  castle: 'bg-hollow',
  castleTint: 0xffffff,
  near: 'bg-thorns',
  inside: 'bg-throne',
  insideTint: 0xffffff,
  cameraColor: 0x07040f,
  dark: { outside: 0.26, inside: 0.5, colour: 0x05030c },
  weather: 'ash',
  climb: true,
  coin: { texture: 'coin', name: 'COINS' },
  relic: { texture: 'dawnspark', name: 'DAWN SPARK', plural: 'DAWN SPARKS', gate: 'THRONE GATE' },
  mover: 'mover',
  liftBeam: 'lift-beam',
  liftPad: 'lift-pad',
  motes: 'dot-ash',
  torch: 'torch-space',
  torchGlow: 'glow-pink',
  bannerTint: 0x9a7ad0,
  hanging: 'crystal',
  enemyTint: { skeleton: 0xc0a0ff, bat: 0xa080ff },
  shockwaveTint: 0xc090ff,
  music: { outside: 'hollow', inside: 'dark', boss: 'king' },
  victory: 'HAS BROUGHT THE MORNING BACK!',
  boss: {
    texture: 'king',
    fight: 'king',
    title: 'THE HOLLOW KING, LAST OF THE LIGHT',
    defeated: 'THE KING CAN FEEL THE SUN!',
    hp: 170,
    weakTo: 'sofia',
    body: { w: 44, h: 84, ox: 26, oy: 27 },
    speed: 1,
    projectile: 'soulfire',
    rain: 'icicle',
    barColor: 0xb06aff,
    burst: 'soul',
    deathTint: 0xffe0a0,
  },
};

/** The part of the castle he never lets anybody see. */
export const DARK: LevelTheme = { ...HOLLOW, gloom: true, insideTint: 0x8a7ab8, dark: { outside: 0.26, inside: 0.965, colour: 0x030208 } };

/** Sofia's river: a warm full moon night, once somebody lights it. */
export const RIVER: LevelTheme = {
  ...HOLLOW,
  sky: 'bg-river',
  far: 'bg-temples',
  castle: 'bg-lotus',
  near: 'bg-reeds',
  music: { ...HOLLOW.music, outside: 'river' },
  dark: { outside: 0.2, inside: 0.5, colour: 0x05030c },
};

/** Whose world each piece of the castle was torn out of. */
export const STOLEN: Record<WorldName, LevelTheme> = { winter: FROZEN, stars: SPACE, spring: SAKURA, sea: ISLE, dark: DARK, river: RIVER };
