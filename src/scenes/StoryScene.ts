/**
 * A short story film: letterboxed, acted by the heroes' own sprites, with
 * portraits and typed-out speech. The words live in story/story.ts. Any
 * button finishes the line, then moves on; BACK or SKIP leaves the film.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, type HeroId } from '../characters/definitions';
import { Controls } from '../systems/controls';
import { settings, saveSettings } from '../systems/settings';
import { levelDef } from '../levels';
import { storyFor, DAWN_STONES, type Line, type Shot } from '../story/story';
import { text, wrap } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';

export type FilmPart = 'intro' | 'outro';

export interface FilmData {
  level: number;
  part: FilmPart;
  /** where to go when it ends */
  next: { scene: string; data?: object };
}

export const filmId = (level: number, part: FilmPart): string => `${level}-${part}`;

/** Go to `next`, by way of the film if the player has not seen it yet. */
export function withFilm(scene: Phaser.Scene, film: FilmData): void {
  if (settings().films.includes(filmId(film.level, film.part))) scene.scene.start(film.next.scene, film.next.data);
  else scene.scene.start('story', film);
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

    this.add.rectangle(0, 0, VIEW_W, BAR, 0x000000).setOrigin(0);
    this.add.image(VIEW_W / 2, BOX_Y, addPanel(this, 560, 92, 0x141633));
    this.portrait = this.add.image(88, BOX_Y, 'portrait-brooklyn').setScale(0.8);
    this.bossFace = this.add.sprite(88, BOX_Y + 38, th.boss.texture).setOrigin(0.5, 1).setScale(0.8);
    this.nameText = text(this, 140, BOX_Y - 32, '', { font: 'gold' });
    this.speech = text(this, 140, BOX_Y - 16, '', { scale: 1.5 });
    this.more = text(this, 584, BOX_Y + 28, '>', { font: 'gold', align: 'right' });
    this.tweens.add({ targets: this.more, x: 588, yoyo: true, repeat: -1, duration: 300 });
    const skip = text(this, VIEW_W - 12, 12, 'SKIP >>', { font: 'ice', align: 'right' }).setInteractive({ useHandCursor: true });
    skip.input!.hitArea.setTo(-24, -14, skip.width + 48, skip.height + 28);
    skip.on('pointerup', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.leave();
    });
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
    this.bossFace.setVisible(line.who === 'boss' || line.who === 'king');
    if (line.who === 'boss') this.bossFace.setTexture(th.boss.texture).play(`${th.boss.texture}-idle`);
    if (line.who === 'king') this.bossFace.setTexture('king').play('king-idle');
    const narrator = line.who === 'story';
    const name = hero ? HEROES[hero].name : line.who === 'boss' ? th.boss.title.split(',')[0] : line.who === 'king' ? 'The Hollow King' : '';
    this.nameText.setText(name.toUpperCase());
    this.speech.setFont(narrator ? 'font-ice' : 'font').setX(narrator ? 60 : 140);
    this.full = wrap(line.text.toUpperCase(), narrator ? 56 : 48);
    this.shown = 0;
    this.speech.setText('');
    // whoever is speaking gives a little hop
    const s = hero && this.cast.get(hero);
    if (s) this.tweens.add({ targets: s, y: FEET - 9, yoyo: true, duration: 110, repeat: 1, ease: 'Quad.easeOut' });
  }

  // ------------------------------------------------------------------ the stage
  private setStage(shot: Shot): void {
    this.shot = shot;
    this.stage.removeAll(true);
    this.cast.clear();
    this.cameras.main.flash(160, 5, 4, 12);
    const th = levelDef(this.film.level).theme;
    if (shot === 'king') this.kingShot();
    else if (shot === 'stone') this.stoneShot();
    else if (shot === 'ship') this.shipShot();
    else if (shot === 'rumshop') this.rumShopShot();
    else if (shot === 'boss' || shot === 'beaten') {
      this.heroes(70, 40, false, 1.5);
      const b = this.add.sprite(500, FEET, th.boss.texture).setOrigin(0.5, 1).setScale(2).setFlipX(true);
      this.stage.add(b);
      if (shot === 'boss') b.play(`${th.boss.texture}-roar`).chain(`${th.boss.texture}-idle`);
      else {
        b.play(`${th.boss.texture}-hurt`);
        this.tweens.add({ targets: b, y: FEET + 8, alpha: 0.55, duration: 900, yoyo: true, repeat: -1 });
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
    }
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
    const id = filmId(this.film.level, this.film.part);
    if (!settings().films.includes(id)) saveSettings({ films: [...settings().films, id] });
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
