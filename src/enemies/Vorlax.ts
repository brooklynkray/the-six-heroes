/**
 * Vorlax, the Star Devourer: the boss of level 2, and a different fight to
 * Grimfrost's stomp-and-charge.
 *
 * He floats above the throne room behind an energy shield. Nothing hurts him
 * while it is up. Shield crystals around the arena power it (glowing tethers
 * show the link): climb the ledges and smash them, and the shield breaks and
 * he crashes to the floor, stunned. That is your window to hit him. Then he
 * rises, new crystals appear, and the next phase is harder:
 *
 *   1. two crystals. He fires plasma volleys and teleports around.
 *   2. three crystals. Adds a laser sweep across the arena: a red line warns
 *      first. Low beam? Jump it. High beam? Stay on the floor. He also calls
 *      in skeletons.
 *   3. three crystals. Adds a black hole that drags you towards it while
 *      meteors fall. Run against the pull.
 *
 * Fair by design: every attack is warned (a glow, a line, a sound), touching
 * him never hurts, each window lasts long enough for a proper combo, a phase
 * always ends a window (so the fight cannot be skipped by burst damage), and
 * hearts drop at every phase change.
 */
import Phaser from 'phaser';
import { Boss, type BossHost } from './Boss';
import { Enemy, type EnemyHost } from './Enemy';
import { Skeleton } from './kinds';
import { DEPTH } from '../config';
import type { BossTheme } from '../levels/themes';

export interface VorlaxHost extends BossHost {
  hurtPlayer(amount: number, fromX: number, unblockable?: boolean): void;
  spawnBossBolt(x: number, y: number, vx: number, vy: number): void;
  addMinion(e: Enemy): void;
  /** where crystals can appear: feet positions in pixels, in level order */
  pylonSpots: { x: number; y: number }[];
  toast(msg: string): void;
}

/** A shield crystal. It just floats there, glowing, until you break it. */
export class Pylon extends Enemy {
  readonly bound = true;

  constructor(host: EnemyHost, x: number, y: number) {
    super(host, x, y, { texture: 'pylon', hp: 3, contact: 0, score: 100, body: { w: 12, h: 26, ox: 2, oy: 2 }, flying: true, weight: 0 });
    this.alwaysAwake = true;
    this.setDepth(DEPTH.enemies - 1);
  }

  protected think(): void {
    this.body.setVelocity(0, 0);
  }

  protected onHurt(): void {
    this.host.sfx('icicle');
  }
}

/** Which crystal spots (indexes into the level's pylon list) each phase uses. */
const PHASE_SPOTS: number[][] = [
  [2, 7],
  [1, 6, 8],
  [4, 5, 0],
];

type State = 'idle' | 'rising' | 'float' | 'volley' | 'teleOut' | 'teleIn' | 'laserWarn' | 'laserFire' | 'summon' | 'vortex' | 'falling' | 'down';

const STATES: readonly State[] = ['idle', 'rising', 'float', 'volley', 'teleOut', 'teleIn', 'laserWarn', 'laserFire', 'summon', 'vortex', 'falling', 'down'];
/** the parts of him a sprite does not show, one bit each */
const SHIELD = 1, BEAM = 2, LOW = 4;

export class Vorlax extends Boss {
  declare host: VorlaxHost;
  private mode: State = 'idle';
  private modeUntil = 0;
  private pylons: Pylon[] = [];
  private shield: Phaser.GameObjects.Ellipse;
  private tethers: Phaser.GameObjects.Graphics;
  private beam: Phaser.GameObjects.Rectangle | null = null;
  private beamLow = true;
  private hole: Phaser.GameObjects.Image | null = null;
  private targetX = 0;
  private nextAttack = 0;
  private nextTeleport = 0;
  private nextSummon = 0;
  private lastClink = 0;
  private warned = new Set<string>();
  /** hp at which the current window ends and the next phase begins */
  private phaseFloor = 0;

  constructor(host: VorlaxHost, x: number, y: number, look: BossTheme) {
    super(host, x, y, look);
    // he floats; his position is all scripted, so no landing on ledges
    this.body.setAllowGravity(false);
    this.body.checkCollision.down = false;
    const scene = host.gameScene;
    this.shield = scene.add.ellipse(x, y - 48, 92, 116, 0x6affe8, 0.16).setStrokeStyle(2, 0x9ffcff, 0.9);
    this.shield.setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.enemies + 2).setVisible(false);
    this.tethers = scene.add.graphics().setDepth(DEPTH.enemies - 2).setBlendMode(Phaser.BlendModes.ADD);
  }

  get dangerous(): boolean {
    return false;
  }

  private get hoverY(): number {
    return this.host.arena.floor - 7 * 16;
  }

  private go(s: State, ms: number): void {
    this.mode = s;
    this.modeUntil = this.scene.time.now + ms;
  }

  private hint(id: string, msg: string): void {
    if (this.warned.has(id)) return;
    this.warned.add(id);
    this.host.toast(msg);
  }

  wake(): void {
    if (this.awake) return;
    this.awake = true;
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.01, 900);
    this.targetX = this.x;
    this.phaseFloor = this.floorOf(1);
    this.raise();
    this.explain();
  }

  private explain(): void {
    this.scene.time.delayedCall(1800, () => !this.dead && this.hint('start', 'SMASH THE CRYSTALS TO BREAK HIS SHIELD!'));
  }

  /** the life he has left when a phase is done */
  private floorOf(phase: number): number {
    return phase === 1 ? Math.ceil(this.look.hp * (2 / 3)) : phase === 2 ? Math.ceil(this.look.hp / 3) : 0;
  }

  // ------------------------------------------------------------- shown on a friend's screen
  pose(): number[] {
    return [STATES.indexOf(this.mode), this.phase, (this.shielded ? SHIELD : 0) | (this.beam ? BEAM : 0) | (this.beamLow ? LOW : 0), this.hole?.x ?? 0];
  }

  awaken(): void {
    if (this.awake) return;
    this.awake = true;
    this.phaseFloor = this.floorOf(this.phase);
    this.explain();
  }

  mirror([m, phase = 1, bits = 0, holeX = 0]: number[], dtMs: number): void {
    const mode = STATES[m];
    if (!mode) return;
    const was = this.mode;
    this.mode = mode;
    this.phase = Phaser.Math.Clamp(phase, 1, 3);
    this.phaseFloor = this.floorOf(this.phase);
    this.pylons = this.helpers(Pylon);
    const up = !!(bits & SHIELD);
    if (up !== this.shielded) {
      this.shielded = up;
      if (up) this.shieldUp();
      else this.shieldDown();
    }
    this.shield.setPosition(this.x, this.y - 48);
    this.drawTethers();
    if (bits & BEAM && !this.beam) this.layBeam(!!(bits & LOW));
    if (!(bits & BEAM)) this.endBeam();
    if (mode === 'laserFire' && was !== mode) this.flareBeam();
    if (mode === 'laserWarn') this.blinkBeam();
    if (mode === 'laserFire') this.burn();
    if (holeX && !this.hole) this.makeHole(holeX);
    if (!holeX) this.endHole();
    this.pullHero(dtMs);
    if (mode === 'down' && was !== mode) this.hint('down', 'HE IS DOWN! ATTACK!');
  }

  inherit(): void {
    if (!this.awake) return;
    const now = this.scene.time.now;
    this.nextAttack = now + 1500;
    this.nextTeleport = now + 5000;
    this.nextSummon = now + 6000;
    this.targetX = this.x;
    this.setAlpha(1);
    this.endBeam();
    this.endHole();
    this.pylons = this.helpers(Pylon);
    this.body.setAllowGravity(false);
    if (this.shielded) {
      if (this.pylons.length) this.go('float', 0);
      else this.breakShield();
    } else if (this.mode === 'falling') {
      this.body.setAllowGravity(true);
      this.go('falling', 3000);
    } else if (this.mode === 'down') this.go('down', 3000);
    else this.raise();
  }

  shrugs(dir: number): boolean {
    if (this.shielded) this.clink(dir);
    return this.shielded;
  }

  /** The shield takes it: a clink and a spark, and a reminder what to do. */
  private clink(dir: number): void {
    const now = this.scene.time.now;
    if (now - this.lastClink > 350) {
      this.lastClink = now;
      this.host.sfx('shield');
      this.host.fx('spark', this.x - dir * 30, this.y - 50);
      this.scene.tweens.add({ targets: this.shield, alpha: { from: 1, to: 0.5 }, yoyo: true, duration: 90 });
    }
    this.hint('shield', 'HIS SHIELD BLOCKS EVERYTHING. BREAK THE CRYSTALS!');
  }

  private shieldUp(): void {
    this.scene.tweens.killTweensOf(this.shield);
    this.shield.setVisible(true).setAlpha(0).setScale(0.4);
    this.scene.tweens.add({ targets: this.shield, alpha: 1, scale: 1, duration: 500, ease: 'Back.easeOut' });
  }

  private shieldDown(): void {
    this.scene.tweens.killTweensOf(this.shield);
    for (let i = 0; i < 6; i++) this.host.fx('spark', this.x + Math.cos(i) * 40, this.y - 48 + Math.sin(i) * 50);
    this.scene.tweens.add({ targets: this.shield, scale: 1.4, alpha: 0, duration: 300, onComplete: () => this.shield.setVisible(false) });
  }

  /** Float up, put up the shield and summon this phase's crystals. */
  private raise(): void {
    this.go('rising', 1400);
    this.body.setAllowGravity(false);
    this.clearTint();
    this.anim('roar');
    this.shielded = true;
    this.shieldUp();
    const spots = this.host.pylonSpots;
    this.pylons = [];
    for (const i of PHASE_SPOTS[this.phase - 1]) {
      const s = spots[i % spots.length];
      if (!s) continue;
      this.host.fx('plasma', s.x, s.y - 14);
      const p = new Pylon(this.host, s.x, s.y - 2);
      this.host.addMinion(p);
      this.pylons.push(p);
    }
    const now = this.scene.time.now;
    this.nextAttack = now + 2000;
    this.nextTeleport = now + 6000;
    this.nextSummon = now + 3500;
  }

  takeHit(damage: number, dir: number, _knock: number, tag: string): boolean {
    if (!this.awake || this.dead) return false;
    if (this.shielded) {
      this.clink(dir);
      return false;
    }
    const hit = Enemy.prototype.takeHit.call(this, damage, dir, 0, tag);
    if (hit && !this.dead && this.hp <= this.phaseFloor && this.phase < 3) {
      // a new phase: the window closes and he rises again, angrier
      this.phase = (this.phase + 1) as 2 | 3;
      this.phaseFloor = this.floorOf(this.phase);
      this.dropPhaseHearts();
      this.host.sfx('roar');
      this.host.shake(0.012, 700);
      this.scene.time.delayedCall(400, () => !this.dead && this.raise());
      this.go('rising', 1800);
    }
    return hit;
  }

  private dropPhaseHearts(): void {
    const { left, right } = this.host.arena;
    for (const d of [-70, 70]) this.host.dropHeart(Phaser.Math.Clamp(this.x + d, left + 24, right - 24), this.y - 60);
  }

  protected onHurt(): void {}

  protected think(dtMs: number): void {
    this.drawTethers();
    this.shield.setPosition(this.x, this.y - 48);
    if (!this.awake) {
      this.body.setVelocity(0, 0);
      return;
    }
    const now = this.scene.time.now;
    const busy = now < this.modeUntil;
    const p = this.host.player;
    this.facing = p.x > this.x ? 1 : -1;

    // crystals all broken: the shield shatters and he falls
    if (this.shielded && this.pylons.length && this.pylons.every((c) => c.dead)) {
      this.breakShield();
      return;
    }

    switch (this.mode) {
      case 'idle':
        this.body.setVelocity(0, 0);
        return;
      case 'rising':
        this.hover(dtMs, 2.2);
        if (!busy) this.go('float', 0);
        return;
      case 'falling':
        this.body.setVelocityX(0);
        // straight through the ledges, all the way to the floor
        if (this.y >= this.host.arena.floor - 1) {
          this.body.setAllowGravity(false).setVelocity(0, 0);
          this.y = this.host.arena.floor;
          this.host.sfx('slam');
          this.host.shake(0.016, 500);
          this.host.fx('dust', this.x - 20, this.y);
          this.host.fx('dust', this.x + 20, this.y);
          this.go('down', this.phase === 3 ? 4500 : 5200);
          this.hint('down', 'HE IS DOWN! ATTACK!');
        }
        return;
      case 'down':
        this.body.setVelocity(0, 0);
        this.y = this.host.arena.floor;
        // flicker as the window runs out
        if (this.modeUntil - now < 1000) this.setTint(Math.floor(now / 90) % 2 ? 0xffffff : this.look.deathTint);
        if (!busy) {
          this.host.sfx('roar');
          this.raise();
        }
        return;
      case 'volley':
      case 'summon':
        this.hover(dtMs, 1);
        if (!busy) this.go('float', 0);
        return;
      case 'teleOut':
      case 'teleIn':
        this.body.setVelocity(0, 0);
        if (!busy) {
          if (this.mode === 'teleOut') {
            this.setPosition(this.targetX, this.hoverY);
            this.scene.tweens.add({ targets: this, alpha: 1, duration: 250 });
            this.go('teleIn', 300);
          } else this.go('float', 0);
        }
        return;
      case 'laserWarn':
        this.hover(dtMs, 0.5);
        this.blinkBeam();
        if (!busy) this.fireLaser();
        return;
      case 'laserFire':
        this.hover(dtMs, 0.5);
        this.burn();
        if (!busy) {
          this.endBeam();
          this.go('float', 0);
        }
        return;
      case 'vortex':
        this.hover(dtMs, 0.5);
        this.pullHero(dtMs);
        if (!busy) this.closeHole();
        return;
      case 'float':
        break;
    }

    this.hover(dtMs, 1);
    this.anim('idle', true);
    if (now > this.nextTeleport) {
      this.nextTeleport = now + (this.phase === 1 ? 7000 : 6000);
      this.teleport();
      return;
    }
    if (this.phase >= 2 && now > this.nextSummon) {
      this.nextSummon = now + 14000;
      this.summon();
      return;
    }
    if (now > this.nextAttack) {
      const roll = Math.random();
      if (this.phase === 3 && roll < 0.35) this.openHole();
      else if (this.phase >= 2 && roll < 0.7) this.warnLaser();
      else this.volley();
      this.nextAttack = now + (this.phase === 1 ? 2300 : this.phase === 2 ? 2200 : 2000);
    }
  }

  /** Drift towards a spot above the arena, bobbing gently. */
  private hover(dtMs: number, speed: number): void {
    const now = this.scene.time.now;
    const { left, right } = this.host.arena;
    if (Math.abs(this.x - this.targetX) < 8 && Math.random() < dtMs / 2500) {
      this.targetX = Phaser.Math.Clamp(this.host.player.x + Phaser.Math.Between(-160, 160), left + 70, right - 70);
    }
    const ty = this.hoverY + Math.sin(now / 420) * 6;
    this.body.setVelocity(Phaser.Math.Clamp((this.targetX - this.x) * 1.5, -70, 70) * speed, Phaser.Math.Clamp((ty - this.y) * 3, -160, 160));
  }

  private volley(): void {
    this.go('volley', 900);
    this.anim('throw');
    this.host.sfx('magic');
    const n = this.phase === 3 ? 5 : 3;
    this.scene.time.delayedCall(380, () => {
      if (this.dead || this.mode !== 'volley') return;
      const p = this.host.player;
      const ox = this.x + this.facing * 26;
      const oy = this.y - 60;
      const base = Math.atan2(p.y - 16 - oy, p.x - ox);
      const speed = 175 + this.phase * 20;
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.2;
        this.host.spawnBossBolt(ox, oy, Math.cos(a) * speed, Math.sin(a) * speed);
      }
    });
  }

  private teleport(): void {
    const { left, right } = this.host.arena;
    const p = this.host.player;
    // reappear on the far side from the hero, never on top of them
    const side = p.x < (left + right) / 2 ? 1 : -1;
    this.targetX = Phaser.Math.Clamp((left + right) / 2 + side * Phaser.Math.Between(60, 200), left + 70, right - 70);
    this.host.fx('plasma', this.targetX, this.hoverY - 50);
    this.host.sfx('whoosh');
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 380 });
    this.go('teleOut', 450);
  }

  private warnLaser(): void {
    this.layBeam(Math.random() < 0.5);
    this.go('laserWarn', 1100);
    this.anim('slam');
    this.host.sfx('whoosh');
  }

  private layBeam(low: boolean): void {
    const { left, right, floor } = this.host.arena;
    this.beamLow = low;
    // low: at your feet (jump it). high: at ledge height (stay on the floor)
    const y = this.beamLow ? floor - 8 : floor - 60;
    this.beam = this.scene.add.rectangle((left + right) / 2, y, right - left, 2, 0xff3a4a).setDepth(DEPTH.fx).setBlendMode(Phaser.BlendModes.ADD);
    this.hint(this.beamLow ? 'low' : 'high', this.beamLow ? 'LOW LASER! JUMP OVER IT!' : 'HIGH LASER! STAY ON THE FLOOR!');
  }

  private blinkBeam(): void {
    this.beam?.setAlpha(Math.floor(this.scene.time.now / 70) % 2 ? 0.9 : 0.25);
  }

  private endBeam(): void {
    this.beam?.destroy();
    this.beam = null;
  }

  /** The beam burns whoever is on this screen; friends look after themselves. */
  private burn(): void {
    const p = this.local;
    if (!this.beam || !p.alive) return;
    const b = this.beam.getBounds();
    const pb = p.body;
    if (pb.right > b.left && pb.left < b.right && pb.bottom > b.top && pb.top < b.bottom) this.hurtLocal(1, this.x);
  }

  private fireLaser(): void {
    this.flareBeam();
    this.host.sfx('thunder');
    this.host.shake(0.006, 400);
    this.go('laserFire', 450);
  }

  private flareBeam(): void {
    if (!this.beam) return;
    this.beam.setSize(this.beam.width, this.beamLow ? 10 : 12).setFillStyle(0xff5a6a).setAlpha(1);
    this.beam.setOrigin(0.5, 0.5);
    const glow = this.scene.add.rectangle(this.beam.x, this.beam.y, this.beam.width, 4, 0xffffff).setDepth(DEPTH.fx + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.time.delayedCall(450, () => glow.destroy());
  }

  private summon(): void {
    const { left: l, right: rt } = this.host.arena;
    const minions = this.scene.children.list.filter((o) => o instanceof Skeleton && !o.dead && o.x > l && o.x < rt).length;
    if (minions >= 2) return;
    this.go('summon', 1000);
    this.anim('roar');
    this.host.sfx('roar');
    const { left, right, floor } = this.host.arena;
    // one at a time, on the side away from the hero
    const p = this.host.player;
    for (const x of [p.x < (left + right) / 2 ? right - 40 : left + 40]) {
      this.host.fx('plasma', x, floor - 20);
      this.scene.time.delayedCall(600, () => {
        if (this.dead) return;
        this.host.addMinion(new Skeleton(this.host, x, floor));
        this.host.sfx('skeleton');
      });
    }
  }

  private openHole(): void {
    const { left, right } = this.host.arena;
    const x = Phaser.Math.Clamp(this.x + Phaser.Math.Between(-60, 60), left + 90, right - 90);
    this.makeHole(x);
    this.go('vortex', 3600);
    this.anim('roar');
    this.host.sfx('roar');
    for (let i = 0; i < 5; i++) {
      this.scene.time.delayedCall(500 + i * 550, () => {
        if (!this.dead && this.mode === 'vortex') this.host.spawnIcicleRain(Phaser.Math.Between(left + 30, right - 30));
      });
    }
  }

  private makeHole(x: number): void {
    this.hole = this.scene.add.image(x, this.host.arena.floor - 44, 'vortex').setDepth(DEPTH.decorBack).setScale(0.1).setAlpha(0.95);
    this.scene.tweens.add({ targets: this.hole, scale: 1.4, duration: 600, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.hole, angle: -360, duration: 1200, repeat: -1 });
    this.hint('hole', 'A BLACK HOLE! RUN AGAINST THE PULL!');
  }

  private pullHero(dtMs: number): void {
    const p = this.local;
    if (!this.hole || !p.alive) return;
    const dx = this.hole.x - p.x;
    const dy = this.hole.y - (p.y - 16);
    // gentle at the edges of the arena, stronger up close: you can always outrun it
    const pull = 40 + Math.max(0, 1 - Math.abs(dx) / 300) * 35;
    p.x += Math.sign(dx) * Math.min(Math.abs(dx), (pull * dtMs) / 1000);
    if (Math.hypot(dx, dy) < 26) this.hurtLocal(1, this.hole.x);
  }

  private closeHole(): void {
    this.endHole();
    this.go('float', 0);
  }

  private endHole(): void {
    const h = this.hole;
    this.hole = null;
    if (h) this.scene.tweens.add({ targets: h, scale: 0, duration: 300, onComplete: () => h.destroy() });
  }

  private breakShield(): void {
    this.shielded = false;
    this.pylons = [];
    this.beam?.destroy();
    this.beam = null;
    if (this.hole) this.closeHole();
    this.host.sfx('bossDown');
    this.host.shake(0.012, 400);
    this.shieldDown();
    this.setAlpha(1);
    this.body.setAllowGravity(true);
    this.body.setVelocity(0, 60);
    this.anim('hurt');
    this.go('falling', 3000);
  }

  /** Glowing lines from each crystal to the shield, so you can see what powers it. */
  private drawTethers(): void {
    const g = this.tethers;
    g.clear();
    if (!this.shielded || this.dead) return;
    const flick = 0.35 + 0.25 * Math.sin(this.scene.time.now / 60);
    g.lineStyle(2, 0x6affe8, flick);
    for (const c of this.pylons) {
      if (c.dead) continue;
      g.lineBetween(c.x, c.y - 16, this.x, this.y - 48);
    }
  }

  die(): void {
    if (this.dead) return;
    this.beam?.destroy();
    this.beam = null;
    if (this.hole) this.closeHole();
    this.shield.setVisible(false);
    this.tethers.clear();
    for (const c of this.pylons) if (!c.dead) c.die();
    this.body.setAllowGravity(false);
    super.die();
  }

  destroy(fromScene?: boolean): void {
    this.shield?.destroy();
    this.tethers?.destroy();
    super.destroy(fromScene);
  }
}
