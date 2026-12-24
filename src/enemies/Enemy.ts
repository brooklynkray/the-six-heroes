/**
 * Base class for every enemy: health, being hit, knockback, flashing, death.
 * Subclasses only write `think()`, their behaviour.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config';
import type { Player } from '../characters/Player';

export interface EnemyHost {
  readonly gameScene: Phaser.Scene;
  player: Player;
  /** playing together: the hero on this screen, when `player` is whoever is nearest */
  here?: Player;
  hurtHere?(amount: number, fromX: number, unblockable?: boolean): void;
  cellAt(x: number, y: number): string;
  hurtPlayer(amount: number, fromX: number, unblockable?: boolean): void;
  onEnemyKilled(e: Enemy): void;
  sfx(name: import('../audio/Audio').SfxName): void;
  fx(kind: 'spark' | 'snowburst' | 'plasma' | 'soul' | 'petals' | 'dust' | 'splash' | 'inhale' | 'frost', x: number, y: number, flip?: boolean): void;
  /** Drop a heart pickup that heals the hero. */
  dropHeart(x: number, y: number): void;
}

export interface EnemyConfig {
  texture: string;
  hp: number;
  /** Damage dealt by touching it. */
  contact: number;
  score: number;
  body: { w: number; h: number; ox: number; oy: number };
  flying?: boolean;
  stompable?: boolean;
  /** Knockback taken is multiplied by this (heavy enemies resist). */
  weight?: number;
}

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  readonly host: EnemyHost;
  readonly cfg: EnemyConfig;
  hp: number;
  dead = false;
  facing: 1 | -1 = -1;
  /** Attack tags that already hit this enemy, so one swing hits once. */
  private hitTags = new Set<string>();
  protected stunUntil = 0;
  /** which way the last blow sent it */
  protected struck = 1;
  readonly homeX: number;
  readonly homeY: number;

  constructor(host: EnemyHost, x: number, y: number, cfg: EnemyConfig) {
    super(host.gameScene, x, y, cfg.texture, 0);
    this.host = host;
    this.cfg = cfg;
    this.hp = cfg.hp;
    this.homeX = x;
    this.homeY = y;
    host.gameScene.add.existing(this);
    host.gameScene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.enemies);
    this.body.setSize(cfg.body.w, cfg.body.h);
    this.body.setOffset(cfg.body.ox, cfg.body.oy);
    if (cfg.flying) this.body.setAllowGravity(false);
    this.play(`${cfg.texture}-move`);
  }

  get flying(): boolean {
    return !!this.cfg.flying;
  }

  get stompable(): boolean {
    return this.cfg.stompable !== false;
  }

  /** Too heavy (or too quick) for wooden planks just now: falls straight through them. */
  get passesPlanks(): boolean {
    return false;
  }

  /** Passing through, like a ghost: it can't be touched or hit right now. */
  get intangible(): boolean {
    return false;
  }

  /** Playing together: it belongs to whoever runs its master, however close somebody else gets. */
  readonly bound: boolean = false;

  /** Playing together: would this blow bounce off? Asked where somebody else runs it. */
  shrugs(_dir: number, _tag: string): boolean {
    return false;
  }

  /** Playing together: a frame passed while somebody else runs it. `silent`: ms since they last said a word about it. */
  watch(_dtMs: number, _silent: number): void {}

  get stunned(): boolean {
    return this.scene.time.now < this.stunUntil;
  }

  /** Behaviour, called every frame while alive. */
  protected abstract think(dtMs: number): void;

  update(dtMs: number): void {
    if (this.dead) return;
    // far from the camera? sleep (saves CPU on phones)
    const cam = this.scene.cameras.main;
    if (Math.abs(this.x - cam.midPoint.x) > cam.width && !this.alwaysAwake) {
      this.body.setVelocityX(0);
      return;
    }
    if (!this.stunned) this.think(dtMs);
    this.setFlipX(this.facing < 0);
  }

  /** its place in the level's entity list, so a saved run knows it is beaten (undefined: summoned later) */
  entityId?: number;

  protected alwaysAwake = false;
  /** colour this enemy is tinted in the current level (white = none) */
  baseTint = 0xffffff;

  setBaseTint(c: number): void {
    this.baseTint = c;
    this.restoreTint();
  }

  /** Back to the level's tint after a flash. */
  restoreTint(): void {
    if (this.baseTint === 0xffffff) this.clearTint();
    else this.setTint(this.baseTint);
  }

  /** Returns true if this hit was new (not already applied for `tag`). */
  takeHit(damage: number, dir: number, knock: number, tag: string): boolean {
    if (this.dead || this.hitTags.has(tag)) return false;
    this.hitTags.add(tag);
    if (this.hitTags.size > 40) this.hitTags.clear();
    this.hp -= damage;
    this.struck = dir || 1;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => this.active && this.restoreTint());
    const w = this.cfg.weight ?? 1;
    this.body.setVelocity(dir * knock * w, this.flying ? -40 : -120 * w);
    this.stunUntil = this.scene.time.now + 260;
    this.host.fx('spark', this.x, this.y - this.height * 0.45);
    if (this.hp <= 0) this.die();
    else {
      this.onHurt();
      this.host.sfx('hit');
    }
    return true;
  }

  protected onHurt(): void {
    const key = `${this.cfg.texture}-hurt`;
    if (this.scene.anims.exists(key)) {
      this.play(key);
      this.scene.time.delayedCall(240, () => !this.dead && this.play(`${this.cfg.texture}-move`, true));
    }
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.host.sfx('enemyDie');
    this.host.fx('snowburst', this.x, this.y - this.height / 2);
    this.body.enable = false;
    this.host.onEnemyKilled(this);
    this.scene.tweens.add({
      targets: this,
      x: this.x + this.struck * 54,
      angle: this.struck * 200,
      alpha: { value: 0, delay: 240, duration: 160 },
      duration: 400,
      onComplete: () => this.destroy(),
    });
    // sent flying: up, then down
    this.scene.tweens.add({ targets: this, y: this.y - 30, duration: 170, ease: 'Quad.easeOut', yoyo: true });
  }

  // ----------------------------------------------------------- helpers
  protected distToPlayer(): { dx: number; dy: number; d: number } {
    const p = this.host.player;
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    return { dx, dy, d: Math.hypot(dx, dy) };
  }

  /** Would walking forward run into a wall or off a ledge? */
  protected blockedAhead(): boolean {
    const b = this.body;
    const aheadX = this.facing > 0 ? b.right + 2 : b.left - 2;
    const wall = this.host.cellAt(aheadX, b.bottom - 4);
    const floor = this.host.cellAt(aheadX, b.bottom + 4);
    const solid = (c: string) => c === '#' || c === 'I' || c === 'D';
    if (solid(wall) || (this.facing > 0 ? b.blocked.right : b.blocked.left)) return true;
    if (b.blocked.down && !(solid(floor) || floor === '=' || floor === '^')) return true;
    return floor === '^';
  }

  /** Walk back and forth, turning at walls and ledges. */
  protected patrol(speed: number): void {
    if (this.blockedAhead()) this.facing = this.facing > 0 ? -1 : 1;
    this.body.setVelocityX(this.facing * speed);
  }
}
