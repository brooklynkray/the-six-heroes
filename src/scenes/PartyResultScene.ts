/**
 * The end of a race with friends. It fills in as the others come home, and
 * once everybody is in, whoever runs the party picks what happens next.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, type HeroId } from '../characters/definitions';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { levelDef, LEVELS } from '../levels';
import { Party, type Friend } from '../net/party';
import type { Act } from '../net/wire';
import { Controls } from '../systems/controls';
import { nameOf, PARTY_COLOURS } from '../systems/Mates';
import { settings } from '../systems/settings';
import { loadPartySave } from '../systems/runSave';
import { STAR } from '../systems/stars';
import { SHOUTS, SHOUT_KINDS, SHOUT_LABELS } from '../story/shouts';
import { button } from '../ui/button';
import { Menu, type MenuItem } from '../ui/Menu';
import { formatTime, text } from '../ui/text';
import { ACCENT } from './SelectScene';

const PLACE = ['1ST', '2ND', '3RD'];
const ROW_Y = [92, 150, 208];

export class PartyResultScene extends Phaser.Scene {
  private controls!: Controls;
  private menu: Menu | null = null;
  private rows: Phaser.GameObjects.Container[] = [];
  private bars = new Map<string, Phaser.GameObjects.Rectangle>();
  private rowOf = new Map<string, number>();
  private words: Phaser.GameObjects.BitmapText | null = null;
  private title!: Phaser.GameObjects.BitmapText;
  private note!: Phaser.GameObjects.BitmapText;
  private drawn = '';
  private menuFor = '';
  private leaving = false;
  private shoutAt = 0;

  constructor() {
    super('party-result');
  }

  /** won here just now, playing together */
  private stars = 0;

  init(data: { stars?: number }): void {
    // (coming back from the shop, they are still the same)
    if (data.stars !== undefined) this.stars = data.stars;
  }

  create(): void {
    this.rows = [];
    this.bars.clear();
    this.rowOf.clear();
    this.menu = null;
    this.words = null;
    this.drawn = this.menuFor = '';
    this.leaving = false;
    const p = Party.current;
    if (!p?.room) {
      this.scene.start('title');
      return;
    }
    const lv = levelDef(p.room.level);
    this.add.image(0, 0, lv.theme.sky).setOrigin(0);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05040c, 0.35).setOrigin(0);
    this.add.image(VIEW_W / 2, 150, addPanel(this, 540, 186));
    this.title = text(this, VIEW_W / 2, 12, '', { font: 'gold', scale: 3, align: 'center' });
    text(this, VIEW_W / 2, 42, `LEVEL ${lv.n}: ${lv.name}`, { font: 'ice', align: 'center' });
    if (this.team && p.status.won) [STAR.cleared, STAR.secrets, STAR.flawless].forEach((bit, i) => {
      const s = this.add.image(556 + i * 26, 28, 'star').setScale(2);
      if (!(this.stars & bit)) s.setTint(0x30305a);
    });
    this.note = text(this, VIEW_W / 2, 258, '', { font: 'ice', align: 'center' });
    // something to say about it
    SHOUT_KINDS.forEach((k, i) => button(this, 72 + (i % 2) * 104, 300 + (i > 1 ? 32 : 0), 98, SHOUT_LABELS[k], () => this.shout(i)));
    p.onAct = (id, a) => this.acted(id, a);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { if (Party.current) Party.current.onAct = null; });
    this.controls = new Controls(this);
    this.cameras.main.fadeIn(400);
    audio.playMusic('title');
    if (p.status.won) audio.sfx('victory');
  }

  private get team(): boolean {
    return Party.current?.room?.mode === 'team';
  }

  private row(i: number, f: Friend, place: string): void {
    const c = this.add.container(0, ROW_Y[i]);
    this.rows.push(c);
    this.rowOf.set(f.id, i);
    const colour = PARTY_COLOURS[f.n];
    const s = f.status;
    const home = s.phase === 'done' && s.won;
    c.add(text(this, 92, -8, this.team ? '' : home ? place : s.phase === 'done' ? '-' : '...', { font: i === 0 && home ? 'gold' : 'white', scale: 2, align: 'center' }));
    c.add(this.add.rectangle(146, 0, 46, 50, ACCENT[f.hero]).setStrokeStyle(1, colour));
    c.add(this.add.image(146, 2, `portrait-${f.hero}`).setScale(0.5).setCrop(0, 0, 80, 92));
    const sprite = this.add.sprite(200, 26, `hero-${f.hero}`).setOrigin(0.5, 1);
    const anim = home ? 'cheer' : s.phase === 'done' ? 'idle' : 'run';
    c.add(sprite.play(`${f.hero}-${anim}`));
    c.add(text(this, 236, -18, nameOf(f), { scale: 1.5 }).setTint(colour));
    if (s.phase === 'done') {
      c.add(text(this, 540, -18, s.won ? (this.team ? 'MADE IT!' : formatTime(s.ms)) : 'GAVE UP', { font: s.won ? 'gold' : 'white', scale: 2, align: 'right' }));
      c.add(text(this, 236, 4, `${s.kills} ${s.kills === 1 ? 'ENEMY' : 'ENEMIES'}   ${this.team ? `${s.saves} ${s.saves === 1 ? 'FRIEND' : 'FRIENDS'} SAVED` : `${s.coins} ${s.coins === 1 ? 'COIN' : 'COINS'}`}   ${s.falls} ${s.falls === 1 ? 'FALL' : 'FALLS'}`));
      if (home && (i === 0 || this.team)) this.tweens.add({ targets: sprite, y: 18, yoyo: true, repeat: -1, duration: 260, ease: 'Quad.easeOut' });
    } else {
      c.add(this.add.rectangle(236, 8, 304, 7, 0x0b0d26).setOrigin(0, 0.5).setStrokeStyle(1, colour, 0.8));
      const bar = this.add.rectangle(237, 8, 0, 5, colour).setOrigin(0, 0.5);
      c.add(bar);
      this.bars.set(f.id, bar);
      c.add(text(this, 540, -14, f.way === 'gone' ? 'DROPPED OUT' : 'STILL OUT THERE', { font: 'ice', align: 'right' }));
    }
  }

  private show(p: Party): void {
    const all = p.everyone;
    const order = this.team ? all.map((f) => f.id) : p.order;
    const sig = JSON.stringify([order, all.map((f) => [f.status.phase, f.way === 'gone', f.status.ms * (f.status.phase === 'done' ? 1 : 0)])]);
    if (sig !== this.drawn) {
      if (this.drawn) audio.sfx('coin');
      this.drawn = sig;
      this.rows.forEach((r) => r.destroy());
      this.rows = [];
      this.bars.clear();
      this.rowOf.clear();
      order.forEach((id, i) => this.row(i, all.find((f) => f.id === id)!, PLACE[i]));
      const mine = order.indexOf(p.me);
      if (this.team) this.title.setText(p.status.won ? `DONE IN ${formatTime(p.status.ms)}!` : 'NEXT TIME!');
      else this.title.setText(!p.status.won ? 'NEXT TIME!' : p.allDone ? (mine === 0 ? 'YOU WIN!' : `${PLACE[mine]} PLACE!`) : 'YOU MADE IT!');
    }
    for (const f of all) {
      const b = this.bars.get(f.id);
      if (b) b.width = Phaser.Math.Linear(b.width, 302 * f.status.at, 0.1);
    }
    this.next(p);
  }

  /** What can be chosen now: it changes when the last one comes home, or when somebody else takes over. */
  private next(p: Party): void {
    const what = !p.allDone ? 'wait' : p.isHost ? 'host' : 'guest';
    const host = p.hostFriend;
    this.note.setText(what === 'wait' ? 'WAITING FOR THE OTHERS. CHEER THEM ON!' : what === 'guest' && host ? `${nameOf(host)} IS CHOOSING WHAT TO PLAY NEXT` : '');
    if (what === this.menuFor) return;
    this.menuFor = what;
    this.menu?.destroy();
    const level = p.room!.level;
    const items: MenuItem[] = [];
    if (what === 'host') {
      if (level < LEVELS.length) items.push({ label: `NEXT: ${levelDef(level + 1).name}`, onSelect: () => p.start(level + 1) });
      items.push({ label: this.team ? 'PLAY IT AGAIN' : 'RACE AGAIN', onSelect: () => p.start(level) }, { label: 'BACK TO THE LOBBY', onSelect: () => p.backToLobby() });
    }
    if (what === 'host' && this.team && !p.status.won && loadPartySave(level)) items.unshift({ label: 'TRY AGAIN FROM THE CHECKPOINT', onSelect: () => p.start(level, true) });
    items.push({ label: `MICHAEL'S RUM SHOP (${settings().purse} COINS)`, onSelect: () => this.shop() });
    items.push({ label: 'LEAVE THE PARTY', onSelect: () => this.exit() });
    this.menu = new Menu(this, 430, items.length > 5 ? 268 : items.length > 2 ? 274 : 294, items, { gap: items.length > 5 ? 15 : items.length > 4 ? 17 : 19 });
  }

  private shout(i: number): void {
    const p = Party.current;
    if (!p?.myself || this.time.now < this.shoutAt) return;
    this.shoutAt = this.time.now + 1300;
    const hero = p.myself.hero;
    const lines = SHOUTS[hero][SHOUT_KINDS[i]];
    const n = Math.floor(Math.random() * lines.length);
    p.act({ k: 'shout', hero, m: i, i: n });
    this.speak(p.me, hero, lines[n]);
  }

  private acted(id: string, a: Act): void {
    if (a.k === 'shout') this.speak(id, a.hero, SHOUTS[a.hero][SHOUT_KINDS[a.m]][a.i]);
  }

  private speak(id: string, hero: HeroId, line: string): void {
    const i = this.rowOf.get(id);
    if (i === undefined) return;
    audio.sfx('tag');
    this.words?.destroy();
    const t = text(this, 236, ROW_Y[i] + 17, `${HEROES[hero].name}: ${line}`, { font: 'gold', depth: 5 });
    this.words = t;
    this.tweens.add({ targets: t, alpha: 0, delay: 2600, duration: 300, onComplete: () => { t.destroy(); if (this.words === t) this.words = null; } });
  }

  private shop(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('shop', { hero: Party.current?.myself?.hero, back: 'party-result' });
  }

  private exit(): void {
    if (this.leaving) return;
    this.leaving = true;
    Party.current?.leave();
    this.scene.start('title');
  }

  update(): void {
    this.controls?.update();
    const p = Party.current;
    if (this.leaving || !this.controls) return;
    if (!p?.room || !p.seated) {
      this.leaving = true;
      this.scene.start(p ? 'party' : 'title');
      return;
    }
    // the party has moved on: to the lobby, or straight into the next race (which starts from there)
    if (p.room.phase === 'lobby' || p.room.run !== p.status.run) {
      this.leaving = true;
      this.scene.start('party');
      return;
    }
    this.show(p);
    this.menu?.update(this.controls);
  }
}
