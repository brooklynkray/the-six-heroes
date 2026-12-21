/**
 * The foes of Mount Fuji. Each one asks for a little more thought than the
 * enemies of the first two levels, but every attack is warned first:
 *
 *  - Samurai ghost: fades away and drifts towards you (you can't hit it, it
 *    can't hurt you), then flickers back and strikes. Hit it while it's solid.
 *  - Shadow ninja: keeps its distance and throws shuriken (its hand glints
 *    first), backflips away if you rush it, and sometimes vanishes in smoke
 *    and appears behind you (a puff of smoke marks the spot first).
 *  - Lantern ghost: a paper lantern come alive. It floats about and spits
 *    ghost-fire once its mouth opens wide.
 */
import Phaser from 'phaser';
import { Enemy, type EnemyHost } from './Enemy';

export interface JapanHost extends EnemyHost {
  /** a thrown or spat shot that hurts the hero (shatters on walls) */
  spawnEnemyShot(x: number, y: number, vx: number, vy: number, texture: string): void;
  fxAt(kind: 'smoke' | 'petals', x: number, y: number): void;
}

export class GhostSamurai extends Enemy {
  declare host: JapanHost;
  private mode: 'solid' | 'fade' | 'spirit' | 'appear' | 'wind' | 'slash' = 'solid';
  private until = 0;
  private solidUntil = 0;

  static readonly WINDUP_MS = 620;
  static readonly REACH = 26;

  constructor(host: JapanHost, x: number, y: number) {
    super(host, x, y, {
      texture: 'ghost',
      hp: 4,
      contact: 1,
      score: 150,
      body: { w: 16, h: 34, ox: 15, oy: 12 },
      weight: 0.7,
    });
    this.setAlpha(0.9);
    this.solidUntil = 3200;
  }

  /** Drifting as a spirit: nothing touches it and it touches nothing. */
  get intangible(): boolean {
    return this.mode === 'fade' || this.mode === 'spirit';
  }

  takeHit(damage: number, dir: number, knock: number, tag: string): boolean {
    if (this.intangible) return false;
    const hit = super.takeHit(damage, dir, knock, tag);
    // a hit interrupts the strike
    if (hit && !this.dead && (this.mode === 'wind' || this.mode === 'slash')) this.toSolid(this.scene.time.now, 900);
    return hit;
  }

  protected onHurt(): void {
    this.host.sfx('hit');
  }

  private toSolid(now: number, ms: number): void {
    this.mode = 'solid';
    this.solidUntil = now + ms;
    this.restoreTint();
    this.setAlpha(0.9);
    this.play('ghost-move', true);
  }

  protected think(): void {
    const now = this.scene.time.now;
    const { dx, dy, d } = this.distToPlayer();
    const near = d < 220 && Math.abs(dy) < 60;
    switch (this.mode) {
      case 'fade':
        this.body.setVelocityX(0);
        if (now > this.until) {
          this.mode = 'spirit';
          this.until = now + 1700;
        }
        return;
      case 'spirit':
        // glides towards you, see-through
        this.setAlpha(0.18 + Math.sin(now / 90) * 0.06);
        if (near) this.facing = dx > 0 ? 1 : -1;
        if (Math.abs(dx) < 30) this.body.setVelocityX(0);
        else this.patrol(near ? 85 : 40);
        if (now > this.until) {
          this.mode = 'appear';
          this.until = now + 420;
          this.host.sfx('whoosh');
        }
        return;
      case 'appear':
        // the tell: it flickers back into being
        this.body.setVelocityX(0);
        this.setAlpha(Math.floor(now / 60) % 2 ? 0.9 : 0.3);
        if (now > this.until) {
          this.toSolid(now, 3000);
          if (near && Math.abs(dx) < 60) this.windUp(now, dx);
        }
        return;
      case 'wind':
        this.body.setVelocityX(0);
        this.setTint(Math.floor(now / 70) % 2 ? 0x8af8ff : this.baseTint);
        if (now > this.until) this.strike(now);
        return;
      case 'slash':
        this.body.setVelocityX(0);
        if (now > this.until) this.toSolid(now, 1600);
        return;
      case 'solid':
        break;
    }
    if (near && Math.abs(dx) < 46 && Math.abs(dy) < 30 && this.host.player.alive) {
      this.windUp(now, dx);
      return;
    }
    if (now > this.solidUntil) {
      this.mode = 'fade';
      this.until = now + 300;
      this.scene.tweens.add({ targets: this, alpha: 0.2, duration: 300 });
      return;
    }
    if (near) this.facing = dx > 0 ? 1 : -1;
    if (Math.abs(dx) < 34 && near) this.body.setVelocityX(0);
    else this.patrol(near ? 45 : 28);
  }

  private windUp(now: number, dx: number): void {
    this.facing = dx > 0 ? 1 : -1;
    this.mode = 'wind';
    this.until = now + GhostSamurai.WINDUP_MS;
    this.anims.stop();
    this.setFrame(4);
    this.host.sfx('skeleton');
  }

  private strike(now: number): void {
    this.mode = 'slash';
    this.until = now + 520;
    this.restoreTint();
    this.setFrame(5);
    this.host.sfx('sword');
    const b = this.body;
    const reach = new Phaser.Geom.Rectangle(this.facing > 0 ? b.right : b.left - GhostSamurai.REACH, b.top + 4, GhostSamurai.REACH, b.height - 4);
    const p = this.host.player;
    if (p.alive && Phaser.Geom.Intersects.RectangleToRectangle(reach, new Phaser.Geom.Rectangle(p.body.x, p.body.y, p.body.width, p.body.height))) {
      this.host.hurtPlayer(1, this.x);
    }
  }

  die(): void {
    if (!this.dead) this.host.fxAt('petals', this.x, this.y - 20);
    super.die();
  }
}

export class Ninja extends Enemy {
  declare host: JapanHost;
  private mode: 'run' | 'aim' | 'throw' | 'flip' | 'smoke' | 'hidden' = 'run';
  private until = 0;
  private nextThrow = 1500;
  private nextVanish = 5000;
  private target = { x: 0, y: 0 };

  constructor(host: JapanHost, x: number, y: number) {
    super(host, x, y, {
      texture: 'ninja',
      hp: 3,
      contact: 1,
      score: 150,
      body: { w: 14, h: 28, ox: 12, oy: 11 },
      weight: 0.9,
    });
  }

  get intangible(): boolean {
    return this.mode === 'hidden';
  }

  takeHit(damage: number, dir: number, knock: number, tag: string): boolean {
    if (this.mode === 'hidden') return false;
    const hit = super.takeHit(damage, dir, knock, tag);
    if (hit && !this.dead && this.mode === 'aim') {
      // a hit spoils the throw
      this.mode = 'run';
      this.nextThrow = this.scene.time.now + 1200;
    }
    return hit;
  }

  protected think(): void {
    const now = this.scene.time.now;
    const p = this.host.player;
    const { dx, dy } = this.distToPlayer();
    const adx = Math.abs(dx);
    const sees = adx < 260 && Math.abs(dy) < 90 && p.alive;
    switch (this.mode) {
      case 'aim':
        this.body.setVelocityX(0);
        this.facing = dx > 0 ? 1 : -1;
        if (now > this.until) {
          this.mode = 'throw';
          this.until = now + 350;
          this.setFrame(5);
          this.host.sfx('whoosh');
          const ox = this.x + this.facing * 10;
          const oy = this.y - 22;
          const a = Math.atan2(p.y - 16 - oy, p.x - ox);
          const sp = 200;
          this.host.spawnEnemyShot(ox, oy, Math.cos(a) * sp, Math.sin(a) * sp, 'shuriken');
        }
        return;
      case 'throw':
        this.body.setVelocityX(0);
        if (now > this.until) this.run();
        return;
      case 'flip':
        if (this.body.blocked.down && now > this.until) this.run();
        return;
      case 'smoke':
        this.body.setVelocityX(0);
        if (now > this.until) {
          // reappear at the marked spot
          this.setPosition(this.target.x, this.target.y);
          this.body.reset(this.target.x, this.target.y);
          this.body.enable = true;
          this.setVisible(true);
          this.host.fxAt('smoke', this.x, this.y - 14);
          this.mode = 'aim';
          this.until = now + 500;
          this.anims.stop();
          this.setFrame(4);
          this.facing = p.x > this.x ? 1 : -1;
        }
        return;
      case 'hidden':
        return;
      case 'run':
        break;
    }
    if (!sees) {
      this.patrol(30);
      return;
    }
    this.facing = dx > 0 ? 1 : -1;
    // too close: a backflip away
    if (adx < 56 && Math.abs(dy) < 30 && this.body.blocked.down) {
      this.mode = 'flip';
      this.until = now + 300;
      this.anims.stop();
      this.setFrame(6);
      this.body.setVelocity(-this.facing * 150, -320);
      this.host.sfx('jump');
      return;
    }
    // vanish and reappear behind you
    if (now > this.nextVanish && adx < 180 && this.body.blocked.down && p.body.blocked.down) {
      const bx = p.x - p.facing * 52;
      const by = p.y;
      const free = (x: number, y: number) => !['#', 'I', 'D'].includes(this.host.cellAt(x, y));
      const ground = (x: number) => ['#', 'I', 'D', '='].includes(this.host.cellAt(x, by + 4));
      if (free(bx, by - 4) && free(bx, by - 26) && ground(bx)) {
        this.nextVanish = now + 7000;
        this.target = { x: bx, y: by };
        this.mode = 'hidden';
        this.host.fxAt('smoke', this.x, this.y - 14);
        this.host.sfx('whoosh');
        this.body.enable = false;
        this.setVisible(false);
        // the warning: smoke where it will appear
        this.scene.time.delayedCall(250, () => !this.dead && this.host.fxAt('smoke', bx, by - 14));
        this.scene.time.delayedCall(700, () => {
          if (this.dead) return;
          this.mode = 'smoke';
          this.until = this.scene.time.now;
        });
        return;
      }
      this.nextVanish = now + 1500;
    }
    if (now > this.nextThrow) {
      this.nextThrow = now + 2000 + Math.random() * 600;
      this.mode = 'aim';
      this.until = now + 480;
      this.anims.stop();
      this.setFrame(4);
      this.host.sfx('sting');
      return;
    }
    // keep a throwing distance
    if (adx > 150) this.patrol(70);
    else if (adx < 90) {
      this.facing = dx > 0 ? -1 : 1;
      if (this.blockedAhead()) this.body.setVelocityX(0);
      else this.body.setVelocityX(this.facing * 60);
      this.facing = dx > 0 ? 1 : -1;
    } else this.body.setVelocityX(0);
  }

  private run(): void {
    this.mode = 'run';
    this.play('ninja-move', true);
  }

  die(): void {
    if (!this.dead) this.host.fxAt('smoke', this.x, this.y - 14);
    this.setVisible(true);
    super.die();
  }
}

export class LanternGhost extends Enemy {
  declare host: JapanHost;
  private t = Math.random() * 10;
  private range: number;
  private spitAt = 0;
  private nextSpit = 1800;

  constructor(host: JapanHost, x: number, y: number, rangeTiles = 4) {
    super(host, x, y, {
      texture: 'lantern',
      hp: 2,
      contact: 1,
      score: 90,
      body: { w: 18, h: 22, ox: 7, oy: 5 },
      flying: true,
    });
    this.range = rangeTiles * 16;
  }

  protected think(dtMs: number): void {
    const now = this.scene.time.now;
    this.t += dtMs / 1000;
    const { dx, d } = this.distToPlayer();
    const p = this.host.player;
    if (this.spitAt) {
      this.body.setVelocity(0, 0);
      this.setTint(Math.floor(now / 80) % 2 ? 0x8af8ff : this.baseTint);
      if (now >= this.spitAt) {
        this.spitAt = 0;
        this.restoreTint();
        this.play('lantern-move', true);
        const ox = this.x + this.facing * 4;
        const oy = this.y - 12;
        const a = Math.atan2(p.y - 16 - oy, p.x - ox);
        this.host.spawnEnemyShot(ox, oy, Math.cos(a) * 125, Math.sin(a) * 125, 'onibi');
        this.host.sfx('magic');
      }
      return;
    }
    if (d < 210 && now > this.nextSpit && p.alive) {
      this.nextSpit = now + 2800;
      this.spitAt = now + 560;
      this.facing = dx > 0 ? 1 : -1;
      this.anims.stop();
      this.setFrame(4);
      return;
    }
    const tx = this.homeX + Math.sin(this.t * 0.7) * this.range;
    const ty = this.homeY + Math.sin(this.t * 1.6) * 10;
    this.body.setVelocity((tx - this.x) * 2, (ty - this.y) * 2);
    this.facing = dx > 0 ? 1 : -1;
  }
}
