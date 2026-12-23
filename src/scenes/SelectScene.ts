/**
 * Character select: the "that's me!" screen. A big framed portrait of the
 * chosen hero, their animated sprite showing off on a pedestal, flag,
 * stats and special move, and a row of all the portraits to browse.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, HERO_ORDER, type HeroId } from '../characters/definitions';
import { Controls } from '../systems/controls';
import { text, wrap } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { settings, saveSettings } from '../systems/settings';
import { withFilm } from './StoryScene';
import { autoFullscreen } from '../systems/fullscreen';

/** Backdrop colour behind each portrait, from their outfit and homeland. */
export const ACCENT: Record<HeroId, number> = { brooklyn: 0x2f4f8a, floyd: 0x1f6a46, alisha: 0x8a3768, sofia: 0x4e2a7e, michael: 0x7a1622, mimi: 0xa8121e };

const STAT_COLORS: Record<string, number> = { power: 0xe8344a, speed: 0x4ad6ff, health: 0x5ae07a, range: 0xf4c542 };

export class SelectScene extends Phaser.Scene {
  private controls!: Controls;
  private index = 0;
  private portrait!: Phaser.GameObjects.Image;
  private hero!: Phaser.GameObjects.Sprite;
  private info!: Phaser.GameObjects.Container;
  private thumbs: { frame: Phaser.GameObjects.Image; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Rectangle }[] = [];
  private locked = false;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private backGlow!: Phaser.GameObjects.Image;
  private showTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('select');
  }

  create(): void {
    this.locked = false;
    this.thumbs = [];
    this.index = Math.max(0, HERO_ORDER.indexOf(settings().lastHero));

    // --- atmosphere: dungeon wall, torches, drifting embers
    this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'bg-dungeon').setOrigin(0).setAlpha(0.85);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05040c, 0.35).setOrigin(0);
    for (const x of [26, VIEW_W - 26]) {
      this.add.image(x, 70, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.6);
      this.add.sprite(x, 92, 'torch').setOrigin(0.5, 1).play('torch');
    }
    this.add.particles(0, VIEW_H, 'dot-gold', {
      x: { min: 0, max: VIEW_W }, lifespan: 5000, speedY: { min: -20, max: -45 }, speedX: { min: -8, max: 8 },
      frequency: 120, alpha: { start: 0.9, end: 0 }, scale: { min: 0.5, max: 1 },
    });

    const title = text(this, VIEW_W / 2, 8, 'CHOOSE YOUR HERO', { font: 'gold', scale: 2, align: 'center' });
    this.tweens.add({ targets: title, alpha: 0.75, yoyo: true, repeat: -1, duration: 900 });

    // --- big portrait in an ornate frame
    this.add.image(122, 140, addPanel(this, 184, 216, 0x141633));
    this.backdrop = this.add.rectangle(122, 140, 172, 204, ACCENT.brooklyn);
    this.backGlow = this.add.image(122, 120, 'glow-ice').setScale(2.6).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.add.image(122, 140, 'glow-ice').setScale(2.4).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD);
    this.portrait = this.add.image(122, 140, `portrait-${HERO_ORDER[this.index]}`).setScale(2);

    // --- pedestal with the live hero
    const ped = this.add.graphics();
    ped.fillStyle(0x3e3f5c).fillRect(236, 250, 64, 10);
    ped.fillStyle(0x5f6f95).fillRect(236, 250, 64, 2);
    ped.fillStyle(0x2a2b44).fillRect(242, 260, 52, 22);
    ped.fillStyle(0xf4c542).fillRect(242, 268, 52, 2);
    this.add.image(268, 200, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.3).setAlpha(0.6);
    this.hero = this.add.sprite(268, 252, 'hero-brooklyn').setOrigin(0.5, 1).setScale(2);

    // --- info panel
    this.add.image(468, 152, addPanel(this, 324, 220));
    this.info = this.add.container(0, 0);

    // --- thumbnails of every hero, centred between the < and > buttons
    const n = HERO_ORDER.length;
    HERO_ORDER.forEach((id, i) => {
      const x = Math.round(327 + (i - (n - 1) / 2) * 52);
      const y = 316;
      const glow = this.add.rectangle(x, y, 50, 62, 0xf4c542, 0).setStrokeStyle(2, 0xf4c542, 0);
      const frame = this.add.image(x, y, addPanel(this, 48, 60, 0x202448));
      const img = this.add.image(x, y - 1, `portrait-${id}`).setScale(0.5).setCrop(0, 0, 80, 92);
      for (const o of [frame, img]) {
        o.setInteractive({ useHandCursor: true });
        o.on('pointerup', () => (this.index === i ? this.confirm() : this.choose(i)));
      }
      this.thumbs.push({ frame, img, glow });
    });

    // --- touch / mouse buttons
    const mkBtn = (x: number, y: number, label: string, fn: () => void, w = 36) => {
      const b = this.add.image(x, y, addPanel(this, w, 26, 0x2b2f5c)).setInteractive({ useHandCursor: true });
      const t = text(this, x, y - 4, label, { font: 'gold', align: 'center' });
      b.on('pointerup', fn);
      b.on('pointerover', () => t.setFont('font'));
      b.on('pointerout', () => t.setFont('font-gold'));
      return b;
    };
    mkBtn(150, 316, '<', () => this.choose((this.index + HERO_ORDER.length - 1) % HERO_ORDER.length));
    mkBtn(VIEW_W - 136, 316, '>', () => this.choose((this.index + 1) % HERO_ORDER.length));
    mkBtn(VIEW_W - 64, 316, 'START!', () => this.confirm(), 74);
    mkBtn(48, 316, 'BACK', () => this.back(), 60);

    this.controls = new Controls(this);
    this.input.on('pointerup', () => autoFullscreen(this));
    this.show(true);
    this.cameras.main.fadeIn(400);
    audio.playMusic('title');
  }

  private choose(i: number): void {
    if (this.locked || i === this.index) return;
    const dir = i > this.index ? 1 : -1;
    this.index = i;
    audio.sfx('menuMove');
    this.show(false, dir);
  }

  private show(first: boolean, dir = 1): void {
    const id = HERO_ORDER[this.index];
    const def = HEROES[id];

    // portrait slides and flashes in
    this.portrait.setTexture(`portrait-${id}`);
    this.backdrop.setFillStyle(ACCENT[id]);
    this.backGlow.setTint(ACCENT[id] | 0x404040);
    if (!first) {
      this.portrait.setX(122 + dir * 30).setAlpha(0);
      this.tweens.add({ targets: this.portrait, x: 122, alpha: 1, duration: 220, ease: 'Back.easeOut' });
      this.cameras.main.flash(120, 255, 255, 255, false);
    }

    // hero sprite shows off: idle, attack, idle, special...
    this.showTimer?.remove();
    this.hero.setTexture(`hero-${id}`).play(`${id}-idle`);
    let step = 0;
    this.showTimer = this.time.addEvent({
      delay: 1500,
      loop: true,
      callback: () => {
        const seq = ['attack', 'idle', 'special', 'idle', 'run', 'idle'];
        const a = seq[step++ % seq.length];
        this.hero.play(`${id}-${a}`);
        if (a === 'attack' || a === 'special') this.hero.once('animationcomplete', () => this.hero.play(`${id}-idle`));
      },
    });

    // info panel content
    this.info.removeAll(true);
    const L = 318;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.info.add(o) as unknown as T;
    add(text(this, L, 58, def.name, { font: 'gold', scale: 3 }));
    add(text(this, L, 86, def.title, { font: 'ice' }));
    add(this.add.image(L + 8, 106, `flag-${def.homeland}`).setScale(1));
    add(text(this, L + 22, 102, def.homelandName));
    const bars: [keyof typeof def.bars, string][] = [['power', 'POWER'], ['speed', 'SPEED'], ['health', 'HEALTH'], ['range', 'RANGE']];
    bars.forEach(([k, label], i) => {
      const y = 122 + i * 13;
      add(text(this, L, y, label));
      for (let b = 0; b < 5; b++) {
        const on = b < def.bars[k];
        add(this.add.rectangle(L + 60 + b * 15, y + 3, 12, 7, on ? STAT_COLORS[k] : 0x2a2b44).setStrokeStyle(1, 0x120c18));
      }
    });
    add(text(this, L, 178, `SPECIAL: ${def.special.name}`, { font: 'gold' }));
    add(text(this, L, 192, wrap(def.special.description, 48)));
    add(text(this, L, 218, wrap(def.blurb.join(' '), 50), { font: 'ice' }));

    // thumbnails
    this.thumbs.forEach((t, i) => {
      const on = i === this.index;
      this.tweens.killTweensOf([t.frame, t.img]);
      this.tweens.add({ targets: [t.frame, t.img], y: on ? 308 : 316, duration: 160, ease: 'Sine.easeOut' });
      t.img.setAlpha(on ? 1 : 0.55);
      t.glow.setStrokeStyle(2, 0xf4c542, on ? 1 : 0).setY(308);
    });
  }

  private confirm(): void {
    if (this.locked) return;
    this.locked = true;
    const id: HeroId = HERO_ORDER[this.index];
    saveSettings({ lastHero: id });
    audio.sfx('victory');
    this.showTimer?.remove();
    this.hero.play(`${id}-special`);
    this.cameras.main.flash(250, 255, 240, 200);
    const ready = text(this, 268, 150, 'READY!', { font: 'gold', scale: 3, align: 'center' }).setScale(0.5);
    this.tweens.add({ targets: ready, scale: 3, duration: 300, ease: 'Back.easeOut' });
    this.time.delayedCall(1100, () => {
      this.cameras.main.fadeOut(400);
      this.time.delayedCall(420, () => (settings().unlocked >= 2 ? this.scene.start('levels', { hero: id }) : withFilm(this, { level: 1, part: 'intro', next: { scene: 'game', data: { hero: id, level: 1 } } })));
    });
  }

  private back(): void {
    if (this.locked) return;
    this.locked = true;
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(260, () => this.scene.start('title'));
  }

  update(): void {
    this.controls.update();
    const c = this.controls;
    if (c.pressed('left')) this.choose((this.index + HERO_ORDER.length - 1) % HERO_ORDER.length);
    if (c.pressed('right')) this.choose((this.index + 1) % HERO_ORDER.length);
    if (c.pressed('confirm')) this.confirm();
    if (c.pressed('back')) this.back();
  }
}
