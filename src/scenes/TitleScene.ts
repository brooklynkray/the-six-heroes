/**
 * Title screen. First launch plays a short intro: lightning, the logo slams
 * down, the ribbon unrolls and the six heroes leap onto the snowy ridge one
 * by one. "Press start" then fires a heroic chord, every hero shows off their
 * special move, and the main menu appears. Tap a hero to make them show off.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H, DEPTH } from '../config';
import { HEROES, type HeroId } from '../characters/definitions';
import { Controls, isTouchDevice, inputMode } from '../systems/controls';
import { Menu } from '../ui/Menu';
import { text } from '../ui/text';
import { audio, type SfxName } from '../audio/Audio';
import { settings, saveSettings } from '../systems/settings';
import { addPanel } from '../art/textures';
import { toggleFullscreen, fullscreenLabel, fullscreenAction, autoFullscreen, fullscreenTip } from '../systems/fullscreen';
import { guideNeeded, guideOpen, showGuide, whenGuideClosed } from '../ui/fullscreenGuide';
import { loadRun } from '../systems/runSave';
import { Party } from '../net/party';
import { openSupport } from '../systems/support';

/** Couples stand together (Floyd & Alisha, Brooklyn & Sofia), Mimi beside her dad. */
const LINEUP: HeroId[] = ['floyd', 'alisha', 'mimi', 'brooklyn', 'sofia', 'michael'];
const SPECIAL_SFX: Record<HeroId, SfxName> = { brooklyn: 'shield', floyd: 'smash', alisha: 'volley', sofia: 'nova', michael: 'fury', mimi: 'goal' };
const FEET_Y = 330;
const LOGO_Y = 50;

interface HeroSlot {
  id: HeroId;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.BitmapText;
  x: number;
}

export class TitleScene extends Phaser.Scene {
  static introPlayed = false;
  private controls!: Controls;
  private menu: Menu | null = null;
  private help: Phaser.GameObjects.Container | null = null;
  private heroes: HeroSlot[] = [];
  private logo!: Phaser.GameObjects.Image;
  private ribbon!: Phaser.GameObjects.Image;
  private subtitle!: Phaser.GameObjects.BitmapText;
  private pressStart!: Phaser.GameObjects.BitmapText;
  private tip: Phaser.GameObjects.BitmapText | null = null;
  private phase: 'intro' | 'press' | 'menu' | 'leaving' = 'intro';
  private fKey?: Phaser.Input.Keyboard.Key;

  constructor() {
    super('title');
  }

  create(): void {
    Party.current?.leave();
    this.heroes = [];
    this.menu = null;
    this.help = null;
    this.makeTwinkleTexture();
    this.buildScenery();
    this.buildLogo();
    this.buildHeroes();

    this.pressStart = text(this, VIEW_W / 2, 164, isTouchDevice() ? 'TAP TO START' : 'PRESS START', { font: 'gold', scale: 2, align: 'center', depth: 30 }).setVisible(false);
    this.tweens.add({ targets: this.pressStart, alpha: 0.2, yoyo: true, repeat: -1, duration: 550, ease: 'Sine.easeInOut' });

    const best = settings().bestScore;
    if (best > 0) text(this, 6, VIEW_H - 12, `BEST ${best}`, { font: 'gold', depth: 30 }).setAlpha(0.8);
    text(this, VIEW_W - 6, VIEW_H - 12, `V${__APP_VERSION__}`, { align: 'right', depth: 30 }).setAlpha(0.5);

    this.controls = new Controls(this);
    this.fKey = this.input.keyboard?.addKey('F');
    this.input.keyboard?.on('keydown', () => this.onAnyPress());
    this.input.on('pointerdown', () => this.onAnyPress());
    // phones and tablets: the first tap also switches to fullscreen
    this.input.on('pointerup', () => autoFullscreen(this));
    // shown under TAP TO START on iPhones and in apps' built-in browsers
    const tip = fullscreenTip(this);
    this.tip = tip ? text(this, VIEW_W / 2, 190, tip, { font: 'ice', align: 'center', depth: 30 }).setVisible(false) : null;

    this.time.addEvent({ delay: 2600, loop: true, callback: () => this.randomShowOff() });
    this.time.addEvent({ delay: 380, loop: true, callback: () => this.twinkle() });
    this.time.addEvent({ delay: 5200, loop: true, callback: () => this.shootingStar() });

    if (TitleScene.introPlayed) {
      this.setFinal();
      this.showMenu(false);
    } else {
      // iPhone or an app's built-in browser: first show how to play fullscreen,
      // and hold the intro back until the player closes that
      const guide = guideNeeded();
      if (guide) showGuide(guide);
      if (guideOpen()) {
        this.cameras.main.setAlpha(0);
        void whenGuideClosed().then(() => {
          if (!this.scene.isActive()) return;
          this.cameras.main.setAlpha(1);
          this.playIntro();
        });
      } else this.playIntro();
    }
  }

  // ------------------------------------------------------------------ build
  private buildScenery(): void {
    this.add.image(0, 0, 'bg-sky').setOrigin(0);
    this.add.tileSprite(0, 118, VIEW_W, 200, 'bg-mountains-far').setOrigin(0).setTilePosition(120, 0);
    // the big castle sits dead centre behind the heroes
    this.add.tileSprite(0, 92, VIEW_W, 220, 'bg-castle').setOrigin(0).setTilePosition(Math.round(960 * 0.27) - VIEW_W / 2, 0);
    this.add.image(VIEW_W / 2, 240, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(3.2, 1.6).setAlpha(0.35);
    this.add.tileSprite(0, 236, VIEW_W, 130, 'bg-pines').setOrigin(0).setAlpha(0.95);

    // snowy ridge the heroes stand on
    const g = this.add.graphics().setDepth(4);
    const ridge = (x: number) => FEET_Y - 2 + Math.round(Math.pow((x - VIEW_W / 2) / (VIEW_W / 2), 2) * 16);
    g.fillStyle(0x8fa2cc);
    for (let x = 0; x < VIEW_W; x += 2) g.fillRect(x, ridge(x) + 3, 2, VIEW_H);
    g.fillStyle(0xdbe7f8);
    for (let x = 0; x < VIEW_W; x += 2) g.fillRect(x, ridge(x), 2, 5 + ((x / 2) % 3));
    g.fillStyle(0xffffff);
    for (let x = 0; x < VIEW_W; x += 2) g.fillRect(x, ridge(x), 2, 1);
    g.fillStyle(0xb7c8e6);
    for (let i = 0; i < 70; i++) {
      const x = (i * 97) % VIEW_W;
      g.fillRect(x, ridge(x) + 10 + ((i * 13) % 20), 3, 1);
    }

    this.add.particles(0, -10, 'dot-snow', {
      x: { min: 0, max: VIEW_W }, lifespan: 8000, speedY: { min: 15, max: 40 }, speedX: { min: -10, max: 5 },
      frequency: 60, scale: { min: 0.5, max: 1.5 }, alpha: { start: 0.9, end: 0.3 },
    }).setDepth(DEPTH.weather);
  }

  private buildLogo(): void {
    this.logo = this.add.image(VIEW_W / 2, LOGO_Y, 'logo').setDepth(20);
    this.ribbon = this.add.image(VIEW_W / 2, 104, 'ribbon').setDepth(19);
    this.subtitle = text(this, VIEW_W / 2, 97, 'WHO TURNED OFF THE SUN?', { align: 'center', depth: 21 });
  }

  private buildHeroes(): void {
    LINEUP.forEach((id, i) => {
      const mid = (LINEUP.length - 1) / 2;
      const x = Math.round(VIEW_W / 2 + (i - mid) * 92);
      const shadow = this.add.image(x, FEET_Y + 1, 'shadow').setScale(2.2, 1.4).setAlpha(0.5).setDepth(5);
      const sprite = this.add.sprite(x, FEET_Y, `hero-${id}`).setOrigin(0.5, 1).setScale(2).setDepth(6);
      sprite.setFlipX(i > mid);
      sprite.play(`${id}-idle`);
      sprite.setInteractive({ useHandCursor: true });
      const tag = text(this, x, FEET_Y + 8, HEROES[id].name, { font: 'gold', align: 'center', depth: 8 });
      const slot: HeroSlot = { id, sprite, shadow, tag, x };
      sprite.on('pointerup', () => {
        if (this.phase === 'menu') this.showOff(slot, 'special');
      });
      this.heroes.push(slot);
    });
  }

  private makeTwinkleTexture(): void {
    if (this.textures.exists('twinkle')) return;
    const g = this.make.graphics({}, false);
    g.fillStyle(0xffffff);
    g.fillRect(3, 0, 1, 7);
    g.fillRect(0, 3, 7, 1);
    g.fillRect(2, 2, 3, 3);
    g.generateTexture('twinkle', 7, 7);
    g.destroy();
  }

  // ------------------------------------------------------------------ intro
  private playIntro(): void {
    this.phase = 'intro';
    this.logo.setY(-70);
    this.ribbon.setScale(0, 1);
    this.subtitle.setAlpha(0);
    for (const h of this.heroes) {
      h.sprite.setY(FEET_Y + 140);
      h.tag.setScale(0);
      h.shadow.setAlpha(0);
    }
    this.cameras.main.fadeIn(900);
    this.time.delayedCall(250, () => {
      if (this.phase !== 'intro') return;
      this.cameras.main.flash(220, 200, 220, 255);
      audio.sfx('thunder');
    });
    this.tweens.add({
      targets: this.logo, y: LOGO_Y, delay: 650, duration: 750, ease: 'Bounce.easeOut',
      onUpdate: (tw) => {
        if (tw.progress > 0.36 && !this.logo.getData('landed')) {
          this.logo.setData('landed', true);
          audio.sfx('slam');
          this.cameras.main.shake(260, 0.012);
          this.snowBurst(VIEW_W / 2, LOGO_Y + 30, 40);
        }
      },
    });
    this.tweens.add({ targets: this.ribbon, scaleX: 1, delay: 1450, duration: 380, ease: 'Back.easeOut', onStart: () => audio.sfx('whoosh') });
    this.tweens.add({ targets: this.subtitle, alpha: 1, delay: 1750, duration: 300 });
    // heroes leap in from the centre outwards
    const mid = (this.heroes.length - 1) / 2;
    const order = this.heroes.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
    order.forEach((idx, k) => this.leapIn(this.heroes[idx], 2000 + k * 220));
    this.time.delayedCall(2000 + order.length * 220 + 400, () => this.toPress());
  }

  private leapIn(h: HeroSlot, delay: number): void {
    this.time.delayedCall(delay, () => {
      if (this.phase !== 'intro') return;
      h.sprite.play(`${h.id}-jump`);
      audio.sfx('jump');
    });
    this.tweens.add({
      targets: h.sprite, y: FEET_Y, delay, duration: 420, ease: 'Back.easeOut',
      onComplete: () => {
        h.sprite.play(`${h.id}-idle`);
        audio.sfx('thud');
        this.dust(h.x, FEET_Y);
        h.shadow.setAlpha(0.5);
        this.tweens.add({ targets: h.tag, scale: 1, duration: 220, ease: 'Back.easeOut' });
      },
    });
  }

  /** Jump straight to the end of the intro. */
  private setFinal(): void {
    this.tweens.killTweensOf([this.logo, this.ribbon, this.subtitle, ...this.heroes.flatMap((h) => [h.sprite, h.tag])]);
    this.logo.setY(LOGO_Y);
    this.ribbon.setScale(1);
    this.subtitle.setAlpha(1);
    for (const h of this.heroes) {
      h.sprite.setY(FEET_Y).play(`${h.id}-idle`, true);
      h.tag.setScale(1);
      h.shadow.setAlpha(0.5);
    }
    this.cameras.main.resetFX();
  }

  private toPress(): void {
    if (this.phase !== 'intro') return;
    this.phase = 'press';
    this.pressStart.setVisible(true);
    this.tip?.setVisible(true);
  }

  private onAnyPress(): void {
    if (guideOpen()) return;
    audio.unlock();
    if (this.phase === 'intro') {
      // skip the intro; a short pause so the same press does not also start
      this.phase = 'leaving';
      this.setFinal();
      this.pressStart.setVisible(true);
      this.tip?.setVisible(true);
      this.time.delayedCall(200, () => (this.phase = 'press'));
      return;
    }
    if (this.phase === 'press') this.start();
  }

  private start(): void {
    this.phase = 'leaving';
    TitleScene.introPlayed = true;
    this.pressStart.setVisible(false);
    this.tip?.setVisible(false);
    audio.sfx('sting');
    this.cameras.main.flash(300, 255, 240, 200);
    this.cameras.main.shake(200, 0.006);
    this.heroes.forEach((h, i) => this.time.delayedCall(i * 70, () => this.showOff(h, 'special', false)));
    this.time.delayedCall(700, () => this.showMenu(true));
    this.time.delayedCall(1100, () => audio.playMusic('title'));
  }

  // ------------------------------------------------------------------ menu
  private showMenu(animate: boolean): void {
    this.phase = 'menu';
    if (!animate) audio.playMusic('title');
    const run = loadRun();
    const back = this.add.rectangle(VIEW_W / 2, 177, 214, 108, 0x0b0d26, 0.62).setStrokeStyle(1, 0xf4c542, 0.7).setDepth(28);
    this.menu = new Menu(this, VIEW_W / 2, 132, [
      ...(run ? [{ label: `CONTINUE LEVEL ${run.level}`, onSelect: () => this.go('game', { resume: run }) }] : []),
      { label: 'START ADVENTURE', onSelect: () => this.go('select') },
      { label: 'PLAY WITH FRIENDS', onSelect: () => this.go('party') },
      { label: 'REPLAY THE MOVIE', onSelect: () => { TitleScene.introPlayed = false; this.go('movie'); } },
      { label: 'HOW TO PLAY', onSelect: () => this.showHelp() },
      { label: () => `MUSIC  < ${Math.round(settings().music * 10)} >`, onAdjust: (d) => this.adjust('music', d) },
      { label: () => `SOUND  < ${Math.round(settings().sfx * 10)} >`, onAdjust: (d) => this.adjust('sfx', d) },
      { label: () => fullscreenLabel(this), onSelect: () => { fullscreenAction(this); this.time.delayedCall(300, () => this.menu?.refresh()); } },
      { label: 'BUY ME A COFFEE', onSelect: () => this.support() },
    ], { gap: run ? 11 : 12.5, depth: 29 });
    this.menu.enabled = false;
    this.time.delayedCall(250, () => this.menu && (this.menu.enabled = true));
    if (animate) {
      back.setScale(1, 0);
      this.tweens.add({ targets: back, scaleY: 1, duration: 220, ease: 'Back.easeOut' });
    }
  }

  private support(): void {
    if (openSupport()) return;
    // pop-up blocked (some browsers block it from a key press): show the address instead
    const t = text(this, VIEW_W / 2, 222, 'BUYMEACOFFEE.COM/BROOKLYNKRM', { font: 'gold', align: 'center', depth: 31 });
    this.time.delayedCall(4000, () => t.destroy());
  }

  private adjust(key: 'music' | 'sfx', d: -1 | 1): void {
    const v = Math.round(Math.min(1, Math.max(0, settings()[key] + d * 0.1)) * 10) / 10;
    saveSettings({ [key]: v });
    audio.applyVolumes();
    if (key === 'sfx') audio.sfx('coin');
    this.menu?.refresh();
  }

  private go(scene: string, data?: object): void {
    if (!this.menu) return;
    this.menu.enabled = false;
    this.phase = 'leaving';
    // the heroes charge off to the right
    this.heroes.forEach((h) => {
      h.sprite.setFlipX(false).play(`${h.id}-run`);
      this.tweens.add({ targets: [h.sprite, h.shadow, h.tag], x: `+=${VIEW_W}`, duration: 900, ease: 'Quad.easeIn' });
    });
    audio.sfx('whoosh');
    this.time.delayedCall(450, () => this.cameras.main.fadeOut(400));
    this.time.delayedCall(870, () => this.scene.start(scene, data));
  }

  private showHelp(): void {
    if (this.help || !this.menu) return;
    this.menu.enabled = false;
    const c = this.add.container(0, 0).setDepth(50);
    c.add(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    c.add(this.add.image(VIEW_W / 2, VIEW_H / 2, addPanel(this, 440, 270)));
    const touch = inputMode() === 'touch';
    const lines = touch
      ? [
          ['MOVE', 'ARROW BUTTONS (LEFT SIDE)'],
          ['JUMP', 'JUMP (TAP TWICE TO DOUBLE JUMP)'],
          ['ATTACK', 'HIT BUTTON'],
          ['SPECIAL', 'POW BUTTON (WHEN IT GLOWS)'],
          ['SWAP HERO', 'SWAP BUTTON, OR TAP A FACE'],
          ['TEAM', 'TEAM BUTTON (WHEN IT APPEARS)'],
          ['PAUSE', 'II BUTTON (TOP RIGHT)'],
          ['TIP', 'USE A THUMB ON EACH SIDE'],
          ['', 'TO RUN AND JUMP AT ONCE'],
        ]
      : [
          ['MOVE', 'A / D  OR  ARROWS'],
          ['JUMP', 'SPACE  (TWICE TO DOUBLE JUMP)'],
          ['ATTACK', 'J'],
          ['SPECIAL', 'K  (WHEN THE POW METER IS FULL)'],
          ['SWAP HERO', 'Q / E, OR 1 TO 6'],
          ['TEAM', 'L  (WHEN THE TEAM METER IS FULL)'],
          ['PAUSE', 'ESC     FULLSCREEN: F'],
          ['GAMEPAD', 'A JUMP, X ATTACK, Y SPECIAL, LB SWAP, RT TEAM'],
        ];
    c.add(text(this, VIEW_W / 2, 58, 'HOW TO PLAY', { font: 'gold', scale: 2, align: 'center' }));
    lines.forEach(([k, v], i) => {
      c.add(text(this, 130, 96 + i * 16, k, { font: 'gold' }));
      c.add(text(this, 230, 96 + i * 16, v));
    });
    c.add(text(this, VIEW_W / 2, 240, 'EVERY BOSS IS WEAK TO ONE OF THE SIX HEROES.', { font: 'ice', align: 'center' }));
    c.add(text(this, VIEW_W / 2, 252, 'WIN BACK THE DAWN STONES FROM THE HOLLOW KING!', { font: 'ice', align: 'center' }));
    c.add(text(this, VIEW_W / 2, 276, touch ? 'TAP TO CLOSE' : 'PRESS ANY BUTTON', { align: 'center' }));
    this.help = c;
    const close = () => {
      c.destroy();
      this.help = null;
      this.time.delayedCall(100, () => this.menu && (this.menu.enabled = true));
    };
    this.time.delayedCall(200, () => {
      this.input.keyboard?.once('keydown', close);
      this.input.once('pointerup', close);
    });
  }

  // ------------------------------------------------------------------ flourishes
  private showOff(h: HeroSlot, kind: 'attack' | 'special', withSound = true): void {
    if (h.sprite.anims.currentAnim?.key !== `${h.id}-idle`) return;
    h.sprite.play(`${h.id}-${kind}`);
    if (withSound) audio.sfx(kind === 'special' ? SPECIAL_SFX[h.id] : h.id === 'alisha' ? 'arrow' : h.id === 'sofia' ? 'magic' : 'sword');
    if (kind === 'special') this.tweens.add({ targets: h.sprite, y: FEET_Y - 10, yoyo: true, duration: 160, ease: 'Quad.easeOut' });
    h.sprite.once('animationcomplete', () => h.sprite.play(`${h.id}-idle`));
  }

  private randomShowOff(): void {
    if (this.phase !== 'menu' && this.phase !== 'press') return;
    const h = Phaser.Utils.Array.GetRandom(this.heroes);
    this.showOff(h, Math.random() < 0.6 ? 'attack' : 'special', false);
  }

  private twinkle(): void {
    if (this.logo.y < LOGO_Y - 2) return;
    const b = this.logo.getBounds();
    const s = this.add.image(Phaser.Math.Between(b.left + 10, b.right - 10), Phaser.Math.Between(b.top + 8, b.bottom - 14), 'twinkle').setDepth(22).setScale(0).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: s, scale: { from: 0, to: 1.2 }, angle: 45, yoyo: true, duration: 260, onComplete: () => s.destroy() });
  }

  private shootingStar(): void {
    const x = Phaser.Math.Between(60, VIEW_W - 200);
    const y = Phaser.Math.Between(8, 60);
    const s = this.add.image(x, y, 'dot-white').setDepth(2);
    const trail = this.add.particles(0, 0, 'dot-white', { follow: s, lifespan: 350, scale: { start: 1, end: 0 }, alpha: { start: 0.8, end: 0 }, frequency: 16 }).setDepth(2);
    this.tweens.add({
      targets: s, x: x + 140, y: y + 50, alpha: 0, duration: 700, ease: 'Quad.easeIn',
      onComplete: () => {
        s.destroy();
        trail.stop();
        this.time.delayedCall(400, () => trail.destroy());
      },
    });
  }

  private snowBurst(x: number, y: number, n: number): void {
    const em = this.add.particles(x, y, 'dot-snow', {
      x: { min: -150, max: 150 }, speed: { min: 30, max: 140 }, angle: { min: 200, max: 340 }, gravityY: 250,
      lifespan: 900, scale: { min: 0.6, max: 1.6 }, alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(23);
    em.explode(n);
    this.time.delayedCall(1000, () => em.destroy());
  }

  private dust(x: number, y: number): void {
    const em = this.add.particles(x, y - 2, 'dot-snow', {
      speed: { min: 20, max: 80 }, angle: { min: 190, max: 350 }, gravityY: 200, lifespan: 450, scale: { min: 0.8, max: 1.6 },
      alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(7);
    em.explode(10);
    this.time.delayedCall(500, () => em.destroy());
  }

  update(): void {
    this.controls.update();
    if (this.phase === 'press' && (this.controls.pressed('confirm') || this.controls.pressed('jump'))) this.start();
    if (this.phase === 'menu' && this.menu && !this.help) this.menu.update(this.controls);
    if (this.fKey && Phaser.Input.Keyboard.JustDown(this.fKey)) toggleFullscreen(this);
  }
}
