/**
 * The boss: Grimfrost, the Frost Troll King, in level 1 and Vorlax, the Star
 * Devourer, in level 2. Same moves, different look (see BossTheme). A three-phase fight:
 *   1. (100-60%) stomps towards you; ground slam sends shockwaves along the
 *      floor (jump them) and he lobs ice boulders.
 *   2. (60-25%) adds icicle rain: shadows on the floor show where they fall.
 *   3. (under 25%) enraged: charges across the arena, slams into the wall
 *      and is stunned for a moment. That is your opening.
 *
 * Fair by design: walking into him does not hurt (only his charge does),
 * every slam is telegraphed by a red flash and a roar, he stands still for a
 * moment after each attack, you can bounce off his head for a hit, and he
 * drops hearts each time he changes phase.
 */
import Phaser from 'phaser';
import { Enemy, type EnemyHost } from './Enemy';
import { DEPTH } from '../config';
import type { HeroId } from '../characters/definitions';
import type { Player } from '../characters/Player';
import type { BossTheme } from '../levels/themes';

export interface BossHost extends EnemyHost {
  spawnBossShockwave(x: number, y: number, dir: number): void;
  spawnBoulder(x: number, y: number, vx: number, vy: number): void;
  spawnIcicleRain(x: number): void;
  arena: { left: number; right: number; floor: number };
  shake(intensity: number, ms: number): void;
  foeList(): Enemy[];
}

/** with friends: how long a blow stops him, and how soon another can (ms) */
const FLINCH = 260;
const FLINCH_EVERY = 900;

type Move = 'walk' | 'slamWind' | 'slam' | 'throw' | 'roar' | 'chargeWind' | 'charge' | 'stunned' | 'rain';


export class Boss extends Enemy {
  declare host: BossHost;
  private move: Move = 'roar';
  private moveUntil = 0;
  private nextThrow = 0;
  private nextRain = 0;
  private nextSlam = 0;
  /** times of recent hits, to punish standing still and spamming attacks */
  private recentHits: number[] = [];
  awake = false;
  phase = 1;
  /** Vorlax's energy shield is up (no damage gets through) */
  shielded = false;

  readonly look: BossTheme;

  constructor(host: BossHost, x: number, y: number, look: BossTheme) {
    super(host, x, y, {
      texture: look.texture,
      hp: look.hp,
      contact: 1,
      score: 5000,
      body: look.body ?? { w: 50, h: 76, ox: 21, oy: 19 },
      stompable: false,
      weight: 0.12,
    });
    this.look = look;
    this.alwaysAwake = true;
    this.facing = -1;
    this.anim('idle');
    this.setDepth(DEPTH.enemies + 1);
  }

  /** Play one of the boss animations (`boss-walk`, `alien-walk`, ...). */
  protected anim(name: string, ignoreIfPlaying = false): void {
    this.play(`${this.look.texture}-${name}`, ignoreIfPlaying);
  }

  get enraged(): boolean {
    return this.phase === 3;
  }

  /** hearts lost when his charge hits you */
  readonly ramDamage: number = 2;

  /** Only the charge hurts on contact; touching him otherwise just pushes you off. */
  get dangerous(): boolean {
    return this.move === 'charge';
  }

  // --- playing together: one player's game runs him, and the others show what he does
  /** Anything about him that his sprite does not show, as a few numbers. */
  pose(): number[] {
    return [];
  }

  /** Blows bounce off him just now. */
  get guarded(): boolean {
    return false;
  }

  private flinchAt = -FLINCH_EVERY;

  /** A blow stops him for a moment; but friends hitting in turn must not pin him to the spot. */
  get stunned(): boolean {
    if (!super.stunned || !this.host.here) return super.stunned;
    const now = this.scene.time.now;
    if (now - this.flinchAt >= FLINCH_EVERY) this.flinchAt = now;
    return now - this.flinchAt < FLINCH;
  }

  /** More heroes, more boss: before the fight starts. */
  toughen(hp: number): void {
    (this as { look: BossTheme }).look = { ...this.look, hp };
    this.cfg.hp = this.hp = hp;
  }

  /** The other end of pose(): called every frame where somebody else runs him. */
  mirror(_pose: number[], _dtMs: number): void {}

  /** His intro is over, on a screen that only shows him: whoever runs him wakes him. */
  awaken(): void {
    this.wake();
  }

  /** Whoever ran him has gone: carry on from what could be seen. */
  inherit(): void {}

  /** A friend touched something he dropped. */
  touched(): void {}

  shrugs(_dir: number, _tag: string): boolean {
    return this.guarded;
  }

  /** The hero on this screen. Whatever burns, blows or pulls does it to everybody, each on their own screen. */
  protected get local(): Player {
    return this.host.here ?? this.host.player;
  }

  protected hurtLocal(amount: number, fromX: number): void {
    if (this.host.hurtHere) this.host.hurtHere(amount, fromX, true);
    else this.host.hurtPlayer(amount, fromX, true);
  }

  /** Those of his helpers that are still about. */
  protected helpers<T extends Enemy>(kind: abstract new (...a: never[]) => T): T[] {
    return this.host.foeList().filter((e): e is T => e instanceof kind && !e.dead && e.active);
  }

  /** Is this the hero who hurts him most? */
  isWeakTo(by: HeroId | null): boolean {
    return by !== null && by === this.look.weakTo;
  }

  /** The hero went down: he gets some of his strength back, but never all of it. */
  heroFell(): void {
    this.hp = Math.max(this.hp, Math.ceil(this.cfg.hp * 0.5));
  }

  /** Start the fight (called by the arena trigger). */
  wake(): void {
    if (this.awake) return;
    this.awake = true;
    this.setMove('roar', 1400);
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.01, 900);
    const now = this.scene.time.now;
    this.nextThrow = now + 3000;
    this.nextSlam = now + 2200;
    this.nextRain = now + 6000;
  }

  private setMove(m: Move, ms: number): void {
    this.move = m;
    this.moveUntil = this.scene.time.now + ms;
  }

  takeHit(damage: number, dir: number, knock: number, tag: string): boolean {
    if (!this.awake) return false;
    // stunned after a wall charge: take double damage
    const dmg = this.move === 'stunned' ? damage * 2 : damage;
    const hit = super.takeHit(dmg, dir, knock, tag);
    if (hit && !this.dead) {
      // five hits in a row: he shrugs it off with a quick (but telegraphed) slam
      const now = this.scene.time.now;
      this.recentHits = this.recentHits.filter((t) => now - t < 2500);
      this.recentHits.push(now);
      if (this.recentHits.length >= 5 && (this.move === 'walk' || this.move === 'throw')) {
        this.recentHits = [];
        this.setMove('slamWind', 600);
        this.anim('roar');
        this.host.sfx('whoosh');
      }
      const frac = this.hp / this.look.hp;
      if (this.phase === 1 && frac <= 0.6) {
        this.phase = 2;
        this.dropHearts(2);
        this.setMove('roar', 1100);
        this.anim('roar');
        this.host.sfx('roar');
        this.host.shake(0.01, 600);
      } else if (this.phase === 2 && frac <= 0.25) {
        this.phase = 3;
        this.dropHearts(2);
        this.setMove('roar', 1200);
        this.anim('roar');
        this.host.sfx('roar');
        this.host.shake(0.014, 800);
      }
    }
    return hit;
  }

  private dropHearts(n: number): void {
    const { left, right } = this.host.arena;
    for (let i = 0; i < n; i++) {
      const x = Phaser.Math.Clamp(this.x + (i % 2 ? 1 : -1) * (60 + i * 30), left + 24, right - 24);
      this.host.dropHeart(x, this.y - 70);
    }
  }

  protected onHurt(): void {
    // the boss does not flinch into a hurt pose mid-attack; the white flash is enough
  }

  protected think(_dtMs = 0): void {
    void _dtMs;
    if (!this.awake) {
      this.body.setVelocityX(0);
      return;
    }
    const now = this.scene.time.now;
    const p = this.host.player;
    const dx = p.x - this.x;
    const busy = now < this.moveUntil;
    const speed = (this.phase === 1 ? 45 : this.phase === 2 ? 60 : 80) * this.look.speed;
    const walkAnim = this.enraged ? 'rage' : 'walk';

    switch (this.move) {
      case 'roar':
      case 'throw':
      case 'slam':
      case 'rain':
        this.body.setVelocityX(0);
        if (!busy) this.setMove('walk', 0);
        return;
      case 'stunned':
        this.body.setVelocityX(0);
        this.setTint(Math.floor(now / 100) % 2 ? 0xffffff : this.look.deathTint);
        if (!busy) {
          this.clearTint();
          this.setMove('walk', 0);
        }
        return;
      case 'slamWind':
        this.body.setVelocityX(0);
        // the tell: he flashes red while winding up. Jump when he slams!
        this.setTint(Math.floor(now / 80) % 2 ? 0xff6060 : 0xffffff);
        if (!busy) {
          this.clearTint();
          this.anim('slam');
          this.scene.time.delayedCall(170, () => {
            if (this.dead) return;
            this.host.sfx('slam');
            this.host.shake(0.012, 300);
            this.host.spawnBossShockwave(this.x + 30, this.y, 1);
            this.host.spawnBossShockwave(this.x - 30, this.y, -1);
          });
          // stands still after the slam: a safe moment to hit him
          this.setMove('slam', this.phase === 1 ? 1000 : 800);
        }
        return;
      case 'chargeWind':
        this.body.setVelocityX(0);
        this.x += Math.sin(now / 20) * 0.6;
        if (!busy) {
          this.setMove('charge', 2200);
          this.anim('rage', true);
        }
        return;
      case 'charge': {
        this.body.setVelocityX(this.facing * 260);
        const hitWall = (this.facing < 0 && this.body.left <= this.host.arena.left + 4) || (this.facing > 0 && this.body.right >= this.host.arena.right - 4);
        if (hitWall || !busy) {
          this.host.sfx('slam');
          this.host.shake(0.02, 500);
          for (let i = 0; i < 5; i++) this.host.spawnIcicleRain(this.host.arena.left + 40 + Math.random() * (this.host.arena.right - this.host.arena.left - 80));
          this.setMove('stunned', 1700);
          this.anim('hurt');
        }
        return;
      }
      case 'walk':
        break;
    }

    // choose the next move
    this.facing = dx > 0 ? 1 : -1;
    if (this.phase === 3 && now > this.nextSlam && Math.abs(dx) > 120) {
      this.nextSlam = now + 3800;
      this.setMove('chargeWind', 700);
      this.anim('roar');
      this.host.sfx('roar');
      return;
    }
    if (now > this.nextSlam && Math.abs(dx) < 150) {
      this.nextSlam = now + (this.phase === 1 ? 2300 : 1900);
      this.setMove('slamWind', this.phase === 1 ? 850 : 650);
      this.anim('roar');
      this.host.sfx('whoosh');
      return;
    }
    if (now > this.nextThrow) {
      this.nextThrow = now + (this.phase === 1 ? 3200 : 2400);
      this.setMove('throw', 1000);
      this.anim('throw');
      this.scene.time.delayedCall(380, () => {
        if (this.dead) return;
        const t = 1.0;
        const vx = Phaser.Math.Clamp(dx / t, -320, 320);
        this.host.spawnBoulder(this.x + this.facing * 30, this.y - 80, vx, -380);
        this.host.sfx('hammer');
      });
      return;
    }
    if (this.phase >= 2 && now > this.nextRain) {
      this.nextRain = now + (this.phase === 2 ? 5000 : 4200);
      this.setMove('rain', 900);
      this.anim('roar');
      this.host.sfx('roar');
      this.host.shake(0.008, 600);
      const n = this.phase === 2 ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const x = Phaser.Math.Clamp(p.x + (i - n / 2) * 52 + Math.random() * 30, this.host.arena.left + 20, this.host.arena.right - 20);
        this.scene.time.delayedCall(i * 140, () => !this.dead && this.host.spawnIcicleRain(x));
      }
      return;
    }
    if (Math.abs(dx) > 50) {
      this.body.setVelocityX(this.facing * speed);
      this.anim(walkAnim, true);
    } else {
      this.body.setVelocityX(0);
      this.anim('idle', true);
    }
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.enable = false;
    this.host.sfx('bossDown');
    this.host.shake(0.02, 1400);
    this.host.onEnemyKilled(this);
    this.anim('hurt');
    // shatter: bursts of ice over a second, then fade
    for (let i = 0; i < 8; i++) {
      this.scene.time.delayedCall(i * 140, () => this.host.fx(this.look.burst, this.x + (Math.random() - 0.5) * 60, this.y - Math.random() * 80));
    }
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 1400,
      delay: 300,
      onUpdate: () => this.setTint(Math.floor(this.scene.time.now / 80) % 2 ? 0xffffff : this.look.deathTint),
      onComplete: () => this.destroy(),
    });
  }
}
