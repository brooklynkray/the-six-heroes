/**
 * Heads-up display, drawn in its own scene on top of the game so it never
 * scrolls or zooms. Shows hearts, lives, coins, score, level, key, the POW
 * meter for the special, section banners, toasts, the boss bar and, on
 * touch screens, the on-screen buttons.
 */
import Phaser from 'phaser';
import { VIEW_W, DEPTH } from '../config';
import type { GameScene } from './GameScene';
import { text } from '../ui/text';
import { TouchControls, TOUCH_PAUSE } from '../ui/TouchControls';
import { isTouchDevice } from '../systems/controls';
import { settings } from '../systems/settings';
import { audio } from '../audio/Audio';
import { toggleFullscreen, canFullscreen } from '../systems/fullscreen';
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
  private touch: TouchControls | null = null;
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
  }

  create(): void {
    const g = this.gs;
    const def = g.player.def;

    // top-left: portrait, hearts, POW meter
    this.add.rectangle(4, 4, 150, 46, 0x0b0d26, 0.65).setOrigin(0).setStrokeStyle(1, 0xf4c542, 0.6);
    this.add.image(6, 6, `portrait-${def.id}`).setOrigin(0).setScale(0.44).setCrop(4, 6, 72, 88);
    for (let i = 0; i < def.maxHealth; i++) {
      this.hearts.push(this.add.image(48 + i * 13, 10, 'heart', 0).setOrigin(0));
    }
    this.powLabel = text(this, 48, 26, 'POW', { font: 'gold' });
    this.add.rectangle(70, 27, 76, 7, 0x1a1030).setOrigin(0).setStrokeStyle(1, 0x120c18);
    this.powBar = this.add.rectangle(71, 28, 74, 5, 0xff8ac8).setOrigin(0);
    this.livesText = text(this, 48, 38, '');

    // top-right: score and coins
    this.scoreText = text(this, VIEW_W - 8, 6, '', { align: 'right', font: 'gold' });
    this.add.image(VIEW_W - 60, 23, g.theme.coin.texture, 0).setOrigin(0.5);
    this.coinText = text(this, VIEW_W - 8, 20, '', { align: 'right' });
    this.keyIcon = this.add.image(VIEW_W - 96, 23, 'key').setVisible(false);
    this.coreIcons = [];
    for (let i = 0; i < g.coresTotal; i++) this.coreIcons.push(this.add.image(VIEW_W - 84 - (g.coresTotal - 1 - i) * 16, 23, g.theme.relic.texture, 0).setAlpha(0.3).setTint(0x4a4a6a));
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
    g.events.on('boss', (on: boolean) => this.bossBar.setVisible(on));
    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => {
      g.events.off('toast', this.toast, this);
      g.events.off('toast-now', this.toastNow, this);
      g.events.off('section', this.sectionBanner, this);
      g.events.off('boss');
      this.touch?.destroy();
    });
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
    const t = text(this, VIEW_W / 2, 92, msg, { align: 'center', font: 'gold', scale: 2 }).setAlpha(0).setDepth(DEPTH.hud);
    this.toastText = t;
    this.tweens.add({
      targets: t, alpha: 1, y: 84, duration: 200, hold: 1300, yoyo: true,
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
    if (!p) return;
    this.hearts.forEach((h, i) => h.setFrame(i < p.health ? 0 : 2));
    this.livesText.setText(`${p.def.name.toUpperCase()} X${g.lives}`);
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
    if (g.boss && this.bossBar.visible) {
      this.bossFill.width = 300 * Math.max(0, g.boss.hp / g.boss.cfg.hp);
      // shielded: the bar shows the shield's cyan, flickering
      this.bossFill.setFillStyle(g.boss.shielded ? (Math.floor(this.time.now / 200) % 2 ? 0x6affe8 : 0x9ffcff) : g.theme.boss.barColor);
    }
    if (this.touch) {
      this.registry.set('powReady', ready);
      this.touch.setEnabled(!this.scene.isPaused('game') && !g.levelDone);
      this.touch.update();
    }
  }
}
