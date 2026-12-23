/**
 * A short story film: letterboxed, acted by the heroes' own sprites, with
 * portraits and typed-out speech. The words live in story/story.ts. Any
 * button finishes the line, then moves on; BACK or SKIP leaves the film.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, type HeroId } from '../characters/definitions';
import { Controls } from '../systems/controls';
import { addSkip } from '../ui/skip';
import { levelDef } from '../levels';
import { storyFor, DAWN_STONES, type Line, type Shot } from '../story/story';
import { text, wrap } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { thaiWords } from '../ui/thaiPop';
import { MAP_NODES } from '../art/movie';
import { LEVELS } from '../levels';

export type FilmPart = 'intro' | 'outro';

export interface FilmData {
  level: number;
  part: FilmPart;
  /** where to go when it ends */
  next: { scene: string; data?: object };
}

/** Go to `next` by way of the film. It plays every time: SKIP is there for anybody who has seen it enough. */
export function withFilm(scene: Phaser.Scene, film: FilmData): void {
  scene.scene.start('story', film);
}

const CAST: HeroId[] = ['floyd', 'alisha', 'mimi', 'brooklyn', 'sofia', 'michael'];
const FEET = 246;
const BAR = 34;
const BOX_Y = 304;

export class StoryScene extends Phaser.Scene {
  private film!: FilmData;
  private controls!: Controls;
  private lines: Line[] = [];
  private at = -1;
  private shot: Shot | null = null;
  private stage!: Phaser.GameObjects.Container;
  private cast = new Map<HeroId, Phaser.GameObjects.Sprite>();
  private scrolling: { layer: Phaser.GameObjects.TileSprite; speed: number }[] = [];
  private portrait!: Phaser.GameObjects.Image;
  private bossFace!: Phaser.GameObjects.Sprite;
  private nameText!: Phaser.GameObjects.BitmapText;
  private speech!: Phaser.GameObjects.BitmapText;
  private more!: Phaser.GameObjects.BitmapText;
  private full = '';
  private shown = 0;
  private leaving = false;
  private thai: Phaser.GameObjects.Container | null = null;
  private wipe!: Phaser.GameObjects.Rectangle;
  /** where each shot's speaker stands out from the rest */
  private spot!: Phaser.GameObjects.Image;

  constructor() {
    super('story');
  }

  init(data: FilmData): void {
    this.film = data;
    this.lines = storyFor(data.level)[data.part];
    this.at = -1;
    this.shot = null;
    this.cast = new Map();
    this.scrolling = [];
    this.full = '';
    this.shown = 0;
    this.leaving = false;
    this.thai = null;
  }

  create(): void {
    const th = levelDef(this.film.level).theme;
    this.add.image(0, 0, th.sky).setOrigin(0);
    const layer = (key: string, y: number, h: number, speed: number) => {
      const t = this.add.tileSprite(0, y, VIEW_W, h, key).setOrigin(0);
      this.scrolling.push({ layer: t, speed });
      return t;
    };
    layer(th.far, 30, 200, 0.15);
    layer(th.castle, 40, 220, 0.4).setTint(th.castleTint);
    layer(th.near, FEET - 108, 130, 1);
    // the path the heroes walk on
    this.add.rectangle(0, FEET - 1, VIEW_W, VIEW_H, 0x0b0d1e, 1).setOrigin(0);
    this.add.rectangle(0, FEET - 1, VIEW_W, 2, 0xf4c542, 0.5).setOrigin(0);
    this.stage = this.add.container(0, 0);
    this.spot = this.add.image(0, 0, 'glow-torch');

    this.wipe = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05030a).setOrigin(0).setVisible(false);
    this.add.rectangle(0, 0, VIEW_W, BAR, 0x000000).setOrigin(0);
    this.add.image(VIEW_W / 2, BOX_Y, addPanel(this, 560, 92, 0x141633));
    this.portrait = this.add.image(88, BOX_Y, 'portrait-brooklyn').setScale(0.8);
    this.bossFace = this.add.sprite(88, BOX_Y + 38, th.boss.texture).setOrigin(0.5, 1).setScale(0.8);
    this.nameText = text(this, 140, BOX_Y - 32, '', { font: 'gold' });
    this.speech = text(this, 140, BOX_Y - 16, '', { scale: 1.5 });
    this.more = text(this, 584, BOX_Y + 28, '>', { font: 'gold', align: 'right' });
    this.tweens.add({ targets: this.more, x: 588, yoyo: true, repeat: -1, duration: 300 });
    addSkip(this, () => this.leave());
    this.input.on('pointerup', () => this.advance());

    this.controls = new Controls(this);
    this.cameras.main.fadeIn(500);
    audio.playMusic(this.film.part === 'intro' ? th.music.outside : 'title');
    this.advance();
  }

  private advance(): void {
    if (this.leaving) return;
    // first press finishes the line, the next one moves on
    if (this.shown < this.full.length) {
      this.shown = this.full.length;
      this.speech.setText(this.full);
      return;
    }
    const line = this.lines[++this.at];
    if (!line) {
      this.leave();
      return;
    }
    if (line.shot !== this.shot) this.setStage(line.shot);
    this.speak(line);
  }

  private speak(line: Line): void {
    const th = levelDef(this.film.level).theme;
    const hero = line.who in HEROES ? (line.who as HeroId) : null;
    this.portrait.setVisible(!!hero);
    if (hero) this.portrait.setTexture(`portrait-${hero}`);
    const guest = line.who.startsWith('guest') ? LEVELS[Number(line.who.slice(5)) - 1].theme.boss : null;
    this.bossFace.setVisible(line.who === 'boss' || line.who === 'king' || !!guest);
    if (guest) this.bossFace.setTexture(guest.texture).play(`${guest.texture}-idle`);
    if (line.who === 'boss') this.bossFace.setTexture(th.boss.texture).play(`${th.boss.texture}-idle`);
    // (once the crown is off, it stays off)
    if (line.who === 'king') this.bossFace.setTexture('king').play(this.film.level === LEVELS.length && this.film.part === 'outro' ? 'king-man' : 'king-idle');
    this.bossFace.setScale(line.who === 'king' ? 0.56 : 0.8);
    const narrator = line.who === 'story';
    const name = hero ? HEROES[hero].name : line.who === 'boss' ? th.boss.title.split(',')[0] : line.who === 'king' ? 'The Hollow King' : guest ? guest.title.split(',')[0] : '';
    this.thai?.destroy();
    this.thai = null;
    if (line.thai) {
      // what she actually says, big, with how to say it and what it means
      const c = (this.thai = thaiWords(this, line.thai, 1.5).setPosition(VIEW_W / 2, 124).setScale(0.4));
      this.tweens.add({ targets: c, scale: 1, duration: 240, ease: 'Back.easeOut' });
      audio.sfx('lantern');
    }
    this.nameText.setText(name.toUpperCase());
    this.speech.setFont(narrator ? 'font-ice' : 'font').setX(narrator ? 60 : 140);
    this.full = wrap(line.text.toUpperCase(), narrator ? 56 : 48);
    this.shown = 0;
    this.speech.setText('');
    // whoever is speaking stands in the light, and does something about it
    const s = hero && this.cast.get(hero);
    const marching = line.shot === 'march';
    this.cast.forEach((o) => (!s || o === s ? o.clearTint() : o.setTint(0x9a92b8)));
    if (s && this.spot.active) this.spot.setVisible(true).setPosition(s.x, FEET - 34);
    else if (this.spot.active) this.spot.setVisible(false);
    if (s && line.act) {
      s.play(`${hero}-${line.act}`);
      const back = () => s.active && s.play(`${hero}-${marching ? 'run' : 'idle'}`);
      if (line.act === 'cheer') this.time.delayedCall(1400, back);
      else s.once('animationcomplete', back);
    }
    if (s) this.tweens.add({ targets: s, y: FEET - (line.act === 'jump' ? 34 : 9), yoyo: true, duration: line.act === 'jump' ? 190 : 110, repeat: 1, ease: 'Quad.easeOut' });
    if (line.who === 'boss' && line.shot === 'boss') {
      audio.sfx('roar');
      this.cameras.main.shake(400, 0.006);
    }
  }

  // ------------------------------------------------------------------ the stage
  private setStage(shot: Shot): void {
    this.shot = shot;
    this.tweens.killTweensOf(this.stage);
    this.stage.removeAll(true).setScale(1).setPosition(0, 0);
    this.cast.clear();
    // a black curtain sweeps off the new scene
    this.wipe.setVisible(true).setPosition(0, 0);
    this.tweens.killTweensOf(this.wipe);
    this.tweens.add({ targets: this.wipe, x: VIEW_W, duration: 340, ease: 'Quad.easeIn', onComplete: () => this.wipe.setVisible(false) });
    if (this.at) audio.sfx('whoosh');
    this.spot = this.add.image(0, 0, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.2, 1.5).setAlpha(0.55).setVisible(false);
    this.stage.add(this.spot);
    // the camera is always creeping in on something
    if (shot !== 'map') this.tweens.add({ targets: this.stage, scale: 1.09, x: -VIEW_W * 0.045, y: -FEET * 0.09, duration: 14000, ease: 'Sine.easeOut' });
    const th = levelDef(this.film.level).theme;
    if (shot === 'king') this.kingShot();
    else if (shot === 'stone') this.stoneShot();
    else if (shot === 'ship') this.shipShot();
    else if (shot === 'rumshop') this.rumShopShot();
    else if (shot === 'map') this.mapShot();
    else if (shot === 'camp') this.campShot();
    else if (shot === 'gate') this.gateShot();
    else if (shot === 'dawn') this.dawnShot();
    else if (shot === 'feast') this.feastShot();
    else if (shot === 'beaten' && th.boss.texture === 'king') this.kneelShot();
    else if (shot === 'boss' || shot === 'beaten') {
      this.heroes(70, 40, false, 1.5);
      const b = this.add.sprite(500, FEET, th.boss.texture).setOrigin(0.5, 1).setScale(2).setFlipX(true);
      this.stage.add(b);
      if (shot === 'boss') b.play(`${th.boss.texture}-roar`).chain(`${th.boss.texture}-idle`);
      else {
        b.play(`${th.boss.texture}-hurt`);
        this.tweens.add({ targets: b, y: FEET + 8, alpha: 0.55, duration: 900, yoyo: true, repeat: -1 });
        // coming apart at the seams, and everybody pleased about it
        const burst = { snowburst: 'dot-snow', plasma: 'dot-green', soul: 'dot-soul', petals: 'dot-petal', splash: 'dot-cyan' }[th.boss.burst];
        this.stage.add(this.add.particles(500, FEET - 90, burst, { x: { min: -60, max: 60 }, y: { min: -70, max: 60 }, speed: { min: 20, max: 110 }, lifespan: 1100, frequency: 45, scale: { start: 2, end: 0 } }));
        this.cast.forEach((s, id) => s.play(`${id}-cheer`));
        audio.sfx('bossDown');
        this.cameras.main.shake(500, 0.008);
      }
    } else this.heroes(shot === 'march' ? 110 : 95, shot === 'march' ? 84 : 90, shot === 'march', 2);
  }

  private heroes(x0: number, gap: number, marching: boolean, scale: number): void {
    CAST.forEach((id, i) => {
      const s = this.add.sprite(x0 + i * gap, FEET, `hero-${id}`).setOrigin(0.5, 1).setScale(scale);
      if (!marching && gap > 60) s.setFlipX(i >= CAST.length / 2);
      s.play({ key: `${id}-${marching ? 'run' : 'idle'}`, startFrame: marching ? i % 4 : 0 });
      this.stage.add(s);
      this.cast.set(id, s);
    });
  }

  /** The Dawn Stones: the ones already won shine, this film's stone is the big one. */
  private stoneShot(): void {
    const won = this.film.part === 'outro' ? this.film.level : this.film.level - 1;
    this.stage.add(this.add.rectangle(0, 0, VIEW_W, FEET - 1, 0x0b0d26, 0.55).setOrigin(0));
    const glow = this.add.image(VIEW_W / 2, 122, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(2.4);
    const big = this.add.image(VIEW_W / 2, 122, 'dawn-stone').setScale(5);
    this.stage.add([glow, big]);
    this.tweens.add({ targets: big, y: 114, yoyo: true, repeat: -1, duration: 1100, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, scale: 3, alpha: 0.6, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' });
    for (let i = 0; i < DAWN_STONES; i++) {
      const s = this.add.image(VIEW_W / 2 + (i - (DAWN_STONES - 1) / 2) * 44, 212, 'dawn-stone').setScale(1.5);
      if (i >= won) s.setTint(0x3a3a5a).setAlpha(0.6);
      this.stage.add(s);
      // the one just won flies down into its place
      if (this.film.part === 'outro' && i === won - 1) {
        s.setTint(0x3a3a5a).setAlpha(0.6);
        const fly = this.add.image(VIEW_W / 2, 122, 'dawn-stone').setScale(5).setVisible(false);
        this.stage.add(fly);
        this.tweens.add({ targets: fly, x: s.x, y: s.y, scale: 1.5, angle: 360, delay: 1500, duration: 620, ease: 'Quad.easeIn', onStart: () => fly.setVisible(true), onComplete: () => {
          s.clearTint().setAlpha(1);
          fly.destroy();
          audio.sfx('beacon');
          this.cameras.main.flash(260, 255, 236, 170);
          const g = this.add.image(s.x, s.y, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(2.2);
          this.stage.add(g);
          this.tweens.add({ targets: g, scale: 0.8, duration: 700 });
        } });
      }
    }
  }

  /** The map: a dotted road from the last place to the next, and six small people on it. */
  private mapShot(): void {
    const n = Math.min(this.film.level, MAP_NODES.length - 1);
    const from = MAP_NODES[n - 1];
    const to = MAP_NODES[n];
    this.stage.add(this.add.image(0, 0, 'map').setOrigin(0));
    const mark = (k: number, x: number, y: number) => {
      // won already, going there now, or nobody knows
      if (k === 0) return;
      if (k < n) this.stage.add([this.add.image(x, y - 34, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(0.7), this.add.image(x, y - 34, 'dawn-stone')]);
      else if (k > n) this.stage.add([this.add.ellipse(x, y + 2, 84, 56, 0x2a1838, 0.72), text(this, x, y - 8, '?', { font: 'gold', scale: 2, align: 'center' })]);
    };
    MAP_NODES.forEach((m, k) => mark(k, m.x, m.y));
    // the road bends a little: nobody has ever walked in a straight line with these six
    const bend = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 34 };
    const road = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(from.x, from.y + 16), new Phaser.Math.Vector2(bend.x, bend.y), new Phaser.Math.Vector2(to.x - 6, to.y + 16));
    const steps = 15;
    for (let i = 1; i <= steps; i++) {
      const at = road.getPoint(i / steps);
      const d = this.add.rectangle(at.x, at.y, 5, 3, 0xb0241c).setAlpha(0);
      this.stage.add(d);
      this.tweens.add({ targets: d, alpha: 1, delay: 500 + (i / steps) * 2600, duration: 60, onStart: () => i % 2 && audio.sfx('land') });
    }
    const walkers = [...CAST].reverse().map((id, i) => ({ id, lag: i * 0.045, s: this.add.sprite(from.x, from.y + 18, `hero-${id}`).setOrigin(0.5, 1).setScale(0.6).play(`${id}-run`) }));
    this.stage.add(walkers.map((w) => w.s));
    const go = { t: 0 };
    this.tweens.add({
      targets: go, t: 1.25, delay: 400, duration: 3300,
      onUpdate: () => walkers.forEach(({ s, lag }) => {
        if (!s.active) return;
        const at = road.getPoint(Phaser.Math.Clamp(go.t - lag, 0, 1));
        s.setPosition(at.x, at.y + 2);
      }),
      onComplete: () => walkers.forEach(({ s, id }, i) => s.active && s.setX(to.x - 34 + i * 12).play(`${id}-cheer`)),
    });
    const title = text(this, VIEW_W / 2, 42, `LEVEL ${this.film.level}: ${LEVELS[this.film.level - 1].name}`, { font: 'gold', scale: 2, align: 'center' });
    const plate = this.add.rectangle(VIEW_W / 2, 50, title.width + 28, 26, 0x1a0e20, 0.88).setStrokeStyle(1, 0xf4c542);
    this.stage.add([plate, title]);
    const zoom = 1.25;
    const mx = Phaser.Math.Clamp((from.x + to.x) / 2, VIEW_W / 2 / zoom, VIEW_W - VIEW_W / 2 / zoom);
    this.tweens.add({ targets: [plate, title], alpha: { from: 0, to: 1 }, delay: 300, duration: 400 });
    // the title stays put while the map slides about underneath
    this.tweens.add({ targets: this.stage, scale: zoom, x: VIEW_W / 2 - mx * zoom, y: -26, duration: 3600, ease: 'Sine.easeInOut', onUpdate: () => {
      if (!title.active) return;
      for (const o of [plate, title]) o.setScale((o === title ? 2 : 1) / this.stage.scale);
      plate.setPosition((VIEW_W / 2 - this.stage.x) / this.stage.scale, (50 - this.stage.y) / this.stage.scale);
      title.setPosition(plate.x, plate.y - 8 / this.stage.scale);
    } });
  }

  /** Supper: whatever world they are in, there is a fire, a pot, and an argument. */
  private campShot(): void {
    this.stage.add(this.add.rectangle(0, 0, VIEW_W, FEET - 1, 0x0a0618, 0.62).setOrigin(0));
    const glow = this.add.image(320, FEET - 24, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(4.6, 3);
    const fire = this.add.sprite(320, FEET + 2, 'camp').setOrigin(0.5, 1).setScale(1.5).play('camp-burn');
    const steam = this.add.particles(320, FEET - 74, 'dot-dust', { x: { min: -14, max: 14 }, speedY: { min: -30, max: -14 }, speedX: { min: -7, max: 7 }, lifespan: 2800, frequency: 120, scale: { start: 1, end: 3.4 }, alpha: { start: 0.4, end: 0 }, tint: 0xffe8d0 });
    const embers = this.add.particles(320, FEET - 20, 'dot-ember', { x: { min: -16, max: 16 }, speedY: { min: -70, max: -28 }, speedX: { min: -16, max: 16 }, lifespan: 1700, frequency: 110, scale: { start: 1, end: 0 } });
    this.stage.add([glow, steam, fire, embers]);
    this.tweens.add({ targets: glow, scaleX: 5, scaleY: 3.3, alpha: 0.75, yoyo: true, repeat: -1, duration: 460, ease: 'Sine.easeInOut' });
    const x: Record<HeroId, number> = { michael: 70, sofia: 146, brooklyn: 226, mimi: 420, floyd: 498, alisha: 574 };
    for (const id of CAST) {
      const s = this.add.sprite(x[id], FEET, `hero-${id}`).setOrigin(0.5, 1).setScale(1.8).setFlipX(x[id] > 320).play({ key: `${id}-idle`, startFrame: x[id] % 5 });
      this.stage.add(s);
      this.cast.set(id, s);
    }
    audio.playMusic('camp');
  }

  /** The ghost ship, rising and falling on a black sea, with the rain coming in sideways. */
  private shipShot(): void {
    this.stage.add(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x061028, 0.6).setOrigin(0));
    const glow = this.add.image(330, 150, 'glow-ice').setBlendMode(Phaser.BlendModes.ADD).setScale(5).setAlpha(0.7).setTint(0x4affc8);
    const ship = this.add.image(390, FEET + 8, 'ghost-ship').setOrigin(0.5, 1).setScale(1.15).setAngle(-4);
    const wave = (y: number, c: number, amp: number, ms: number) => {
      const g = this.add.graphics({ fillStyle: { color: c } });
      for (let x = -80; x < VIEW_W + 80; x += 4) g.fillRect(x, Math.round(y + Math.sin(x * 0.045) * amp + Math.sin(x * 0.11) * 2), 4, 120);
      this.tweens.add({ targets: g, x: 60, y: 5, yoyo: true, repeat: -1, duration: ms, ease: 'Sine.easeInOut' });
      return g;
    };
    const rain = this.add.particles(0, 0, 'rain', { x: { min: 0, max: VIEW_W + 200 }, y: 0, lifespan: 800, speedY: 480, speedX: -190, quantity: 3, frequency: 22, alpha: 0.5 });
    const bolt = this.add.image(120, 40, 'lightning').setOrigin(0.5, 0).setScale(3.4).setAlpha(0);
    this.stage.add([bolt, glow, wave(214, 0x1c4a68, 5, 2600), ship, wave(228, 0x123450, 7, 2100), wave(242, 0x081c34, 5, 1700), rain]);
    this.tweens.add({ targets: ship, x: 300, duration: 14000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: ship, angle: 4, y: FEET - 6, yoyo: true, repeat: -1, duration: 1900, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, alpha: 0.35, yoyo: true, repeat: -1, duration: 1500 });
    this.tweens.add({ targets: bolt, alpha: { from: 1, to: 0 }, delay: 500, duration: 700 });
    this.time.delayedCall(700, () => this.shot === 'ship' && audio.sfx('thunder'));
  }

  /** The rum shop, everyone at the bar, and one customer you can see through. */
  private rumShopShot(): void {
    this.stage.add(this.add.rectangle(0, 0, VIEW_W, FEET, 0x2a1030, 0.4).setOrigin(0));
    const lamp = this.add.image(196, 170, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(4).setAlpha(0.8);
    this.stage.add([
      this.add.image(596, FEET, 'palm').setOrigin(0.5, 1).setScale(1.4),
      this.add.image(150, FEET, 'rum-shop').setOrigin(0.5, 1).setScale(1.9),
      lamp,
      this.add.image(296, FEET, 'rum').setOrigin(0.5, 1).setScale(1.5),
    ]);
    this.tweens.add({ targets: lamp, alpha: 0.6, yoyo: true, repeat: -1, duration: 700 });
    const x: Record<HeroId, number> = { floyd: 334, alisha: 376, brooklyn: 60, sofia: 100, mimi: 480, michael: 220 };
    for (const id of CAST) {
      const s = this.add.sprite(x[id], FEET, `hero-${id}`).setOrigin(0.5, 1).setScale(1.5).setFlipX(id === 'floyd' || id === 'alisha' || id === 'mimi').play(`${id}-idle`);
      this.stage.add(s);
      this.cast.set(id, s);
    }
    const th = levelDef(this.film.level).theme;
    const ghost = this.add.sprite(430, FEET, th.boss.texture).setOrigin(0.5, 1).setScale(1.1).setFlipX(true).setAlpha(0.6).play(`${th.boss.texture}-idle`);
    this.stage.add(ghost);
    this.tweens.add({ targets: ghost, y: FEET - 5, yoyo: true, repeat: -1, duration: 1300, ease: 'Sine.easeInOut' });
  }

  /** Outside his gate. You can see the eyes. You can't see whose they are. */
  private gateShot(): void {
    this.heroes(150, 66, false, 1.8);
    this.stage.add(this.add.rectangle(0, 0, VIEW_W, FEET, 0x020106, 0.8).setOrigin(0));
    for (const [x, y, s] of [[40, 90, 2], [604, 120, 2.5], [560, 60, 1.5], [90, 170, 1.5], [330, 58, 2], [470, 96, 1.2]] as const) {
      const e = this.add.image(x, y, 'shade-eyes').setScale(s);
      this.stage.add(e);
      this.tweens.add({ targets: e, scaleY: 0, yoyo: true, repeat: -1, duration: 90, repeatDelay: 1500 + x * 3, delay: x * 4 });
    }
    const lamp = this.add.image(382, FEET - 30, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(4, 2.6).setAlpha(0.55);
    this.stage.add(lamp);
    this.tweens.add({ targets: lamp, alpha: 0.35, yoyo: true, repeat: -1, duration: 380 });
  }

  /** On his knees, with the crown on the floor, and six people wondering what to do about it. */
  private kneelShot(): void {
    this.stage.add(this.add.tileSprite(0, FEET - 360, VIEW_W, 360, 'bg-morning').setOrigin(0));
    this.heroes(70, 46, false, 1.5);
    this.cast.forEach((s) => s.setFlipX(false));
    this.stage.add([
      this.add.image(492, FEET - 60, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(4).setAlpha(0.5),
      this.add.sprite(500, FEET, 'king').setOrigin(0.5, 1).setScale(1.7).setFlipX(true).play('king-bare'),
      this.add.image(404, FEET - 4, 'crown').setOrigin(0.5, 1).setScale(1.6).setAngle(-14),
    ]);
  }

  /** The first sunrise in a very long time. Seven of them watching it, now. */
  private dawnShot(): void {
    const sky = this.add.image(0, 0, 'bg-dawn').setOrigin(0);
    const sun = this.add.image(320, FEET + 20, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(3).setAlpha(0);
    this.stage.add([sky, sun, this.add.rectangle(0, FEET - 1, VIEW_W, 200, 0x3a1c34).setOrigin(0)]);
    this.tweens.add({ targets: sky, alpha: { from: 0, to: 1 }, duration: 2600 });
    this.tweens.add({ targets: sun, y: 170, scale: 8, alpha: 0.8, duration: 5200, ease: 'Sine.easeOut' });
    this.stage.add(this.add.sprite(566, FEET, 'king').setOrigin(0.5, 1).setScale(1.3).setFlipX(true).play('king-man').setTint(0xffd8b0));
    this.heroes(84, 74, false, 1.8);
    this.cameras.main.flash(900, 255, 236, 180);
    audio.sfx('gong');
    audio.playMusic('camp');
  }

  /** One very long table: six friends, four bosses, and a king who came in for his dinner. */
  private feastShot(): void {
    this.stage.add(this.add.tileSprite(0, FEET - 360, VIEW_W, 360, 'bg-morning').setOrigin(0).setTint(0xb088a8));
    this.stage.add(this.add.particles(0, 0, 'khom', { frame: [1, 2], x: { min: 0, max: VIEW_W }, y: { min: 60, max: 170 }, lifespan: 9000, speedY: { min: -9, max: -3 }, scale: { min: 0.4, max: 0.8 }, alpha: { values: [0, 1, 1, 0] }, frequency: 700, advance: 8000 }));
    LEVELS.slice(0, 4).forEach((l, i) => {
      const t = l.theme.boss.texture;
      const x = [52, 200, 446, 590][i];
      const s = this.add.sprite(x, FEET - 22, t).setOrigin(0.5, 1).setScale(1.15).setFlipX(x > 320).setAlpha(t === 'captain' ? 0.75 : 1).play(`${t}-idle`);
      this.stage.add(s);
      this.tweens.add({ targets: s, y: s.y - 4, yoyo: true, repeat: -1, duration: 700 + i * 130, ease: 'Sine.easeInOut' });
    });
    this.stage.add(this.add.sprite(322, FEET - 20, 'king').setOrigin(0.5, 1).setScale(1.25).play('king-man').setTint(0xffe4c8));
    const seat: Record<HeroId, number> = { floyd: 100, alisha: 146, brooklyn: 262, sofia: 384, mimi: 500, michael: 544 };
    for (const id of CAST) {
      const s = this.add.sprite(seat[id], FEET - 12, `hero-${id}`).setOrigin(0.5, 1).setScale(1.45).setFlipX(seat[id] > 322).play({ key: `${id}-idle`, startFrame: seat[id] % 4 });
      this.stage.add(s);
      this.cast.set(id, s);
    }
    // the table, the cloth, and rather a lot of food
    const g = this.add.graphics();
    g.fillStyle(0x7a2a30).fillRect(14, FEET - 26, VIEW_W - 28, 26).fillStyle(0xf0e0c8).fillRect(10, FEET - 30, VIEW_W - 20, 7).fillStyle(0xf4c542).fillRect(14, FEET - 9, VIEW_W - 28, 2);
    this.stage.add(g);
    for (let i = 0; i < 13; i++) {
      const x = 38 + i * 47;
      this.stage.add(this.add.image(x, FEET - 28, 'ramen').setOrigin(0.5, 1).setScale(1.2));
      if (i % 3 === 1) {
        this.stage.add(this.add.sprite(x + 23, FEET - 28, 'krathong').setOrigin(0.5, 1).setScale(0.8).play('krathong-burn'));
        this.stage.add(this.add.image(x + 23, FEET - 42, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.1).setAlpha(0.7));
      }
    }
    this.stage.add(this.add.particles(0, FEET - 42, 'dot-dust', { x: { min: 30, max: 610 }, speedY: { min: -18, max: -8 }, lifespan: 1900, frequency: 90, scale: { start: 0.8, end: 2 }, alpha: { start: 0.3, end: 0 } }));
    audio.playMusic('camp');
  }

  /** The Hollow King: an empty robe with a crown and burning eyes. */
  private kingShot(): void {
    this.stage.add(this.add.rectangle(0, 0, VIEW_W, FEET - 1, 0x0a0414, 0.7).setOrigin(0));
    const x = VIEW_W / 2;
    const k = this.add.sprite(x, FEET, 'king').setOrigin(0.5, 1).setScale(1.8).play('king-idle');
    const aura = this.add.image(x, 130, 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setScale(5).setTint(0xb08aff).setAlpha(1);
    this.stage.add([aura, k]);
    this.tweens.add({ targets: aura, alpha: 0.6, scale: 5.8, yoyo: true, repeat: -1, duration: 1300, ease: 'Sine.easeInOut' });
    this.cameras.main.shake(300, 0.004);
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350);
    this.time.delayedCall(370, () => this.scene.start(this.film.next.scene, this.film.next.data));
  }

  update(_t: number, dt: number): void {
    this.controls.update();
    if (this.controls.pressed('back') || this.controls.pressed('pause')) this.leave();
    else if (this.controls.pressed('confirm') || this.controls.pressed('attack')) this.advance();
    if (this.shot === 'march') for (const s of this.scrolling) s.layer.tilePositionX += s.speed * dt * 0.09;
    if (this.shown < this.full.length) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(this.full.length, this.shown + dt * 0.045);
      const n = Math.floor(this.shown);
      if (n !== before) {
        this.speech.setText(this.full.slice(0, n));
        if (n % 3 === 0) audio.sfx('talk');
      }
    }
    this.more.setVisible(this.shown >= this.full.length);
  }
}
