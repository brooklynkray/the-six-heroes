/**
 * The end of the game: the sun is up, six friends walk home, and the credits
 * roll. Lanterns go up behind them. Everybody who was in it gets a line.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, type HeroId } from '../characters/definitions';
import { LEVELS } from '../levels';
import { Controls } from '../systems/controls';
import { audio } from '../audio/Audio';
import { addSkip } from '../ui/skip';
import { text } from '../ui/text';
import { thaiWords } from '../ui/thaiPop';

/** Who they are, in the credits. */
export const BILLING: readonly [HeroId, string][] = [
  ['brooklyn', 'SWORD, SHIELD AND HEAD CHEF'],
  ['sofia', 'MAGIC, AND KNOWS A NAGA PERSONALLY'],
  ['mimi', 'GOALS, AURA, NO CAP'],
  ['floyd', 'HAMMER, BRAAI, EMOTIONAL SUPPORT BARREL'],
  ['alisha', 'BOW, ARROWS, AND PUTTING UP WITH FLOYD'],
  ['michael', 'CHAINS, RUM SHOP, WISDOM, DREAD'],
];
const GUESTS = ['WANTED A SCARF ALL ALONG', 'ATE THE PLATE AS WELL', 'NOW DOES A NICE RAMEN', 'BAR TAB: SETTLED', 'HAD SECONDS. AND THIRDS'];
const FEET = 300;
const SPEED = 21;

export class EndingScene extends Phaser.Scene {
  private controls!: Controls;
  private next!: { scene: string; data?: object };
  private roll!: Phaser.GameObjects.Container;
  private layers: { layer: Phaser.GameObjects.TileSprite; speed: number }[] = [];
  private length = 0;
  private leaving = false;

  constructor() {
    super('ending');
  }

  create(data: { next: { scene: string; data?: object } }): void {
    this.next = data.next;
    this.leaving = false;
    this.layers = [];
    this.add.image(0, 0, 'bg-dawn').setOrigin(0);
    const layer = (key: string, y: number, h: number, speed: number, tint = 0xffffff) => {
      const t = this.add.tileSprite(0, y, VIEW_W, h, key).setOrigin(0).setTint(tint);
      this.layers.push({ layer: t, speed });
    };
    layer(LEVELS[2].theme.castle, 70, 220, 0.25, 0xffd8c0);
    layer(LEVELS[2].theme.near, FEET - 108, 130, 1);
    this.add.rectangle(0, FEET - 1, VIEW_W, VIEW_H, 0x3a1c34).setOrigin(0);
    this.add.rectangle(0, FEET - 1, VIEW_W, 2, 0xf4c542, 0.8).setOrigin(0);
    this.add.particles(0, 0, 'khom', { frame: [1, 2], x: { min: 0, max: VIEW_W + 60 }, y: { min: 230, max: 300 }, lifespan: 20000, speedY: { min: -20, max: -9 }, speedX: { min: -9, max: -2 }, scale: { min: 0.2, max: 0.6 }, alpha: { values: [0, 1, 1, 0] }, frequency: 420, advance: 9000 });
    (['floyd', 'alisha', 'michael', 'mimi', 'brooklyn', 'sofia'] as HeroId[]).forEach((id, i) => this.add.sprite(74 + i * 40, FEET + 1, `hero-${id}`).setOrigin(0.5, 1).setScale(1.3).play({ key: `${id}-run`, startFrame: i % 4 }));

    // the names go up the right hand side
    this.add.rectangle(320, 0, 320, VIEW_H, 0x140a24, 0.62).setOrigin(0);
    this.roll = this.add.container(480, VIEW_H + 10);
    let y = 0;
    const put = (s: string, font: 'gold' | 'ice' | 'white', scale = 1, gap = 16) => { this.roll.add(text(this, 0, y, s, { font, scale, align: 'center' })); y += gap; };
    put('THE SIX HEROES', 'gold', 3, 60);
    put('STARRING', 'ice', 1, 26);
    for (const [id, line] of BILLING) {
      this.roll.add(this.add.image(0, y + 34, `portrait-${id}`).setScale(0.8));
      y += 76;
      put(HEROES[id].name.toUpperCase(), 'gold', 2, 20);
      put(line, 'white', 1, 38);
    }
    put('ALSO AT THE TABLE', 'ice', 1, 26);
    LEVELS.forEach((l, i) => {
      const { texture, title } = l.theme.boss;
      this.roll.add(this.add.sprite(0, y + 88, texture).setOrigin(0.5, 1).setScale(0.8).play(texture === 'king' ? 'king-man' : `${texture}-idle`));
      y += 96;
      put(title.split(',')[0], 'gold', 1, 13);
      put(GUESTS[i], 'white', 1, 34);
    });
    put('AND', 'ice', 1, 60);
    this.roll.add(thaiWords(this, 'naga').setPosition(0, y));
    y += 56;
    put('AS HIMSELF', 'white', 1, 50);
    put('A GAME BY', 'ice', 1, 16);
    put('BROOKLYN', 'gold', 2, 26);
    put('BUILT WITH CLAUDE', 'white', 1, 40);
    put('THAI LETTERS: NOTO SANS THAI', 'white', 1, 40);
    put('NO CURRY WAS WASTED', 'white', 1, 13);
    put('IN THE MAKING OF THIS GAME.', 'white', 1, 70);
    this.roll.add(thaiWords(this, 'kob', 1).setPosition(0, y));
    y += 50;
    put('FOR PLAYING. NOW GO AND EAT.', 'gold', 1, 0);
    // it stops with the thank you in the middle of the screen
    this.length = y - 30 + VIEW_H / 2 - 60;

    addSkip(this, () => this.leave());
    this.controls = new Controls(this);
    this.cameras.main.fadeIn(1200, 255, 240, 200);
    audio.playMusic('river');
    this.time.delayedCall((this.length / SPEED) * 1000 + 6000, () => this.leave());
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(700);
    this.time.delayedCall(720, () => this.scene.start(this.next.scene, this.next.data));
  }

  update(_t: number, dt: number): void {
    this.controls.update();
    if (this.controls.pressed('back') || this.controls.pressed('pause')) this.leave();
    for (const l of this.layers) l.layer.tilePositionX += l.speed * dt * 0.07;
    // hold a button to hurry it along
    const fast = this.controls.held('attack') || this.controls.held('jump') || this.controls.held('confirm') ? 4 : 1;
    this.roll.y = Math.max(VIEW_H + 10 - this.length, this.roll.y - (SPEED * fast * dt) / 1000);
  }
}
