/**
 * Weather you have to think about.
 *
 *  - Rain (The Sunken Isle): now and then lightning picks a spot near you. It
 *    crackles there for a second first (the warning), then strikes. It is not
 *    fussy: stand an enemy underneath it if you can.
 *  - Snow (The Frozen Kingdom): blizzards. The snow leans over (the warning),
 *    then the wind leans on you, mostly when you are in the air.
 *
 * Neither happens indoors, during a boss fight, or with an avalanche on.
 */
import Phaser from 'phaser';
import { TILE, DEPTH, VIEW_W } from '../config';
import { SOLID } from '../levels/types';
import type { GameWorld } from './world';
import { BLIZZARD, blizzardAt } from './storm-times';
import type { Lighting } from './lighting';

export const STRIKE_WARN_MS = 1000;
/** hearts are only at risk this close to where it lands, in pixels */
export const STRIKE_RADIUS = 24;
const STRIKE_EVERY = 9000;

export interface StormHost extends GameWorld {
  hurtPlayer(amount: number, fromX: number, unblockable?: boolean): void;
  waterTop(x: number, y: number): number | null;
}

type Hero = Phaser.GameObjects.Sprite & { body: Phaser.Physics.Arcade.Body; alive: boolean; onGround: boolean };

export class Storm {
  private host: StormHost;
  private kind: 'rain' | 'snow';
  private lighting: Lighting;
  private nextStrike: number;
  private outdoors = 0;
  private state: 'calm' | 'warn' | 'blow' = 'calm';
  private snow: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  constructor(host: StormHost, kind: 'rain' | 'snow', lighting: Lighting) {
    this.host = host;
    this.kind = kind;
    this.lighting = lighting;
    const s = host.gameScene;
    this.nextStrike = s.time.now + STRIKE_EVERY;
    if (kind === 'snow') {
      // driven snow, streaking across the screen
      this.snow = s.add.particles(VIEW_W + 30, 0, 'dot-snow', {
        y: { min: -60, max: 360 }, lifespan: 1500, speedX: { min: -620, max: -430 }, speedY: { min: 40, max: 110 },
        frequency: 9, quantity: 1, scaleX: { min: 2, max: 5 }, scaleY: { min: 0.5, max: 1 }, alpha: { min: 0.35, max: 0.85 }, emitting: false,
      }).setScrollFactor(0).setDepth(DEPTH.weather);
    }
  }

  /** The first solid thing under the open sky at x (or the sea), or null if there is none near `y`. */
  private groundAt(x: number, y: number): number | null {
    let g = 0;
    while (g < y + 260 && !SOLID.has(this.host.cellAt(x, g)) && this.host.cellAt(x, g) !== '=') g += TILE;
    g = Math.floor(g / TILE) * TILE;
    const sea = this.host.waterTop(x, Math.max(0, g - 2));
    const top = sea ?? g;
    return Math.abs(top - y) < 190 ? top : null;
  }

  update(p: Hero, active: boolean, dtMs: number): void {
    const s = this.host.gameScene;
    const now = s.time.now;
    if (this.kind === 'snow') {
      if (active) this.outdoors += dtMs;
      const next = active ? blizzardAt(this.outdoors) : 'calm';
      if (next !== this.state) {
        this.state = next;
        if (next === 'calm') this.snow!.stop();
        else {
          this.snow!.frequency = next === 'warn' ? 60 : 9;
          this.snow!.start();
          if (next === 'blow') this.host.sfx('blizzard');
        }
      }
      // stand still and you brace; on the move or in the air it has you
      if (this.state === 'blow' && p.alive && !(p.onGround && Math.abs(p.body.velocity.x) < 8)) p.x -= BLIZZARD.push * (p.onGround ? 0.3 : 1) * (dtMs / 1000);
      return;
    }
    if (!active) {
      this.nextStrike = Math.max(this.nextStrike, now + 2500);
      return;
    }
    // raindrops land where the ground is
    if (Math.random() < dtMs / 70) {
      const view = s.cameras.main.worldView;
      const x = view.x + Math.random() * view.width;
      const y = this.groundAt(x, p.y);
      if (y !== null) {
        const d = s.add.rectangle(x, y - 1, 3, 1, 0xbfe8ff, 0.8).setDepth(DEPTH.fx);
        s.tweens.add({ targets: d, scaleX: 3, alpha: 0, y: y - 4, duration: 220, onComplete: () => d.destroy() });
      }
    }
    if (now > this.nextStrike && p.alive) {
      this.nextStrike = now + STRIKE_EVERY * (0.7 + Math.random() * 0.6);
      const x = p.x + (Math.random() < 0.3 ? 0 : (Math.random() - 0.3) * 220);
      const y = this.groundAt(x, p.y);
      if (y !== null) this.strike(x, y, p);
    }
  }

  private strike(x: number, y: number, p: Hero): void {
    const s = this.host.gameScene;
    const mark = s.add.image(x, y - 6, 'glow-ice').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx).setScale(0.3);
    const ring = s.add.ellipse(x, y, STRIKE_RADIUS * 2, 7).setStrokeStyle(1, 0xdff6ff, 0.9).setDepth(DEPTH.fx);
    s.tweens.add({ targets: mark, scale: 1.1, duration: STRIKE_WARN_MS });
    const crackle = s.time.addEvent({ delay: 110, repeat: 7, callback: () => this.host.fx('spark', x + (Math.random() - 0.5) * STRIKE_RADIUS * 1.6, y - Math.random() * 18) });
    this.host.sfx('charged');
    s.time.delayedCall(STRIKE_WARN_MS, () => {
      crackle.remove();
      mark.destroy();
      ring.destroy();
      if (!s.scene.isActive()) return;
      // a jagged bolt, drawn once and faded
      const g = s.add.graphics().setDepth(DEPTH.fx + 2);
      const top = s.cameras.main.worldView.y - 10;
      const pts: [number, number][] = [];
      for (let by = top; by < y; by += 22) pts.push([x + (Math.random() - 0.5) * 34 * Math.min(1, (y - by) / 60), by]);
      pts.push([x, y]);
      for (const [w, c, a] of [[7, 0x7ab8ff, 0.45], [3, 0xffffff, 1]] as const) {
        g.lineStyle(w, c, a).beginPath().moveTo(pts[0][0], pts[0][1]);
        for (const [px, py] of pts.slice(1)) g.lineTo(px, py);
        g.strokePath();
      }
      s.tweens.add({ targets: g, alpha: 0, duration: 320, onComplete: () => g.destroy() });
      this.lighting.flash(160);
      this.host.sfx('thunder');
      this.host.shake(0.008, 220);
      this.host.fx('shockwave', x + 12, y);
      this.host.fx('shockwave', x - 12, y, true);
      this.host.hitEnemiesInRadius(x, y - 14, 44, 5, 200, 'special', `bolt${s.time.now}`);
      if (p.alive && Math.abs(p.x - x) < STRIKE_RADIUS && p.y > y - 70 && p.y < y + 40) this.host.hurtPlayer(1, x, true);
    });
  }
}
