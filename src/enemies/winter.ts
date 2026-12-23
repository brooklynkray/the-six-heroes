/**
 * The locals of the Frozen Kingdom. As everywhere, each attack is warned first:
 *
 *  - Penguin guard: marches up and down in a tin hat. When it spots you it
 *    points (the warning), throws itself on its belly and slides at you. Jump
 *    over it: when it finally stops it sits there seeing stars.
 *  - Frostling: hides in a snowdrift. Come close and it pops up, holds a
 *    snowball over its head (the warning), and lobs it at where you are.
 */
import { Enemy, type EnemyHost } from './Enemy';

export interface WinterHost extends EnemyHost {
  /** `lob`: it falls in an arc instead of flying straight */
  spawnEnemyShot(x: number, y: number, vx: number, vy: number, texture: string, lob?: boolean): void;
}

export class Penguin extends Enemy {
  declare host: WinterHost;
  private mode: 'march' | 'point' | 'slide' | 'dizzy' = 'march';
  private until = 0;
  private nextSlide = 0;

  constructor(host: WinterHost, x: number, y: number) {
    super(host, x, y, { texture: 'penguin', hp: 3, contact: 1, score: 120, body: { w: 18, h: 25, ox: 9, oy: 6 }, weight: 0.8 });
  }

  protected think(): void {
    const now = this.scene.time.now;
    const { dx, dy } = this.distToPlayer();
    const busy = now < this.until;
    this.cfg.contact = this.mode === 'dizzy' ? 0 : 1;
    switch (this.mode) {
      case 'march':
        this.anims.play('penguin-move', true);
        this.patrol(34);
        if (now > this.nextSlide && Math.abs(dx) < 170 && Math.abs(dy) < 34 && this.body.blocked.down) {
          this.facing = dx > 0 ? 1 : -1;
          this.mode = 'point';
          this.until = now + 460;
          this.play('penguin-point');
          this.host.sfx('honk');
        }
        return;
      case 'point':
        this.body.setVelocityX(0);
        if (!busy) {
          this.mode = 'slide';
          this.until = now + 1300;
          this.play('penguin-slide');
          this.host.sfx('whoosh');
        }
        return;
      case 'slide': {
        const left = this.until - now;
        this.body.setVelocityX(this.facing * Math.min(230, 60 + left * 0.3));
        if (Math.random() < 0.3) this.host.fx('dust', this.x - this.facing * 14, this.y);
        if (!busy || this.blockedAhead()) {
          this.mode = 'dizzy';
          this.until = now + 1300;
          this.play('penguin-dizzy');
        }
        return;
      }
      case 'dizzy':
        this.body.setVelocityX(this.body.velocity.x * 0.8);
        this.setAngle(Math.sin(now / 110) * 7);
        if (!busy) {
          this.setAngle(0);
          this.mode = 'march';
          this.nextSlide = now + 1400;
        }
        return;
    }
  }
}

export class Frostling extends Enemy {
  declare host: WinterHost;
  private mode: 'hide' | 'rise' | 'up' | 'aim' = 'hide';
  private until = 0;
  private throws = 0;

  constructor(host: WinterHost, x: number, y: number) {
    super(host, x, y, { texture: 'frostling', hp: 2, contact: 1, score: 120, body: { w: 18, h: 24, ox: 9, oy: 9 }, weight: 0 });
    this.play('frostling-hide');
  }

  /** In its drift there is nothing to hit but snow. */
  get intangible(): boolean {
    return this.mode === 'hide';
  }

  takeHit(damage: number, dir: number, knock: number, tag: string): boolean {
    if (this.mode === 'hide') return false;
    const hit = super.takeHit(damage, dir, knock, tag);
    if (hit && !this.dead) {
      this.mode = 'up';
      this.until = this.scene.time.now + 700;
    }
    return hit;
  }

  protected think(): void {
    const now = this.scene.time.now;
    const { dx, dy } = this.distToPlayer();
    const near = Math.abs(dx) < 210 && Math.abs(dy) < 110 && this.host.player.alive;
    const busy = now < this.until;
    this.body.setVelocityX(0);
    if (this.mode !== 'hide') this.facing = dx > 0 ? 1 : -1;
    switch (this.mode) {
      case 'hide':
        if (near && Math.abs(dx) > 24) {
          this.mode = 'rise';
          this.until = now + 420;
          this.throws = 0;
          this.play('frostling-rise');
          this.host.fx('snowburst', this.x, this.y - 6);
          this.host.sfx('icicle');
        }
        return;
      case 'rise':
        if (!busy) this.rest(500);
        return;
      case 'up':
        if (busy) return;
        if (!near || this.throws >= 3) {
          this.mode = 'hide';
          this.until = now + 900;
          this.play('frostling-hide');
          return;
        }
        this.mode = 'aim';
        this.until = now + 520;
        this.play('frostling-aim');
        return;
      case 'aim': {
        if (busy) return;
        this.throws++;
        this.play('frostling-throw');
        this.host.sfx('whoosh');
        // a lob that lands where you are standing now
        const t = 0.75;
        const oy = this.y - 28;
        const vy = (this.host.player.y - 14 - oy) / t - 0.5 * 1000 * t;
        this.host.spawnEnemyShot(this.x + this.facing * 8, oy, dx / t, vy, 'snowball', true);
        this.mode = 'up';
        this.until = now + 1100;
        this.scene.time.delayedCall(320, () => this.active && !this.dead && this.mode === 'up' && this.play('frostling-move'));
        return;
      }
    }
  }

  private rest(ms: number): void {
    this.mode = 'up';
    this.until = this.scene.time.now + ms;
    this.play('frostling-move');
  }
}
