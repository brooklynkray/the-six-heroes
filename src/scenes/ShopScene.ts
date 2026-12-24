/**
 * Michael's rum shop: spend the team's coins on new moves. Michael runs the
 * bar, Captain Dredge has not left it since Level 4, and Mimi is on mango
 * juice. One row for each hero (and one for everybody), two shelves across.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls, inputMode } from '../systems/controls';
import { text, wrap } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { settings } from '../systems/settings';
import { HEROES, HERO_ORDER, type HeroId } from '../characters/definitions';
import { UPGRADES, buy, canBuy, needs, upgrade, type Upgrade } from '../systems/upgrades';
import { LEVELS } from '../levels';
import { Party } from '../net/party';

const FLOOR = 300;
const LEFT = 224;
const ROW_H = 33;
const TOP = 46;
const CARD_W = 180;

const SAYS = {
  hello: ["Wha' happenin', dread? Come, sit down.", 'Welcome, welcome. What you drinking?', 'You good, dread? Shop open.', "Don't mind the Captain. He go straight through the stool."],
  ok: ['Sweet! Use it well, dread.', 'Good choice. You will feel that one.', 'Blessings! Come again tomorrow.'],
  poor: ['Your pockets light, dread. Come back.', 'No credit. The Captain ruined that.'],
  owned: ['You have that one already, dread.', 'Same again? Once is enough.'],
  locked: ['One thing at a time, dread.', 'Start with the small bottle first.'],
} as const;

export class ShopScene extends Phaser.Scene {
  private controls!: Controls;
  private hero: HeroId = 'brooklyn';
  private row = 0;
  private col = 0;
  private cards: { u: Upgrade; row: number; col: number; bg: Phaser.GameObjects.Rectangle; name: Phaser.GameObjects.BitmapText; price: Phaser.GameObjects.BitmapText }[] = [];
  private purse!: Phaser.GameObjects.BitmapText;
  private info!: Phaser.GameObjects.BitmapText;
  private speech!: Phaser.GameObjects.BitmapText;
  private customer!: Phaser.GameObjects.Sprite;
  private leaving = false;
  /** where the party is waiting, when you have only popped in */
  private party: 'party' | 'party-result' | null = null;

  constructor() {
    super('shop');
  }

  init(data: { hero?: HeroId; back?: 'party' | 'party-result' }): void {
    this.party = data.back ?? null;
    this.hero = data.hero ?? settings().lastHero;
  }

  create(): void {
    this.cards = [];
    this.leaving = false;
    this.row = this.col = 0;
    this.scenery();
    text(this, 14, 10, "MICHAEL'S RUM SHOP", { font: 'gold', scale: 2 });
    this.add.sprite(VIEW_W - 22, 20, 'coin').play('coin');
    this.purse = text(this, VIEW_W - 34, 16, '', { align: 'right', font: 'gold' });
    this.speech = text(this, 14, 40, '', { font: 'ice' });

    const rows: (HeroId | 'team')[] = [...HERO_ORDER, 'team'];
    this.add.image((LEFT + VIEW_W) / 2 - 2, TOP + (rows.length * ROW_H) / 2, addPanel(this, VIEW_W - LEFT - 4, rows.length * ROW_H + 8, 0x141633));
    rows.forEach((who, r) => {
      const y = TOP + r * ROW_H + ROW_H / 2;
      if (who === 'team') text(this, LEFT + 20, y - 4, 'ALL', { font: 'gold', align: 'center' });
      else this.add.image(LEFT + 20, y, `portrait-${who}`).setScale(0.3);
      UPGRADES.filter((u) => u.who === who).forEach((u, c) => {
        const x = LEFT + 40 + c * (CARD_W + 4);
        const bg = this.add.rectangle(x, y, CARD_W, ROW_H - 5, 0x0b0d26, 0.9).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
        bg.on('pointerup', () => (this.row === r && this.col === c ? this.purchase() : this.choose(r, c)));
        this.cards.push({ u, row: r, col: c, bg, name: text(this, x + 8, y - 9, u.name.toUpperCase()), price: text(this, x + 8, y + 2, '') });
      });
    });

    this.add.rectangle(0, VIEW_H - 58, VIEW_W, 58, 0x05040c, 0.88).setOrigin(0);
    this.info = text(this, 14, VIEW_H - 50, '');
    const back = text(this, 14, VIEW_H - 14, '< BACK', { font: 'ice' }).setInteractive({ useHandCursor: true });
    back.input!.hitArea.setTo(-10, -10, back.width + 40, back.height + 20);
    back.on('pointerup', () => this.leave());
    text(this, VIEW_W - 14, VIEW_H - 14, inputMode() === 'touch' ? 'TAP TO LOOK, TAP AGAIN TO BUY' : 'ENTER TO BUY', { font: 'ice', align: 'right' });

    this.say('hello');
    this.controls = new Controls(this);
    this.choose(0, 0, true);
    this.cameras.main.fadeIn(300);
    audio.playMusic('title');
  }

  /** The bar on the island, at its best time of day. */
  private scenery(): void {
    const isle = LEVELS[3].theme;
    this.add.image(0, 0, isle.sky).setOrigin(0).setDisplaySize(VIEW_W, VIEW_H);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x1a0a28, 0.35).setOrigin(0);
    this.add.rectangle(0, FLOOR, VIEW_W, 60, 0x6a4a38).setOrigin(0);
    const lamp = this.add.image(104, 170, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(4).setAlpha(0.8);
    this.add.image(100, FLOOR, 'rum-shop').setOrigin(0.5, 1).setScale(1.7);
    lamp.setDepth(1);
    this.tweens.add({ targets: lamp, alpha: 0.55, yoyo: true, repeat: -1, duration: 750 });
    this.add.sprite(96, FLOOR, 'hero-michael').setOrigin(0.5, 1).setScale(1.5).play('michael-idle');
    const ghost = this.add.sprite(26, FLOOR, LEVELS[3].theme.boss.texture).setOrigin(0.5, 1).setScale(0.85).setAlpha(0.55).play(`${LEVELS[3].theme.boss.texture}-idle`);
    this.tweens.add({ targets: ghost, y: FLOOR - 5, yoyo: true, repeat: -1, duration: 1300, ease: 'Sine.easeInOut' });
    this.customer = this.add.sprite(178, FLOOR, 'hero-brooklyn').setOrigin(0.5, 1).setScale(1.5).setFlipX(true).setDepth(2);
  }

  private say(kind: keyof typeof SAYS): void {
    const lines = SAYS[kind];
    this.speech.setText(wrap(lines[Math.floor(Math.random() * lines.length)].toUpperCase(), 33)).setAlpha(0);
    this.tweens.add({ targets: this.speech, alpha: 1, duration: 200 });
  }

  private get current(): Upgrade {
    return this.cards.find((c) => c.row === this.row && c.col === this.col)!.u;
  }

  private choose(row: number, col: number, quiet = false): void {
    this.row = (row + 7) % 7;
    this.col = Phaser.Math.Clamp(col, 0, 1);
    if (!quiet) audio.sfx('menuMove');
    const u = this.current;
    const who = u.who === 'team' ? this.hero : u.who;
    this.customer.setTexture(`hero-${who}`, 0).play(`${who}-idle`);
    this.refresh();
  }

  private refresh(): void {
    const { purse, upgrades } = settings();
    this.purse.setText(`${purse}`);
    for (const c of this.cards) {
      const v = canBuy(c.u.id, purse, upgrades);
      const here = c.row === this.row && c.col === this.col;
      c.bg.setStrokeStyle(here ? 2 : 1, here ? 0xf4c542 : 0x3a3f70).setFillStyle(v === 'owned' ? 0x1c4a3a : 0x0b0d26, 0.9);
      c.name.setFont(here ? 'font-gold' : 'font').setAlpha(v === 'locked' ? 0.45 : 1);
      c.price.setText(v === 'owned' ? 'YOURS' : v === 'locked' ? `NEEDS ${upgrade(needs(c.u.id)!).name.toUpperCase()}` : `${c.u.price} COINS`).setAlpha(v === 'ok' || v === 'owned' ? 1 : 0.5);
    }
    const u = this.current;
    const who = u.who === 'team' ? 'EVERYONE' : HEROES[u.who].name.toUpperCase();
    this.info.setText(wrap(`${who}: ${u.text}`.toUpperCase(), 100));
  }

  private purchase(): void {
    if (this.leaving) return;
    const u = this.current;
    const v = buy(u.id);
    this.say(v);
    if (v !== 'ok') {
      audio.sfx('hurt');
      this.cameras.main.shake(90, 0.003);
      return;
    }
    audio.sfx('checkpoint');
    this.cameras.main.flash(200, 255, 230, 140);
    const who = u.who === 'team' ? this.hero : u.who;
    this.customer.play(`${who}-special`).chain(`${who}-cheer`);
    this.add.particles(this.customer.x, FLOOR - 40, 'dot-gold', { speed: { min: 40, max: 130 }, lifespan: 800, quantity: 24, stopAfter: 24, scale: { start: 2, end: 0 } }).setDepth(3);
    this.refresh();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.sfx('menuMove');
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(270, () => (this.party ? this.scene.start(this.party) : settings().unlocked >= 2 ? this.scene.start('levels', { hero: this.hero }) : this.scene.start('select')));
  }

  /** The party does not wait at the bar: once the next level is on, or they have moved on, so do you. */
  private get calledAway(): boolean {
    if (!this.party) return false;
    const p = Party.current;
    return !p?.room || !p.seated || (this.party === 'party' ? p.room.phase === 'run' : p.room.phase === 'lobby' || p.room.run !== p.status.run);
  }

  update(): void {
    this.controls.update();
    if (this.calledAway) return this.leave();
    const c = this.controls;
    if (c.pressed('up')) this.choose(this.row - 1, this.col);
    if (c.pressed('down')) this.choose(this.row + 1, this.col);
    if (c.pressed('left')) this.choose(this.row, this.col - 1);
    if (c.pressed('right')) this.choose(this.row, this.col + 1);
    if (c.pressed('confirm') || c.pressed('attack')) this.purchase();
    if (c.pressed('back')) this.leave();
  }
}
