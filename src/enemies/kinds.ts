/**
 * The four regular enemies. Each has its own movement and threat:
 *  - Snake: slithers, speeds up and lunges when you are close.
 *  - Skeleton: patrols, stops and swings a sword when you approach.
 *  - Bat: hovers in a lazy figure-eight, then swoops at you.
 *  - Spider: waits on the ceiling, drops on a thread when you pass below.
 */
import Phaser from 'phaser';
import { Enemy, type EnemyHost } from './Enemy';

export class Snake extends Enemy {
  private lungeUntil = 0;
  private nextLunge = 0;
  private readonly fast: boolean;

  constructor(host: EnemyHost, x: number, y: number, frost = false) {
    super(host, x, y, {
      texture: frost ? 'snake-frost' : 'snake',
      hp: frost ? 3 : 2,
      contact: 1,
      score: frost ? 75 : 50,
      body: { w: 26, h: 12, ox: 7, oy: 12 },
    });
    this.fast = frost;
  }

  protected think(): void {
    const now = this.scene.time.now;
    const { dx, dy } = this.distToPlayer();
    const near = Math.abs(dx) < (this.fast ? 150 : 110) && Math.abs(dy) < 30;
    if (now < this.lungeUntil) return;
    if (near && now > this.nextLunge && Math.abs(dx) < 60 && this.body.blocked.down) {
      this.facing = dx > 0 ? 1 : -1;
      this.lungeUntil = now + 380;
      this.nextLunge = now + 1400;
      this.body.setVelocity(this.facing * (this.fast ? 230 : 180), -110);
      this.play(`${this.cfg.texture}-attack`, true);
      this.scene.time.delayedCall(400, () => !this.dead && this.play(`${this.cfg.texture}-move`, true));
      return;
    }
    if (near) this.facing = dx > 0 ? 1 : -1;
    this.patrol(near ? (this.fast ? 95 : 70) : this.fast ? 55 : 35);
  }
}

/**
 * Skeleton swordsman. Fair to fight: it winds up for half a second (flashing
 * red and rattling) before it swings, its sword is shorter than the heroes'
 * weapons, a hit (or a stomp) interrupts the swing, and it stands still for a
 * moment after swinging. Strike first, or stomp it, and you take no damage.
 */
export class Skeleton extends Enemy {
  private swingAt = 0;
  private busyUntil = 0;
  private nextRattle = 0;
  private nextAttack = 0;

  static readonly WINDUP_MS = 520;
  static readonly REACH = 22;

  constructor(host: EnemyHost, x: number, y: number) {
    super(host, x, y, {
      texture: 'skeleton',
      hp: 4,
      contact: 1,
      score: 100,
      body: { w: 16, h: 36, ox: 15, oy: 11 },
      weight: 0.8,
    });
  }

  protected onHurt(): void {
    // a hit interrupts the swing and staggers it
    this.swingAt = 0;
    this.restoreTint();
    this.busyUntil = this.scene.time.now + 450;
    this.nextAttack = this.scene.time.now + 700;
    super.onHurt();
  }

  protected think(): void {
    const now = this.scene.time.now;
    const { dx, dy, d } = this.distToPlayer();
    if (d < 220 && now > this.nextRattle) {
      this.nextRattle = now + 2500 + Math.random() * 2000;
      this.host.sfx('skeleton');
    }
    if (now < this.busyUntil) {
      this.body.setVelocityX(0);
      if (this.swingAt) {
        // wind-up tell: flash red until the sword comes down
        this.setTint(Math.floor(now / 70) % 2 ? 0xff7070 : this.baseTint);
        // sword raised during the wind-up, mid-swing just before it lands
        if (now >= this.swingAt - 110) this.setFrame(5);
        if (now >= this.swingAt) {
          this.swingAt = 0;
          this.restoreTint();
          this.setFrame(6);
          this.host.sfx('sword');
          const reach = new Phaser.Geom.Rectangle(this.facing > 0 ? this.body.right : this.body.left - Skeleton.REACH, this.body.top + 6, Skeleton.REACH, this.body.height - 6);
          const p = this.host.player;
          if (p.alive && Phaser.Geom.Intersects.RectangleToRectangle(reach, new Phaser.Geom.Rectangle(p.body.x, p.body.y, p.body.width, p.body.height))) {
            this.host.hurtPlayer(1, this.x);
          }
        }
      }
      return;
    }
    if (Math.abs(dx) < 42 && Math.abs(dy) < 30 && this.host.player.alive && now > this.nextAttack) {
      this.facing = dx > 0 ? 1 : -1;
      this.swingAt = now + Skeleton.WINDUP_MS;
      // wind-up, swing, then a moment standing still (your chance to hit it)
      this.busyUntil = this.swingAt + 520;
      this.nextAttack = this.busyUntil + 400;
      this.anims.stop();
      this.setFrame(4);
      this.host.sfx('skeleton');
      this.scene.time.delayedCall(this.busyUntil - now, () => !this.dead && this.play('skeleton-move', true));
      return;
    }
    if (Math.abs(dx) < 180 && Math.abs(dy) < 40) this.facing = dx > 0 ? 1 : -1;
    // keep a little distance rather than walking into the hero
    if (Math.abs(dx) < 30 && Math.abs(dy) < 30) this.body.setVelocityX(0);
    else this.patrol(Math.abs(dx) < 180 ? 50 : 32);
  }
}

export class Bat extends Enemy {
  private t = Math.random() * 10;
  private range: number;
  private swoop: { until: number; vx: number; vy: number } | null = null;
  private nextSwoop = 0;

  constructor(host: EnemyHost, x: number, y: number, rangeTiles = 5) {
    super(host, x, y, {
      texture: 'bat',
      hp: 1,
      contact: 1,
      score: 60,
      body: { w: 16, h: 12, ox: 8, oy: 6 },
      flying: true,
    });
    this.range = rangeTiles * 16;
  }

  protected think(dtMs: number): void {
    const now = this.scene.time.now;
    this.t += dtMs / 1000;
    const { dx, dy, d } = this.distToPlayer();
    if (this.swoop && now < this.swoop.until) {
      this.body.setVelocity(this.swoop.vx, this.swoop.vy);
      return;
    }
    this.swoop = null;
    if (d < 150 && now > this.nextSwoop && this.host.player.alive) {
      const sp = 150;
      this.swoop = { until: now + 650, vx: (dx / d) * sp, vy: (dy / d) * sp + 30 };
      this.nextSwoop = now + 2200;
      this.facing = dx > 0 ? 1 : -1;
      return;
    }
    // drift back to a figure-eight around home
    const tx = this.homeX + Math.sin(this.t * 0.9) * this.range;
    const ty = this.homeY + Math.sin(this.t * 1.8) * 18;
    this.body.setVelocity((tx - this.x) * 2.2, (ty - this.y) * 2.2);
    this.facing = this.body.velocity.x >= 0 ? 1 : -1;
  }
}

export class Spider extends Enemy {
  private drop: number;
  private phase: 'wait' | 'down' | 'hang' | 'up' = 'wait';
  private until = 0;
  private thread: Phaser.GameObjects.Graphics;

  constructor(host: EnemyHost, x: number, y: number, rangeTiles = 8) {
    super(host, x, y, {
      texture: 'spider',
      hp: 2,
      contact: 1,
      score: 70,
      body: { w: 18, h: 12, ox: 7, oy: 10 },
      flying: true,
    });
    this.drop = rangeTiles * 16;
    this.thread = host.gameScene.add.graphics().setDepth(this.depth - 1);
    this.setFlipY(false);
  }

  protected think(): void {
    const now = this.scene.time.now;
    const { dx } = this.distToPlayer();
    switch (this.phase) {
      case 'wait':
        this.body.setVelocity(0, 0);
        this.y = this.homeY;
        if (Math.abs(dx) < 56 && this.host.player.y > this.homeY) {
          this.phase = 'down';
        }
        break;
      case 'down':
        this.body.setVelocity(0, 190);
        if (this.y >= this.homeY + this.drop || this.body.blocked.down) {
          this.phase = 'hang';
          this.until = now + 1100;
        }
        break;
      case 'hang':
        this.body.setVelocity(Math.sin(now / 120) * 20, 0);
        if (now > this.until) this.phase = 'up';
        break;
      case 'up':
        this.body.setVelocity(0, -80);
        if (this.y <= this.homeY) {
          this.phase = 'wait';
          this.until = now + 600;
        }
        break;
    }
    this.facing = dx > 0 ? 1 : -1;
  }

  preUpdate(t: number, dt: number): void {
    super.preUpdate(t, dt);
    this.thread.clear();
    if (!this.dead) {
      this.thread.lineStyle(1, 0xd8e0f0, 0.7);
      this.thread.lineBetween(this.homeX, this.homeY - 20, this.x, this.y - 14);
    }
  }

  destroy(fromScene?: boolean): void {
    this.thread?.destroy();
    super.destroy(fromScene);
  }

  die(): void {
    this.thread.clear();
    super.die();
  }
}
