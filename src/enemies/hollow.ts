/**
 * The things that live where the King put the lights out.
 *
 *  - Shade: in the Long Dark all you see is its eyes. It drifts about until
 *    your light runs low, then it comes for you. It can't enter the light of a
 *    burning lamp, and one lit right beside it finishes it off.
 *  - On the river: lanterns to light, shades in flocks, divers that hang still
 *    before they drop, casters that keep their distance, and stone hands out
 *    of the water (watch for the bubbles).
 *  - The Dread: the shadow at the end of the river, fat on stolen light.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config';
import { Enemy, type EnemyConfig, type EnemyHost } from './Enemy';

export interface DarkHost extends EnemyHost {
  /** the heroes' own light, 0-1 */
  heroLight(): number;
  /** is this place inside a burning lamp's light? */
  lampAt(x: number, y: number): boolean;
}

type Shoot = (x: number, y: number, vx: number, vy: number) => void;

export class Shade extends Enemy {
  declare host: DarkHost;
  private eyes: Phaser.GameObjects.Image;
  private t: number;
  private readonly range: number;

  constructor(host: DarkHost, x: number, y: number, rangeTiles = 4) {
    super(host, x, y, { texture: 'shade', hp: 3, contact: 1, score: 120, body: { w: 18, h: 26, ox: 9, oy: 6 }, flying: true, stompable: false, weight: 0.6 });
    this.range = rangeTiles * 16;
    this.t = (x * 0.13) % 6;
    this.eyes = this.scene.add.image(x, y - 24, 'shade-eyes').setDepth(DEPTH.fx + 1);
  }

  protected think(dtMs: number): void {
    this.t += dtMs / 1000;
    const p = this.host.player;
    const light = this.host.heroLight();
    const { dx, dy, d } = this.distToPlayer();
    let vx = (this.homeX + Math.sin(this.t * 0.6) * this.range - this.x) * 0.8;
    let vy = (this.homeY + Math.sin(this.t * 1.7) * 10 - this.y) * 1.2;
    // braver the darker it gets; but never into the light of a lamp
    const hunting = p.alive && d < 90 + (1 - light) * 170 && !this.host.lampAt(p.x, p.y - 20);
    if (hunting) {
      const v = 34 + (1 - light) * 62;
      vx = (dx / d) * v;
      vy = ((dy + 4) / d) * v;
    }
    if (this.host.lampAt(this.x + vx * 0.25, this.y - 18 + vy * 0.25)) { vx *= -1; vy *= -0.5; }
    this.body.setVelocity(Phaser.Math.Clamp(vx, -100, 100), Phaser.Math.Clamp(vy, -80, 80));
    if (Math.abs(vx) > 4) this.facing = vx > 0 ? 1 : -1;
    this.play(hunting && d < 70 ? 'shade-reach' : 'shade-move', true);
  }

  update(dtMs: number): void {
    super.update(dtMs);
    // blinking is the only way you know it is not just two holes in the dark
    const blink = (this.scene.time.now + this.homeX * 37) % 2900 < 110;
    this.eyes.setPosition(Math.round(this.x + this.facing * 1.5), Math.round(this.y - 26)).setFlipX(this.facing < 0).setVisible(!blink && !this.dead);
  }

  destroy(fromScene?: boolean): void {
    this.eyes?.destroy();
    super.destroy(fromScene);
  }
}

/** Anything that comes down the river: it moves by its own rule, and being hit never slows it. */
export abstract class RiverThing extends Enemy {
  protected age = 0;
  /** they come and go too quickly to be handed about */
  readonly bound = true;

  constructor(host: EnemyHost, x: number, y: number, cfg: Omit<EnemyConfig, 'flying' | 'stompable'>) {
    super(host, x, y, { ...cfg, flying: true, stompable: false, weight: 0 });
    this.alwaysAwake = true;
  }

  get stunned(): boolean {
    return false;
  }

  protected abstract drift(): void;

  /** gone off the left hand side: not beaten, just behind us */
  protected get past(): boolean {
    return this.x < this.scene.cameras.main.worldView.x - 70;
  }

  protected think(dtMs: number): void {
    this.age += dtMs / 1000;
    this.drift();
    if (this.past) this.leave();
  }

  watch(dtMs: number, silent: number): void {
    this.age += dtMs / 1000;
    if (silent > 1500 || this.past) this.leave();
  }

  leave(): void {
    if (this.dead) return;
    this.dead = true;
    this.setVisible(false);
    this.body.enable = false;
    this.scene.time.delayedCall(1, () => this.destroy());
  }
}

/** A lantern nobody has lit for a very long time. One touch of magic (or a Naga) does it. */
export class DarkLantern extends RiverThing {
  onLit: () => void = () => undefined;

  constructor(host: EnemyHost, x: number, y: number) {
    super(host, x, y, { texture: 'khom', hp: 1, contact: 0, score: 0, body: { w: 26, h: 32, ox: -1, oy: 0 } });
  }

  protected drift(): void {
    this.body.setVelocity(-84, Math.sin(this.age * 2 + this.homeX) * 14);
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.enable = false;
    this.clearTint();
    this.play('khom-lit');
    this.host.sfx('lantern');
    this.onLit();
    const glow = this.scene.add.image(this.x, this.y - 14, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.enemies - 1).setScale(0.6);
    this.scene.tweens.add({ targets: glow, scale: 1.4, duration: 260, yoyo: true, hold: 200 });
    this.scene.tweens.add({
      targets: this, y: this.y - 330, x: this.x - 60, duration: 4200, ease: 'Sine.easeIn',
      onUpdate: () => glow.active && glow.setPosition(this.x, this.y - 14),
      onComplete: () => { glow.destroy(); this.destroy(); },
    });
  }
}

/** Shades over the water: a flock on a wave, one that dives, or one that hangs back and throws. */
export class RiverShade extends RiverThing {
  private until = 0;
  private aim = { x: 0, y: 0 };
  private mode: 'fly' | 'hang' | 'dive' = 'fly';
  private shots = 0;
  private readonly way: 'flock' | 'diver' | 'caster';
  private readonly shoot: Shoot;

  constructor(host: EnemyHost, x: number, y: number, way: 'flock' | 'diver' | 'caster', shoot: Shoot) {
    super(host, x, y, { texture: 'shade', hp: way === 'caster' ? 5 : 2, contact: 1, score: 120, body: { w: 20, h: 26, ox: 8, oy: 6 } });
    this.way = way;
    this.shoot = shoot;
    this.setBaseTint(way === 'caster' ? 0xffb0d8 : way === 'diver' ? 0xb0c8ff : 0xffffff);
  }

  protected drift(): void {
    const view = this.scene.cameras.main.worldView;
    const p = this.host.player;
    this.facing = -1;
    if (this.way === 'flock') {
      this.body.setVelocity(-104, Math.cos(this.age * 2.6 + this.homeX * 0.02) * 96);
      return;
    }
    const stop = this.way === 'diver' ? view.x + 330 : view.right - 150;
    if (this.mode === 'fly') {
      this.body.setVelocity(-120, Math.sin(this.age * 3) * 20);
      if (this.x < stop + (this.homeX % 97)) { this.mode = 'hang'; this.until = this.age + (this.way === 'diver' ? 0.75 : 0.9); }
      return;
    }
    if (this.way === 'diver') {
      if (this.mode === 'hang') {
        // it stops, it stretches, and then you had better not be there
        this.body.setVelocity(0, -12);
        this.play('shade-reach', true);
        if (this.age > this.until) {
          const a = Math.atan2(p.y - 22 - (this.y - 18), p.x - this.x);
          this.aim = { x: Math.cos(a) * 270, y: Math.sin(a) * 270 };
          this.mode = 'dive';
          this.host.sfx('whoosh');
        }
      } else this.body.setVelocity(this.aim.x, this.aim.y);
      if (this.y > view.bottom + 40 || this.y < view.y - 60) this.leave();
      return;
    }
    // the caster
    this.body.setVelocity(this.shots >= 5 ? -150 : 0, Math.sin(this.age * 1.4) * 46);
    this.play(this.until - this.age < 0.4 && this.shots < 5 ? 'shade-reach' : 'shade-move', true);
    if (this.age > this.until && this.shots < 5) {
      this.shots++;
      this.until = this.age + 1.7;
      const a = Math.atan2(p.y - 22 - (this.y - 18), p.x - this.x);
      this.shoot(this.x - 14, this.y - 18, Math.cos(a) * 150, Math.sin(a) * 150);
      this.host.sfx('magic');
    }
  }
}

/** A stone hand, reaching up out of the river as it goes by. */
export class RiverHand extends RiverThing {
  private readonly water: number;
  private readonly tall: number;

  constructor(host: EnemyHost, x: number, water: number, tall: number) {
    super(host, x, water + 80, { texture: 'hand', hp: 8, contact: 1, score: 150, body: { w: 18, h: 44, ox: 9, oy: 8 } });
    this.water = water;
    this.tall = tall;
    this.setScale(1.5);
  }

  protected drift(): void {
    this.facing = -1;
    // bubbles first, then the hand
    const up = Phaser.Math.Clamp((this.age - 1.2) / 0.7, 0, 1);
    const want = this.water + 80 - up * this.tall + Math.sin(this.age * 2) * 3;
    this.body.setVelocity(-84, (want - this.y) * 6);
    if (up < 0.4 && Math.random() < 0.3) this.host.fx('splash', this.x, this.water);
  }
}

export class Dread extends RiverThing {
  private next = 2;
  private mode: 'loom' | 'wind' | 'lunge' = 'loom';
  private until = 0;
  private turn = 0;
  private lane = 0;
  private readonly mid: { x: number; y: number };
  private readonly shoot: Shoot;
  onBeaten: () => void = () => undefined;

  constructor(host: EnemyHost, x: number, mid: { x: number; y: number }, hp: number, shoot: Shoot) {
    super(host, x, mid.y, { texture: 'dread', hp, contact: 1, score: 1500, body: { w: 56, h: 70, ox: 28, oy: 12 } });
    this.mid = mid;
    this.shoot = shoot;
  }

  protected get past(): boolean {
    return false;
  }

  /** it never slips away, however quiet the line goes */
  watch(dtMs: number): void {
    this.age += dtMs / 1000;
  }

  protected drift(): void {
    this.facing = -1;
    const p = this.host.player;
    const view = this.scene.cameras.main.worldView;
    if (this.mode === 'loom') {
      const y = this.mid.y + 40 + Math.sin(this.age * 1.1) * 62;
      this.body.setVelocity(Phaser.Math.Clamp((this.mid.x + 215 - this.x) * 2, -260, 200), Phaser.Math.Clamp((y - this.y) * 2, -120, 120));
      if (this.age < this.next) return;
      this.turn++;
      if (this.turn % 3 === 0) {
        this.mode = 'wind';
        this.until = this.age + 0.85;
        this.lane = Phaser.Math.Clamp(p.y + 24, this.mid.y - 40, this.mid.y + 130);
        this.host.sfx('roar');
        return;
      }
      this.next = this.age + 1.9;
      const n = this.turn % 3 === 1 ? 3 : 5;
      const at = Math.atan2(p.y - 24 - (this.y - 70), p.x - this.x);
      for (let i = 0; i < n; i++) { const a = at + (i - (n - 1) / 2) * 0.24; this.shoot(this.x - 26, this.y - 66, Math.cos(a) * 145, Math.sin(a) * 145); }
      this.host.sfx('magic');
      return;
    }
    if (this.mode === 'wind') {
      // it draws itself up level with you: be somewhere else
      this.setTint(Math.floor(this.age * 14) % 2 ? 0xff80b0 : 0xffffff);
      this.body.setVelocity(40, (this.lane - this.y) * 5);
      if (this.age > this.until) { this.clearTint(); this.mode = 'lunge'; this.host.sfx('whoosh'); }
      return;
    }
    this.body.setVelocity(-430, 0);
    if (this.x < view.x - 60) {
      // round the back, and in again from the right
      this.x = view.right + 60;
      this.mode = 'loom';
      this.next = this.age + 1.6;
    }
  }

  die(): void {
    if (this.dead) return;
    this.onBeaten();
    super.die();
  }
}
