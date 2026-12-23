/**
 * The River of Lanterns. The King drained the light out of it years ago.
 * Sofia sets a krathong on the black water, asks nicely, and the Phaya Naga
 * comes up to see who still remembers how. Then all six ride him down the
 * river: Sofia at the front with her magic, everybody else holding on.
 *
 * Light the lanterns (hit them, or fly through them) and the far bank wakes
 * up, window by window. What comes down the river is in river.ts; what it
 * does is in enemies/hollow.ts. The camera stands still and the scenery goes
 * past, so the river can be as long as it likes.
 */
import Phaser from 'phaser';
import { DEPTH, TILE, VIEW_H, VIEW_W } from '../config';
import type { HeroId } from '../characters/definitions';
import type { Enemy } from '../enemies/Enemy';
import { DarkLantern, Dread, RiverHand, RiverShade, RiverThing } from '../enemies/hollow';
import type { EnemyHost } from '../enemies/Enemy';
import type { Controls } from './controls';
import { DREAD_AT, DREAD_HP, LANTERNS, strung, WAVES } from './river';
import { thaiPop, thaiWords } from '../ui/thaiPop';
import { text } from '../ui/text';
import type { ThaiPhrase } from '../art/thai';

export interface RideHost extends EnemyHost {
  controls: Controls;
  drift: number;
  bg: Record<string, Phaser.GameObjects.TileSprite | Phaser.GameObjects.Image>;
  addMinion(e: Enemy): void;
  removeMinion(e: Enemy): void;
  toast(msg: string, now?: boolean): void;
  say(who: HeroId, line: string): void;
  spawnBolt(x: number, y: number, dir: number, damage: number, range: number): void;
  spawnEnemyShot(x: number, y: number, vx: number, vy: number, texture: string, lob?: boolean): void;
  strikeFrom(e: Enemy, damage: number, tag: string): void;
  playAs(id: HeroId): void;
  heal(n: number): void;
  shake(intensity: number, ms: number): void;
  followHero(): void;
  addScore(n: number): void;
}

type State = 'wait' | 'call' | 'ride' | 'dread' | 'glide' | 'done';

const LINKS = 16;
const GAP = 14;
/** who sits where, counting back along him; Sofia has the front */
const SEATS: [HeroId, number][] = [['mimi', 4], ['brooklyn', 6], ['michael', 8], ['alisha', 10], ['floyd', 12]];
const SPECIAL_MS = 6000;

/** What everybody says on the way down, and when (seconds). */
const TALK: [number, HeroId, string][] = [
  [3.2, 'floyd', "THAT is a naga? Yoh. Keep THAT one off my braai, bru."],
  [10.5, 'brooklyn', "Hold on. So what have I been putting in my CURRY?"],
  [16, 'sofia', 'That is a chilli, Brooklyn. This is a Naga. He can hear you.'],
  [24, 'mimi', 'Most aura I have EVER seen on one animal. No cap.'],
  [32, 'michael', 'Every light is somebody wish, dread. Send them home.'],
  [42, 'alisha', 'Look at all the lights, hey. Floyd, my love, are you crying?'],
  [49, 'floyd', 'It is the smoke, bru. There is a lot of smoke.'],
];

export class NagaRide {
  state: State = 'wait';
  lit = 0;
  private host: RideHost;
  private scene: Phaser.Scene;
  private readonly pier: { x: number; y: number };
  private readonly bank: { x: number; y: number };
  private readonly mid: number;
  /** the surface of the water, and the top of the screen while riding */
  private readonly surf: number;
  private readonly top: number;
  /** each try gets a number, so nothing left over from the last one goes off in this one */
  private run = 0;
  private t = 0;
  private wave = 0;
  private talk = 0;
  private hero: HeroId = 'sofia';
  private pos = { x: 0, y: 0 };
  private vel = { x: 0, y: 0 };
  private trail: number[] = [];
  private head: Phaser.GameObjects.Image | null = null;
  private links: Phaser.GameObjects.Image[] = [];
  private riders: { id: HeroId; at: number; s: Phaser.GameObjects.Sprite }[] = [];
  private things: RiverThing[] = [];
  private boss: Dread | null = null;
  private bar: Phaser.GameObjects.Rectangle | null = null;
  private count: Phaser.GameObjects.BitmapText | null = null;
  private shotAt = 0;
  private openUntil = 0;
  private hurtAt = 0;
  private lastHealth = 0;
  /** how awake the far bank is, 0-1, easing towards what has been lit */
  private glow = 0;
  private overlays: { key: 'far' | 'castle'; img: Phaser.GameObjects.TileSprite }[];
  private sky: Phaser.GameObjects.Particles.ParticleEmitter;
  private back: Phaser.GameObjects.Rectangle;
  private front: Phaser.GameObjects.Rectangle;
  private deep: Phaser.GameObjects.Rectangle;
  private ripples: Phaser.GameObjects.Graphics;

  constructor(host: RideHost, x: number, y: number, dx: number) {
    this.host = host;
    const s = (this.scene = host.gameScene);
    this.pier = { x, y };
    this.bank = { x: x + dx * TILE, y };
    this.mid = x + (dx * TILE) / 2;
    this.surf = y + 2 * TILE;
    this.top = this.surf - 268;
    const x0 = this.pier.x + 2 * TILE + 8;
    const w = this.bank.x - x0 - 2 * TILE - 8;
    this.back = s.add.rectangle(x0, this.surf, w, 200, 0x0c1036).setOrigin(0).setDepth(DEPTH.decorBack - 4);
    this.front = s.add.rectangle(x0, this.surf, w, 200, 0x0c1036, 0.62).setOrigin(0).setDepth(DEPTH.player + 4);
    this.deep = s.add.rectangle(x0, this.surf + 46, w, 200, 0x080a26).setOrigin(0).setDepth(DEPTH.player + 4);
    this.ripples = s.add.graphics().setDepth(DEPTH.player + 5);
    this.overlays = (['far', 'castle'] as const).map((key) => {
      const o = host.bg[key] as Phaser.GameObjects.TileSprite;
      const img = s.add.tileSprite(0, 0, VIEW_W, o.height, key === 'far' ? 'bg-temples-lit' : 'bg-lotus-lit').setOrigin(0).setScrollFactor(0).setDepth(o.depth + 0.5).setAlpha(0);
      return { key, img };
    });
    // Yi Peng: everything we light goes up there, and stays
    this.sky = s.add.particles(0, 0, 'khom', {
      frame: [1, 2], x: { min: -20, max: VIEW_W + 60 }, y: { min: 190, max: 270 }, lifespan: 19000, speedY: { min: -19, max: -8 }, speedX: { min: -9, max: -2 },
      scale: { min: 0.16, max: 0.5 }, alpha: { values: [0, 1, 1, 0.8, 0] }, frequency: 900, emitting: false,
    }).setScrollFactor(0).setDepth(DEPTH.far + 0.8);
  }

  get riding(): boolean {
    return this.state !== 'wait' && this.state !== 'done';
  }

  private later(ms: number, fn: () => void): void {
    const run = this.run;
    this.scene.time.delayedCall(ms, () => run === this.run && fn());
  }

  private pop(phrase: ThaiPhrase, holdMs?: number): void {
    const p = this.host.player;
    // flying high, it goes beside her instead: the top of the screen belongs to the speech boxes
    const low = this.top + 168;
    const high = p.y - 74 < low;
    thaiPop(this.scene, p.x + (high ? 190 : 10), high ? low : p.y - 74, phrase, holdMs);
  }

  // ------------------------------------------------------------------ asking nicely
  private call(): void {
    const { host, scene } = this;
    const p = host.player;
    this.state = 'call';
    this.run++;
    this.t = this.wave = this.talk = this.lit = 0;
    this.boss = null;
    this.hero = p.def.id;
    host.playAs('sofia');
    p.riding = true;
    p.setFlipX(false);
    p.facing = 1;
    p.body.setAllowGravity(false);
    p.body.reset(this.pier.x + 8, this.pier.y);
    p.play('sofia-idle');
    p.invulnUntil = Infinity;
    const cam = scene.cameras.main;
    cam.stopFollow();
    cam.pan(this.pier.x + 170, this.top + VIEW_H / 2, 900, 'Sine.easeInOut');
    // her little boat, and a candle in it
    const boat = scene.add.sprite(p.x + 24, this.surf - 2, 'krathong').setOrigin(0.5, 1).setDepth(DEPTH.player + 3).play('krathong-burn').setAlpha(0);
    const light = scene.add.image(boat.x, boat.y - 16, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.player + 2).setScale(0.5).setAlpha(0);
    scene.tweens.add({ targets: [boat, light], alpha: 1, delay: 500, duration: 400 });
    scene.tweens.add({ targets: [boat, light], x: '+=130', delay: 900, duration: 2600, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: light, scale: 1.3, delay: 900, duration: 2600 });
    this.later(300, () => host.sfx('lantern'));
    this.later(700, () => host.say('sofia', 'You carry your troubles out on the water, and the river takes them. Watch.'));
    this.later(3300, () => {
      host.sfx('gong');
      host.shake(0.006, 1500);
      for (let i = 0; i < 9; i++) this.later(i * 130, () => host.fx('splash', boat.x + Phaser.Math.Between(-60, 90), this.surf));
    });
    this.later(4300, () => {
      scene.tweens.add({ targets: [boat, light], alpha: 0, duration: 300, onComplete: () => { boat.destroy(); light.destroy(); } });
      host.sfx('naga');
      host.shake(0.012, 700);
      this.build(this.pier.x + 262, this.surf + 90);
      scene.tweens.add({ targets: this.pos, y: this.surf - 26, duration: 1300, ease: 'Back.easeOut' });
      this.openUntil = scene.time.now + 1700;
      const title = thaiWords(scene, 'naga', 1).setPosition(this.pier.x + 170, this.top + 158).setDepth(DEPTH.fx + 9).setAlpha(0);
      scene.tweens.add({ targets: title, alpha: 1, duration: 250, hold: 1900, yoyo: true, onComplete: () => title.destroy() });
    });
    this.later(6600, () => this.mount());
  }

  private build(x: number, y: number): void {
    const s = this.scene;
    this.pos = { x, y };
    this.vel = { x: 0, y: 0 };
    this.trail = Array<number>(LINKS * 4 + 4).fill(y + 40);
    for (let i = LINKS - 1; i >= 0; i--) {
      const frame = i === LINKS - 1 ? 4 : i > 11 ? 3 : i > 8 ? 2 : i % 2;
      this.links[i] = s.add.image(x, y, 'naga-body', frame).setOrigin(0.5, 27 / 44).setDepth(DEPTH.player - 2 + (LINKS - i) * 0.01);
    }
    this.head = s.add.image(x, y, 'naga-head', 0).setOrigin(14 / 84, 68 / 78).setDepth(DEPTH.player - 1);
  }

  private hop(o: Phaser.GameObjects.Sprite, done?: () => void): void {
    o.setData('up', 0);
    this.scene.tweens.addCounter({ from: 0, to: 1, duration: 420, onUpdate: (tw) => o.active && o.setData('up', tw.getValue()), onComplete: () => o.active && done?.() });
  }

  private mount(): void {
    const { host, scene } = this;
    const p = host.player;
    this.pop('pai');
    host.sfx('jump');
    // up on his back, one after another
    this.riders = SEATS.map(([id, at], i) => {
      const s = scene.add.sprite(this.pier.x, this.pier.y, `hero-${id}`).setOrigin(0.5, 1).setDepth(DEPTH.player - 0.5).setVisible(false);
      s.setData('up', 0);
      this.later(250 + i * 130, () => {
        s.setVisible(true).play(`${id}-jump`);
        host.sfx('jump');
        this.hop(s, () => s.play({ key: `${id}-idle`, startFrame: i % 3 }));
      });
      return { id, at, s };
    });
    this.hop(p);
    this.later(1300, () => {
      this.state = 'ride';
      this.t = 0;
      p.invulnUntil = scene.time.now + 1200;
      this.lastHealth = p.health;
      scene.cameras.main.pan(this.mid, this.top + VIEW_H / 2, 1500, 'Sine.easeInOut');
      host.toast('HOLD JUMP TO CLIMB. HOLD ATTACK TO FIRE!', true);
      this.later(3400, () => this.state === 'ride' && host.toast('LIGHT THE LANTERNS! WAKE UP THE RIVER!', true));
      this.count = text(scene, VIEW_W / 2, 18, '', { align: 'center', font: 'gold', depth: DEPTH.hud }).setScrollFactor(0);
    });
  }

  // ------------------------------------------------------------------ down the river
  update(now: number, dtMs: number, here: boolean): void {
    this.water(now, dtMs, here);
    const p = this.host.player;
    if (this.state === 'wait') {
      if (p.alive && p.x > this.pier.x && p.x < this.pier.x + 90 && p.y < this.surf + 60) this.call();
      return;
    }
    if (this.state === 'done') return;
    const dt = dtMs / 1000;
    this.t += dt;
    if (this.state === 'ride' || this.state === 'dread') this.fly(now, dt);
    if (this.state === 'ride') this.script();
    if (this.state !== 'call') this.host.drift += dt * (this.state === 'glide' ? 60 : 190);
    this.pose(now, dt);
    this.count?.setText(`LANTERNS ${this.lit}/${LANTERNS}`);
    if (this.boss && this.bar) this.bar.setPosition(this.boss.x - 30, this.boss.y - 112).setSize(60 * Math.max(0, this.boss.hp / DREAD_HP), 4);
  }

  private fly(now: number, dt: number): void {
    const c = this.host.controls;
    const p = this.host.player;
    if (!p.alive) {
      // she is down, and he goes back under
      this.pos.y += 90 * dt;
      return;
    }
    const ax = c.axis();
    const up = c.held('jump') || c.held('up');
    const wantY = up ? -178 : c.held('down') ? 230 : 122;
    this.vel.x += (ax * 165 - this.vel.x) * Math.min(1, dt * 7);
    this.vel.y += (wantY - this.vel.y) * Math.min(1, dt * 6);
    this.pos.x = Math.min(this.mid + 180, this.pos.x + this.vel.x * dt);
    if (this.pos.x < this.mid - 96) this.pos.x = Math.min(this.mid - 96, this.pos.x + 200 * dt);
    const rest = this.surf - 14;
    const y = this.pos.y + this.vel.y * dt;
    if (y > rest && this.pos.y <= rest - 2) { this.host.fx('splash', this.pos.x, this.surf); this.host.sfx('splash'); }
    this.pos.y = Phaser.Math.Clamp(y, this.top + 142, rest);
    if (this.pos.y === rest || this.pos.y === this.top + 142) this.vel.y = 0;

    if (c.held('attack') && now > this.shotAt) {
      this.shotAt = now + 230;
      this.host.spawnBolt(p.x + 18, p.y - 26, 1, 1, 300);
      this.host.sfx('magic');
      p.play('sofia-attack', true);
      this.later(200, () => p.alive && this.riding && p.play('sofia-idle', true));
    }
    if (c.pressed('special') && now >= p.specialReadyAt) this.fireballs(now);

    // flying through a lantern lights it as well
    for (const l of this.things) if (l instanceof DarkLantern && !l.dead && (Math.hypot(l.x - p.x, l.y - 16 - (p.y - 22)) < 30 || Math.hypot(l.x - this.pos.x - 40, l.y - 16 - (this.pos.y - 34)) < 38)) l.die();
    this.things = this.things.filter((e) => !e.dead);

    if (p.health < this.lastHealth) {
      this.openUntil = now + 500;
      if (now > this.hurtAt) {
        this.hurtAt = now + 7000;
        this.pop(p.health <= 2 ? 'susu' : 'baa');
      }
    }
    this.lastHealth = p.health;
  }

  /** The Naga fireballs: real ones rise out of the Mekong every October, and nobody has ever quite explained them. */
  private fireballs(now: number): void {
    const { host, scene } = this;
    host.player.specialReadyAt = now + SPECIAL_MS;
    this.openUntil = now + 900;
    host.sfx('naga');
    host.shake(0.008, 500);
    const view = scene.cameras.main.worldView;
    const marks: { x: number; y: number; e: RiverThing | null }[] = this.things.filter((e) => !e.dead && e.x < view.right && e.x > view.x).map((e) => ({ x: e.x, y: e.y - 20, e }));
    while (marks.length < 8) marks.push({ x: view.x + 60 + Math.random() * (VIEW_W - 100), y: view.y + 30 + Math.random() * 60, e: null });
    marks.forEach((m, i) => {
      const ball = scene.add.image(m.x, this.surf + 10, 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx + 1).setScale(0.7).setTint(0xff6a50);
      const core = scene.add.image(m.x, this.surf + 10, 'dot-white').setDepth(DEPTH.fx + 1).setScale(3).setTint(0xffd0b0);
      scene.tweens.add({
        targets: [ball, core], y: m.y, delay: i * 45, duration: 420, ease: 'Quad.easeOut', onStart: () => host.fx('splash', m.x, this.surf),
        onComplete: () => {
          if (m.e && !m.e.dead && m.e.active) host.strikeFrom(m.e, 4, `naga${now}`);
          host.fx('petals', ball.x, ball.y);
          ball.destroy();
          core.destroy();
        },
      });
    });
  }

  private script(): void {
    const line = TALK[this.talk];
    if (line && this.t > line[0]) {
      this.talk++;
      this.host.say(line[1], line[2]);
    }
    while (WAVES[this.wave] && this.t > WAVES[this.wave].at) this.send(this.wave++);
    if (this.t > DREAD_AT) this.dread();
  }

  private put(e: RiverThing): void {
    this.host.addMinion(e);
    this.things.push(e);
  }

  /** y from a share of the sky: 0 at the top, 1 at the water. Feet, not middle. */
  private at(y: number): number {
    return this.top + 92 + y * 148;
  }

  private shoot = (x: number, y: number, vx: number, vy: number): void => this.host.spawnEnemyShot(x, y, vx, vy, 'soulfire');

  private send(i: number): void {
    const w = WAVES[i];
    const x = this.mid + VIEW_W / 2 + 30;
    for (let k = 0; k < w.n; k++) {
      if (w.kind === 'lanterns') {
        const o = strung(w, k);
        const l = new DarkLantern(this.host, x + o.x, this.at(o.y));
        l.onLit = () => this.lantern();
        this.put(l);
      } else if (w.kind === 'hands') this.put(new RiverHand(this.host, x - 120 + k * 118, this.surf, 96 + (k % 2) * 34));
      else this.put(new RiverShade(this.host, x + k * (w.kind === 'shades' ? 42 : 66), this.at(w.y) + (w.kind === 'casters' ? k * 50 : 0), w.kind === 'shades' ? 'flock' : w.kind === 'divers' ? 'diver' : 'caster', this.shoot));
    }
  }

  private lantern(): void {
    this.lit++;
    this.host.addScore(100);
    if (this.lit % 7 === 0) this.host.heal(1);
    if (this.lit === 4 || this.lit === 18) this.pop('geng');
    if (this.lit === LANTERNS) {
      this.host.addScore(2000);
      this.host.toast('EVERY SINGLE LANTERN! +2000', true);
    }
  }

  private dread(): void {
    const { host, scene } = this;
    this.state = 'dread';
    host.sfx('roar');
    host.shake(0.012, 900);
    host.toast('THE DREAD! IT ATE ALL THE OTHER LIGHTS!', true);
    this.later(1200, () => this.pop('jai'));
    const d = new Dread(host, this.mid + VIEW_W / 2 + 80, { x: this.mid, y: this.at(0.5) + 20 }, DREAD_HP, this.shoot);
    this.boss = d;
    this.bar = scene.add.rectangle(0, 0, 60, 4, 0xb06aff).setOrigin(0, 0.5).setDepth(DEPTH.fx + 2);
    d.onBeaten = () => {
      // everything it ever ate comes back out
      const { x, y } = d;
      this.bar?.destroy();
      this.bar = null;
      scene.cameras.main.flash(500, 255, 230, 160);
      host.sfx('gong');
      for (const e of this.things) if (!(e instanceof DarkLantern) && e !== d && !e.dead) e.die();
      const out = scene.add.particles(x, y - 60, 'khom', { frame: [1, 2], angle: { min: 200, max: 340 }, speed: { min: 60, max: 230 }, gravityY: -70, lifespan: 4200, scale: { start: 0.9, end: 0.35 }, alpha: { values: [1, 1, 0] }, emitting: false }).setDepth(DEPTH.fx);
      out.explode(46);
      this.later(4400, () => out.destroy());
      this.glide();
    };
    this.put(d);
  }

  // ------------------------------------------------------------------ the far bank
  private glide(): void {
    const { host, scene } = this;
    const p = host.player;
    this.state = 'glide';
    p.invulnUntil = Infinity;
    const cam = scene.cameras.main;
    scene.tweens.add({ targets: this.pos, y: this.surf - 26, duration: 1400, ease: 'Sine.easeInOut' });
    this.later(900, () => host.say('sofia', 'There. Somebody only had to remember how to turn it on.'));
    this.later(1600, () => {
      cam.pan(this.bank.x - 60, this.top + VIEW_H / 2, 2600, 'Sine.easeInOut');
      scene.tweens.add({ targets: this.pos, x: this.bank.x - 78, duration: 2600, ease: 'Sine.easeInOut', onComplete: () => this.land() });
    });
  }

  private land(): void {
    const { host, scene } = this;
    const p = host.player;
    this.state = 'done';
    this.run++;
    p.riding = false;
    p.body.setAllowGravity(true);
    p.body.reset(this.bank.x + 6, this.bank.y - 4);
    p.invulnUntil = scene.time.now + 1500;
    this.count?.destroy();
    this.count = null;
    for (const r of this.riders) { host.fx('dust', r.s.x, r.s.y); r.s.destroy(); }
    this.riders = [];
    thaiPop(scene, p.x, p.y - 66, 'kob', 1900);
    host.followHero();
    const run = this.run;
    scene.time.delayedCall(2300, () => run === this.run && p.alive && this.hero !== 'sofia' && host.playAs(this.hero));
    // he bows. You bow back.
    host.sfx('naga');
    const parts = [this.head!, ...this.links];
    this.head = null;
    this.links = [];
    scene.tweens.add({ targets: parts[0], angle: 24, duration: 700, yoyo: true, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: parts, y: '+=170', delay: 1500, duration: 2200, ease: 'Sine.easeIn', onComplete: () => parts.forEach((o) => o.destroy()) });
  }

  /** Down: put it all back for the next try. */
  reset(): void {
    if (!this.riding) return;
    this.run++;
    this.state = 'wait';
    this.lit = 0;
    for (const e of this.things) if (e.active) { this.host.removeMinion(e); e.destroy(); }
    this.things = [];
    this.boss = null;
    this.bar?.destroy();
    this.bar = null;
    this.count?.destroy();
    this.count = null;
    this.head?.destroy();
    this.head = null;
    for (const l of this.links) l.destroy();
    this.links = [];
    for (const r of this.riders) r.s.destroy();
    this.riders = [];
    const p = this.host.player;
    p.riding = false;
    this.host.playAs(this.hero);
  }

  // ------------------------------------------------------------------ how it looks
  /** The body follows where the head has been, with a wave of its own running down it. */
  private pose(now: number, dt: number): void {
    if (!this.head) return;
    const steps = Math.max(1, Math.round(dt * 60));
    for (let i = 0; i < steps; i++) { this.trail.unshift(this.pos.y); this.trail.pop(); }
    const t = now / 1000;
    const calm = this.state === 'call' ? 0.4 : 1;
    this.links.forEach((l, i) => {
      const y = this.trail[Math.min(this.trail.length - 1, i * 4)] + Math.sin(t * 5 - i * 0.62) * (2 + i * 0.42) * calm;
      l.setPosition(Math.round(this.pos.x - 6 - i * GAP), Math.round(y));
    });
    this.links.forEach((l, i) => {
      const next = this.links[Math.max(0, i - 1)];
      l.setRotation(i ? Math.atan2(next.y - l.y, next.x - l.x) * 0.8 : 0);
    });
    this.head.setPosition(this.links[0].x + 2, this.links[0].y + 2).setFrame(now < this.openUntil ? 1 : 0).setAngle(Phaser.Math.Clamp(this.vel.y * 0.05, -9, 9));
    const seat = (at: number, up: number) => {
      const l = this.links[at];
      const x = this.pier.x + (l.x - this.pier.x) * up;
      return { x: Math.round(x), y: Math.round(this.pier.y + (l.y - 8 - this.pier.y) * up - Math.sin(up * Math.PI) * 46) };
    };
    for (const r of this.riders) { const s = seat(r.at, r.s.getData('up') as number); r.s.setPosition(s.x, s.y); }
    const p = this.host.player;
    if (p.invulnUntil === Infinity) p.setAlpha(1);
    if (p.alive && this.riders.length) {
      const s = seat(2, (p.getData('up') as number | undefined) ?? 0);
      p.body.reset(s.x, s.y);
    }
  }

  private water(now: number, dt: number, here: boolean): void {
    for (const o of this.overlays) o.img.setVisible(here && this.glow > 0.01);
    if (!here) {
      if (this.sky.emitting) this.sky.stop();
      this.ripples.clear();
      return;
    }
    const want = this.state === 'done' || this.state === 'glide' ? 1 : (this.lit / LANTERNS) * 0.8;
    this.glow += (want - this.glow) * Math.min(1, dt / 900);
    for (const o of this.overlays) {
      const from = this.host.bg[o.key] as Phaser.GameObjects.TileSprite;
      o.img.setPosition(from.x, from.y).setAlpha(this.glow);
      o.img.tilePositionX = from.tilePositionX;
    }
    if (this.glow > 0.05 && !this.sky.emitting) this.sky.start();
    this.sky.frequency = 1500 - this.glow * 1330;
    const mixed = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0x0c1036), Phaser.Display.Color.ValueToColor(0x5a2c58), 100, this.glow * 100);
    const c = Phaser.Display.Color.GetColor(mixed.r, mixed.g, mixed.b);
    this.back.setFillStyle(c);
    this.front.setFillStyle(c, 0.62);
    this.deep.setFillStyle(c, 0.9);
    // the moon on the water, and then everybody's windows
    const g = this.ripples.clear();
    const view = this.scene.cameras.main.worldView;
    const x0 = Math.max(this.back.x, view.x);
    const x1 = Math.min(this.back.x + this.back.width, view.right);
    if (x1 <= x0) return;
    g.fillStyle(0xc8d0ff, 0.8).fillRect(x0, this.surf, x1 - x0, 1);
    for (let i = 0; i < 22; i++) {
      const wide = 5 + i * 1.7;
      const x = view.x + 470 + Math.sin(i * 2.4 + now / 700) * wide * 0.5;
      if (x - wide < x0 || x + wide > x1) continue;
      g.fillStyle(0xfff6d8, (0.75 - i * 0.026) * (0.65 + 0.35 * Math.sin(now / 230 + i * 1.9))).fillRect(Math.round(x - wide / 2), Math.round(this.surf + 3 + i * 3.6), Math.round(wide), 1);
    }
    for (let i = 0; i < 46; i++) {
      const depth = (i * 37) % 86;
      const slide = (i * 97 - this.host.drift * (0.7 + depth / 90) - now * 0.006) % (VIEW_W + 60);
      const x = view.x + ((slide + VIEW_W + 60) % (VIEW_W + 60)) - 30;
      const a = (0.2 + this.glow * 0.5) * (0.6 + 0.4 * Math.sin(now / 260 + i));
      const len = 8 + (i % 5) * 5 + depth / 8;
      if (x < x0 || x + len > x1) continue;
      g.fillStyle(this.glow > (i % 10) / 10 ? 0xffb850 : 0x5a68b0, a).fillRect(Math.round(x), Math.round(this.surf + 5 + depth), len, 1);
    }
  }
}
