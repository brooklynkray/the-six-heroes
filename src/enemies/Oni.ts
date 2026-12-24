/**
 * Kagemaru, the Oni Shogun: the boss of Mount Fuji, fought in the summit
 * crater. A sword duel that rewards reading him rather than mashing:
 *
 *  - His guard: while he stands in his stance, his sword blocks everything
 *    from the front. Hit him from behind (jump over him: he is slow to turn)
 *    or bounce on his head.
 *  - The dash: his blade glints overhead, then he dashes across the crater.
 *    Jump over him. After a dash his sword sticks in the ground: his guard is
 *    down and every hit counts double.
 *  - Shuriken: a fan of throwing stars.
 *
 *  Phase 2 (two thirds health): adds
 *  - The shell game: he leaps to the middle, glows gold, splits into three and
 *    the three shuffle. Keep your eye on the real one and hit him: he is
 *    stunned (double damage). Hit a fake and he dashes at you instead.
 *  - Eruption: the crater floor glows, then fills with lava for a moment. Get
 *    up on a ledge.
 *
 *  Phase 3 (one third): the storm. Lightning (its shadow shows where), gusts
 *  of wind across the crater (petals stream in first), and a double dash.
 *
 * Fair by design: every attack has a tell and a sound, a phase change always
 * pauses the fight and drops hearts, touching him only hurts during a dash,
 * and the phase floors mean burst damage can't skip a phase.
 */
import Phaser from 'phaser';
import { Boss, type BossHost } from './Boss';
import { Enemy, type EnemyHost } from './Enemy';
import { DEPTH } from '../config';
import type { BossTheme } from '../levels/themes';

export interface OniHost extends BossHost {
  hurtPlayer(amount: number, fromX: number, unblockable?: boolean): void;
  spawnBossBolt(x: number, y: number, vx: number, vy: number): void;
  addMinion(e: Enemy): void;
  toast(msg: string, now?: boolean): void;
  fxAt(kind: 'smoke' | 'petals', x: number, y: number): void;
}

const BODY = { w: 50, h: 76, ox: 21, oy: 19 };

/** One of his shadow copies in the shell game. Strike it and it bursts into petals. */
export class Decoy extends Enemy {
  readonly bound = true;
  readonly born: number;
  armed = false;
  private readonly onStruck: (d: Decoy) => void;

  constructor(host: EnemyHost, x: number, y: number, onStruck: (d: Decoy) => void) {
    super(host, x, y, { texture: 'oni', hp: 99, contact: 0, score: 0, body: BODY, flying: true, stompable: true, weight: 0 });
    this.onStruck = onStruck;
    this.born = host.gameScene.time.now;
    this.alwaysAwake = true;
    this.setDepth(DEPTH.enemies + 1);
    this.play('oni-guard');
  }

  protected think(): void {
    this.body.setVelocity(0, 0);
    this.facing = this.host.player.x > this.x ? 1 : -1;
  }

  takeHit(): boolean {
    if (!this.armed || this.dead) return false;
    this.onStruck(this);
    return true;
  }

  shrugs(): boolean {
    return !this.armed;
  }

  vanish(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.enable = false;
    (this.host as OniHost).fxAt('petals', this.x, this.y - 40);
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 260, onComplete: () => this.destroy() });
  }
}

type Mode =
  | 'idle' | 'stance' | 'windup' | 'dash' | 'planted' | 'throw' | 'roar'
  | 'leap' | 'show' | 'spread' | 'shuffle' | 'pick' | 'stunned' | 'erupt';

const MODES: readonly Mode[] = ['idle', 'stance', 'windup', 'dash', 'planted', 'throw', 'roar', 'leap', 'show', 'spread', 'shuffle', 'pick', 'stunned', 'erupt'];
/** while there are three of him */
const GAME: readonly Mode[] = ['show', 'spread', 'shuffle', 'pick'];

export class Oni extends Boss {
  declare host: OniHost;
  private mode: Mode = 'idle';
  private modeUntil = 0;
  private turnAt = 0;
  private nextAttack = 0;
  private nextGame = 0;
  private nextErupt = 0;
  private nextGust = 0;
  private nextBolt = 0;
  private dashFrom = 0;
  private dashes = 0;
  private phaseFloor = 0;
  private decoys: Decoy[] = [];
  private lava: Phaser.GameObjects.Rectangle | null = null;
  private lavaTop: Phaser.GameObjects.Rectangle | null = null;
  private lavaOn = false;
  private gust: { dir: number; until: number; warnUntil: number; em: Phaser.GameObjects.Particles.ParticleEmitter } | null = null;
  private warned = new Set<string>();
  private lastClink = 0;

  constructor(host: OniHost, x: number, y: number, look: BossTheme) {
    super(host, x, y, look);
  }

  get dangerous(): boolean {
    return this.mode === 'dash';
  }

  /** Would a hit travelling in direction `dir` bounce off his guard? (shots are stopped) */
  blocks(dir: number): boolean {
    const m = this.mode;
    if (m === 'roar' || m === 'leap' || m === 'show' || m === 'spread' || m === 'shuffle') return true;
    return m !== 'pick' && m !== 'planted' && m !== 'stunned' && dir !== this.facing;
  }

  private get turnDelay(): number {
    return this.phase === 1 ? 750 : this.phase === 2 ? 600 : 480;
  }

  private go(m: Mode, ms: number): void {
    this.mode = m;
    this.modeUntil = this.scene.time.now + ms;
  }

  private hint(id: string, msg: string): void {
    if (this.warned.has(id)) return;
    this.warned.add(id);
    // his tells matter now, not after the last message
    this.host.toast(msg, true);
  }

  wake(): void {
    if (this.awake) return;
    this.awake = true;
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.01, 900);
    this.phaseFloor = Math.ceil(this.look.hp * (2 / 3));
    this.go('roar', 1500);
    const now = this.scene.time.now;
    this.nextAttack = now + 2600;
    this.scene.time.delayedCall(1700, () => !this.dead && this.hint('guard', 'HIS SWORD GUARDS HIS FRONT. GET BEHIND HIM!'));
  }

  // ------------------------------------------------------------- shown on a friend's screen
  pose(): number[] {
    const g = this.gust;
    return [MODES.indexOf(this.mode), this.phase, this.lavaOn ? 2 : this.lava ? 1 : 0, g ? g.dir * (this.scene.time.now > g.warnUntil ? 2 : 1) : 0];
  }

  mirror([m, phase = 1, lava = 0, wind = 0]: number[], dtMs: number): void {
    const mode = MODES[m];
    if (!mode) return;
    const now = this.scene.time.now;
    const was = this.mode;
    this.mode = mode;
    if (phase !== this.phase && phase >= 1 && phase <= 3) {
      this.phase = phase;
      if (phase === 2) this.hint('p2', 'KAGEMARU SPLITS IN THREE. FOLLOW THE REAL ONE!');
      if (phase === 3) this.hint('p3', 'THE STORM IS COMING!');
    }
    this.phaseFloor = this.floorOf(this.phase);
    this.decoys = this.helpers(Decoy);
    if (GAME.includes(mode)) for (const d of this.decoys) d.armed = mode === 'pick';
    // the word that they are there can arrive just before the word that the game is on
    else for (const d of this.decoys) if (GAME.includes(was) || now - d.born > 1200) d.vanish();
    if (mode !== was) {
      if (mode === 'show') this.hint('watch', 'WATCH THE REAL ONE!');
      if (mode === 'pick') this.hint('pick', 'WHICH ONE IS REAL? HIT HIM!');
      if (mode === 'stunned' && was === 'pick') this.host.toast('YOU FOUND HIM!', true);
      if (mode === 'windup' && was === 'pick') this.hint('fake', 'A FAKE! HE STRIKES BACK!');
      else if (mode === 'windup') this.hint('dash', 'HIS BLADE GLINTS: HE WILL DASH. JUMP OVER HIM!');
      if (mode === 'planted') this.hint('planted', 'HIS SWORD IS STUCK! ATTACK!');
    }
    if (mode === 'dash' && Math.random() < 0.5) this.host.fx('dust', this.x - this.facing * 20, this.y);
    if (lava && !this.lava) this.seam();
    if (lava === 2 && !this.lavaOn) this.boil();
    if (!lava) this.cool();
    this.updateLava(now);
    if (wind && !this.gust) this.blow(Math.sign(wind), Infinity, Infinity);
    if (this.gust && Math.abs(wind) === 2) this.gust.warnUntil = 0;
    if (!wind && this.gust) this.gust.until = 0;
    this.updateGust(now, dtMs);
  }

  inherit(): void {
    if (!this.awake) return;
    const now = this.scene.time.now;
    this.phaseFloor = this.floorOf(this.phase);
    this.decoys = this.helpers(Decoy);
    this.clearDecoys();
    this.cool();
    if (this.gust) this.gust.until = 0;
    this.setAlpha(1);
    this.nextAttack = now + 1500;
    this.nextGame = now + 7000;
    this.nextErupt = now + 12000;
    this.nextGust = now + 4000;
    this.nextBolt = now + 3000;
    this.toStance();
  }

  /** the life he has left when a phase is done */
  private floorOf(phase: number): number {
    return phase === 1 ? Math.ceil(this.look.hp * (2 / 3)) : phase === 2 ? Math.ceil(this.look.hp / 3) : 0;
  }

  // ------------------------------------------------------------- being hit
  /** Would this blow do nothing at all? */
  shrugs(dir: number, tag: string): boolean {
    const m = this.mode;
    // untouchable while he moves between moves of the shell game, or roars
    if (m === 'roar' || m === 'leap' || m === 'show' || m === 'spread' || m === 'shuffle') return true;
    if (m === 'pick' || m === 'planted' || m === 'stunned') return false;
    // from behind, or from above
    if (dir === this.facing || tag.includes('stomp')) return false;
    const now = this.scene.time.now;
    if (now - this.lastClink > 300) {
      this.lastClink = now;
      this.host.sfx('shield');
      this.host.fx('spark', this.x + this.facing * 30, this.y - 50);
    }
    this.hint('blocked', 'BLOCKED! JUMP OVER HIM AND STRIKE HIS BACK!');
    return true;
  }

  takeHit(damage: number, dir: number, _knock: number, tag: string): boolean {
    if (!this.awake || this.dead || this.shrugs(dir, tag)) return false;
    const m = this.mode;
    if (m === 'pick') {
      this.found();
      return Enemy.prototype.takeHit.call(this, damage, dir, 0, tag);
    }
    const open = m === 'planted' || m === 'stunned';
    const hit = Enemy.prototype.takeHit.call(this, open ? damage * 2 : damage, dir, 0, tag);
    if (hit && !this.dead && this.hp <= this.phaseFloor && this.phase < 3) this.nextPhase();
    return hit;
  }

  private nextPhase(): void {
    this.phase = (this.phase + 1) as 2 | 3;
    this.phaseFloor = this.phase === 2 ? Math.ceil(this.look.hp / 3) : 0;
    const { left, right } = this.host.arena;
    for (const d of [-80, 80]) this.host.dropHeart(Phaser.Math.Clamp(this.x + d, left + 24, right - 24), this.y - 60);
    this.clearTint();
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.014, 800);
    this.go('roar', 1800);
    const now = this.scene.time.now;
    if (this.phase === 2) {
      this.nextGame = now + 2000;
      this.nextErupt = now + 11000;
      this.hint('p2', 'KAGEMARU SPLITS IN THREE. FOLLOW THE REAL ONE!');
    } else {
      this.nextGame = now + 9000;
      this.nextErupt = now + 16000;
      this.nextGust = now + 3500;
      this.nextBolt = now + 2500;
      this.hint('p3', 'THE STORM IS COMING!');
    }
  }

  // ------------------------------------------------------------- the brain
  protected think(dtMs: number): void {
    if (!this.awake) {
      this.body.setVelocityX(0);
      return;
    }
    const now = this.scene.time.now;
    const busy = now < this.modeUntil;
    const p = this.host.player;
    const dx = p.x - this.x;
    this.updateLava(now);
    this.updateGust(now, dtMs);
    if (this.phase === 3 && now > this.nextBolt && this.mode !== 'roar') {
      this.nextBolt = now + 2600;
      const { left, right } = this.host.arena;
      for (const off of [-50, 0, 50]) this.host.spawnIcicleRain(Phaser.Math.Clamp(p.x + off + Phaser.Math.Between(-12, 12), left + 20, right - 20));
      this.host.sfx('thunder');
    }

    switch (this.mode) {
      case 'idle':
        this.body.setVelocityX(0);
        return;
      case 'roar':
      case 'throw':
        this.body.setVelocityX(0);
        if (!busy) this.toStance();
        return;
      case 'windup':
        this.body.setVelocityX(0);
        this.setTint(Math.floor(now / 70) % 2 ? 0xffffff : 0xffe080);
        if (!busy) {
          this.clearTint();
          this.go('dash', 1600);
          this.anim('dash');
          this.dashFrom = this.x;
          this.host.sfx('slam');
        }
        return;
      case 'dash': {
        const { left, right } = this.host.arena;
        this.body.setVelocityX(this.facing * (this.phase === 1 ? 340 : 380));
        if (Math.random() < 0.5) this.host.fx('dust', this.x - this.facing * 20, this.y);
        const atWall = (this.facing < 0 && this.body.left <= left + 6) || (this.facing > 0 && this.body.right >= right - 6);
        if (atWall || !busy || Math.abs(this.x - this.dashFrom) > 380) {
          this.body.setVelocityX(0);
          this.host.shake(0.01, 250);
          this.dashes++;
          // phase 3: turns on his heel and dashes straight back
          if (this.phase === 3 && this.dashes < 2) {
            this.facing = this.facing > 0 ? -1 : 1;
            this.go('windup', 380);
            this.anim('windup');
            this.host.sfx('sting');
            return;
          }
          this.go('planted', this.phase === 1 ? 1700 : this.phase === 2 ? 1500 : 1300);
          this.anim('planted');
          this.host.sfx('thud');
          this.hint('planted', 'HIS SWORD IS STUCK! ATTACK!');
        }
        return;
      }
      case 'planted':
      case 'stunned':
        this.body.setVelocityX(0);
        if (this.modeUntil - now < 500) this.setTint(Math.floor(now / 90) % 2 ? 0xffffff : this.look.deathTint);
        if (!busy) {
          this.clearTint();
          this.toStance();
        }
        return;
      case 'erupt':
        this.body.setVelocityX(0);
        if (!busy) this.toStance();
        return;
      case 'leap':
      case 'show':
      case 'spread':
      case 'shuffle':
        this.body.setVelocityX(0);
        return;
      case 'pick':
        this.body.setVelocityX(0);
        this.facing = dx > 0 ? 1 : -1;
        if (!busy) this.misjudged();
        return;
      case 'stance':
        break;
    }

    // ---- in his stance: turn (slowly), keep his distance, choose a move
    const want = dx > 0 ? 1 : -1;
    if (want !== this.facing) {
      if (!this.turnAt) this.turnAt = now + this.turnDelay;
      if (now >= this.turnAt) {
        this.facing = want;
        this.turnAt = 0;
      }
    } else this.turnAt = 0;
    if (this.phase >= 2 && now > this.nextGame) {
      this.nextGame = now + (this.phase === 2 ? 15000 : 17000);
      this.startGame();
      return;
    }
    if (this.phase >= 2 && now > this.nextErupt) {
      this.nextErupt = now + (this.phase === 2 ? 13000 : 11000);
      this.erupt();
      return;
    }
    if (this.phase === 3 && now > this.nextGust && !this.gust) {
      this.nextGust = now + 7500;
      this.startGust();
    }
    if (now > this.nextAttack && !this.turnAt) {
      this.nextAttack = now + (this.phase === 1 ? 2300 : this.phase === 2 ? 2000 : 1800);
      if (Math.random() < 0.6) this.windUp();
      else this.throwStars();
      return;
    }
    const speed = (this.phase === 1 ? 40 : this.phase === 2 ? 52 : 64) * this.look.speed;
    const adx = Math.abs(dx);
    if (this.turnAt || adx < 90) {
      this.body.setVelocityX(0);
      this.anim(this.enraged ? 'rage' : 'idle', true);
    } else if (adx > 140) {
      this.body.setVelocityX(this.facing * speed);
      this.anim(this.phase === 3 ? 'rage' : 'walk', true);
    } else {
      this.body.setVelocityX(0);
      this.anim('idle', true);
    }
  }

  private toStance(): void {
    this.go('stance', 0);
    this.dashes = 0;
    this.anim('idle');
  }

  private windUp(ms?: number): void {
    this.facing = this.host.player.x > this.x ? 1 : -1;
    this.go('windup', ms ?? (this.phase === 1 ? 800 : this.phase === 2 ? 650 : 540));
    this.anim('windup');
    this.host.sfx('sting');
    this.host.fx('spark', this.x - this.facing * 30, this.y - 92);
    this.hint('dash', 'HIS BLADE GLINTS: HE WILL DASH. JUMP OVER HIM!');
  }

  private throwStars(): void {
    this.go('throw', 750);
    this.anim('throw');
    this.host.sfx('whoosh');
    this.scene.time.delayedCall(300, () => {
      if (this.dead || this.mode !== 'throw') return;
      const p = this.host.player;
      const ox = this.x + this.facing * 30;
      const oy = this.y - 70;
      const base = Math.atan2(p.y - 16 - oy, p.x - ox);
      const n = this.phase === 3 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        this.host.spawnBossBolt(ox, oy, Math.cos(a) * 200, Math.sin(a) * 200);
      }
    });
  }

  // ------------------------------------------------------------- the shell game
  private startGame(): void {
    const { left, right, floor } = this.host.arena;
    const cx = (left + right) / 2;
    this.go('leap', 900);
    this.anim('roar');
    this.host.sfx('roar');
    this.body.setAllowGravity(false).setVelocity(0, 0);
    this.scene.tweens.add({ targets: this, x: cx, duration: 800, ease: 'Sine.easeInOut' });
    this.scene.tweens.add({ targets: this, y: floor - 60, duration: 400, yoyo: true, ease: 'Quad.easeOut' });
    this.scene.time.delayedCall(900, () => {
      if (this.dead) return;
      this.y = floor;
      this.go('show', 1500);
      this.anim('idle');
      this.host.fxAt('smoke', this.x, this.y - 40);
      this.host.sfx('magic');
      for (let i = 0; i < 2; i++) {
        const d = new Decoy(this.host, this.x, this.y, (dd) => this.decoyStruck(dd));
        this.host.addMinion(d);
        this.decoys.push(d);
      }
      this.hint('watch', 'WATCH THE REAL ONE!');
      // the real one glows gold; the fakes are shadows
      const glow = this.scene.time.addEvent({ delay: 90, repeat: 14, callback: () => !this.dead && this.setTint(glow.repeatCount % 2 ? 0xffe080 : 0xffffff) });
      this.scene.time.delayedCall(1500, () => {
        if (this.dead) return;
        this.clearTint();
        this.spreadOut();
      });
    });
  }

  private slots(): number[] {
    const { left, right } = this.host.arena;
    const cx = (left + right) / 2;
    return [cx - 140, cx, cx + 140];
  }

  private spreadOut(): void {
    this.go('spread', 600);
    const all: Enemy[] = [this, ...this.decoys];
    const order = Phaser.Utils.Array.Shuffle([0, 1, 2]);
    const slots = this.slots();
    all.forEach((o, i) => this.scene.tweens.add({ targets: o, x: slots[order[i]], duration: 500, ease: 'Sine.easeInOut' }));
    this.scene.time.delayedCall(650, () => !this.dead && this.shuffle(this.phase === 2 ? 5 : 7));
  }

  private shuffle(left: number): void {
    if (this.dead) return;
    if (left <= 0) {
      this.go('pick', 5000);
      for (const d of this.decoys) d.armed = true;
      this.hint('pick', 'WHICH ONE IS REAL? HIT HIM!');
      return;
    }
    this.go('shuffle', 10000);
    const ms = this.phase === 2 ? 420 : 320;
    const all: Enemy[] = [this, ...this.decoys];
    const [a, b] = Phaser.Utils.Array.Shuffle([...all]).slice(0, 2);
    const ax = a.x;
    const bx = b.x;
    this.host.sfx('whoosh');
    this.scene.tweens.add({ targets: a, x: bx, duration: ms, ease: 'Sine.easeInOut' });
    this.scene.tweens.add({ targets: b, x: ax, duration: ms, ease: 'Sine.easeInOut' });
    // one hops over the other, like cups changing places
    this.scene.tweens.add({ targets: a, y: a.y - 26, duration: ms / 2, yoyo: true, ease: 'Quad.easeOut' });
    this.scene.time.delayedCall(ms + 40, () => this.shuffle(left - 1));
  }

  private clearDecoys(): void {
    for (const d of this.decoys) d.vanish();
    this.decoys = [];
    this.body.setAllowGravity(true);
    this.y = this.host.arena.floor;
  }

  /** You hit the real one. */
  private found(): void {
    this.clearDecoys();
    this.host.toast('YOU FOUND HIM!', true);
    this.host.sfx('bossDown');
    this.host.shake(0.012, 400);
    this.go('stunned', 2600);
    this.anim('hurt');
  }

  decoyStruck(d: Decoy): void {
    if (this.mode !== 'pick') return;
    d.vanish();
    this.host.sfx('roar');
    this.hint('fake', 'A FAKE! HE STRIKES BACK!');
    this.misjudged();
  }

  /** A fake was hit, or time ran out: the copies vanish and he dashes at you. */
  private misjudged(): void {
    this.clearDecoys();
    this.windUp(450);
  }

  // ------------------------------------------------------------- the crater
  private erupt(): void {
    this.go('erupt', 1400);
    this.anim('roar');
    this.host.sfx('roar');
    this.host.shake(0.008, 1300);
    const lava = this.seam();
    this.scene.time.delayedCall(1400, () => {
      if (this.dead || this.lava !== lava) return;
      this.boil();
      this.host.sfx('thunder');
      this.host.shake(0.008, 500);
      this.scene.time.delayedCall(2700, () => this.lava === lava && this.cool());
    });
  }

  /** The warning: the floor of the crater starts to glow. */
  private seam(): Phaser.GameObjects.Rectangle {
    const { left, right, floor } = this.host.arena;
    this.hint('lava', 'THE CRATER ERUPTS! GET UP ON A LEDGE!');
    this.lava?.destroy();
    this.lavaTop?.destroy();
    // the warning: a glowing seam along the crater floor, blinking
    // drawn full height, squashed flat until it rises
    const lava = this.scene.add.rectangle((left + right) / 2, floor, right - left, 22, 0xff7a2a).setOrigin(0.5, 1).setScale(1, 0.18).setDepth(DEPTH.fx - 1);
    const top = this.scene.add.rectangle((left + right) / 2, floor - 4, right - left, 2, 0xfff0a0).setOrigin(0.5, 1).setDepth(DEPTH.fx - 1);
    this.lava = lava;
    this.lavaTop = top;
    this.lavaOn = false;
    this.scene.tweens.add({ targets: [lava, top], alpha: { from: 0.25, to: 1 }, yoyo: true, repeat: 5, duration: 100 });
    for (let i = 0; i < 8; i++) this.scene.time.delayedCall(i * 160, () => !this.dead && this.host.fx('dust', Phaser.Math.Between(left + 20, right - 20), floor));
    return lava;
  }

  private boil(): void {
    const { lava, lavaTop: top } = this;
    if (!lava || !top) return;
    this.lavaOn = true;
    this.scene.tweens.killTweensOf([lava, top]);
    lava.setAlpha(0.92);
    top.setAlpha(1);
    this.scene.tweens.add({ targets: lava, scaleY: 1, duration: 300 });
    this.scene.tweens.add({ targets: top, y: this.host.arena.floor - 22, duration: 300 });
  }

  private cool(): void {
    const { lava, lavaTop: top } = this;
    if (!lava || !top) return;
    this.lavaOn = false;
    this.lava = null;
    this.lavaTop = null;
    this.scene.tweens.killTweensOf([lava, top]);
    this.scene.tweens.add({ targets: [lava, top], alpha: 0, duration: 400, onComplete: () => { lava.destroy(); top.destroy(); } });
  }

  private updateLava(now: number): void {
    if (!this.lava) return;
    if (this.lavaOn) this.lava.setFillStyle(Math.floor(now / 120) % 2 ? 0xff5a1a : 0xff8a2a);
    const p = this.local;
    if (this.lavaOn && p.alive && p.body.bottom > this.host.arena.floor - 18) this.hurtLocal(1, p.x - p.facing * 10);
  }

  private startGust(): void {
    const { left, right } = this.host.arena;
    const p = this.host.player;
    // blow away from the side you are on (towards the far wall): never into his sword
    const now = this.scene.time.now;
    this.blow(p.x < (left + right) / 2 ? -1 : 1, now + 900, now + 2900);
    this.host.sfx('whoosh');
  }

  private blow(dir: number, warnUntil: number, until: number): void {
    const { left, right } = this.host.arena;
    const top = this.scene.cameras.main.worldView.y;
    const em = this.scene.add.particles(dir > 0 ? left : right, top, 'dot-petal', {
      y: { min: 0, max: this.host.arena.floor - top },
      speedX: { min: dir * 260, max: dir * 420 },
      speedY: { min: -20, max: 30 },
      lifespan: 2200,
      frequency: 40,
      scale: { min: 1.5, max: 2.8 },
      alpha: { start: 1, end: 0.3 },
    }).setDepth(DEPTH.fx);
    this.gust = { dir, warnUntil, until, em };
    this.hint('wind', 'WIND! KEEP YOUR FOOTING!');
  }

  private updateGust(now: number, dtMs: number): void {
    const g = this.gust;
    if (!g) return;
    if (now > g.warnUntil) {
      g.em.frequency = 10;
      const p = this.local;
      if (p.alive) p.x += g.dir * 95 * (dtMs / 1000);
    }
    if (now > g.until) {
      g.em.stop();
      const em = g.em;
      this.scene.time.delayedCall(2300, () => em.destroy());
      this.gust = null;
    }
  }

  die(): void {
    if (this.dead) return;
    this.clearDecoys();
    this.lava?.destroy();
    this.lavaTop?.destroy();
    this.lava = null;
    this.lavaTop = null;
    this.lavaOn = false;
    if (this.gust) {
      this.gust.em.destroy();
      this.gust = null;
    }
    super.die();
  }
}
