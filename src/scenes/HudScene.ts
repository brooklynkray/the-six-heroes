/**
 * Heads-up display, drawn in its own scene on top of the game so it never
 * scrolls or zooms. Shows hearts, lives, coins, score, level, key, the POW
 * meter for the special, section banners, toasts, the boss bar and, on
 * touch screens, the on-screen buttons.
 */
import { maxHearts } from '../systems/upgrades';
import Phaser from 'phaser';
import { VIEW_W, VIEW_H, DEPTH } from '../config';
import type { GameScene } from './GameScene';
import { HEROES, HERO_ORDER, type HeroId } from '../characters/definitions';
import { GAUGE_MAX } from '../systems/team';
import { text, wrap } from '../ui/text';
import { TouchControls, TOUCH_PAUSE } from '../ui/TouchControls';
import { isTouchDevice } from '../systems/controls';
import { settings } from '../systems/settings';
import { audio } from '../audio/Audio';
import { toggleFullscreen, canFullscreen } from '../systems/fullscreen';
import { PartyHud } from '../ui/PartyHud';
import { fullscreenHelp, showGuide } from '../ui/fullscreenGuide';

export class HudScene extends Phaser.Scene {
  private gs!: GameScene;
  private hearts: Phaser.GameObjects.Image[] = [];
  private livesText!: Phaser.GameObjects.BitmapText;
  private coinText!: Phaser.GameObjects.BitmapText;
  private scoreText!: Phaser.GameObjects.BitmapText;
  private keyIcon!: Phaser.GameObjects.Image;
  /** Star Cores (level 2): dim until collected */
  private coreIcons: Phaser.GameObjects.Image[] = [];
  private powBar!: Phaser.GameObjects.Rectangle;
  private powLabel!: Phaser.GameObjects.BitmapText;
  private bossBar!: Phaser.GameObjects.Container;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private face!: Phaser.GameObjects.Image;
  private faces: { img: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Rectangle }[] = [];
  private teamBar!: Phaser.GameObjects.Rectangle;
  private teamLabel!: Phaser.GameObjects.BitmapText;
  private comboText!: Phaser.GameObjects.BitmapText;
  private comboBar!: Phaser.GameObjects.Rectangle;
  private lastCombo = 0;
  private bubble: Phaser.GameObjects.Container | null = null;
  private card: Phaser.GameObjects.Container | null = null;
  /** what the boss's entrance hid, to bring back afterwards */
  private hidden: Phaser.GameObjects.GameObject[] = [];
  private touch: TouchControls | null = null;
  private party: PartyHud | null = null;
  private toastQueue: string[] = [];
  private toastBusy = false;

  constructor() {
    super('hud');
  }

  init(data: { game: GameScene }): void {
    this.gs = data.game;
    this.hearts = [];
    this.toastQueue = [];
    this.toastBusy = false;
    this.toastText = null;
    this.faces = [];
    this.bubble = this.card = null;
    this.lastCombo = 0;
  }

  create(): void {
    const g = this.gs;
    const def = g.player.def;

    // top-left: portrait, hearts, POW meter
    this.add.rectangle(4, 4, 150, 56, 0x0b0d26, 0.65).setOrigin(0).setStrokeStyle(1, 0xf4c542, 0.6);
    this.face = this.add.image(6, 6, `portrait-${def.id}`).setOrigin(0).setScale(0.44).setCrop(4, 6, 72, 88);
    const mostHearts = Math.max(...HERO_ORDER.map((id) => maxHearts(id)));
    for (let i = 0; i < mostHearts; i++) {
      this.hearts.push(this.add.image(48 + i * 13, 10, 'heart', 0).setOrigin(0));
    }
    this.powLabel = text(this, 48, 26, 'POW', { font: 'gold' });
    this.add.rectangle(70, 27, 76, 7, 0x1a1030).setOrigin(0).setStrokeStyle(1, 0x120c18);
    this.powBar = this.add.rectangle(71, 28, 74, 5, 0xff8ac8).setOrigin(0);
    // the TEAM gauge, and everybody's faces: tap one to swap to them
    this.teamLabel = text(this, 48, 37, 'TEAM', { font: 'gold' });
    this.add.rectangle(76, 38, 70, 7, 0x1a1030).setOrigin(0).setStrokeStyle(1, 0x120c18);
    this.teamBar = this.add.rectangle(77, 39, 0, 5, 0xffa040).setOrigin(0);
    HERO_ORDER.forEach((id, i) => {
      const x = 16 + i * 25;
      const ring = this.add.rectangle(x, 74, 23, 25, 0x0b0d26, 0.65).setStrokeStyle(1, 0x5f6f95, 0.8);
      const img = this.add.image(x, 76, `portrait-${id}`).setScale(0.28).setCrop(4, 4, 72, 78);
      ring.setInteractive({ useHandCursor: true }).on('pointerdown', () => g.pickHero(i));
      this.faces.push({ img, ring });
    });
    this.showHero();
    this.livesText = text(this, 48, 49, '');

    // hits in a row
    this.comboText = text(this, VIEW_W - 10, 100, '', { align: 'right', font: 'gold', scale: 2 });
    this.comboBar = this.add.rectangle(VIEW_W - 10, 118, 0, 3, 0xffd86a).setOrigin(1, 0);

    // top-right: score and coins
    this.scoreText = text(this, VIEW_W - 8, 6, '', { align: 'right', font: 'gold' });
    this.add.image(VIEW_W - 60, 23, g.theme.coin.texture, 0).setOrigin(0.5);
    this.coinText = text(this, VIEW_W - 8, 20, '', { align: 'right' });
    this.keyIcon = this.add.image(VIEW_W - 96, 23, 'key').setVisible(false);
    this.coreIcons = [];
    for (let i = 0; i < g.coresTotal; i++) this.coreIcons.push(this.add.image(VIEW_W - 84 - (g.coresTotal - 1 - i) * 16, 23, g.theme.relic.texture, g.theme.relic.texture === 'beacon' ? 1 : 0).setAlpha(0.3).setTint(0x4a4a6a));
    text(this, VIEW_W / 2, 6, g.level.name, { align: 'center', font: 'ice' }).setAlpha(0.8);

    // boss bar
    this.bossBar = this.add.container(VIEW_W / 2, 40).setVisible(false);
    this.bossBar.add(this.add.rectangle(0, 0, 304, 12, 0x0b0d26, 0.85).setStrokeStyle(1, 0x9fe3ff));
    this.bossFill = this.add.rectangle(-150, 0, 300, 8, g.theme.boss.barColor).setOrigin(0, 0.5);
    this.bossBar.add(this.bossFill);
    this.bossBar.add(text(this, 0, 8, g.theme.boss.title, { align: 'center', font: 'ice' }));

    // touch controls
    const t = settings().touch;
    const touchOn = t === 'on' || (t === 'auto' && isTouchDevice());
    if (touchOn) this.touch = new TouchControls(this);
    this.party = g.mates ? new PartyHud(this, g, g.mates) : null;

    // fullscreen button (next to the touch pause button on phones and tablets)
    const help = fullscreenHelp();
    if (canFullscreen(this) || help) {
      const fx = touchOn ? TOUCH_PAUSE.x - 38 : VIEW_W - 26;
      const fy = touchOn ? TOUCH_PAUSE.y : 42;
      const w = touchOn ? 28 : 22;
      const h = touchOn ? 24 : 16;
      const fs = this.add.rectangle(fx, fy, w, h, 0x0b0d26, 0.5).setStrokeStyle(1, 0xffffff, 0.6).setInteractive({ useHandCursor: true });
      // bigger invisible hit area for fingers
      fs.input!.hitArea.setTo(-8, -8, w + 16, h + 16);
      const icon = this.add.graphics();
      icon.lineStyle(2, 0xffffff, 0.9);
      const a = w / 2 - 5;
      const b = h / 2 - 5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        icon.beginPath();
        icon.moveTo(fx + sx * a, fy + sy * b - sy * 4);
        icon.lineTo(fx + sx * a, fy + sy * b);
        icon.lineTo(fx + sx * a - sx * 4, fy + sy * b);
        icon.strokePath();
      }
      fs.on('pointerup', () => {
        if (!help) {
          toggleFullscreen(this);
          return;
        }
        // iPhone / in-app browser: pause the game and show how to go fullscreen
        if (!g.levelDone && !this.scene.isPaused('game')) g.openPause();
        showGuide(help);
      });
    }
    this.input.keyboard?.on('keydown-F', () => toggleFullscreen(this));
    this.input.keyboard?.on('keydown-M', () => audio.toggleMute());

    g.events.on('toast', this.toast, this);
    g.events.on('toast-now', this.toastNow, this);
    g.events.on('section', this.sectionBanner, this);
    g.events.on('boss', (on: boolean) => {
      for (const o of this.hidden) if (o.active) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
      this.hidden = [];
      this.bossBar.setVisible(on);
      this.card?.destroy();
      this.card = null;
    });
    g.events.on('tagged', this.showHero, this);
    g.events.on('say', this.say, this);
    g.events.on('cheer', this.cheer, this);
    g.events.on('strike', this.strikeCard, this);
    g.events.on('boss-intro', this.bossCard, this);
    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => {
      g.events.off('toast', this.toast, this);
      g.events.off('toast-now', this.toastNow, this);
      g.events.off('section', this.sectionBanner, this);
      for (const [ev, fn] of [['tagged', this.showHero], ['say', this.say], ['cheer', this.cheer], ['strike', this.strikeCard], ['boss-intro', this.bossCard]] as const) g.events.off(ev, fn as (...a: never[]) => void, this);
      g.events.off('boss');
      this.touch?.destroy();
    });
  }

  /** Whoever is playing now: big portrait, and their face lit up in the line-up. */
  private showHero(): void {
    const id = this.gs.player.def.id;
    this.face.setTexture(`portrait-${id}`).setCrop(4, 6, 72, 88);
    this.faces.forEach((f, i) => {
      const on = HERO_ORDER[i] === id;
      f.ring.setStrokeStyle(on ? 2 : 1, on ? 0xf4c542 : 0x5f6f95, on ? 1 : 0.8);
      f.img.setAlpha(on ? 1 : 0.6);
    });
    this.party?.markFaces(this.faces);
  }

  /** A hero says something: a small box under the top of the screen, out of the way of the action. */
  private say(line: { who: HeroId; text: string }): void {
    this.bubble?.destroy();
    const msg = wrap(line.text.toUpperCase(), 44);
    const h = 30 + (msg.split('\n').length - 1) * 10;
    const c = this.add.container(VIEW_W / 2, 58).setAlpha(0).setDepth(DEPTH.hud + 2);
    c.add(this.add.rectangle(0, h / 2, 318, h, 0x0b0d26, 0.85).setStrokeStyle(1, 0x9fe3ff));
    c.add(this.add.image(-142, h / 2, `portrait-${line.who}`).setScale(0.3));
    c.add(text(this, -122, 5, HEROES[line.who].name, { font: 'gold' }));
    c.add(text(this, -122, 16, msg));
    this.bubble = c;
    this.tweens.add({ targets: c, alpha: 1, duration: 200, hold: 3800, yoyo: true, onComplete: () => { c.destroy(); if (this.bubble === c) this.bubble = null; } });
  }

  private cheer(word: string): void {
    const t = text(this, VIEW_W - 10, 126, word, { align: 'right', font: 'ice', scale: 2 });
    this.tweens.add({ targets: t, y: 140, alpha: 0, delay: 500, duration: 500, onComplete: () => t.destroy() });
  }

  /** All six faces slam in for the team strike. */
  private strikeCard(): void {
    const c = this.add.container(0, 0).setDepth(DEPTH.hud + 20);
    c.add(this.add.rectangle(VIEW_W / 2, 60, VIEW_W, 92, 0x0b0d26, 0.9).setStrokeStyle(2, 0xffa040));
    HERO_ORDER.forEach((id, i) => {
      const img = this.add.image(72 + i * 99, i % 2 ? 220 : -100, `portrait-${id}`).setScale(0.9);
      c.add(img);
      this.tweens.add({ targets: img, y: 60, delay: i * 45, duration: 180, ease: 'Back.easeOut' });
    });
    const t = text(this, VIEW_W / 2, 112, 'SIX HEROES STRIKE!', { font: 'gold', scale: 3, align: 'center' }).setScale(0.5);
    c.add(t);
    this.tweens.add({ targets: t, scale: 3, delay: 250, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, delay: 1500, duration: 300, onComplete: () => c.destroy() });
  }

  /** His name was on the comic page: now two black bars, and the bell. */
  private bossCard(): void {
    // clear the screen for him
    this.hidden = this.children.list.filter((o) => (o as unknown as Phaser.GameObjects.Components.Visible).visible);
    for (const o of this.hidden) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(false);
    const c = this.add.container(0, 0).setDepth(DEPTH.hud + 20);
    const top = this.add.rectangle(0, -40, VIEW_W, 40, 0x000000).setOrigin(0);
    const bottom = this.add.rectangle(0, VIEW_H, VIEW_W, 40, 0x000000).setOrigin(0);
    const fight = text(this, VIEW_W / 2, 270, 'FIGHT!', { font: 'gold', scale: 5 }).setOrigin(0.5).setScale(14).setAlpha(0);
    c.add([top, bottom, fight]);
    this.tweens.add({ targets: top, y: 0, duration: 250 });
    this.tweens.add({ targets: bottom, y: VIEW_H - 40, duration: 250 });
    this.tweens.add({ targets: fight, scale: 5, alpha: 1, delay: 1050, duration: 170, ease: 'Quad.easeIn', onComplete: () => audio.sfx('slam') });
    this.card = c;
  }

  private toast(msg: string): void {
    this.toastQueue.push(msg);
    this.nextToast();
  }

  /** Something to read right now (a boss's tell): skip whatever is waiting. */
  private toastNow(msg: string): void {
    this.toastQueue = [msg];
    if (this.toastText) {
      this.tweens.killTweensOf(this.toastText);
      this.toastText.destroy();
      this.toastText = null;
    }
    this.toastBusy = false;
    this.nextToast();
  }

  private toastText: Phaser.GameObjects.BitmapText | null = null;

  private nextToast(): void {
    if (this.toastBusy || !this.toastQueue.length) return;
    this.toastBusy = true;
    const msg = this.toastQueue.shift()!;
    // below whoever is talking
    const y = this.bubble ? 106 : 84;
    const t = text(this, VIEW_W / 2, y + 8, msg, { align: 'center', font: 'gold', scale: 2 }).setAlpha(0).setDepth(DEPTH.hud);
    this.toastText = t;
    this.tweens.add({
      targets: t, alpha: 1, y, duration: 200, hold: 1300, yoyo: true,
      onComplete: () => {
        if (this.toastText === t) this.toastText = null;
        t.destroy();
        this.toastBusy = false;
        this.nextToast();
      },
    });
  }

  private sectionBanner(name: string): void {
    const c = this.add.container(VIEW_W / 2, 132).setAlpha(0);
    const w = name.length * 12 + 60;
    c.add(this.add.rectangle(0, 8, w, 34, 0x0b0d26, 0.75).setStrokeStyle(1, 0xf4c542));
    c.add(text(this, 0, -2, name, { align: 'center', font: 'gold', scale: 2 }));
    this.tweens.add({ targets: c, alpha: 1, duration: 300, hold: 1800, yoyo: true, onComplete: () => c.destroy() });
  }

  update(): void {
    const g = this.gs;
    const p = g.player;
    this.party?.update(!!this.card, this.faces);
    if (!p || this.card) return;
    this.hearts.forEach((h, i) => h.setVisible(i < p.maxHealth).setFrame(i < p.health ? 0 : 2));
    this.livesText.setText(g.mates ? `FALLS ${g.deaths}` : `${p.def.name.toUpperCase()} X${g.lives}`);
    this.scoreText.setText(`${g.score}`.padStart(7, '0'));
    this.coinText.setText(`${g.coins}`);
    this.keyIcon.setVisible(g.hasKey);
    this.coreIcons.forEach((c, i) => {
      if (i < g.cores && c.alpha < 1) {
        c.setAlpha(1).clearTint();
        this.tweens.add({ targets: c, scale: { from: 2, to: 1 }, duration: 400, ease: 'Back.easeOut' });
      }
    });
    const ch = p.specialCharge;
    this.powBar.width = 74 * ch;
    const ready = ch >= 1;
    this.powBar.setFillStyle(ready ? (Math.floor(this.time.now / 150) % 2 ? 0xffffff : 0xff8ac8) : 0x9a4a7a);
    this.powLabel.setFont(ready ? 'font-gold' : 'font');
    const full = g.gauge >= GAUGE_MAX;
    this.teamBar.width = 68 * (g.gauge / GAUGE_MAX);
    this.teamBar.setFillStyle(full ? (Math.floor(this.time.now / 120) % 2 ? 0xffffff : 0xffd86a) : 0xc8702a);
    this.teamLabel.setFont(full ? 'font-gold' : 'font');
    const combo = g.combo.live(this.time.now);
    if (combo !== this.lastCombo) {
      this.comboText.setText(combo >= 3 ? `${combo} HITS` : '');
      if (combo > this.lastCombo && combo >= 3) this.tweens.add({ targets: this.comboText, scale: { from: 2.8, to: 2 }, duration: 140 });
      this.lastCombo = combo;
    }
    this.comboBar.width = combo >= 3 ? 70 * g.combo.left(this.time.now) : 0;
    if (g.boss && this.bossBar.visible) {
      this.bossFill.width = 300 * Math.max(0, g.boss.hp / g.boss.cfg.hp);
      // shielded: the bar shows the shield's cyan, flickering
      this.bossFill.setFillStyle(g.boss.shielded ? (Math.floor(this.time.now / 200) % 2 ? 0x6affe8 : 0x9ffcff) : g.theme.boss.barColor);
    }
    if (this.touch) {
      this.registry.set('powReady', ready);
      this.registry.set('teamReady', full);
      this.touch.setEnabled(!this.scene.isPaused('game') && !g.menuOpen && !g.levelDone);
      this.touch.update();
    }
  }
}
