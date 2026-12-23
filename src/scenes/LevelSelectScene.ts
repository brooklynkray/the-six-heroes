/**
 * Choose a level: one card per level with a preview of its world. Levels
 * unlock in order. Only shown once a second level is unlocked.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls, inputMode } from '../systems/controls';
import { formatTime } from '../ui/text';
import { text, wrap } from '../ui/text';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { settings } from '../systems/settings';
import { STAR } from '../systems/stars';
import { withFilm } from './StoryScene';
import { LEVELS } from '../levels';
import { HERO_ORDER, type HeroId } from '../characters/definitions';

const GAP = LEVELS.length > 4 ? 8 : 14;
/** cards share the width: two big ones, or four narrow ones */
const CARD_W = Math.min(236, Math.floor((VIEW_W - GAP * (LEVELS.length + 1)) / LEVELS.length));
const CARD_H = 196;

export class LevelSelectScene extends Phaser.Scene {
  private controls!: Controls;
  private hero: HeroId = 'brooklyn';
  private index = 0;
  private frames: Phaser.GameObjects.Rectangle[] = [];
  private locked = false;

  constructor() {
    super('levels');
  }

  init(data: { hero: HeroId }): void {
    this.hero = data.hero;
  }

  create(): void {
    this.frames = [];
    this.locked = false;
    const unlocked = settings().unlocked;
    // start on the newest level the player can play
    this.index = Math.min(unlocked, LEVELS.length) - 1;

    this.add.image(0, 0, 'bg-space').setOrigin(0).setAlpha(0.9);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05040c, 0.35).setOrigin(0);
    const title = text(this, VIEW_W / 2, 14, 'CHOOSE YOUR QUEST', { font: 'gold', scale: 2, align: 'center' });
    this.tweens.add({ targets: title, alpha: 0.75, yoyo: true, repeat: -1, duration: 900 });

    LEVELS.forEach((lv, i) => {
      const cx = VIEW_W / 2 + (i - (LEVELS.length - 1) / 2) * (CARD_W + GAP);
      const cy = 178;
      const open = lv.n <= unlocked;
      this.add.image(cx, cy, addPanel(this, CARD_W, CARD_H, 0x141633));
      // a window onto the level's world
      const view = this.add.container(cx, cy - 22);
      const sky = this.add.image(0, 0, lv.theme.sky).setDisplaySize(CARD_W - 20, 112);
      const castle = this.add.tileSprite(0, 6, CARD_W - 20, 100, lv.theme.castle).setTint(lv.theme.castleTint).setTilePosition(140, 110);
      const near = this.add.tileSprite(0, 34, CARD_W - 20, 44, lv.theme.near).setTilePosition(0, 86);
      view.add([sky, castle, near]);
      if (!open) {
        view.each((o: Phaser.GameObjects.Components.Tint) => o.setTint(0x303040));
      }
      // its boss, small, in the corner
      const boss = this.add.sprite(cx + CARD_W / 2 - 46, cy + 34, lv.theme.boss.texture, 0).setOrigin(0.5, 1).setScale(0.7);
      if (open) boss.play(`${lv.theme.boss.texture}-idle`);
      else boss.setTint(0x000000).setAlpha(0.8);
      text(this, cx, cy + 46, `LEVEL ${lv.n}`, { font: 'ice', align: 'center' });
      text(this, cx, cy + 60, lv.name, { font: open ? 'gold' : 'white', align: 'center' }).setAlpha(open ? 1 : 0.6);
      text(this, cx, cy + 74, wrap(open ? lv.blurb : `BEAT LEVEL ${lv.n - 1} TO UNLOCK`, Math.floor((CARD_W - 12) / 6)), { align: 'center' }).setCenterAlign().setAlpha(open ? 0.85 : 0.6);
      if (!open) text(this, cx, cy - 26, 'LOCKED', { font: 'white', scale: 2, align: 'center' });
      if (open) this.addRecord(cx, cy, lv.n);
      const frame = this.add.rectangle(cx, cy, CARD_W + 6, CARD_H + 6).setStrokeStyle(2, 0xf4c542).setVisible(false);
      this.frames.push(frame);
      const hit = this.add.zone(cx, cy, CARD_W, CARD_H).setInteractive({ useHandCursor: open });
      hit.on('pointerup', () => (this.index === i ? this.confirm() : this.choose(i)));
    });

    text(this, VIEW_W / 2, VIEW_H - 16, inputMode() === 'touch' ? 'TAP A LEVEL TO CHOOSE IT, TAP AGAIN TO START' : 'CHOOSE A LEVEL, THEN PRESS START', { align: 'center' }).setAlpha(0.8);
    const back = text(this, 14, VIEW_H - 16, '< BACK', { font: 'ice' }).setInteractive({ useHandCursor: true });
    back.on('pointerup', () => this.back());

    const shop = text(this, VIEW_W - 14, 16, "MICHAEL'S RUM SHOP >", { font: 'gold', align: 'right' }).setInteractive({ useHandCursor: true });
    shop.input!.hitArea.setTo(-10, -12, shop.width + 20, shop.height + 24);
    shop.on('pointerup', () => this.shop());
    text(this, VIEW_W - 14, 28, inputMode() === 'touch' ? `${settings().purse} COINS TO SPEND` : `${settings().purse} COINS TO SPEND (PRESS UP)`, { align: 'right' }).setAlpha(0.8);

    const film = text(this, VIEW_W - 14, VIEW_H - 16, 'WATCH THE STORY', { font: 'ice', align: 'right' }).setInteractive({ useHandCursor: true });
    film.input!.hitArea.setTo(-10, -10, film.width + 20, film.height + 20);
    film.on('pointerup', () => this.watch());

    this.choose(this.index, true);
    this.controls = new Controls(this);
    this.cameras.main.fadeIn(300);
  }

  private choose(i: number, quiet = false): void {
    this.index = Math.max(0, Math.min(LEVELS.length - 1, i));
    this.frames.forEach((f, k) => f.setVisible(k === this.index));
    if (!quiet) audio.sfx('menuMove');
  }

  private confirm(): void {
    if (this.locked) return;
    const lv = LEVELS[this.index];
    if (lv.n > settings().unlocked) {
      audio.sfx('hurt');
      this.cameras.main.shake(120, 0.004);
      return;
    }
    this.locked = true;
    audio.sfx('menuSelect');
    this.cameras.main.fadeOut(400);
    this.time.delayedCall(420, () => withFilm(this, { level: lv.n, part: 'intro', next: { scene: 'game', data: { hero: this.hero, level: lv.n } } }));
  }

  /** What has been won here: three stars, the best time, and everyone who finished it alone. */
  private addRecord(cx: number, cy: number, n: number): void {
    const won = settings().stars[n] ?? 0;
    const left = cx - CARD_W / 2;
    [STAR.cleared, STAR.secrets, STAR.flawless].forEach((bit, i) => {
      const s = this.add.image(left + 18 + i * 14, cy - 82, 'star');
      if (!(won & bit)) s.setTint(0x40406a).setAlpha(0.8);
    });
    const time = settings().times[n];
    if (time) text(this, cx + CARD_W / 2 - 12, cy - 86, formatTime(time), { align: 'right', font: 'ice' });
    HERO_ORDER.filter((id) => settings().solo[n]?.includes(id)).forEach((id, i) => {
      this.add.image(left + 24 + i * 18, cy + 18, `portrait-${id}`).setScale(0.22).setCrop(8, 8, 64, 72);
    });
  }

  private shop(): void {
    if (this.locked) return;
    this.locked = true;
    audio.sfx('menuSelect');
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(270, () => this.scene.start('shop', { hero: this.hero }));
  }

  private watch(): void {
    if (this.locked) return;
    const lv = LEVELS[this.index];
    if (lv.n > settings().unlocked) return;
    this.locked = true;
    audio.sfx('menuSelect');
    this.cameras.main.fadeOut(300);
    this.time.delayedCall(320, () => {
      // once a level is beaten, its ending plays straight after its beginning
      const back = { scene: 'levels', data: { hero: this.hero } };
      const won = ((settings().stars[lv.n] ?? 0) & STAR.cleared) !== 0;
      this.scene.start('story', { level: lv.n, part: 'intro', next: won ? { scene: 'story', data: { level: lv.n, part: 'outro', next: back } } : back });
    });
  }

  private back(): void {
    if (this.locked) return;
    audio.sfx('menuMove');
    this.scene.start('select');
  }

  update(): void {
    this.controls.update();
    const c = this.controls;
    if (c.pressed('left')) this.choose(this.index - 1);
    if (c.pressed('right')) this.choose(this.index + 1);
    if (c.pressed('up')) this.shop();
    if (c.pressed('confirm')) this.confirm();
    if (c.pressed('special')) this.watch();
    if (c.pressed('back')) this.back();
  }
}
