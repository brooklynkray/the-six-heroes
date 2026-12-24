/**
 * Captain Dredge, the Drowned: the boss of the Sunken Isle. He fights on dry
 * land and under water, and the sea is on his side until it isn't.
 *
 *  - The anchor: raised high (the tell), then down. Waves run both ways along
 *    the floor, so jump. Then it sticks: hits count double until he frees it.
 *  - The deck gun: lobs haunted cannonballs when you keep your distance.
 *  - The flood: he calls the tide and the whole harbour fills. Now everyone is
 *    swimming. He glows, then lunges in a straight line at where you were.
 *    When the water drains he is left stranded, and wide open.
 *
 *  Phase 2 (two thirds): barracuda come in with the tide, and anchors fall.
 *  Phase 3 (one third): his ghost ship fires a broadside. Cannon fire covers
 *  the harbour except for one gap: the shadows show where to stand. He slams twice.
 *
 * Same promises as the other bosses: every attack is telegraphed, a new phase
 * pauses the fight and drops hearts, only the lunge hurts to touch, and no
 * burst of damage can skip a phase.
 */
import Phaser from 'phaser';
import { Boss, type BossHost } from './Boss';
import { DEPTH } from '../config';
import { Enemy } from './Enemy';
import { Barracuda, type SeaHost } from './sea';
import { FLOOD_DEPTH } from '../systems/water';
import type { BossTheme } from '../levels/themes';

export interface DredgeHost extends BossHost, SeaHost {
  addMinion(e: Enemy): void;
  toast(msg: string, now?: boolean): void;
  /** fill the arena with water up to this height in pixels (the floor: dry) */
  floodArena(y: number): void;
}

type Mode = 'idle' | 'roar' | 'walk' | 'windup' | 'stuck' | 'fire' | 'call' | 'rising' | 'swim' | 'glow' | 'lunge' | 'draining' | 'stranded' | 'broadside';

const MODES: readonly Mode[] = ['idle', 'roar', 'walk', 'windup', 'stuck', 'fire', 'call', 'rising', 'swim', 'glow', 'lunge', 'draining', 'stranded', 'broadside'];
const HINTS: Partial<Record<Mode, [string, string]>> = {
  windup: ['anchor', 'JUMP THE WAVES WHEN HIS ANCHOR LANDS!'],
  stuck: ['stuck', 'HIS ANCHOR IS STUCK! HIT HIM!'],
  call: ['flood', 'THE TIDE IS COMING IN! GET READY TO SWIM!'],
  glow: ['lunge', 'HE GLOWS BEFORE HE LUNGES. SWIM OUT OF THE WAY!'],
  stranded: ['stranded', 'HIGH AND DRY! HIT HIM NOW!'],
  broadside: ['gap', 'BROADSIDE! STAND WHERE THERE IS NO SHADOW!'],
};
const PHASE_HINT = ['', '', 'HIS PETS ARE HUNGRY. WATCH THE WATER!', 'THE GHOST SHIP IS AIMING AT THE HARBOUR!'];

const LUNGE_SPEED = 300;

export class Dredge extends Boss {
  declare host: DredgeHost;
  private mode: Mode = 'idle';
  private modeUntil = 0;
  private phaseFloor = 0;
  private nextAttack = 0;
  private nextFlood = 0;
  private nextBroadside = 0;
  private nextRain2 = 0;
  private lunges = 0;
  private slams = 0;
  private aim = { x: 0, y: 0 };
  private flood = { level: 0 };
  private shoal: Barracuda[] = [];
  private told = new Set<string>();
  private ship: Phaser.GameObjects.Image | null = null;

  constructor(host: DredgeHost, x: number, y: number, look: BossTheme) {
    super(host, x, y, look);
  }

  private get wet(): boolean {
    const m = this.mode;
    return m === 'rising' || m === 'swim' || m === 'glow' || m === 'lunge';
  }

  /** Swimming: he passes the ledges, and ground smashes don't reach him. */
  get flying(): boolean {
    return this.wet;
  }

  get dangerous(): boolean {
    return this.mode === 'lunge';
  }

  private go(m: Mode, ms: number): void {
    this.mode = m;
    this.modeUntil = this.scene.time.now + ms;
  }

  private hint(id: string, msg: string): void {
    if (this.told.has(id)) return;
    this.told.add(id);
    this.host.toast(msg, true);
  }

  /** the life he has left when a phase is done */
  private floorOf(phase: number): number {
    return phase === 1 ? Math.ceil(this.look.hp * (2 / 3)) : phase === 2 ? Math.ceil(this.look.hp / 3) : 0;
  }

  // ------------------------------------------------------------- shown on a friend's screen
  pose(): number[] {
    return [MODES.indexOf(this.mode), this.phase, this.flood.level];
  }

  get guarded(): boolean {
    return this.mode === 'roar';
  }

  mirror([m, phase = 1, level = 0]: number[], dtMs: number): void {
    const mode = MODES[m];
    if (!mode) return;
    if (mode !== this.mode) {
      this.mode = mode;
      const h = HINTS[mode];
      if (h) this.hint(h[0], h[1]);
    }
    if (phase !== this.phase && phase >= 1 && phase <= 3) {
      this.phase = phase;
      if (phase > 1) this.hint(`p${phase}`, PHASE_HINT[phase]);
      if (phase === 3 && !this.ship) this.shipArrives();
    }
    this.phaseFloor = this.floorOf(this.phase);
    // the water is told in steps: let it move smoothly between them
    const f = this.flood;
    const to = Phaser.Math.Clamp(level, 0, FLOOD_DEPTH);
    const was = f.level;
    f.level = Math.abs(to - f.level) < 0.6 ? to : f.level + (to - f.level) * Math.min(1, dtMs / 90);
    if (f.level !== was) this.host.floodArena(this.surface);
    if (mode === 'lunge' && Math.random() < 0.4) this.host.fx('splash', this.x - this.facing * 30, this.y - 40);
  }

  inherit(): void {
    if (!this.awake) return;
    const now = this.scene.time.now;
    this.phaseFloor = this.floorOf(this.phase);
    this.shoal = this.helpers(Barracuda).filter((f) => f.x > this.host.arena.left);
    this.nextAttack = now + 1800;
    this.nextFlood = now + 9000;
    this.nextBroadside = now + 5000;
    this.lunges = 0;
    this.clearTint();
    if (this.wet) {
      this.setLevel(FLOOD_DEPTH, 600);
      this.anim('swim');
      this.go('swim', 900);
    } else {
      if (this.flood.level > 0) this.drain();
      else this.walk();
    }
  }

  wake(): void {
    if (this.awake) return;
    this.awake = true;
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.01, 900);
    this.phaseFloor = this.floorOf(1);
    this.go('roar', 1400);
    const now = this.scene.time.now;
    this.nextAttack = now + 2200;
    this.nextFlood = now + 6500;
  }

  takeHit(damage: number, dir: number, _knock: number, tag: string): boolean {
    if (!this.awake || this.dead || this.mode === 'roar') return false;
    const open = this.mode === 'stuck' || this.mode === 'stranded';
    const hit = Enemy.prototype.takeHit.call(this, open ? damage * 2 : damage, dir, 0, tag);
    // the flood carries on: he only changes his tune on dry land
    if (hit && !this.dead && this.hp <= this.phaseFloor && this.phase < 3) {
      if (this.wet || this.mode === 'draining') this.hp = this.phaseFloor;
      else this.nextPhase();
    }
    return hit;
  }

  private nextPhase(): void {
    this.phase = (this.phase + 1) as 2 | 3;
    this.phaseFloor = this.floorOf(this.phase);
    const { left, right } = this.host.arena;
    for (const d of [-80, 80]) this.host.dropHeart(Phaser.Math.Clamp(this.x + d, left + 24, right - 24), this.y - 60);
    this.clearTint();
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.014, 800);
    this.go('roar', 1700);
    const now = this.scene.time.now;
    this.nextAttack = now + 3200;
    // phase 2 opens with the tide, phase 3 with the guns and then the tide
    this.nextFlood = now + (this.phase === 2 ? 1800 : 6500);
    this.nextBroadside = now + 1800;
    if (this.phase === 3) this.shipArrives();
    this.hint(`p${this.phase}`, PHASE_HINT[this.phase]);
  }

  // ------------------------------------------------------------- the brain
  protected think(): void {
    if (!this.awake) {
      this.body.setVelocityX(0);
      return;
    }
    const now = this.scene.time.now;
    const busy = now < this.modeUntil;
    const p = this.host.player;
    const dx = p.x - this.x;
    const { left, right } = this.host.arena;
    this.body.setAllowGravity(!this.wet);

    switch (this.mode) {
      case 'idle':
      case 'roar':
      case 'fire':
      case 'broadside':
        this.body.setVelocityX(0);
        if (!busy) this.walk();
        return;
      case 'windup':
        this.body.setVelocityX(0);
        this.setTint(Math.floor(now / 80) % 2 ? 0xff7060 : 0xffffff);
        if (!busy) this.slam();
        return;
      case 'stuck':
      case 'stranded':
        this.body.setVelocityX(0);
        if (this.modeUntil - now < 500) this.setTint(Math.floor(now / 90) % 2 ? 0xffffff : this.look.deathTint);
        if (!busy) {
          this.clearTint();
          this.walk();
        }
        return;
      case 'call':
        this.body.setVelocityX(0);
        if (!busy) this.rise();
        return;
      case 'rising':
        this.swimTowards(this.x, this.host.arena.floor - 24, 40);
        if (!busy) this.go('swim', 500);
        return;
      case 'swim':
        this.facing = dx > 0 ? 1 : -1;
        // circles at a distance, at your depth
        this.swimTowards(Phaser.Math.Clamp(p.x - this.facing * 150, left + 40, right - 40), p.y + 34, 110);
        if (this.phase >= 2 && now > this.nextRain2) {
          this.nextRain2 = now + 2400;
          this.host.spawnIcicleRain(Phaser.Math.Clamp(p.x, left + 20, right - 20));
        }
        if (!busy) {
          if (this.lunges >= (this.phase === 1 ? 3 : 4)) {
            this.drain();
            return;
          }
          this.go('glow', this.phase === 1 ? 750 : this.phase === 2 ? 640 : 540);
          this.host.sfx('sting');
          this.hint('lunge', 'HE GLOWS BEFORE HE LUNGES. SWIM OUT OF THE WAY!');
        }
        return;
      case 'glow':
        this.body.setVelocity(0, 0);
        this.setTint(Math.floor(now / 70) % 2 ? 0xfff080 : 0xff8060);
        this.facing = dx > 0 ? 1 : -1;
        if (!busy) {
          this.clearTint();
          const a = Math.atan2(p.y - 18 - (this.y - 40), dx);
          const v = LUNGE_SPEED + this.phase * 20;
          this.aim = { x: Math.cos(a) * v, y: Math.sin(a) * v };
          this.lunges++;
          this.go('lunge', 900);
          this.anim('lunge');
          this.host.sfx('whoosh');
        }
        return;
      case 'lunge': {
        const y = this.y + this.aim.y / 60;
        const inside = y > this.surface + 66 && y < this.host.arena.floor + 2;
        this.body.setVelocity(this.aim.x, inside ? this.aim.y : 0);
        if (Math.random() < 0.4) this.host.fx('splash', this.x - this.facing * 30, this.y - 40);
        const wall = (this.aim.x < 0 && this.body.left <= left + 4) || (this.aim.x > 0 && this.body.right >= right - 4);
        if (!busy || wall) {
          if (wall) this.host.shake(0.008, 200);
          this.go('swim', this.phase === 3 ? 650 : 900);
          this.anim('swim');
        }
        return;
      }
      case 'draining':
        this.body.setVelocityX(0);
        if (!busy) {
          this.go('stranded', this.phase === 1 ? 3000 : 2500);
          this.anim('hurt');
          this.host.sfx('thud');
          this.host.shake(0.012, 300);
          this.hint('stranded', 'HIGH AND DRY! HIT HIM NOW!');
        }
        return;
      case 'walk':
        break;
    }

    // ---- on dry land: stomp about and choose something unpleasant
    this.facing = dx > 0 ? 1 : -1;
    if (now > this.nextFlood) {
      this.go('call', 1300);
      this.anim('roar');
      this.host.sfx('roar');
      this.host.shake(0.006, 1200);
      this.hint('flood', 'THE TIDE IS COMING IN! GET READY TO SWIM!');
      return;
    }
    if (this.phase === 3 && now > this.nextBroadside) {
      this.nextBroadside = now + 9000;
      this.broadside();
      return;
    }
    if (now > this.nextAttack) {
      this.nextAttack = now + (this.phase === 1 ? 2900 : this.phase === 2 ? 2500 : 2200);
      if (Math.abs(dx) < 130) {
        this.slams = 0;
        this.windUp(this.phase === 1 ? 800 : 640);
      } else this.fire(dx);
      return;
    }
    if (Math.abs(dx) > 60) {
      this.body.setVelocityX(this.facing * (38 + this.phase * 12) * this.look.speed);
      this.anim(this.enraged ? 'rage' : 'walk', true);
    } else {
      this.body.setVelocityX(0);
      this.anim('idle', true);
    }
  }

  private walk(): void {
    this.go('walk', 0);
    this.anim('idle');
  }

  // ------------------------------------------------------------- on land
  private windUp(ms: number): void {
    this.go('windup', ms);
    this.anim('windup');
    this.host.sfx('chain');
    this.hint('anchor', 'JUMP THE WAVES WHEN HIS ANCHOR LANDS!');
  }

  private slam(): void {
    this.clearTint();
    this.anim('slam');
    this.host.sfx('slam');
    this.host.shake(0.014, 320);
    this.host.spawnBossShockwave(this.x + 30, this.y, 1);
    this.host.spawnBossShockwave(this.x - 30, this.y, -1);
    this.slams++;
    if (this.phase === 3 && this.slams < 2) {
      this.scene.time.delayedCall(380, () => !this.dead && this.mode === 'stuck' && this.windUp(480));
      this.go('stuck', 900);
      return;
    }
    this.go('stuck', this.phase === 1 ? 1700 : 1400);
    this.hint('stuck', 'HIS ANCHOR IS STUCK! HIT HIM!');
  }

  private fire(dx: number): void {
    this.go('fire', 1000);
    this.anim('throw');
    this.host.sfx('chain');
    const n = this.phase;
    for (let i = 0; i < n; i++) {
      this.scene.time.delayedCall(420 + i * 170, () => {
        if (this.dead || this.mode !== 'fire') return;
        this.host.spawnBoulder(this.x + this.facing * 44, this.y - 58, Phaser.Math.Clamp(dx + (i - (n - 1) / 2) * 70, -320, 320), -360);
        this.host.sfx('thunder');
        this.host.fx('dust', this.x + this.facing * 48, this.y - 56);
      });
    }
  }

  /** His old ship sails in behind the harbour. */
  private shipArrives(): void {
    const { left, right, floor } = this.host.arena;
    const x = (left + right) / 2;
    this.ship = this.scene.add.image(right + 160, floor - 34, 'ghost-ship').setOrigin(0.5, 1).setScale(1.3).setAlpha(0).setAngle(-2).setDepth(DEPTH.decorBack - 5);
    this.scene.tweens.add({ targets: this.ship, x, alpha: 0.75, duration: 2600, ease: 'Sine.easeOut' });
    this.scene.tweens.add({ targets: this.ship, angle: 2, y: floor - 42, yoyo: true, repeat: -1, duration: 1900, ease: 'Sine.easeInOut' });
  }

  /** Cannon fire from the ghost ship, everywhere but one gap. */
  private broadside(): void {
    const { left, right } = this.host.arena;
    this.go('broadside', 1500);
    this.anim('roar');
    this.host.sfx('roar');
    this.hint('gap', 'BROADSIDE! STAND WHERE THERE IS NO SHADOW!');
    const step = 38;
    const n = Math.floor((right - left - 30) / step);
    // the gap opens within reach: a few steps from where you are, never on top of you
    const here = Math.floor((this.host.player.x - left - 20) / step);
    const off = (Math.random() < 0.5 ? -1 : 1) * 3;
    const gap = Phaser.Math.Clamp(here + off < 1 || here + off > n - 2 ? here - off : here + off, 1, n - 2);
    this.scene.time.delayedCall(300, () => {
      if (this.dead) return;
      this.host.shake(0.01, 700);
      this.host.sfx('thunder');
      for (let i = 0; i <= n; i++) if (Math.abs(i - gap) > 1) this.host.spawnIcicleRain(left + 20 + i * step);
    });
  }

  // ------------------------------------------------------------- the flood
  private get surface(): number {
    return this.host.arena.floor - this.flood.level;
  }

  private setLevel(to: number, ms: number): void {
    this.scene.tweens.killTweensOf(this.flood);
    this.scene.tweens.add({ targets: this.flood, level: to, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => this.host.floodArena(this.surface) });
  }

  private rise(): void {
    this.go('rising', 1900);
    this.lunges = 0;
    this.anim('swim');
    this.host.sfx('splash');
    this.setLevel(FLOOD_DEPTH, 1800);
    if (this.phase < 2) return;
    const { left, right, floor } = this.host.arena;
    this.scene.time.delayedCall(1900, () => {
      if (this.dead) return;
      for (const x of this.phase === 2 ? [this.host.player.x < (left + right) / 2 ? right - 60 : left + 60] : [left + 60, right - 60]) {
        const f = new Barracuda(this.host, x, floor - 40, 10);
        this.host.addMinion(f);
        this.shoal.push(f);
      }
    });
  }

  private drain(): void {
    this.go('draining', 1300);
    this.host.sfx('splash');
    this.setLevel(0, 1200);
    this.clearTint();
    this.nextFlood = this.scene.time.now + (this.phase === 1 ? 15000 : 13000);
    this.nextAttack = this.scene.time.now + 5200;
    // left behind by the tide, his pets don't last long
    const shoal = this.shoal;
    this.shoal = [];
    this.scene.time.delayedCall(3500, () => shoal.forEach((f) => !f.dead && f.active && f.die()));
  }

  private swimTowards(x: number, y: number, speed: number): void {
    const ty = Phaser.Math.Clamp(y, this.surface + 72, this.host.arena.floor);
    const dx = x - this.x;
    const dy = ty - this.y;
    this.body.setVelocity(Phaser.Math.Clamp(dx * 2, -speed, speed), Phaser.Math.Clamp(dy * 2.5, -speed, speed));
  }

  die(): void {
    if (this.dead) return;
    this.setLevel(0, 1500);
    for (const f of this.shoal) if (!f.dead && f.active) f.die();
    this.shoal = [];
    if (this.ship) this.scene.tweens.add({ targets: this.ship, alpha: 0, duration: 1600 });
    super.die();
  }
}
