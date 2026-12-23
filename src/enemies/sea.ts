/**
 * What lives in the water around the Sunken Isle. As everywhere, each attack
 * is warned first:
 *
 *  - Barracuda: cruises up and down. See it stop and open its jaws? It is
 *    about to dart in a straight line at where you are now, so move. When the
 *    tide goes out it is left flopping on the sand, and can't hurt anyone.
 *  - Jellyfish: drifts up and down, slowly. Never lands a hit by itself, but
 *    it stings from every side, so don't jump on it.
 */
import { Enemy, type EnemyHost } from './Enemy';

export interface SeaHost extends EnemyHost {
  /** the surface of the water here right now, in pixels, or null where there is none */
  waterTop(x: number, y: number): number | null;
}

export class Barracuda extends Enemy {
  declare host: SeaHost;
  private mode: 'cruise' | 'aim' | 'dart' = 'cruise';
  private until = 0;
  private nextDart = 0;
  private aim = { x: 0, y: 0 };
  private readonly range: number;
  private hopAt = 0;

  static readonly AIM_MS = 520;

  constructor(host: SeaHost, x: number, y: number, rangeTiles = 5) {
    super(host, x, y, { texture: 'fish', hp: 2, contact: 1, score: 100, body: { w: 28, h: 10, ox: 8, oy: 5 }, flying: true });
    this.range = rangeTiles * 16;
  }

  protected think(): void {
    const now = this.scene.time.now;
    const top = this.host.waterTop(this.x, this.homeY);
    const p = this.host.player;
    if (top === null || this.y < top + 12) {
      // stranded: flop about, looking ridiculous
      if (top === null || top > this.homeY - 12) {
        this.mode = 'cruise';
        this.cfg.contact = 0;
        this.body.setAllowGravity(true);
        if (this.body.blocked.down) {
          this.body.setVelocityX(0);
          if (now > this.hopAt) {
            this.hopAt = now + 500 + Math.random() * 500;
            this.body.setVelocity((Math.random() - 0.5) * 50, -110);
            this.facing = Math.random() < 0.5 ? 1 : -1;
          }
        }
        return;
      }
    }
    this.cfg.contact = 1;
    this.body.setAllowGravity(false);
    const { dx, d } = this.distToPlayer();
    if (this.mode === 'aim') {
      this.body.setVelocity(0, 0);
      this.setTint(Math.floor(now / 70) % 2 ? 0xff8a8a : 0xffffff);
      if (now > this.until) {
        this.restoreTint();
        this.mode = 'dart';
        this.until = now + 620;
        this.host.sfx('stroke');
      }
      return;
    }
    if (this.mode === 'dart') {
      const inWater = this.y + this.aim.y * 0.02 > top! + 14;
      this.body.setVelocity(this.aim.x, inWater ? this.aim.y : 0);
      if (now > this.until || this.body.blocked.left || this.body.blocked.right) {
        this.mode = 'cruise';
        this.nextDart = now + 1500;
        this.play('fish-move', true);
      }
      return;
    }
    if (p.alive && p.swimming && d < 150 && now > this.nextDart) {
      this.mode = 'aim';
      this.until = now + Barracuda.AIM_MS;
      this.facing = dx > 0 ? 1 : -1;
      const a = Math.atan2(p.y - 14 - (this.y - 8), dx);
      this.aim = { x: Math.cos(a) * 230, y: Math.sin(a) * 230 };
      this.play('fish-dart', true);
      this.host.sfx('sting');
      return;
    }
    // cruise, and drift back to its own depth
    if (this.x > this.homeX + this.range || this.body.blocked.right) this.facing = -1;
    else if (this.x < this.homeX - this.range || this.body.blocked.left) this.facing = 1;
    const depth = Math.max(this.homeY, top! + 20);
    this.body.setVelocity(this.facing * 48, Math.max(-40, Math.min(40, (depth - this.y) * 2)));
  }
}

export class Jellyfish extends Enemy {
  declare host: SeaHost;
  private t = Math.random() * 6;
  private readonly range: number;

  constructor(host: SeaHost, x: number, y: number, rangeTiles = 3) {
    super(host, x, y, { texture: 'jelly', hp: 2, contact: 1, score: 80, body: { w: 20, h: 28, ox: 6, oy: 4 }, flying: true, stompable: false, weight: 0.5 });
    this.range = rangeTiles * 16;
  }

  protected think(dtMs: number): void {
    this.t += dtMs / 1000;
    const top = this.host.waterTop(this.x, this.homeY);
    const want = Math.max(this.homeY + Math.sin(this.t * 0.8) * this.range, (top ?? this.homeY) + 34);
    // a pulse upwards, a long drift down
    this.body.setVelocity((this.homeX + Math.sin(this.t * 0.5) * 10 - this.x) * 1.5, Math.max(-46, Math.min(34, (want - this.y) * 1.6)));
  }
}
