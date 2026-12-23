/**
 * The opening movie: about a minute, and it rolls by itself every time the game is opened (and from
 * the title menu). A list of shots; each one builds its set, says
 * its lines and cleans up after itself. Any button moves on a line, SKIP or
 * BACK goes straight to the title. The words are in story/movie.ts.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, HERO_ORDER, type HeroId } from '../characters/definitions';
import { LEVELS } from '../levels';
import { Controls, isTouchDevice } from '../systems/controls';
import { inputMode } from '../systems/inputMode';
import { addSkip } from '../ui/skip';
import { autoFullscreen } from '../systems/fullscreen';
import { guideNeeded, guideOpen, showGuide } from '../ui/fullscreenGuide';
import { audio, type SfxName } from '../audio/Audio';
import { text, wrap } from '../ui/text';
import { WINDOW } from '../art/movie';
import { MOVIE, type MovieLine, type MovieShot } from '../story/movie';

const BAR = 30;
const BOTTOM = 62;
/** bottom of the picture, above the black bar */
const FLOOR = VIEW_H - BOTTOM;
const PANEL = VIEW_W / 4;
const CARD_MS = 1250;
/** how long the name of the game stays up before the film rolls by itself */
const LOGO_MS = 1700;
const HERO_COLOUR: Record<HeroId, number> = { brooklyn: 0xc01c2c, floyd: 0x1c8a4a, alisha: 0xd8408a, sofia: 0x7a4ad8, michael: 0xd8901c, mimi: 0xe0403c };
const HERO_SFX: Record<HeroId, SfxName> = { brooklyn: 'shield', floyd: 'smash', alisha: 'volley', sofia: 'nova', michael: 'fury', mimi: 'goal' };

export class MovieScene extends Phaser.Scene {
  private controls!: Controls;
  private stage!: Phaser.GameObjects.Container;
  private words!: Phaser.GameObjects.BitmapText;
  private speaker!: Phaser.GameObjects.BitmapText;
  private face!: Phaser.GameObjects.Image;
  private shot = -1;
  private line = -1;
  private lineAt = 0;
  private nextAt = Infinity;
  private started = false;
  private leaving = false;
  /** false until the first press: browsers keep the sound off until then */
  private heard = false;
  private rollAt = 0;
  private skip!: Phaser.GameObjects.Container;
  private soundTip: Phaser.GameObjects.BitmapText | null = null;
  private card: Phaser.GameObjects.Container | null = null;
  /** things this shot does every frame */
  private each: ((now: number) => void)[] = [];
  /** what a line can set off, by name */
  private cues: Record<string, () => void> = {};
  private timers: Phaser.Time.TimerEvent[] = [];
  private cast = new Map<HeroId, Phaser.GameObjects.Sprite>();

  constructor() {
    super('movie');
  }

  create(): void {
    this.shot = this.line = -1;
    this.nextAt = Infinity;
    this.started = this.leaving = false;
    this.each = [];
    this.timers = [];
    this.stage = this.add.container(0, 0);
    this.add.rectangle(0, 0, VIEW_W, BAR, 0x000000).setOrigin(0).setDepth(50);
    this.add.rectangle(0, FLOOR, VIEW_W, BOTTOM, 0x000000).setOrigin(0).setDepth(50);
    this.face = this.add.image(46, FLOOR + 30, 'portrait-brooklyn').setScale(0.56).setDepth(52).setVisible(false);
    this.speaker = text(this, 84, FLOOR + 8, '', { font: 'gold', depth: 52 });
    this.words = text(this, VIEW_W / 2, FLOOR + 14, '', { scale: 1.5, depth: 52 });
    this.skip = addSkip(this, () => this.leave()).setVisible(false);
    // the film rolls by itself; browsers only allow sound once you have pressed something
    this.heard = audio.running;
    this.rollAt = this.time.now + LOGO_MS;
    this.soundTip = this.heard ? null : text(this, 10, 10, isTouchDevice() ? 'TAP FOR SOUND' : 'PRESS ANY BUTTON FOR SOUND', { font: 'gold', depth: 56 });
    this.card = this.add.container(0, 0, [
      this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05030a).setOrigin(0),
      this.add.image(VIEW_W / 2, 132, 'logo'),
      text(this, VIEW_W / 2, 222, 'BEST WITH THE SOUND UP', { font: 'ice', align: 'center' }),
    ]).setDepth(55);
    audio.playMusic(null);
    const guide = guideNeeded();
    if (guide) showGuide(guide);
    this.controls = new Controls(this);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { if (e.key !== 'Escape' && !e.repeat) this.press(); });
    this.input.on('pointerup', () => { autoFullscreen(this); this.press(); });
    this.cameras.main.fadeIn(400);
  }

  private press(): void {
    if (guideOpen() || this.leaving) return;
    audio.unlock();
    const first = !this.heard;
    this.heard = true;
    this.soundTip?.destroy();
    this.soundTip = null;
    if (!this.started) this.roll();
    // the press that turns the sound on does not also skip a line
    else if (!first && this.line >= 0 && this.time.now > this.lineAt + 300) this.advance();
  }

  private roll(): void {
    this.started = true;
    this.skip.setVisible(true);
    audio.sfx('sting');
    const card = this.card!;
    this.tweens.add({ targets: card, alpha: 0, duration: 700, onComplete: () => card.destroy() });
    this.nextShot();
  }

  // ------------------------------------------------------------------ the script
  private get now(): MovieShot | undefined {
    return MOVIE[this.shot];
  }

  private get said(): MovieLine | undefined {
    return this.now?.lines[this.line];
  }

  private advance(): void {
    this.line++;
    const l = this.said;
    if (!l) {
      this.nextShot();
      return;
    }
    this.lineAt = this.time.now;
    this.nextAt = this.lineAt + (l.ms ?? 1500 + l.text.length * 48);
    if (l.cue) this.cues[l.cue]?.();
    const hero = l.who && l.who !== 'king' ? l.who : null;
    this.face.setVisible(!!hero);
    if (hero) this.face.setTexture(`portrait-${hero}`);
    this.speaker.setText(hero ? HEROES[hero].name.toUpperCase() : '');
    this.words.setFont(l.who === 'king' ? 'font-gold' : l.who ? 'font' : 'font-ice').setText(wrap(l.text.toUpperCase(), hero ? 56 : 46));
    this.words.setOrigin(hero ? 0 : 0.5, 0).setPosition(hero ? 84 : VIEW_W / 2, FLOOR + (hero ? 22 : 16));
    if (hero) this.words.setLeftAlign();
    else this.words.setCenterAlign();
    this.words.setAlpha(0);
    this.tweens.add({ targets: this.words, alpha: 1, duration: 260 });
    if (l.sfx) audio.sfx(l.sfx);
    else if (hero) audio.sfx('talk');
    const s = hero && this.cast.get(hero);
    if (s) this.tweens.add({ targets: s, y: s.y - 8, yoyo: true, duration: 110, repeat: 1, ease: 'Quad.easeOut' });
  }

  private nextShot(): void {
    this.shot++;
    this.line = -1;
    const s = this.now;
    if (!s) {
      this.leave();
      return;
    }
    // nothing from the last shot may go on moving
    if (this.shot) this.tweens.killAll();
    this.timers.forEach((t) => t.remove());
    this.timers = [];
    this.stage.removeAll(true).setPosition(0, 0).setScale(1);
    this.cast.clear();
    this.each = [];
    this.cues = {};
    this.words.setText('');
    this.speaker.setText('');
    this.face.setVisible(false);
    const cam = this.cameras.main;
    cam.resetFX();
    if (this.shot) cam.fadeIn(s.set === 'king' ? 60 : 320);
    this[s.set]();
    this.nextAt = this.time.now + (s.ms ?? 500);
  }

  update(): void {
    this.controls.update();
    if (this.controls.pressed('back') || this.controls.pressed('pause')) this.leave();
    // keys and taps arrive as events; a gamepad has to be asked
    if (inputMode() === 'pad' && (this.controls.pressed('confirm') || this.controls.pressed('attack'))) this.press();
    if (this.soundTip) this.soundTip.setAlpha(0.6 + 0.4 * Math.sin(this.time.now / 260));
    if (!this.started && this.time.now > this.rollAt && !guideOpen()) this.roll();
    if (!this.started || this.leaving) return;
    for (const f of this.each) f(this.time.now);
    if (this.time.now > this.nextAt) this.advance();
  }

  private leave(): void {
    if (!this.started || this.leaving || guideOpen()) return;
    this.leaving = true;
    audio.unlock();
    audio.playMusic(null);
    this.timers.forEach((t) => t.remove());
    this.cameras.main.fadeOut(500);
    this.time.delayedCall(520, () => this.scene.start('title'));
  }

  // ------------------------------------------------------------------ tools
  private put<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.stage.add(o);
    return o;
  }

  private after(ms: number, f: () => void): void {
    this.timers.push(this.time.delayedCall(ms, f));
  }

  /** A slow move of the whole picture: `z` times closer, ending with (x, y) of it in the middle. */
  private push(z: number, x: number, y: number, ms: number): void {
    const mid = (FLOOR + BAR) / 2;
    this.tweens.add({ targets: this.stage, scale: z, x: VIEW_W / 2 - x * z, y: mid - y * z, duration: ms, ease: 'Sine.easeInOut' });
  }

  private glow(x: number, y: number, key: string, scale: number, alpha = 1): Phaser.GameObjects.Image {
    return this.put(this.add.image(x, y, key).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(alpha));
  }

  private bolt(alpha: number): void {
    audio.sfx('thunder');
    this.cameras.main.shake(350, 0.008);
    const f = this.put(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xe8dcff, alpha).setOrigin(0));
    this.tweens.add({ targets: f, alpha: 0, duration: 500, onComplete: () => f.destroy() });
  }

  private actor(id: HeroId, x: number, y: number, scale: number, anim = 'idle'): Phaser.GameObjects.Sprite {
    const s = this.put(this.add.sprite(x, y, `hero-${id}`).setOrigin(0.5, 1).setScale(scale).play(`${id}-${anim}`));
    this.cast.set(id, s);
    return s;
  }

  // ------------------------------------------------------------------ the shots
  /** Morning, and the five stones that make it. */
  private morning(): void {
    audio.playMusic('title');
    this.put(this.add.image(0, -40, 'bg-dawn').setOrigin(0));
    this.put(this.add.particles(0, 0, 'dot-gold', { x: { min: 0, max: VIEW_W }, y: { min: 60, max: FLOOR }, lifespan: 5000, speedY: { min: -14, max: -4 }, frequency: 90, alpha: { start: 0.9, end: 0 } }));
    const stones = [0, 1, 2, 3, 4].map(() => ({ g: this.glow(0, 0, 'glow-torch', 0.7), s: this.put(this.add.image(0, 0, 'dawn-stone').setScale(2)) }));
    this.each.push((now) => stones.forEach(({ s, g }, i) => {
      const a = now / 1500 + (i / 5) * Math.PI * 2;
      s.setPosition(VIEW_W / 2 + Math.cos(a) * 130, 176 + Math.sin(a) * 34).setScale(2.4 + Math.sin(a) * 0.7);
      g.setPosition(s.x, s.y);
    }));
    this.stage.setScale(1.35).setPosition(-112, -90);
    this.push(1, VIEW_W / 2, (FLOOR + BAR) / 2, 7000);
  }

  /** Four windows onto four worlds. */
  private panels(dark: boolean): Phaser.GameObjects.Container[] {
    return LEVELS.slice(0, 4).map((lv, i) => {
      const th = lv.theme;
      const c = this.put(this.add.container(i * PANEL, 0));
      const tint = dark ? 0x54487c : 0xffffff;
      c.add(this.add.tileSprite(2, BAR, PANEL - 4, FLOOR - BAR, th.sky).setOrigin(0).setTilePosition(200, 20).setTint(tint));
      c.add(this.add.tileSprite(2, FLOOR - 220, PANEL - 4, 220, th.castle).setOrigin(0).setTilePosition(230, 0).setTint(dark ? 0x3a3060 : th.castleTint));
      c.add(this.add.tileSprite(2, FLOOR - 104, PANEL - 4, 104, th.near).setOrigin(0).setTilePosition(20, 26).setTint(tint));
      c.add(this.add.rectangle(-2, BAR, 4, FLOOR - BAR, 0x000000).setOrigin(0));
      return c;
    });
  }

  private worlds(): void {
    const extras: [string, number][] = [['cottage', 1], ['core', 3], ['sakura-1', 1], ['rum-shop', 1]];
    const motes = ['dot-snow', 'dot-white', 'dot-petal', 'dot-gold'];
    this.panels(false).forEach((c, i) => {
      const [key, scale] = extras[i];
      c.add(this.add.image(84, i === 1 ? 140 : FLOOR, key).setOrigin(0.5, i === 1 ? 0.5 : 1).setScale(scale));
      c.add(this.add.particles(0, 0, motes[i], { x: { min: 6, max: PANEL - 6 }, y: BAR, lifespan: 5500, speedY: { min: 20, max: 44 }, frequency: 170, alpha: { start: 1, end: 0.2 } }));
      c.y = i % 2 ? 320 : -320;
      this.tweens.add({ targets: c, y: 0, delay: i * 420, duration: 480, ease: 'Back.easeOut', onStart: () => audio.sfx('whoosh') });
    });
    (['floyd', 'mimi', 'sofia', 'michael'] as HeroId[]).forEach((id, i) => this.after(560 + i * 420, () => this.actor(id, i * PANEL + (i === 1 ? 80 : 42), FLOOR, 1.5, 'cheer')));
  }

  /** The sun goes out. */
  private eclipse(): void {
    audio.playMusic(null);
    const sky = this.put(this.add.image(0, -40, 'bg-dawn').setOrigin(0));
    const halo = this.glow(320, 176, 'glow-pink', 4, 0);
    const disc = this.put(this.add.circle(580, 50, 47, 0x05030a));
    const stones = [-2, -1, 0, 1, 2].map((k) => this.put(this.add.image(320 + k * 62, 84 + Math.abs(k) * 14, 'dawn-stone').setScale(2)));
    audio.sfx('rumble');
    this.tweens.add({
      targets: disc, x: 320, y: 176, duration: 2600, ease: 'Sine.easeInOut',
      onComplete: () => {
        this.bolt(0.5);
        audio.playMusic('hollow');
        halo.setAlpha(0.9);
        this.tweens.add({ targets: halo, scale: 4.6, yoyo: true, repeat: -1, duration: 900 });
        stones.forEach((s, i) => {
          s.setTint(0x5a4c80);
          this.tweens.add({ targets: s, y: 420, angle: 200, delay: i * 90, duration: 900, ease: 'Quad.easeIn' });
        });
      },
    });
    const day = Phaser.Display.Color.ValueToColor(0xffffff);
    const night = Phaser.Display.Color.ValueToColor(0x2a1a4a);
    this.tweens.addCounter({
      from: 0, to: 100, duration: 2700,
      onUpdate: (t) => {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(day, night, 100, t.getValue() ?? 0);
        if (sky.active) sky.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      },
    });
    this.push(1.2, 320, 176, 6500);
  }

  /** Two eyes in the dark, and then the rest of him. */
  private king(): void {
    audio.playMusic('hollow');
    const set = this.put(this.add.container(0, 0).setAlpha(0));
    const aura = this.add.image(320, 170, 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setScale(6).setTint(0xa070ff);
    const king = this.add.sprite(320, FLOOR + 20, 'king').setOrigin(0.5, 1).setScale(2.5).play('king-idle');
    set.add([
      this.add.image(0, 0, 'bg-eclipse').setOrigin(0),
      this.add.tileSprite(0, FLOOR - 200, VIEW_W, 220, 'bg-hollow').setOrigin(0),
      aura, king,
      this.add.particles(0, FLOOR, 'dot-ash', { x: { min: 0, max: VIEW_W }, lifespan: 5000, speedY: { min: -40, max: -12 }, frequency: 60, alpha: { start: 0.9, end: 0 } }),
    ]);
    this.tweens.add({ targets: aura, scale: 6.8, alpha: 0.6, yoyo: true, repeat: -1, duration: 1300 });
    // his eyes open exactly where they will be when the lightning comes
    const eyes = [-1, 1].map((d) => this.put(this.add.rectangle(320 + d * 12.5, 123, 10, 1, 0xffd86a)));
    this.tweens.add({ targets: eyes, scaleY: 5, delay: 500, duration: 260, ease: 'Back.easeOut', onStart: () => audio.sfx('inhale') });
    this.after(1900, () => { this.bolt(1); set.setAlpha(1); eyes.forEach((e) => e.setVisible(false)); });
    this.cues.roar = () => { king.play('king-roar'); audio.sfx('roar'); this.cameras.main.shake(900, 0.006); };
    this.cues.calm = () => king.play('king-idle');
    this.push(1.12, 320, 150, 8000);
  }

  /** The four who keep the stones. */
  private monsters(): void {
    const cs = this.panels(true);
    LEVELS.slice(0, 4).forEach((lv, i) => {
      const tex = lv.theme.boss.texture;
      const b = this.add.sprite(PANEL / 2, FLOOR + 4, tex).setOrigin(0.5, 1).setScale(1.55).setFlipX(i > 1).setTint(0x05030a).play(`${tex}-idle`);
      cs[i].addAt(b, 3);
      const streak = this.put(this.add.image(320, 20, 'dawn-stone').setScale(1.6));
      this.tweens.add({
        targets: streak, x: i * PANEL + PANEL / 2, y: 118, angle: 360, delay: 200 + i * 380, duration: 420, ease: 'Quad.easeIn',
        onComplete: () => {
          audio.sfx(i % 2 ? 'roar' : 'slam');
          this.cameras.main.shake(220, 0.009);
          streak.setVisible(false);
          b.clearTint().play(`${tex}-roar`);
          const g = this.add.image(PANEL / 2, 170, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.24, 2.2);
          cs[i].addAt(g, 3);
          this.tweens.add({ targets: g, alpha: 0.35, yoyo: true, repeat: -1, duration: 600 });
        },
      });
    });
  }

  /** Meanwhile, somebody is cooking. */
  private kitchen(): void {
    audio.playMusic('camp');
    const w = WINDOW;
    const sky = this.put(this.add.tileSprite(w.x, w.y, w.w, w.h, 'bg-dawn').setOrigin(0).setTilePosition(262, 150));
    this.put(this.add.image(0, 0, 'kitchen').setOrigin(0));
    const cooker = this.put(this.add.sprite(152, FLOOR - 4, 'cooker').setOrigin(0.5, 1).setScale(1.25).play('cooker-burn'));
    this.put(this.add.particles(130, cooker.y - 98, 'dot-dust', { x: { min: -8, max: 46 }, speedY: { min: -26, max: -12 }, speedX: { min: -5, max: 5 }, lifespan: 2600, frequency: 130, scale: { start: 1, end: 3 }, alpha: { start: 0.45, end: 0 }, tint: 0xffffff }));
    this.actor('brooklyn', 224, FLOOR, 1.7).setFlipX(true);
    this.actor('sofia', 292, FLOOR, 1.6);
    for (const [id, x] of [['mimi', 352], ['floyd', 424], ['alisha', 492], ['michael', 570]] as const) this.actor(id, x, FLOOR - 6, 1.6).setFlipX(true);
    this.put(this.add.image(468, FLOOR + 14, 'table').setOrigin(0.5, 1).setScale(1.2, 1));
    const dark = this.put(this.add.rectangle(0, 0, VIEW_W, FLOOR, 0x0a0620).setOrigin(0).setAlpha(0));
    this.glow(152, FLOOR - 34, 'glow-torch', 1.6, 0.6);
    this.stage.setScale(1.22).setPosition(-60, -66);
    this.push(1.38, 316, 194, 12000);
    this.cues.dark = () => {
      audio.playMusic(null);
      audio.sfx('gate');
      sky.setTexture('bg-eclipse').setTilePosition(378, 56);
      this.tweens.add({ targets: dark, alpha: 0.62, duration: 160 });
      this.tweens.killTweensOf(this.stage);
      this.tweens.add({ targets: this.stage, scale: 1.18, x: -58, y: -32, duration: 1500, ease: 'Sine.easeOut' });
      this.cameras.main.shake(300, 0.005);
      // everybody turns to the window
      this.cast.forEach((s) => s.setFlipX(s.x > w.x + w.w / 2));
    };
    this.cues.hope = () => {
      audio.playMusic('outside');
      this.tweens.add({ targets: dark, alpha: 0.32, duration: 900 });
    };
    this.cues.go = () => this.cast.forEach((s, id) => s.play(`${id}-cheer`));
  }

  /** One card each. */
  private rollcall(): void {
    audio.playMusic('outside');
    HERO_ORDER.forEach((id, i) => this.after(i * CARD_MS, () => {
      this.stage.removeAll(true);
      const flip = i % 2 === 1;
      const dir = flip ? -1 : 1;
      this.put(this.add.rectangle(0, 0, VIEW_W, FLOOR, 0x0a0818).setOrigin(0));
      // two slashes of their colour, thrown across the screen
      const slash = this.put(this.add.graphics());
      slash.fillStyle(HERO_COLOUR[id]).fillPoints([{ x: -200, y: 0 }, { x: 380, y: 0 }, { x: 270, y: FLOOR }, { x: -200, y: FLOOR }], true);
      slash.fillStyle(0xffffff, 0.9).fillPoints([{ x: 392, y: 0 }, { x: 410, y: 0 }, { x: 300, y: FLOOR }, { x: 282, y: FLOOR }], true);
      if (flip) slash.setScale(-1, 1);
      slash.x = flip ? VIEW_W + 500 : -500;
      this.tweens.add({ targets: slash, x: flip ? VIEW_W : 0, duration: 220, ease: 'Expo.easeOut' });
      for (let k = 0; k < 14; k++) {
        const l = this.put(this.add.rectangle(Math.random() * VIEW_W, BAR + Math.random() * (FLOOR - BAR), 60 + Math.random() * 120, 1, 0xffffff, 0.35));
        this.tweens.add({ targets: l, x: l.x - dir * 700, duration: 900 });
      }
      const art = this.put(this.add.image(flip ? 490 : 150, 168, `portrait-${id}`).setScale(2.3));
      this.tweens.add({ targets: art, x: art.x + dir * 22, duration: CARD_MS });
      const nx = flip ? 150 : 506;
      const s = this.put(this.add.sprite(nx, FLOOR - 6, `hero-${id}`).setOrigin(0.5, 1).setScale(2.5).setFlipX(flip).play(`${id}-special`));
      s.once('animationcomplete', () => s.active && s.play(`${id}-cheer`));
      const name = this.put(text(this, nx, 44, HEROES[id].name, { font: 'white', scale: 8, align: 'center' }));
      this.tweens.add({ targets: name, scale: 4, duration: 170, ease: 'Quad.easeIn' });
      this.put(text(this, nx, 86, HEROES[id].title, { font: 'gold', scale: 1.5, align: 'center' }));
      this.cameras.main.flash(130, 255, 255, 255);
      this.cameras.main.shake(160, 0.007);
      audio.sfx(HERO_SFX[id]);
    }));
  }

  /** Off they go, with no idea how far it is. */
  private march(): void {
    this.put(this.add.image(0, 0, 'bg-eclipse').setOrigin(0));
    const castle = this.put(this.add.tileSprite(0, FLOOR - 222, VIEW_W, 220, 'bg-hollow').setOrigin(0));
    const thorns = this.put(this.add.tileSprite(0, FLOOR - 134, VIEW_W, 130, 'bg-thorns').setOrigin(0));
    this.put(this.add.rectangle(0, FLOOR - 22, VIEW_W, 60, 0x05030a).setOrigin(0));
    (['michael', 'sofia', 'mimi', 'alisha', 'floyd', 'brooklyn'] as HeroId[]).forEach((id, i) => {
      const s = this.actor(id, -330 + i * 62, FLOOR - 21, 1.7, 'run').setTint(0x120a20);
      this.tweens.add({ targets: s, x: '+=430', duration: 5200, ease: 'Sine.easeOut' });
      // a lamp each, so they are not quite in the dark
      const g = this.glow(s.x, s.y - 40, 'glow-torch', 0.8, 0.8);
      this.each.push(() => g.setPosition(s.x + 12, s.y - 38));
    });
    this.each.push(() => { castle.tilePositionX += 0.15; thorns.tilePositionX += 0.9; });
    this.cues.end = () => { audio.sfx('sting'); this.cameras.main.fadeOut(1500, 255, 244, 214); };
  }
}
