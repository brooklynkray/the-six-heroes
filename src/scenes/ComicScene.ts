/**
 * A boss turns up, and a comic page slams down on top of the game: five
 * panels, one after another, the last one too small for him. Any button
 * turns to the next panel, SKIP or BACK gets on with the fight. The game is
 * paused underneath, unless friends are in it. The words are in story/comics.ts.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import type { HeroId } from '../characters/definitions';
import { levelDef } from '../levels';
import { Controls, clearVirtualPad } from '../systems/controls';
import { inputMode } from '../systems/inputMode';
import { comicFor, type BossComic } from '../story/comics';
import { storyFor } from '../story/story';
import { audio } from '../audio/Audio';
import { addSkip } from '../ui/skip';
import { text, wrap } from '../ui/text';

export interface ComicData {
  level: number;
  hero: HeroId;
  /** called once the page is gone, when the game underneath was never paused */
  done?: () => void;
}

type Poly = [number, number][];
interface Panel {
  shape: Poly;
  /** how long it is looked at */
  ms: number;
  /** how close the camera goes, and to where */
  zoom: number;
  at: [number, number];
  build: (c: Phaser.GameObjects.Container) => void;
  /** things that stick out over the frame: bubbles, noises, and him */
  over?: (c: Phaser.GameObjects.Container) => void;
}

const PAPER = 0xf2e8d0;
const INK = 0x120c1c;
/** presses this soon after a panel lands were meant for the game */
const DEAF_MS = 450;

export class ComicScene extends Phaser.Scene {
  private level = 1;
  private hero: HeroId = 'brooklyn';
  private words!: BossComic;
  private done?: () => void;
  private controls!: Controls;
  private panels: Panel[] = [];
  private at = -1;
  private landed = 0;
  private nextAt = Infinity;
  private leaving = false;
  /** the skip button does not move with the page */
  private fixed!: Phaser.Cameras.Scene2D.Camera;
  private backs: Phaser.GameObjects.TileSprite[] = [];

  constructor() {
    super('comic');
  }

  init(data: ComicData): void {
    this.level = data.level;
    this.hero = data.hero;
    this.done = data.done;
    this.words = comicFor(data.level)!;
    this.at = -1;
    this.nextAt = Infinity;
    this.leaving = false;
    this.backs = [];
  }

  create(): void {
    this.scene.bringToTop();
    clearVirtualPad();
    this.controls = new Controls(this);
    this.controls.update();
    this.fixed = this.cameras.add(0, 0, VIEW_W, VIEW_H);
    const skip = addSkip(this, () => this.leave());
    this.cameras.main.ignore(skip);
    this.input.on('pointerup', () => this.press());
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { if (!e.repeat && e.key !== 'Escape' && e.key !== 'Backspace' && e.key.toLowerCase() !== 'p') this.press(); });

    // black behind the page, then the page itself: old paper, printed in dots
    const dark = this.page(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W * 3, VIEW_H * 3, 0x05030a));
    dark.setAlpha(0);
    this.tweens.add({ targets: dark, alpha: 1, duration: 200 });
    const g = this.page(this.add.graphics());
    g.fillStyle(0x000000, 0.5).fillRect(8, 8, VIEW_W, VIEW_H);
    g.fillStyle(PAPER).fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle(0xd8c8a4, 0.5);
    for (let y = 2; y < VIEW_H; y += 6) for (let x = (y / 6) % 2 ? 2 : 5; x < VIEW_W; x += 6) g.fillRect(x, y, 1, 1);
    this.panels = this.layout();
    // where the panels will go, in pencil
    for (const p of this.panels) this.outline(g, p.shape, 1, 0xb8a888);

    audio.playMusic(null);
    audio.sfx('sting');
    audio.sfx('slam');
    const cam = this.cameras.main;
    cam.setZoom(2.6).setRotation(-0.35);
    this.tweens.add({ targets: cam, zoom: 1, rotation: 0, duration: 320, ease: 'Quad.easeIn', onComplete: () => { cam.shake(180, 0.012); this.nextAt = this.time.now + 160; } });
  }

  private page<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.fixed.ignore(o);
    return o;
  }

  private press(): void {
    if (this.leaving || this.at < 0 || this.time.now < this.landed + DEAF_MS) return;
    this.turn();
  }

  update(_t: number, dt: number): void {
    this.controls.update();
    if (this.leaving) return;
    if (this.controls.pressed('back') || this.controls.pressed('pause')) {
      this.leave();
      return;
    }
    // keys and taps arrive as events; a gamepad has to be asked
    if (inputMode() === 'pad' && (this.controls.pressed('confirm') || this.controls.pressed('attack'))) this.press();
    for (const b of this.backs) b.tilePositionX += dt * 0.012;
    if (this.time.now > this.nextAt) this.turn();
  }

  private turn(): void {
    const p = this.panels[++this.at];
    if (!p) {
      this.leave();
      return;
    }
    this.landed = this.time.now;
    this.nextAt = this.landed + p.ms;
    const c = this.page(this.add.container(0, 0));
    const ink = this.make.graphics({}, false);
    ink.fillStyle(0xffffff).fillPoints(p.shape.map(([x, y]) => ({ x, y })), true);
    c.setMask(ink.createGeometryMask());
    p.build(c);
    // the flash of the page being drawn
    const flash = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xffffff).setOrigin(0);
    c.add(flash);
    this.tweens.add({ targets: flash, alpha: 0, duration: 260 });
    this.outline(this.page(this.add.graphics()), p.shape, 4, INK);
    if (p.over) p.over(this.page(this.add.container(0, 0)));
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, zoom: p.zoom, scrollX: p.at[0] - VIEW_W / 2, scrollY: p.at[1] - VIEW_H / 2, duration: this.at ? 380 : 260, ease: 'Cubic.easeOut' });
    audio.sfx(this.at === 4 ? 'slam' : 'whoosh');
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    clearVirtualPad();
    // the page is torn away, and there he is
    audio.sfx('whoosh');
    const cam = this.cameras.main;
    this.fixed.setVisible(false);
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, y: -VIEW_H - 40, rotation: 0.12, duration: 300, ease: 'Quad.easeIn', onComplete: () => {
      this.scene.stop();
      if (this.done) this.done();
      else this.scene.resume('game');
    } });
  }

  // ------------------------------------------------------------------ drawing
  private outline(g: Phaser.GameObjects.Graphics, shape: Poly, w: number, colour: number): void {
    g.lineStyle(w, colour).strokePoints(shape.map(([x, y]) => ({ x, y })), true, true);
  }

  private caption(c: Phaser.GameObjects.Container, x: number, y: number, str: string, cols: number): void {
    const t = text(this, x + 6, y + 5, wrap(str.toUpperCase(), cols), { font: 'dark' });
    c.add([this.add.rectangle(x, y, t.width + 12, t.height + 8, 0xffe27a).setOrigin(0).setStrokeStyle(2, INK), t]);
  }

  /** A speech bubble, its tail pointing at (tx, ty). */
  private bubble(c: Phaser.GameObjects.Container, x: number, y: number, str: string, cols: number, tx: number, ty: number): void {
    const t = text(this, x, y, wrap(str.toUpperCase(), cols), { font: 'dark' }).setOrigin(0.5).setCenterAlign();
    const w = t.width + 20;
    const h = t.height + 14;
    const g = this.add.graphics();
    const shape = (grow: number, colour: number) => {
      g.fillStyle(colour).fillRoundedRect(x - w / 2 - grow, y - h / 2 - grow, w + grow * 2, h + grow * 2, 9);
      const down = ty > y ? 1 : -1;
      const base = y + (h / 2 - 3) * down;
      const bx = Phaser.Math.Clamp(tx, x - w / 2 + 16, x + w / 2 - 16);
      g.fillTriangle(bx - 7 - grow, base, bx + 7 + grow, base, tx, ty + grow * 1.6 * down);
    };
    shape(2, INK);
    shape(0, 0xffffff);
    const b = this.add.container(0, 0, [g, t]).setAlpha(0);
    c.add(b);
    this.tweens.add({ targets: b, alpha: 1, delay: 320, duration: 90, onStart: () => audio.sfx('talk') });
  }

  /** A noise, in letters as big as the noise, on a jagged star. */
  private noise(c: Phaser.GameObjects.Container, x: number, y: number, str: string, scale: number, angle: number, delay: number): void {
    const b = this.add.container(x, y).setAngle(angle).setScale(0);
    const probe = text(this, 0, 0, str, { font: 'gold', scale }).setOrigin(0.5);
    const g = this.add.graphics();
    const star = (grow: number, colour: number) => {
      const pts = Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const r = i % 2 ? 0.86 : 1.14 + 0.12 * Math.sin(i * 2.7);
        return { x: Math.cos(a) * (probe.width * 0.62 * r + grow), y: Math.sin(a) * (probe.height * 1.05 * r + grow) };
      });
      g.fillStyle(colour).fillPoints(pts, true);
    };
    star(4, INK);
    star(0, 0xe03a2a);
    b.add(g);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 3], [3, 3]]) b.add(text(this, dx, dy, str, { font: 'gold', scale }).setOrigin(0.5).setTintFill(INK));
    b.add(probe);
    c.add(b);
    this.tweens.add({ targets: b, scale: 1, delay, duration: 170, ease: 'Back.easeOut', onStart: () => this.cameras.main.shake(260, 0.01) });
    this.tweens.add({ targets: b, angle: angle + 2, delay: delay + 170, duration: 60, yoyo: true, repeat: -1 });
  }

  /** Lines bursting out from behind something. */
  private rays(c: Phaser.GameObjects.Container, x: number, y: number, a: number, b: number): void {
    const g = this.add.graphics({ x, y });
    g.fillStyle(a).fillRect(-700, -700, 1400, 1400);
    g.fillStyle(b);
    for (let i = 0; i < 26; i++) {
      const t = (i / 26) * Math.PI * 2;
      const w = 0.07 + 0.04 * Math.sin(i * 5.1);
      g.fillTriangle(Math.cos(t) * 26, Math.sin(t) * 26, Math.cos(t - w) * 800, Math.sin(t - w) * 800, Math.cos(t + w) * 800, Math.sin(t + w) * 800);
    }
    c.add(g);
    this.tweens.add({ targets: g, angle: 14, duration: 9000 });
  }

  /** Printer's dots, thinning out upwards. */
  private dots(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, colour: number, alpha: number): void {
    const g = this.add.graphics();
    g.fillStyle(colour, alpha);
    for (let row = 0; row * 6 < h; row++) {
      const r = 3.2 * (1 - (row * 6) / h);
      for (let i = 0; i * 6 < w; i++) g.fillRect(x + i * 6 + (row % 2) * 3 - r / 2, y + h - row * 6 - r / 2, r, r);
    }
    c.add(g);
  }

  private boss(x: number, y: number, h: number, anim: string): Phaser.GameObjects.Sprite {
    const tex = levelDef(this.level).theme.boss.texture;
    const s = this.add.sprite(x, y, tex).setOrigin(0.5, 1).setFlipX(true).play(`${tex}-${anim}`);
    return s.setScale(h / s.height);
  }

  // ------------------------------------------------------------------ the page
  private layout(): Panel[] {
    const th = levelDef(this.level).theme;
    const colour = th.boss.barColor;
    const shade = (amount: number) => Phaser.Display.Color.ValueToColor(colour).darken(amount).color;
    const [name, rank = ''] = th.boss.title.split(', ');
    return [
      { // where we are
        shape: [[10, 10], [382, 10], [352, 112], [10, 112]], ms: 2300, zoom: 1.62, at: [190, 74],
        build: (c) => {
          c.add(this.add.image(0, -20, th.sky).setOrigin(0));
          const far = this.add.tileSprite(0, -86, VIEW_W, 220, th.castle).setOrigin(0).setTint(th.castleTint).setTilePosition(200, 0);
          const near = this.add.tileSprite(0, 24, VIEW_W, 130, th.near).setOrigin(0);
          this.backs.push(far, near);
          c.add([far, near]);
          this.dots(c, 0, 60, 390, 54, INK, 0.5);
        },
        over: (c) => this.caption(c, 16, 16, this.words.place, 44),
      },
      { // the one who is playing has something to say about it
        shape: [[10, 120], [186, 120], [170, 236], [10, 236]], ms: 2500, zoom: 2.1, at: [152, 176],
        build: (c) => {
          this.rays(c, 62, 200, 0x2a6ac0, 0x4a92e0);
          const face = this.add.image(58, 240, `portrait-${this.hero}`).setOrigin(0.5, 1).setScale(1.12);
          c.add(face);
          this.dots(c, 0, 190, 190, 48, INK, 0.35);
          this.tweens.add({ targets: face, y: 236, yoyo: true, repeat: -1, duration: 420 });
        },
        over: (c) => this.bubble(c, 142, 148, this.words.lip[this.hero], 15, 86, 186),
      },
      { // the deal he made
        shape: [[196, 120], [350, 120], [315, 236], [180, 236]], ms: 3400, zoom: 2.05, at: [262, 178],
        build: (c) => {
          c.add(this.add.rectangle(170, 110, 200, 140, 0x1a0e30).setOrigin(0));
          const aura = this.add.image(270, 150, 'glow-pink').setBlendMode(Phaser.BlendModes.ADD).setScale(2.4).setTint(0xa070ff);
          const king = this.add.sprite(274, 224, 'king').setOrigin(0.5, 1).setScale(0.94).play('king-idle');
          const stone = this.add.image(246, 182, 'dawn-stone').setScale(1.4);
          const glow = this.add.image(246, 182, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(0.8);
          c.add([aura, king, this.boss(220, 212, 58, 'idle').setFlipX(false).setTint(0x4a3a70), glow, stone]);
          this.tweens.add({ targets: [stone, glow], y: 177, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
        },
        over: (c) => this.caption(c, 160, 200, this.words.deal, 26),
      },
      { // something gets up
        shape: [[10, 244], [313, 244], [282, 350], [10, 350]], ms: 1900, zoom: 1.75, at: [170, 292],
        build: (c) => {
          c.add(this.add.rectangle(0, 240, 330, 120, shade(55)).setOrigin(0));
          // his shadow, falling over all six of them
          c.add(this.boss(236, 372, 190, 'idle').setTintFill(INK).setAlpha(0.85));
          this.dots(c, 0, 290, 330, 64, INK, 0.5);
          (['floyd', 'alisha', 'mimi', 'brooklyn', 'sofia', 'michael'] as HeroId[]).forEach((id, i) => c.add(this.add.sprite(26 + i * 25, 348, `hero-${id}`).setOrigin(0.5, 1).setScale(id === this.hero ? 1.1 : 0.9).play(`${id}-idle`)));
        },
        over: (c) => { this.caption(c, 16, 250, this.words.wake, 28); this.noise(c, 238, 300, this.words.thud, 3, -9, 240); },
      },
      { // and it was never going to fit in the box
        shape: [[392, 10], [630, 10], [630, 350], [291, 350]], ms: 4200, zoom: 1, at: [VIEW_W / 2, VIEW_H / 2],
        build: (c) => {
          this.rays(c, 500, 170, shade(38), colour);
          this.dots(c, 280, 210, 360, 146, INK, 0.55);
        },
        over: (c) => {
          const b = this.boss(492, 346, 276, 'roar');
          const full = b.scale;
          b.setScale(full * 0.4).setOrigin(0.5, 1);
          const burst = { snowburst: 'dot-snow', plasma: 'dot-green', soul: 'dot-soul', petals: 'dot-petal', splash: 'dot-cyan' }[th.boss.burst];
          c.add([b, this.add.particles(492, 190, burst, { speed: { min: 60, max: 260 }, lifespan: 1300, frequency: 30, scale: { start: 3, end: 0 } })]);
          this.tweens.add({ targets: b, scale: full, duration: 240, ease: 'Back.easeOut' });
          this.tweens.add({ targets: b, scale: full * 1.05, delay: 260, duration: 3600 });
          audio.sfx('roar');
          this.noise(c, 408, 62, this.words.sound, 4, -10, 200);
          this.bubble(c, 556, 52, storyFor(this.level).taunt, 20, 516, 100);
          // his name, across the bottom of the page, on a strip of its own
          const strip = this.add.container(VIEW_W, 0);
          const n = text(this, 606, 296, name, { font: 'gold', scale: 4, align: 'right' });
          if (n.width > 300) n.setScale(3).setY(302);
          const r = text(this, 606, 330, rank, { font: 'ice', scale: 1.5, align: 'right' });
          const w = Math.max(n.width, r.width) + 40;
          const g = this.add.graphics();
          g.fillStyle(INK).fillPoints([{ x: 640 - w, y: 288 }, { x: 640, y: 282 }, { x: 640, y: 352 }, { x: 618 - w, y: 352 }], true);
          strip.add([g, n, r]);
          c.add(strip);
          this.tweens.add({ targets: strip, x: 0, delay: 420, duration: 260, ease: 'Cubic.easeOut', onComplete: () => { audio.sfx('thud'); this.cameras.main.shake(140, 0.008); } });
        },
      },
    ];
  }
}
