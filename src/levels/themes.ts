/**
 * How each level looks and sounds. The level engine (GameScene) is shared;
 * a theme only swaps textures, tints, weather, music and the boss. Kept free
 * of Phaser so tests can load it.
 */
export type MusicName = 'title' | 'outside' | 'dungeon' | 'boss' | 'space' | 'station' | 'alien';

export interface BossTheme {
  /** how the fight plays: the troll's stomp-and-charge, or Vorlax's shield */
  fight?: 'troll' | 'shield';
  /** sprite sheet; animations are `${texture}-idle`, `-walk`, ... */
  texture: string;
  /** shown on the health bar and as a toast when the fight starts */
  title: string;
  defeated: string;
  hp: number;
  /** multiplies his walking speed */
  speed: number;
  /** what he throws, and what rains from the ceiling */
  projectile: string;
  rain: string;
  /** colour of the health bar */
  barColor: number;
  /** particle burst when he dies and when his hazards break */
  burst: 'snowburst' | 'plasma';
  deathTint: number;
}

export interface LevelTheme {
  tiles: string;
  sky: string;
  far: string;
  castleTint: number;
  near: string;
  inside: string;
  insideTint: number;
  cameraColor: number;
  weather: 'snow' | 'stars';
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
  tiles: 'tiles',
  sky: 'bg-sky',
  far: 'bg-mountains-far',
  castleTint: 0xffffff,
  near: 'bg-pines',
  inside: 'bg-dungeon',
  insideTint: 0x7880a8,
  cameraColor: 0x0b0d26,
  weather: 'snow',
  motes: 'dot-gold',
  torch: 'torch',
  torchGlow: 'glow-torch',
  bannerTint: 0xffffff,
  hanging: 'icicle',
  enemyTint: {},
  shockwaveTint: 0xffffff,
  music: { outside: 'outside', inside: 'dungeon', boss: 'boss' },
  victory: 'HAS SAVED THE FROZEN KINGDOM!',
  boss: {
    texture: 'boss',
    title: 'GRIMFROST, THE FROST TROLL KING',
    defeated: 'GRIMFROST IS DEFEATED!',
    hp: 60,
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
  castleTint: 0xb39cff,
  near: 'bg-crystals',
  inside: 'bg-station',
  insideTint: 0xffffff,
  cameraColor: 0x07041a,
  weather: 'stars',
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
    speed: 1.15,
    projectile: 'plasma',
    rain: 'meteor',
    barColor: 0x8aff6a,
    burst: 'plasma',
    deathTint: 0xb8ff9a,
  },
};
