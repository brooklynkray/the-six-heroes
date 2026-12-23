/**
 * What heroes and enemies may ask of the game world. GameScene implements
 * it; Player and Enemy only see this interface, which keeps them decoupled
 * from the scene and makes co-op (two players) a matter of adding a second
 * Player rather than rewriting either side.
 */
import type Phaser from 'phaser';
import type { HeroId } from '../characters/definitions';
import type { SfxName } from '../audio/Audio';

export type HitSource = 'melee' | 'stomp' | 'arrow' | 'magic' | 'special';

export interface HitResult {
  hits: number;
  kills: number;
}

export interface GameWorld {
  readonly gameScene: Phaser.Scene;
  /** World-space rectangle hit by a hero attack. Each enemy is hit at most once per `tag`. */
  hitEnemies(area: Phaser.Geom.Rectangle, damage: number, knockback: number, dir: number, source: HitSource, tag: string): HitResult;
  /** Circular hit. `groundOnly` skips flying enemies (shockwaves). */
  hitEnemiesInRadius(x: number, y: number, radius: number, damage: number, knockback: number, source: HitSource, tag: string, groundOnly?: boolean): HitResult;
  /** `aim`: turn towards an enemy roughly ahead (the normal attack, not the volley). */
  spawnArrow(x: number, y: number, vx: number, vy: number, damage: number, aim?: boolean, pierce?: boolean): void;
  spawnBolt(x: number, y: number, dir: number, damage: number, range: number): void;
  /** Mimi's football: kicked towards an enemy ahead, bounces, rebounds off whoever it hits. */
  spawnBall(x: number, y: number, dir: number, damage: number, speed: number, blaze?: boolean): void;
  /** Mimi's Hat-Trick: three blazing shots, each chasing a different enemy. */
  spawnHatTrick(x: number, y: number, dir: number, damage: number, shots?: number): void;
  /** A wave that goes through everyone in its way: Brooklyn's blade of light, or Floyd's aftershock along the floor. */
  spawnWave(x: number, y: number, dir: number, damage: number, by: HeroId): void;
  fx(kind: 'spark' | 'slash' | 'dust' | 'step' | 'puff' | 'shockwave' | 'ring-lotus' | 'ring-frost' | 'snowburst' | 'soul' | 'plasma' | 'petals' | 'smoke' | 'heal' | 'splash' | 'bubbles' | 'inhale' | 'frost', x: number, y: number, flip?: boolean): void;
  shake(intensity: number, ms: number): void;
  hitStop(ms: number): void;
  /** The camera jolts the way a blow lands, by this many pixels. */
  kick(dir: number, pixels: number): void;
  sfx(name: SfxName): void;
  heal(amount: number): void;
  /** Tile-material under a world point ('#', 'I', 'D', '=', '^' or '.'). */
  cellAt(x: number, y: number): string;
  /** The wall-jumping shaft this place is in, if any: where its top is, and which way is out up there. */
  climbAt(x: number, y: number): { top: number; out: -1 | 1 } | null;
}
