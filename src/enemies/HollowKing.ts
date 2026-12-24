/**
 * The Hollow King, the last fight of the game. Nothing touches him while he
 * is hollow: the four stolen stones are doing all his fighting for him.
 *
 *   1. Frost    - icicles sweep the hall, and he drops out of the air.
 *   2. Stars    - fans and rings of starfire from up by the ceiling.
 *   3. Spring   - gone in a puff of petals, then a dash across the floor.
 *   4. The tide - the hall floods; swim through the gaps he leaves.
 *   5. The dark - he puts out every light there is. Light the four lamps and
 *                 the morning comes in, and then everybody gets a go.
 *
 * In 1 to 4 a stone shakes loose after a few attacks. Grab it and he drops to
 * his knees, wide open; the hero who beat that stone's last owner hits hardest.
 *
 * Fair by design, like the others: every attack is shown first, only the drop
 * and the dash hurt to touch, hearts fall at every change, no burst of damage
 * can skip a stage, and falling only ever costs you the stage you were on.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config';
import type { HeroId } from '../characters/definitions';
import { LongDark, type LampHost } from '../systems/LongDark';
import { FLOOD_DEPTH } from '../systems/water';
import type { BossTheme } from '../levels/themes';
import { Boss, type BossHost } from './Boss';
import { Enemy } from './Enemy';
import { Shade } from './hollow';

export interface KingHost extends Omit<BossHost, 'hurtPlayer'>, LampHost {
  spawnBossBolt(x: number, y: number, vx: number, vy: number, tint?: number): void;
  addMinion(e: Enemy): void;
  removeMinion(e: Enemy): void;
  floodArena(y: number): void;
  say(who: HeroId, line: string): void;
  /** the lights go out over the whole hall (or come back) */
  setNight(n: LongDark | null): void;
  /** the morning comes in at the windows (or goes away again) */
  setMorning(on: boolean): void;
  /** where the four lamps stand: feet, in pixels */
  throneLamps: { x: number; y: number }[];
  /** everybody's gauge, full: it is the last push */
  fillTeam(): void;
  lightLamp(i: number): void;
  /** playing together: tell whoever runs him that this hero has the stone */
  touchBoss?(): void;
  /** a wall of fire is about to cross the water, with a hole in it */
  wallWarning(x: number, gap: number, n: number): void;
}

type Mode = 'idle' | 'roar' | 'hover' | 'cast' | 'hang' | 'drop' | 'land' | 'vanish' | 'line' | 'dash' | 'kneel';

const MODES: readonly Mode[] = ['idle', 'roar', 'hover', 'cast', 'hang', 'drop', 'land', 'vanish', 'line', 'dash', 'kneel'];
/** the parts of him a sprite does not show, one bit each */
const HOLLOW = 1, LOOSE = 2;

const STAGES = 5;
interface Stage { stone: string; tint: number; burst: 'snowburst' | 'plasma' | 'petals' | 'splash' | 'soul'; weak: HeroId | null; hint: string; who: HeroId; line: string }
const STAGE: readonly Stage[] = [
  { stone: 'FROST', tint: 0x9fe8ff, burst: 'snowburst', weak: 'floyd', hint: 'THE FROST STONE! WATCH THE FLOOR!', who: 'floyd', line: 'That is my old friend the cold. I have a hammer for that, bru.' },
  { stone: 'STAR', tint: 0xffe070, burst: 'plasma', weak: 'mimi', hint: 'THE STAR STONE! FIND THE GAPS!', who: 'mimi', line: "He nicked Vorlax's whole vibe. Embarrassing. Leave him to me." },
  { stone: 'SPRING', tint: 0xffa0d0, burst: 'petals', weak: 'sofia', hint: 'THE SPRING STONE! JUMP WHEN HE LINES UP!', who: 'sofia', line: 'Those are MY blossoms.' },
  { stone: 'TIDE', tint: 0x70ffd8, burst: 'splash', weak: 'michael', hint: 'THE TIDE STONE! SWIM FOR THE GAPS!', who: 'michael', line: 'The sea never belong to him, dread. Time him give it back.' },
  { stone: 'DAWN', tint: 0xffd060, burst: 'soul', weak: null, hint: 'HE PUT THE LIGHTS OUT! LIGHT ALL FOUR LAMPS!', who: 'brooklyn', line: "Can't see a thing. Good. Neither can he. Find the lamps!" },
];
/** how long he stays down: long enough for a proper combo or two */
const KNEEL_MS = 6500;
const DAWN_MS = 12000;

export class HollowKing extends Boss {
  declare host: KingHost;
  /** he only ever takes one heart: there is enough going on */
  readonly ramDamage = 1;
  private mode: Mode = 'idle';
  private until = 0;
  private attacks = 0;
  private dashes = 0;
  private aim = 0;
  private stone: Phaser.GameObjects.Container | null = null;
  private aura: Phaser.GameObjects.Image;
  private flood = { level: 0 };
  private night: LongDark | null = null;
  private shadesAt = 0;
  private mine: Shade[] = [];
  private told = new Set<string>();
  /** where the loose stone comes to rest */
  private stoneAt = { x: 0, y: 0 };
  /** somebody else's game runs him, and this one only shows him */
  private shown = false;

  constructor(host: KingHost, x: number, y: number, look: BossTheme) {
    super(host, x, y, look);
    this.shielded = true;
    this.aura = this.scene.add.image(x, y - 44, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setTint(0x8a60ff).setScale(2.6).setAlpha(0).setDepth(DEPTH.enemies);
  }

  private get stage(): Stage {
    return STAGE[this.phase - 1];
  }

  /** the life he has left when a stage is done */
  private get floorHp(): number {
    return Math.round((this.look.hp * (STAGES - this.phase)) / STAGES);
  }

  /** he goes where he likes; on his knees he is as solid as anyone */
  get flying(): boolean {
    if (!this.awake) return false;
    return this.mode !== 'kneel' || this.y < this.host.arena.floor - 3;
  }

  get dangerous(): boolean {
    // he dashes bent double, so anybody's jump clears him
    return this.mode === 'drop' || (this.mode === 'dash' && this.host.player.y > this.y - 42);
  }

  isWeakTo(by: HeroId | null): boolean {
    return by !== null && (this.stage.weak === null || this.stage.weak === by);
  }

  private go(m: Mode, ms: number): void {
    this.mode = m;
    this.until = this.scene.time.now + ms;
  }

  private hint(id: string, msg: string): void {
    if (this.told.has(id)) return;
    this.told.add(id);
    this.host.toast(msg, true);
  }

  private later(ms: number, fn: () => void): void {
    const { phase } = this;
    this.scene.time.delayedCall(ms, () => !this.dead && this.active && this.phase === phase && fn());
  }

  wake(): void {
    if (this.awake) return;
    this.awake = true;
    this.arrive();
    this.body.reset(this.x, this.host.arena.floor);
    this.startStage();
  }

  private arrive(): void {
    this.body.setAllowGravity(false);
    this.scene.tweens.add({ targets: this.aura, alpha: 0.95, duration: 900 });
  }

  // ------------------------------------------------------------- shown on a friend's screen
  pose(): number[] {
    const lamps = this.night?.lamps.reduce((n, l, i) => n | (l.lit ? 1 << i : 0), 0) ?? 0;
    return [MODES.indexOf(this.mode), this.phase, (this.shielded ? HOLLOW : 0) | (this.stone ? LOOSE : 0), this.flood.level, this.stoneAt.x, this.stoneAt.y, lamps];
  }

  get guarded(): boolean {
    return this.shielded;
  }

  awaken(): void {
    if (this.awake) return;
    this.awake = this.shown = true;
    this.arrive();
    this.stageLook();
    // walked in late: he may have put the lights out already
    if (this.phase === 5) this.nightFalls();
  }

  mirror([m, phase = 1, bits = 0, level = 0, stoneX = 0, stoneY = 0, lamps = 0]: number[], dtMs: number): void {
    const mode = MODES[m];
    if (!mode) return;
    this.shown = true;
    const now = this.scene.time.now;
    const { host } = this;
    const { floor } = host.arena;
    const was = this.mode;
    this.mode = mode;
    if (phase > this.phase && phase <= STAGES) {
      this.phase = phase;
      this.dropStone();
      this.stageLook();
      if (phase === 5) this.nightFalls();
    }
    this.shielded = !!(bits & HOLLOW);
    this.aura.setPosition(this.x, this.y - 44).setVisible(this.shielded && this.visible);
    if (mode !== was) {
      if (mode === 'hang') this.hint('drop', 'HE IS RIGHT ABOVE YOU! MOVE, THEN JUMP!');
      if (mode === 'land' && was === 'drop') host.fx('snowburst', this.x, floor - 6);
      if (mode === 'vanish') this.petals();
      if (mode === 'line') this.drawLine();
      if (mode === 'kneel') {
        host.fx(this.stage.burst, this.x, this.y - 50);
        if (this.phase === 5) this.morningComes();
        else this.hint('kneel', 'HE IS OPEN! HIT HIM WITH EVERYTHING!');
      }
      if (was === 'kneel' && mode === 'roar' && this.phase === 5) this.nightAgain();
    }
    if (mode === 'dash' && Math.random() < 0.5) host.fx('petals', this.x - this.facing * 20, this.y - 40);
    // the water is told in steps: let it move smoothly between them
    const f = this.flood;
    const to = Phaser.Math.Clamp(level, 0, FLOOD_DEPTH);
    const before = f.level;
    f.level = Math.abs(to - f.level) < 0.6 ? to : f.level + (to - f.level) * Math.min(1, dtMs / 90);
    if (f.level !== before) host.floodArena(floor - f.level);
    if (bits & LOOSE && !this.stone) this.loosen(stoneX, stoneY);
    if (!(bits & LOOSE) && this.stone) {
      host.fx(this.stage.burst, this.stone.x, this.stone.y);
      this.dropStone();
    }
    if (this.nearStone()) host.touchBoss?.();
    if (this.night) {
      if (this.shielded) for (let i = 0; i < this.night.lamps.length; i++) if (lamps & (1 << i)) this.night.lightUp(i);
      this.night.update(this.shielded, now, dtMs);
    }
  }

  touched(): void {
    if (this.stone) this.take();
  }

  inherit(): void {
    this.shown = false;
    if (!this.awake) return;
    this.setAngle(0).setVisible(true);
    this.body.setAllowGravity(false);
    this.clearTint();
    this.attacks = this.dashes = 0;
    this.mine = this.helpers(Shade).filter((s) => s.x > this.host.arena.left);
    this.shadesAt = this.scene.time.now + 3000;
    if (this.phase === 4 && this.shielded) this.setLevel(FLOOD_DEPTH, 600);
    else if (this.flood.level > 0) this.setLevel(0, 600);
    if (this.phase === 5 && this.shielded && this.night?.allLit) this.dawn();
    else if (!this.shielded) this.go('kneel', 4000);
    else this.hover();
  }

  private startStage(): void {
    const { host } = this;
    this.attacks = 0;
    this.shielded = true;
    this.clearTint();
    this.anim('roar');
    host.sfx('roar');
    host.shake(0.012, 900);
    this.go('roar', 1900);
    this.stageLook();
    if (this.phase === 4) this.later(500, () => this.setLevel(FLOOD_DEPTH, 1900));
    if (this.phase === 5) {
      this.setLevel(0, 900);
      this.shadesAt = this.scene.time.now + 3500;
      this.nightFalls();
    }
  }

  /** What a new stage looks and sounds like, on every screen. */
  private stageLook(): void {
    const s = this.stage;
    const { host, scene } = this;
    scene.cameras.main.flash(260, (s.tint >> 16) & 255, (s.tint >> 8) & 255, s.tint & 255);
    this.aura.setTint(s.tint).setScale(this.phase === 5 ? 1.5 : 2.6);
    for (let i = 0; i < 5; i++) this.later(i * 120, () => host.fx(s.burst, this.x + Phaser.Math.Between(-46, 46), this.y - Phaser.Math.Between(10, 90)));
    host.toast(s.hint, true);
    // (at half way the story's own tip speaks up, and that one is Sofia's)
    if (s.who !== 'sofia') this.later(900, () => host.say(s.who, s.line));
  }

  // ------------------------------------------------------------- being hit
  takeHit(damage: number, dir: number, _knock: number, tag: string): boolean {
    if (!this.awake || this.dead || this.shielded) return false;
    // never past the end of the stage in one go
    const most = Math.max(1, this.hp - this.floorHp);
    const hit = Enemy.prototype.takeHit.call(this, Math.min(damage, most), dir, 0, tag);
    if (hit && !this.dead && this.hp <= this.floorHp) this.nextStage();
    return hit;
  }

  private nextStage(): void {
    const { left, right } = this.host.arena;
    for (const d of [-80, 80]) this.host.dropHeart(Phaser.Math.Clamp(this.x + d, left + 24, right - 24), this.y - 60);
    this.phase++;
    this.startStage();
  }

  heroFell(): void {
    if (this.dead) return;
    this.setAngle(0);
    // back to the start of this stage, no further
    this.hp = Math.max(this.hp, Math.round((this.look.hp * (STAGES + 1 - this.phase)) / STAGES));
    this.dropStone();
    this.night?.refill();
    if (this.mode === 'kneel' && this.phase < 5) this.getUp();
  }

  // ------------------------------------------------------------- the brain
  protected think(dtMs = 0): void {
    this.aura.setPosition(this.x, this.y - 44).setVisible(this.shielded && this.visible);
    if (!this.awake) {
      this.body.setVelocityX(0);
      return;
    }
    const now = this.scene.time.now;
    const busy = now < this.until;
    const p = this.host.player;
    const { left, right, floor } = this.host.arena;
    this.body.setAllowGravity(false);
    this.night?.update(this.shielded, now, dtMs);
    if (this.night && this.shielded) this.sendShades(now);
    if (this.nearStone()) {
      this.take();
      return;
    }

    switch (this.mode) {
      case 'idle':
      case 'roar':
      case 'cast':
      case 'land':
        this.body.setVelocity(0, 0);
        if (!busy) this.hover();
        return;
      case 'hang':
        // over your head, getting ready to stop being over your head
        this.glide(this.aim, floor - 178, 420);
        this.setTint(Math.floor(now / 80) % 2 ? 0xff7060 : 0xffffff);
        if (this.until - now > 380) this.aim = Phaser.Math.Clamp(p.x, left + 40, right - 40);
        if (!busy) { this.clearTint(); this.go('drop', 900); this.host.sfx('whoosh'); }
        return;
      case 'drop':
        this.body.setVelocity(0, 560);
        if (this.y >= floor - 5 || !busy) {
          this.body.reset(this.x, floor);
          this.host.sfx('slam');
          this.host.shake(0.014, 320);
          this.host.fx('snowburst', this.x, floor - 6);
          this.host.spawnBossShockwave(this.x + 30, floor, 1);
          this.host.spawnBossShockwave(this.x - 30, floor, -1);
          this.go('land', 900);
          this.anim('idle');
        }
        return;
      case 'vanish':
        this.body.setVelocity(0, 0);
        if (!busy) this.lineUp();
        return;
      case 'line':
        this.body.setVelocity(0, 0);
        this.setTint(Math.floor(now / 70) % 2 ? 0xff7080 : 0xffffff);
        if (!busy) { this.clearTint(); this.go('dash', 2400); this.host.sfx('whoosh'); this.anim('cast'); this.setAngle(this.facing * 38); }
        return;
      case 'dash': {
        this.body.setVelocity(this.facing * 400, 0);
        if (Math.random() < 0.5) this.host.fx('petals', this.x - this.facing * 20, this.y - 40);
        const wall = this.facing < 0 ? this.body.left <= left + 8 : this.body.right >= right - 8;
        if (wall || !busy) {
          this.setAngle(0);
          this.host.shake(0.01, 200);
          if (++this.dashes < 2) this.vanish(); else this.go('land', 800);
          this.anim('idle');
        }
        return;
      }
      case 'kneel':
        this.body.setVelocity(0, this.y < floor - 3 ? 420 : 0);
        if (this.y >= floor - 8 && this.y !== floor) this.body.reset(this.x, floor);
        if (this.until - now < 900) this.setTint(Math.floor(now / 90) % 2 ? 0xffffff : 0xc090ff);
        if (!busy) this.getUp();
        return;
      case 'hover':
        break;
    }

    // ---- up in the air: drift about, then do something about you
    this.facing = p.x > this.x ? 1 : -1;
    const high = this.phase === 1 ? 74 : this.phase === 4 ? FLOOD_DEPTH + 6 : this.phase === 5 ? 60 : 120;
    const wantX = this.phase === 5 ? p.x - this.facing * 90 : Phaser.Math.Clamp(p.x - this.facing * 190, left + 60, right - 60);
    this.glide(wantX, floor - high + Math.sin(now / 420) * 9, this.phase === 5 ? 62 : 110);
    this.anim('move', true);
    if (busy) return;
    if (this.phase < 5 && this.attacks >= 3 && !this.stone) {
      this.slip();
      return;
    }
    this.attacks++;
    if (this.phase === 1) { if (this.attacks % 2) this.sweep(); else this.overhead(); }
    else if (this.phase === 2) { if (this.attacks % 3 === 2) this.ring(14); else this.fan(5, 2); }
    else if (this.phase === 3) { if (this.attacks % 3 === 2) this.fan(3, 3); else { this.dashes = 0; this.vanish(); } }
    else if (this.phase === 4) this.wall();
    else this.fan(3, 1);
  }

  /** Has the hero on this screen got to the stone? */
  private nearStone(): boolean {
    const p = this.local;
    return !!this.stone && p.alive && Math.hypot(this.stone.x - p.x, this.stone.y - (p.y - 20)) < 30;
  }

  private hover(): void {
    this.clearTint();
    this.go('hover', this.stone ? 2600 : this.phase === 5 ? 2900 : 1100);
  }

  private glide(x: number, y: number, speed: number): void {
    this.body.setVelocity(Phaser.Math.Clamp((x - this.x) * 3, -speed, speed), Phaser.Math.Clamp((y - this.y) * 3, -speed, speed));
  }

  private cast(ms: number): void {
    this.go('cast', ms);
    this.anim('cast');
    this.host.sfx('magic');
  }

  // ------------------------------------------------------------- 1: frost
  /** Icicles run from one side of the hall to the other. One gap; the shadows show it. */
  private sweep(): void {
    const { left, right } = this.host.arena;
    this.cast(1700);
    const step = 40;
    const n = Math.floor((right - left - 40) / step);
    const gap = Phaser.Math.Clamp(Math.round((this.host.player.x - left - 20) / step) + (Math.random() < 0.5 ? -3 : 3), 1, n - 1);
    const back = this.x > (left + right) / 2;
    for (let i = 0; i <= n; i++) {
      const k = back ? n - i : i;
      if (Math.abs(k - gap) > 1) this.later(300 + i * 85, () => this.host.spawnIcicleRain(left + 20 + k * step));
    }
  }

  private overhead(): void {
    this.aim = this.host.player.x;
    this.go('hang', 1250);
    this.anim('roar');
    this.host.sfx('roar');
    this.hint('drop', 'HE IS RIGHT ABOVE YOU! MOVE, THEN JUMP!');
  }

  // ------------------------------------------------------------- 2: stars
  private fan(n: number, times: number): void {
    this.cast(500 + times * 520);
    for (let t = 0; t < times; t++) this.later(420 + t * 520, () => {
      if (this.mode !== 'cast') return;
      const p = this.host.player;
      const at = Math.atan2(p.y - 20 - (this.y - 56), p.x - this.x);
      for (let i = 0; i < n; i++) { const a = at + (i - (n - 1) / 2) * 0.27; this.host.spawnBossBolt(this.x + this.facing * 20, this.y - 56, Math.cos(a) * 150, Math.sin(a) * 150, this.stage.tint); }
      this.host.sfx('volley');
    });
  }

  private ring(n: number): void {
    this.cast(1500);
    for (const [k, ms] of [500, 1000].entries()) this.later(ms, () => {
      if (this.mode !== 'cast') return;
      for (let i = 0; i < n; i++) { const a = ((i + k * 0.5) / n) * Math.PI * 2; this.host.spawnBossBolt(this.x, this.y - 50, Math.cos(a) * 125, Math.sin(a) * 125, this.stage.tint); }
      this.host.sfx('volley');
    });
  }

  // ------------------------------------------------------------- 3: spring
  private vanish(): void {
    this.go('vanish', 520);
    this.setVisible(false);
    this.host.sfx('magic');
    this.petals();
  }

  private petals(): void {
    for (let i = 0; i < 4; i++) this.host.fx('petals', this.x + Phaser.Math.Between(-20, 20), this.y - 20 * i);
  }

  private lineUp(): void {
    const { left, right, floor } = this.host.arena;
    const fromLeft = this.host.player.x > (left + right) / 2;
    this.body.reset(fromLeft ? left + 44 : right - 44, floor);
    this.facing = fromLeft ? 1 : -1;
    this.setVisible(true).setFlipX(!fromLeft);
    this.host.fx('petals', this.x, this.y - 40);
    this.anim('roar');
    this.go('line', 900);
    this.drawLine();
  }

  /** The line he is going to take, drawn on the floor for you. */
  private drawLine(): void {
    const { left, right, floor } = this.host.arena;
    const line = this.scene.add.rectangle((left + right) / 2, floor - 4, right - left, 5, 0xff5080, 0.55).setDepth(DEPTH.fx);
    this.scene.tweens.add({ targets: line, alpha: 0.15, yoyo: true, repeat: 3, duration: 95, onComplete: () => line.destroy() });
  }

  // ------------------------------------------------------------- 4: the tide
  private setLevel(to: number, ms: number): void {
    this.scene.tweens.killTweensOf(this.flood);
    if (to > this.flood.level) this.host.sfx('splash');
    this.scene.tweens.add({ targets: this.flood, level: to, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => this.host.floodArena(this.host.arena.floor - this.flood.level) });
  }

  /** A wall of cold fire comes across the water, with a hole in it about your size. */
  private wall(): void {
    const { left, right, floor } = this.host.arena;
    this.cast(2300);
    const fromLeft = this.host.player.x > (left + right) / 2;
    const x = fromLeft ? left + 12 : right - 12;
    const n = Math.ceil((FLOOD_DEPTH + 40) / 27);
    const gap = Phaser.Math.Between(1, n - 4);
    this.host.wallWarning(x, gap, n);
    this.later(820, () => {
      if (this.mode !== 'cast') return;
      for (let i = 0; i < n; i++) if (i < gap || i > gap + 2) this.host.spawnBossBolt(x, floor - 12 - i * 27, fromLeft ? 178 : -178, 0, this.stage.tint);
      this.host.sfx('volley');
    });
  }

  // ------------------------------------------------------------- a stone shakes loose
  private slip(): void {
    const { host } = this;
    const { left, right, floor } = host.arena;
    const mid = (left + right) / 2;
    // to the other side of the hall from you, low enough for anybody
    const x = host.player.x > mid ? left + 90 : right - 90;
    const y = floor - (this.phase === 4 ? 70 : 34);
    this.loosen(x, y);
    host.sfx('gem');
    this.anim('roar');
    this.go('roar', 900);
  }

  /** It drops out of him and comes to rest at x, y. */
  private loosen(x: number, y: number): void {
    const s = this.stage;
    const { scene, host } = this;
    this.stoneAt = { x, y };
    const glow = scene.add.image(0, 0, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setTint(s.tint).setScale(0.9);
    const gem = scene.add.sprite(0, 0, 'dawnspark').setTint(s.tint).setScale(1.5).play('dawnspark-spin');
    this.stone = scene.add.container(this.x, this.y - 60, [glow, gem]).setDepth(DEPTH.fx + 2);
    scene.tweens.add({ targets: this.stone, x, duration: 900, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: this.stone, y, duration: 900, ease: 'Bounce.easeOut' });
    scene.tweens.add({ targets: glow, scale: 1.3, yoyo: true, repeat: -1, duration: 420 });
    host.toast(`THE ${s.stone} STONE IS LOOSE! GRAB IT!`, true);
  }

  private dropStone(): void {
    if (!this.stone) return;
    this.scene.tweens.killTweensOf([this.stone, ...this.stone.list]);
    this.stone.destroy();
    this.stone = null;
    this.attacks = 0;
  }

  private take(): void {
    const s = this.stage;
    const { x, y } = this.stone!;
    this.dropStone();
    this.host.sfx('gem');
    this.host.fx(s.burst, x, y);
    this.host.addScore(500);
    // it goes for him by itself: it has been wanting to for years
    const bolt = this.scene.add.image(x, y, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setTint(s.tint).setDepth(DEPTH.fx + 2);
    this.setVisible(true);
    this.go('roar', 420);
    this.setAngle(0);
    this.scene.tweens.add({ targets: bolt, x: this.x, y: this.y - 50, duration: 280, ease: 'Quad.easeIn', onComplete: () => { bolt.destroy(); if (!this.dead) this.kneel(KNEEL_MS); } });
    if (this.phase === 4) this.setLevel(0, 1100);
  }

  private kneel(ms: number): void {
    this.go('kneel', ms);
    this.shielded = false;
    this.clearTint();
    this.anim('hurt');
    this.host.sfx('thud');
    this.host.shake(0.014, 420);
    this.host.fx(this.stage.burst, this.x, this.y - 50);
    this.hint('kneel', 'HE IS OPEN! HIT HIM WITH EVERYTHING!');
  }

  private getUp(): void {
    this.shielded = true;
    this.attacks = this.phase < 5 ? 1 : 0;
    this.clearTint();
    this.anim('roar');
    this.host.sfx('roar');
    this.go('roar', 900);
    if (this.phase === 4) this.setLevel(FLOOD_DEPTH, 1700);
    if (this.phase === 5) {
      this.nightAgain();
    }
  }

  private nightAgain(): void {
    this.host.setMorning(false);
    this.night?.douse();
    this.host.setNight(this.night);
    this.host.toast('HE BLEW THEM OUT AGAIN! ONE MORE TIME!', true);
  }

  // ------------------------------------------------------------- 5: the dark
  private nightFalls(): void {
    if (this.night) return;
    const { host } = this;
    this.night = new LongDark(host, () => !this.shown && this.dawn(), (i) => host.lightLamp(i));
    for (const s of host.throneLamps) this.night.add(s.x, s.y);
    this.later(600, () => host.setNight(this.night));
  }

  private sendShades(now: number): void {
    this.mine = this.mine.filter((s) => !s.dead && s.active);
    if (now < this.shadesAt || this.mine.length >= 2) return;
    this.shadesAt = now + 4200;
    const { left, right, floor } = this.host.arena;
    const s = new Shade(this.host, this.host.player.x > (left + right) / 2 ? left + 40 : right - 40, floor - 60);
    this.mine.push(s);
    this.host.addMinion(s);
  }

  private dawn(): void {
    const { host } = this;
    for (const s of this.mine) if (!s.dead && s.active) s.die();
    this.mine = [];
    host.sfx('gong');
    this.morningComes();
    this.kneel(DAWN_MS);
  }

  private morningComes(): void {
    const { host } = this;
    host.setNight(null);
    host.setMorning(true);
    host.fillTeam();
    this.scene.time.delayedCall(700, () => !this.dead && host.toast('IT IS MORNING! EVERYBODY IN!', true));
  }

  // ------------------------------------------------------------- the end of it
  /** He is not smashed to bits like the others. The crown comes off, and there is a man under it. */
  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.enable = false;
    this.aura.destroy();
    this.dropStone();
    this.host.setNight(null);
    this.clearTint();
    this.anim('bare');
    this.host.setMorning(true);
    this.host.sfx('bossDown');
    this.host.shake(0.012, 700);
    this.host.onEnemyKilled(this);
    const crown = this.scene.add.image(this.x + this.facing * 6, this.y - 84, 'crown').setDepth(DEPTH.enemies + 2);
    this.scene.tweens.add({ targets: crown, y: this.host.arena.floor - 6, duration: 1100, ease: 'Bounce.easeOut' });
    this.scene.tweens.add({ targets: crown, x: crown.x + this.facing * 70, angle: 400 * this.facing, duration: 1500, ease: 'Quad.easeOut', onComplete: () => this.host.sfx('thud') });
  }

  destroy(fromScene?: boolean): void {
    this.aura?.destroy();
    super.destroy(fromScene);
  }
}
