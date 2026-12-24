/**
 * Grimfrost, the Frost Troll King: the first boss, and the one who teaches
 * the rules every later boss keeps.
 *
 *  - The stomp: arms up, flashing red (the tell), then shockwaves both ways
 *    along the floor. Jump them.
 *  - Ice boulders when you keep your distance.
 *  - The snowball: he curls up, shivering (the tell), and rolls from wall to
 *    wall. Jump over him or get up on a plank. Then he is too dizzy to
 *    stand, and every hit counts double.
 *
 *  Phase 2 (two thirds): he breathes in deep (the tell), then frost blasts
 *  along the floor in front of him. Get behind him, get high, or hide behind
 *  Brooklyn's shield. Icicles start to fall: the shadows show where.
 *  Phase 3 (one third): he leaps, and comes down so hard that the floor of the
 *  throne room breaks and everybody falls into the cavern underneath.
 */
import Phaser from 'phaser';
import { Boss, type BossHost } from './Boss';
import { Enemy } from './Enemy';
import { DEPTH } from '../config';
import type { BossTheme } from '../levels/themes';

export interface GrimfrostHost extends BossHost {
  toast(msg: string, now?: boolean): void;
  /** the arena floor gives way; everything falls to the one below */
  breakFloor(): void;
}

type Mode = 'idle' | 'roar' | 'walk' | 'windup' | 'slam' | 'throw' | 'curl' | 'roll' | 'dizzy' | 'inhale' | 'breath' | 'leap' | 'crash' | 'falling';

const MODES: readonly Mode[] = ['idle', 'roar', 'walk', 'windup', 'slam', 'throw', 'curl', 'roll', 'dizzy', 'inhale', 'breath', 'leap', 'crash', 'falling'];

/** The frost reaches this far, and this high: a plank is safe. */
const BREATH_LENGTH = 215;
const BREATH_HEIGHT = 44;

export class Grimfrost extends Boss {
  declare host: GrimfrostHost;
  mode: Mode = 'idle';
  private modeUntil = 0;
  private phaseFloor = 0;
  private nextMove = 0;
  private bounces = 0;
  private last: Mode = 'idle';
  private ball: Phaser.GameObjects.Image | null = null;
  private stars: Phaser.GameObjects.Image[] = [];
  private breathTick = 0;
  private told = new Set<string>();

  constructor(host: GrimfrostHost, x: number, y: number, look: BossTheme) {
    super(host, x, y, look);
  }

  /** The first boss: his snowball costs one heart, not two. */
  readonly ramDamage: number = 1;

  get dangerous(): boolean {
    return this.mode === 'roll';
  }

  /** Too heavy for planks on the way down: only the floor stops him. */
  get passesPlanks(): boolean {
    return this.mode === 'crash' || this.mode === 'falling';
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

  wake(): void {
    if (this.awake) return;
    this.awake = true;
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.01, 900);
    this.phaseFloor = Math.ceil(this.look.hp * (2 / 3));
    this.nextMove = this.scene.time.now + 2000;
    this.go('roar', 1200);
  }

  takeHit(damage: number, dir: number, _knock: number, tag: string): boolean {
    if (!this.awake || this.dead || this.guarded) return false;
    const hit = Enemy.prototype.takeHit.call(this, this.mode === 'dizzy' ? damage * 2 : damage, dir, 0, tag);
    if (hit && !this.dead && this.phase < 3 && this.hp <= this.phaseFloor) {
      // no burst of damage can skip a phase
      this.hp = this.phaseFloor;
      this.nextPhase();
    }
    return hit;
  }

  private nextPhase(): void {
    this.phase = (this.phase + 1) as 2 | 3;
    this.phaseFloor = this.phase === 2 ? Math.ceil(this.look.hp / 3) : 0;
    this.tidy();
    const { left, right } = this.host.arena;
    for (const d of [-80, 80]) this.host.dropHeart(Phaser.Math.Clamp(this.x + d, left + 24, right - 24), this.y - 60);
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.014, 800);
    this.nextMove = this.scene.time.now + 2600;
    if (this.phase === 2) {
      this.go('roar', 1500);
      this.hint('p2', 'FROST BREATH! GET BEHIND HIM OR UP HIGH');
    } else {
      this.go('leap', 900);
      this.hint('p3', 'THAT FLOOR DOES NOT SOUND VERY SOLID...');
    }
  }

  /** Roaring, in the air, or packed in snow: blows glance off. */
  get guarded(): boolean {
    return ['roar', 'leap', 'crash', 'falling', 'roll'].includes(this.mode);
  }

  pose(): number[] {
    return [MODES.indexOf(this.mode), this.ball?.angle ?? 0, this.phase, this.facing];
  }

  /** Somebody else runs him: show the snowball, the stars and the frost, and let them hurt whoever is here. */
  mirror([m, spin = 0, phase = 1, facing = 1]: number[], _dtMs: number): void {
    void _dtMs;
    const mode = MODES[m];
    if (!mode) return;
    const now = this.scene.time.now;
    this.facing = facing < 0 ? -1 : 1;
    if (phase !== this.phase && phase >= 1 && phase <= 3) {
      this.phase = phase;
      this.phaseFloor = phase === 2 ? Math.ceil(this.look.hp / 3) : 0;
      if (phase === 2) this.hint('p2', 'FROST BREATH! GET BEHIND HIM OR UP HIGH');
      if (phase === 3) this.hint('p3', 'THAT FLOOR DOES NOT SOUND VERY SOLID...');
    }
    if (mode !== this.mode) {
      this.tidy();
      this.mode = mode;
      if (mode === 'windup') this.hint('slam', 'ARMS UP? STOMP COMING! JUMP THE WAVES');
      if (mode === 'curl') this.hint('roll', 'HE IS GOING TO ROLL! JUMP OVER HIM');
      if (mode === 'dizzy') {
        this.stars = [0, 1, 2, 3].map(() => this.scene.add.image(this.x, this.y - 90, 'star').setScale(0.8).setDepth(DEPTH.enemies + 2));
        this.hint('dizzy', 'HE IS DIZZY! EVERY HIT COUNTS DOUBLE');
      }
      if (mode === 'roll') {
        this.body.setSize(52, 48).setOffset(20, 47);
        this.ball = this.scene.add.image(this.x, this.y - 34, 'trollball').setDepth(DEPTH.enemies + 1).setScale(0.85);
      }
      this.breathTick = 0;
    }
    // somebody who dropped out for a moment may have missed the floor going
    if (mode === 'falling' || (phase === 3 && mode !== 'leap' && mode !== 'crash')) this.host.breakFloor();
    if (mode === 'inhale') this.gust();
    if (mode === 'roll') this.ball?.setPosition(this.x, this.y - 32).setAngle(spin);
    if (mode === 'dizzy') this.circle(now);
    if (mode === 'breath') this.breathe(now, 16);
  }

  private gust(): void {
    const reach = Phaser.Math.Between(60, BREATH_LENGTH);
    this.host.fx('inhale', this.x + this.facing * reach, this.y - Phaser.Math.Between(6, 60), this.facing > 0);
  }

  private circle(now: number): void {
    this.stars.forEach((s, i) => {
      const a = now / 260 + (i / this.stars.length) * Math.PI * 2;
      s.setPosition(this.x + 6 + Math.cos(a) * 26, this.y - 90 + Math.sin(a) * 6).setDepth(DEPTH.enemies + (Math.sin(a) > 0 ? 2 : 0));
    });
  }

  /** Put away anything left over from the move he was in. */
  private tidy(): void {
    this.clearTint();
    this.setAngle(0);
    this.setVisible(true);
    this.ball?.destroy();
    this.ball = null;
    this.stars.forEach((s) => s.destroy());
    this.stars = [];
    this.body.setSize(50, 76).setOffset(21, 19);
  }

  protected think(dtMs = 16): void {
    if (!this.awake) {
      this.body.setVelocityX(0);
      return;
    }
    const now = this.scene.time.now;
    const busy = now < this.modeUntil;
    const p = this.host.player;
    const dx = p.x - this.x;
    const { left, right } = this.host.arena;

    switch (this.mode) {
      case 'idle':
      case 'roar':
      case 'slam':
      case 'throw':
        this.body.setVelocityX(0);
        if (!busy) this.go('walk', 0);
        return;
      case 'windup':
        this.body.setVelocityX(0);
        this.setTint(Math.floor(now / 80) % 2 ? 0xff6060 : 0xffffff);
        if (!busy) this.slam();
        return;
      case 'curl':
        this.body.setVelocityX(0);
        this.setAngle(Math.sin(now / 22) * 4);
        if (!busy) this.startRoll();
        return;
      case 'roll':
        this.roll(dtMs);
        return;
      case 'dizzy':
        this.body.setVelocityX(0);
        this.setAngle(Math.sin(now / 160) * 5);
        this.circle(now);
        if (this.modeUntil - now < 450) this.setTint(Math.floor(now / 90) % 2 ? 0xffffff : this.look.deathTint);
        if (!busy) {
          this.tidy();
          this.nextMove = now + 500;
          this.go('walk', 0);
        }
        return;
      case 'inhale': {
        this.body.setVelocityX(0);
        this.setTint(Math.floor(now / 90) % 2 ? 0x9fe8ff : 0xffffff);
        // the air rushes in towards him
        this.gust();
        if (!busy) {
          this.clearTint();
          this.go('breath', this.phase === 3 ? 1500 : 1250);
          this.anim('throw');
          this.anims.stop();
          this.breathTick = 0;
          this.host.sfx('blizzard');
        }
        return;
      }
      case 'breath':
        this.breathe(now, dtMs);
        if (!busy) {
          this.nextMove = now + 1100;
          this.go('slam', 700); // out of puff
          this.anim('idle');
        }
        return;
      case 'leap':
        this.body.setVelocityX(0);
        if (!busy) {
          this.host.sfx('whoosh');
          this.body.setMaxVelocityY(1400);
          this.body.setVelocityY(-560);
          this.go('crash', 250);
        }
        return;
      case 'crash':
        this.body.setVelocityX(Phaser.Math.Clamp((left + right) / 2 - this.x, -120, 120) * 1.4);
        if (this.body.velocity.y > 0) this.body.setVelocityY(this.body.velocity.y + 28);
        if (!busy && this.body.blocked.down) {
          this.host.breakFloor();
          this.anim('hurt');
          this.go('falling', 700);
        }
        return;
      case 'falling':
        this.body.setVelocityX(0);
        if (!busy && this.body.blocked.down) {
          this.host.sfx('slam');
          this.host.shake(0.02, 500);
          this.dizzy(1500);
        }
        return;
      case 'walk':
        break;
    }

    // choose the next move
    this.facing = dx > 0 ? 1 : -1;
    if (now > this.nextMove) {
      const near = Math.abs(dx) < 130;
      const options: Mode[] = near ? ['windup', 'curl'] : ['throw', 'curl'];
      if (this.phase >= 2) options.push('inhale');
      if (this.phase === 3) options.push('inhale', 'windup');
      const fresh = options.filter((m) => m !== this.last);
      this.start(fresh[Math.floor(Math.random() * fresh.length)], dx);
      return;
    }
    const speed = [46, 60, 78][this.phase - 1];
    if (Math.abs(dx) > 50) {
      this.body.setVelocityX(this.facing * speed);
      this.anim(this.phase === 3 ? 'rage' : 'walk', true);
    } else {
      this.body.setVelocityX(0);
      this.anim('idle', true);
    }
    if (this.phase >= 2 && Math.random() < dtMs / 2600) this.host.spawnIcicleRain(Phaser.Math.Clamp(p.x + Phaser.Math.Between(-70, 70), left + 20, right - 20));
  }

  private start(m: Mode, dx: number): void {
    this.last = m;
    this.body.setVelocityX(0);
    switch (m) {
      case 'windup':
        this.go('windup', [850, 700, 580][this.phase - 1]);
        this.anim('roar');
        this.host.sfx('whoosh');
        this.hint('slam', 'ARMS UP? STOMP COMING! JUMP THE WAVES');
        return;
      case 'throw': {
        this.go('throw', 1000);
        this.nextMove = this.scene.time.now + 1700;
        this.anim('throw');
        const n = this.phase;
        for (let i = 0; i < n; i++) {
          this.scene.time.delayedCall(380 + i * 170, () => {
            if (this.dead || this.mode !== 'throw') return;
            this.host.spawnBoulder(this.x + this.facing * 30, this.y - 80, Phaser.Math.Clamp(dx + (i - (n - 1) / 2) * 70, -340, 340), -380);
            this.host.sfx('hammer');
          });
        }
        return;
      }
      case 'curl':
        this.go('curl', [900, 760, 640][this.phase - 1]);
        this.anim('slam');
        this.host.sfx('rumble');
        this.hint('roll', 'HE IS GOING TO ROLL! JUMP OVER HIM');
        return;
      case 'inhale':
        this.go('inhale', [0, 950, 800][this.phase - 1]);
        this.anim('roar');
        this.host.sfx('inhale');
        return;
    }
  }

  private slam(): void {
    this.clearTint();
    this.anim('slam');
    this.go('slam', this.phase === 1 ? 1000 : 850);
    this.nextMove = this.scene.time.now + 1500;
    this.scene.time.delayedCall(170, () => {
      if (this.dead) return;
      this.host.sfx('slam');
      this.host.shake(0.012, 300);
      this.host.spawnBossShockwave(this.x + 30, this.y, 1);
      this.host.spawnBossShockwave(this.x - 30, this.y, -1);
    });
  }

  // ------------------------------------------------------------- snowball
  private startRoll(): void {
    this.setAngle(0);
    this.setVisible(false);
    // low enough to jump over
    this.body.setSize(52, 48).setOffset(20, 47);
    this.ball = this.scene.add.image(this.x, this.y - 34, 'trollball').setDepth(DEPTH.enemies + 1).setFlipX(this.facing < 0).setScale(0.6);
    this.scene.tweens.add({ targets: this.ball, scale: 0.85, duration: 260, ease: 'Back.easeOut' });
    this.host.fx('snowburst', this.x, this.y - 30);
    this.bounces = this.phase;
    this.go('roll', 9000);
  }

  private roll(dtMs: number): void {
    const { left, right } = this.host.arena;
    const v = [205, 240, 270][this.phase - 1];
    this.body.setVelocityX(this.facing * v);
    const b = this.ball!;
    b.setPosition(this.x, this.y - 32);
    b.angle += this.facing * v * (dtMs / 1000) * 1.9;
    if (Math.random() < 0.5) this.host.fx('dust', this.x - this.facing * 24, this.y);
    const wall = (this.facing < 0 && this.body.left <= left + 4) || (this.facing > 0 && this.body.right >= right - 4);
    if (!wall) return;
    this.host.sfx('slam');
    this.host.shake(0.012, 260);
    this.host.fx('snowburst', this.x + this.facing * 26, this.y - 30);
    if (this.phase >= 2) for (let i = 0; i < this.phase; i++) this.host.spawnIcicleRain(left + 30 + Math.random() * (right - left - 60));
    if (--this.bounces <= 0) {
      this.facing = this.facing > 0 ? -1 : 1;
      this.dizzy([2300, 2100, 1900][this.phase - 1]);
      this.hint('dizzy', 'HE IS DIZZY! EVERY HIT COUNTS DOUBLE');
      return;
    }
    this.facing = this.facing > 0 ? -1 : 1;
    // a little hop off the wall
    this.body.setVelocityY(-130);
  }

  private dizzy(ms: number): void {
    this.tidy();
    this.anim('hurt');
    this.stars = [0, 1, 2, 3].map(() => this.scene.add.image(this.x, this.y - 90, 'star').setScale(0.8).setDepth(DEPTH.enemies + 2));
    this.host.sfx('dizzy');
    this.go('dizzy', ms);
  }

  // ------------------------------------------------------------- frost
  private breathe(now: number, dtMs: number): void {
    this.body.setVelocityX(0);
    void dtMs;
    const mouth = this.x + this.facing * 26;
    for (let i = 0; i < 2; i++) this.host.fx('frost', mouth, this.y - 30, this.facing < 0);
    // (each screen looks after its own hero here)
    const p = this.host.here ?? this.host.player;
    const ahead = (p.x - mouth) * this.facing;
    if (now > this.breathTick && ahead > -10 && ahead < BREATH_LENGTH && p.y > this.y - BREATH_HEIGHT) {
      this.breathTick = now + 200;
      if (this.host.hurtHere) this.host.hurtHere(1, this.x);
      else this.host.hurtPlayer(1, this.x);
    }
  }

  die(): void {
    this.tidy();
    super.die();
  }
}
