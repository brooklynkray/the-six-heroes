/** The Long Dark: the heroes' light, the lamps, and what happens when there are none. Numbers in gloom.ts. */
import Phaser from 'phaser';
import { DEPTH } from '../config';
import { Shade, type DarkHost } from '../enemies/hollow';
import { byLamp, GLOOM, lightRadius, stepLight } from './gloom';

export interface LampHost extends DarkHost {
  toast(msg: string, now?: boolean): void;
  hurtPlayer(amount: number, fromX: number, unblockable?: boolean): void;
  shades(): Shade[];
  addScore(n: number): void;
}

interface Lamp { x: number; y: number; lit: boolean; sprite: Phaser.GameObjects.Sprite; fire: Phaser.GameObjects.GameObject[] }

export class LongDark {
  light = 1;
  readonly lamps: Lamp[] = [];
  private host: LampHost;
  private biteAt = 0;
  private told = false;

  private readonly onAll: (() => void) | null;

  private readonly onLit: ((i: number) => void) | null;

  constructor(host: LampHost, onAll: (() => void) | null = null, onLit: ((i: number) => void) | null = null) {
    this.host = host;
    this.onAll = onAll;
    this.onLit = onLit;
  }

  add(x: number, y: number): void {
    const sprite = this.host.gameScene.add.sprite(x, y, 'brazier', 0).setOrigin(0.5, 1).setDepth(DEPTH.decorBack);
    this.lamps.push({ x, y: y - 26, lit: false, sprite, fire: [] });
  }

  lampAt(x: number, y: number): boolean {
    return byLamp(x, y, this.lamps);
  }

  get radius(): number {
    return lightRadius(this.light);
  }

  /** out they all go again */
  douse(): void {
    for (const l of this.lamps) {
      l.lit = false;
      l.sprite.stop().setFrame(0);
      this.host.gameScene.tweens.killTweensOf(l.fire);
      for (const f of l.fire) f.destroy();
      l.fire = [];
    }
    this.refill();
  }

  /** a new life, a new light */
  refill(): void {
    this.light = 1;
    this.biteAt = 0;
  }

  update(active: boolean, now: number, dt: number): void {
    // the light each hero carries is their own
    const p = this.host.here ?? this.host.player;
    if (!active || !p.alive) {
      this.refill();
      return;
    }
    for (const [i, l] of this.lamps.entries()) if (!l.lit && Math.abs(p.x - l.x) < 20 && Math.abs(p.y - 20 - l.y) < 44) {
      this.onLit?.(i);
      this.lightUp(i);
    }
    this.light = stepLight(this.light, this.lampAt(p.x, p.y - 20), dt);
    if (this.light > 0) {
      this.biteAt = 0;
      if (this.light < 0.3 && !this.told) {
        this.told = true;
        this.host.toast('YOUR LIGHT IS GOING OUT! FIND A LAMP!', true);
      }
      if (this.light > 0.9) this.told = false;
    } else if (!this.biteAt) this.biteAt = now + GLOOM.graceMs;
    else if (now > this.biteAt) {
      this.biteAt = now + GLOOM.biteMs;
      const { x, y } = p.body.velocity;
      if (this.host.hurtHere) this.host.hurtHere(1, p.x, true);
      else this.host.hurtPlayer(1, p.x, true);
      // it bites, but it doesn't throw you about in the dark
      if (p.alive) p.body.setVelocity(x, y);
    }
  }

  /** One hero has reached it: it burns for all of them. */
  lightUp(i: number): void {
    const l = this.lamps[i];
    if (l && !l.lit) this.ignite(l);
  }

  get allLit(): boolean {
    return this.lamps.length > 0 && this.lamps.every((l) => l.lit);
  }

  private ignite(l: Lamp): void {
    l.lit = true;
    l.sprite.play('brazier-burn');
    const s = this.host.gameScene;
    this.host.sfx('beacon');
    const glow = s.add.image(l.x, l.y, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decorBack - 1).setScale(0.4);
    s.tweens.add({ targets: glow, scale: 1.7, duration: 420, ease: 'Back.easeOut', onComplete: () => glow.active && s.tweens.add({ targets: glow, scale: 1.85, alpha: 0.85, yoyo: true, repeat: -1, duration: 460, ease: 'Sine.easeInOut' }) });
    const sparks = s.add.particles(l.x, l.y - 6, 'dot-ember', { speedY: { min: -46, max: -18 }, speedX: { min: -12, max: 12 }, lifespan: 1200, frequency: 190, scale: { start: 0.9, end: 0 } }).setDepth(DEPTH.fx);
    l.fire = [glow, sparks];
    let burnt = 0;
    for (const e of this.host.shades()) if (!e.dead && Math.hypot(e.x - l.x, e.y - 18 - l.y) < GLOOM.lamp + 24) { e.die(); burnt++; }
    if (burnt) this.host.toast(burnt > 1 ? 'LIGHTS ON! TWO FOR ONE!' : 'LIGHTS ON! SHADES HATE THAT.', true);
    if (this.lamps.every((k) => k.lit)) {
      if (this.onAll) { this.onAll(); return; }
      this.host.addScore(1000);
      this.host.toast('EVERY LAMP LIT! +1000', true);
    }
  }
}
