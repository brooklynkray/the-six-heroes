/**
 * Playing with friends: start a party or join one, then everybody picks a
 * hero while they wait for each other. Whoever opened the party picks the
 * level and how to play it, and sets everybody off.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { HEROES, HERO_ORDER } from '../characters/definitions';
import { addPanel } from '../art/textures';
import { audio } from '../audio/Audio';
import { LEVELS } from '../levels';
import { Party, type Friend } from '../net/party';
import { cleanName, codeFrom, MAX_PLAYERS } from '../net/wire';
import { Controls, isTouchDevice } from '../systems/controls';
import { autoFullscreen } from '../systems/fullscreen';
import { nameOf, PARTY_COLOURS } from '../systems/Mates';
import { loadPartySave } from '../systems/runSave';
import { settings, saveSettings } from '../systems/settings';
import { askText, asking } from '../ui/askText';
import { button, type Button } from '../ui/button';
import { Menu } from '../ui/Menu';
import { text } from '../ui/text';
import { ACCENT } from './SelectScene';
import { withFilm } from './StoryScene';

const CARD_X = [116, 320, 524];
const CARD_Y = 150;

export class PartyScene extends Phaser.Scene {
  private controls!: Controls;
  private menu: Menu | null = null;
  private menuBits: Phaser.GameObjects.GameObject[] = [];
  private cards: Phaser.GameObjects.Container[] = [];
  private lines: (Phaser.GameObjects.BitmapText | null)[] = [];
  private lobbyBits: Phaser.GameObjects.Container | null = null;
  private levelText!: Phaser.GameObjects.BitmapText;
  private note!: Phaser.GameObjects.BitmapText;
  private invited: string | null = null;
  private drawn = '';
  private busy = false;
  private leaving = false;
  private since = 0;
  private noteUntil = 0;
  private seats = 0;
  private modeText!: Phaser.GameObjects.BitmapText;
  private buttons!: { mode: Button; ready: Button; invite: Button; up: Button; down: Button; from: Button };
  /** from the last checkpoint, if there is one, rather than from the start */
  private carryOn = true;

  constructor() {
    super('party');
  }

  create(): void {
    this.menu = null;
    this.menuBits = [];
    this.cards = [];
    this.lines = [];
    this.lobbyBits = null;
    this.drawn = '';
    this.busy = this.leaving = false;
    this.seats = this.noteUntil = 0;
    this.carryOn = true;
    this.invited = codeFrom(new URLSearchParams(location.search).get('join') ?? '');

    this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'bg-dungeon').setOrigin(0).setAlpha(0.85);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x05040c, 0.4).setOrigin(0);
    for (const x of [16, VIEW_W - 16]) {
      this.add.image(x, 40, 'glow-torch').setBlendMode(Phaser.BlendModes.ADD).setScale(1.4);
      this.add.sprite(x, 62, 'torch').setOrigin(0.5, 1).play('torch');
    }
    this.add.particles(0, VIEW_H, 'dot-gold', {
      x: { min: 0, max: VIEW_W }, lifespan: 5000, speedY: { min: -20, max: -45 }, speedX: { min: -8, max: 8 },
      frequency: 140, alpha: { start: 0.8, end: 0 }, scale: { min: 0.5, max: 1 },
    });
    text(this, VIEW_W / 2, 8, 'PLAY WITH FRIENDS', { font: 'gold', scale: 2, align: 'center' });
    this.note = text(this, VIEW_W / 2, 284, '', { font: 'ice', align: 'center', depth: 20 });

    this.controls = new Controls(this);
    this.controls.update();
    this.input.on('pointerup', () => { if (!asking()) autoFullscreen(this); });
    if (Party.current) this.openLobby();
    else this.openMenu();
    this.cameras.main.fadeIn(300);
    audio.playMusic('title');
  }

  // ------------------------------------------------------------------ starting or joining
  private get myName(): string {
    return cleanName(settings().friendName);
  }

  private openMenu(): void {
    this.closeMenu();
    this.note.setText('');
    const put = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.menuBits.push(o);
      return o;
    };
    // everybody who might be coming, cheering you on
    HERO_ORDER.forEach((id, i) => put(this.add.sprite(VIEW_W / 2 + (i - 2.5) * 74, 134, `hero-${id}`).setOrigin(0.5, 1).setScale(1.5).setFlipX(i > 2).play({ key: `${id}-cheer`, startFrame: i % 6 })));
    put(this.add.image(VIEW_W / 2, 202, addPanel(this, 330, 110)));
    const name = { label: () => `YOUR NAME: ${this.myName || 'NOT SET'}`, onSelect: () => void this.editName() };
    const back = { label: 'BACK', onSelect: () => this.exit() };
    const items = this.invited
      ? [{ label: `JOIN PARTY ${this.invited}`, onSelect: () => void this.join(this.invited!) }, name, { label: 'START MY OWN INSTEAD', onSelect: () => void this.host() }, back]
      : [{ label: 'START A PARTY', onSelect: () => void this.host() }, { label: 'JOIN WITH A CODE', onSelect: () => void this.typeCode() }, name, back];
    this.menu = new Menu(this, VIEW_W / 2, 164, items, { gap: 20 });
    put(text(this, VIEW_W / 2, 268, 'TWO OR THREE OF YOU, THE SAME LEVEL, AT THE SAME TIME.', { align: 'center' }));
    this.note.setText(this.invited ? 'A FRIEND IS WAITING FOR YOU!' : 'FIGHT SIDE BY SIDE, OR RACE EACH OTHER.');
  }

  private closeMenu(): void {
    this.menu?.destroy();
    this.menu = null;
    this.menuBits.forEach((o) => o.destroy());
    this.menuBits = [];
  }

  private async editName(): Promise<boolean> {
    const s = await askText({ title: 'YOUR NAME', hint: 'It floats over your hero, so your friends know who is who.', value: this.myName, ok: 'THAT IS ME', max: 12 });
    this.controls.update();
    if (s === null) return false;
    saveSettings({ friendName: cleanName(s) });
    this.menu?.refresh();
    return true;
  }

  private async typeCode(): Promise<void> {
    const s = await askText({ title: 'JOIN A PARTY', hint: 'Type the six letters and numbers your friend sees, or paste their link.', ok: 'JOIN', max: 200 });
    this.controls.update();
    if (s === null) return;
    const code = codeFrom(s);
    if (code) await this.join(code);
    else {
      this.say('THAT IS NOT A PARTY CODE. IT IS SIX LETTERS AND NUMBERS.');
      audio.sfx('hurt');
    }
  }

  private async host(): Promise<void> {
    await this.enter(() => Party.host(this.myName, settings().lastHero, 1));
  }

  private async join(code: string): Promise<void> {
    await this.enter(() => Party.join(code, this.myName, settings().lastHero));
  }

  private async enter(go: () => Promise<Party>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    if (this.menu) this.menu.enabled = false;
    // the first time, ask who is playing; the hero's name does if they would rather not say
    if (!this.myName && settings().friendName === undefined) {
      await this.editName();
      if (settings().friendName === undefined) saveSettings({ friendName: '' });
    }
    try {
      await go();
      if (this.scene.isActive()) this.openLobby();
    } catch {
      this.say('COULD NOT CONNECT. ARE YOU ONLINE?');
      if (this.menu) this.menu.enabled = true;
    }
    this.busy = false;
  }

  private exit(): void {
    if (this.leaving) return;
    this.leaving = true;
    Party.current?.leave();
    try {
      const u = new URL(location.href);
      u.searchParams.delete('join');
      history.replaceState(null, '', u);
    } catch { /* nothing to tidy */ }
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(260, () => this.scene.start('title'));
  }

  // ------------------------------------------------------------------ the lobby
  private openLobby(): void {
    this.closeMenu();
    this.since = this.time.now;
    const p = Party.current!;
    const c = this.add.container(0, 0);
    this.lobbyBits = c;
    c.add(text(this, VIEW_W / 2 - 6, 36, 'PARTY CODE', { align: 'right' }));
    c.add(text(this, VIEW_W / 2 + 6, 32, p.code, { font: 'ice', scale: 2 }));
    this.levelText = text(this, VIEW_W / 2, 256, '', { font: 'gold', align: 'center' });
    this.modeText = text(this, 540, 36, '', { font: 'gold', align: 'center' });
    this.buttons = {
      mode: button(this, 540, 40, 150, '', () => this.mode(), 26),
      down: button(this, 176, 260, 34, '<', () => this.level(-1), 24),
      up: button(this, VIEW_W - 176, 260, 34, '>', () => this.level(1), 24),
      from: button(this, 557, 260, 138, '', () => this.fromWhere(), 24),
      invite: button(this, 196, 320, 124, 'INVITE', () => void this.invite(), 32),
      ready: button(this, VIEW_W - 92, 320, 144, 'READY!', () => this.ready(), 32),
    };
    button(this, 100, 40, 150, `RUM SHOP: ${settings().purse} COINS`, () => this.shop(), 26);
    button(this, 66, 320, 92, 'LEAVE', () => this.exit(), 32);
    button(this, 306, 320, 40, '<', () => this.hero(-1), 32);
    text(this, 353, 316, 'HERO', { align: 'center' });
    button(this, 400, 320, 40, '>', () => this.hero(1), 32);
    text(this, VIEW_W / 2, 344, isTouchDevice() ? 'SEND THE LINK, OR JUST READ OUT THE CODE' : 'LEFT AND RIGHT: HERO   UP AND DOWN: LEVEL   M: MODE   B: SHOP   I: INVITE   ENTER: READY', { align: 'center' }).setAlpha(0.6);
    this.input.keyboard?.on('keydown-I', () => void this.invite());
    this.input.keyboard?.on('keydown-M', () => this.mode());
    this.input.keyboard?.on('keydown-C', () => this.fromWhere());
    this.input.keyboard?.on('keydown-B', () => this.shop());
  }

  /** Michael's open while you wait. The seat is kept. */
  private shop(): void {
    if (this.leaving || asking()) return;
    this.leaving = true;
    audio.sfx('menuSelect');
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(270, () => this.scene.start('shop', { hero: Party.current?.myself?.hero, back: 'party' }));
  }

  /** Together or a race: up to whoever opened the party. */
  private mode(): void {
    const p = Party.current;
    if (!p?.room || !p.isHost || this.leaving || asking()) return;
    p.pickMode(p.room.mode === 'team' ? 'race' : 'team');
    this.say(p.room.mode === 'team' ? 'TOGETHER: THE SAME ENEMIES. PICK EACH OTHER UP!' : 'RACE: FIRST ONE THROUGH THE LAST DOOR WINS.');
    audio.sfx('menuMove');
  }

  /** This party has been here before, and got as far as a checkpoint. */
  private get saved(): boolean {
    const r = Party.current?.room;
    return r?.mode === 'team' && !!loadPartySave(r.level);
  }

  private fromWhere(): void {
    if (this.leaving || asking() || !Party.current?.isHost || !this.saved) return;
    this.carryOn = !this.carryOn;
    this.say(this.carryOn ? 'CARRY ON FROM THE LAST CHECKPOINT.' : 'START AGAIN FROM THE BEGINNING.');
    audio.sfx('menuMove');
  }

  private hero(step: 1 | -1): void {
    const p = Party.current;
    const me = p?.myself;
    if (!p || !me || this.leaving) return;
    const id = p.nextHero(me.hero, step, HERO_ORDER);
    p.ask({ hero: id });
    saveSettings({ lastHero: id });
    audio.sfx('menuMove');
  }

  private level(step: 1 | -1): void {
    const p = Party.current;
    if (!p?.room || !p.isHost || this.leaving) return;
    // with friends every level is open: one of you may be further on than the other
    const n = p.room.level + step;
    if (n < 1 || n > LEVELS.length) return;
    p.pickLevel(n);
    audio.sfx('menuMove');
  }

  private ready(): void {
    const p = Party.current;
    const me = p?.myself;
    if (!p || !me || this.leaving) return;
    if (!p.isHost) {
      p.ask({ ready: !me.ready });
      audio.sfx(me.ready ? 'menuMove' : 'coin');
      return;
    }
    const others = p.friends.filter((f) => f.way !== 'gone');
    const late = others.filter((f) => !f.ready);
    if (!others.length) this.say('NOBODY ELSE IS HERE YET. SEND SOMEBODY THE LINK!');
    else if (late.length) this.say(`WAITING FOR ${late.map(nameOf).join(' AND ')} TO PRESS READY`);
    else return p.start(p.room!.level, this.saved && this.carryOn);
    audio.sfx('hurt');
  }

  private async invite(): Promise<void> {
    const p = Party.current;
    if (!p || asking() || this.leaving) return;
    audio.sfx('menuSelect');
    if (isTouchDevice() && navigator.share) {
      try {
        await navigator.share({ title: 'The Six Heroes', text: 'Come and play The Six Heroes with me!', url: p.link });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(p.link);
      this.say('LINK COPIED. PASTE IT TO A FRIEND!');
    } catch {
      await askText({ title: 'SEND THIS TO A FRIEND', hint: 'Copy the link, or just tell them the code.', value: p.link, ok: 'DONE', max: 300 });
      this.controls.update();
    }
  }

  /** Something to read for a moment. */
  private say(msg: string): void {
    this.note.setText(msg);
    this.noteUntil = this.time.now + 3500;
  }

  private card(i: number, f: Friend | undefined, host: boolean): void {
    const c = this.add.container(CARD_X[i], CARD_Y);
    this.cards.push(c);
    c.add(this.add.image(0, 0, addPanel(this, 190, 176, 0x141633)));
    if (!f) {
      const q = text(this, 0, -34, '?', { font: 'ice', scale: 6, align: 'center' }).setAlpha(0.5);
      this.tweens.add({ targets: q, alpha: 0.15, yoyo: true, repeat: -1, duration: 900 });
      const hit = this.add.rectangle(0, 0, 180, 166, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => void this.invite());
      c.add([hit, q, text(this, 0, 32, i > 1 ? 'ROOM FOR ONE MORE' : 'INVITE A FRIEND', { font: 'gold', align: 'center' })]);
      this.lines.push(null);
      return;
    }
    const me = f.id === Party.current!.me;
    c.add(this.add.rectangle(-42, -18, 88, 118, ACCENT[f.hero]));
    c.add(this.add.image(-42, -18, `portrait-${f.hero}`).setScale(1.05));
    c.add(this.add.image(46, 34, 'shadow').setScale(2, 1.2).setAlpha(0.5));
    c.add(this.add.sprite(46, 34, `hero-${f.hero}`).setOrigin(0.5, 1).setScale(1.6).play(`${f.hero}-${f.ready ? 'cheer' : 'idle'}`));
    c.add(this.add.rectangle(0, -80, 178, 3, PARTY_COLOURS[f.n]));
    const name = text(this, 0, 47, nameOf(f) + (me ? ' (YOU)' : ''), { align: 'center', scale: 1.5 }).setTint(PARTY_COLOURS[f.n]);
    if (name.width > 180) name.setScale(1);
    c.add(name);
    c.add(text(this, 46, -72, host ? 'HOST' : f.ready ? 'READY!' : 'NOT READY', { font: host || f.ready ? 'gold' : 'ice', align: 'center' }));
    c.add(text(this, 46, -60, HEROES[f.hero].name, { align: 'center' }));
    const line = text(this, 0, 68, '', { align: 'center' });
    c.add(line);
    this.lines.push(line);
  }

  private showLobby(p: Party): void {
    const all = p.everyone;
    const host = p.hostFriend?.id;
    const sig = JSON.stringify([all.map((f) => [f.id, f.name, f.hero, f.ready]), host, p.room?.level, p.room?.mode, this.carryOn]);
    if (sig !== this.drawn) {
      if (this.drawn && all.length > this.seats) audio.sfx('checkpoint');
      this.seats = all.length;
      this.drawn = sig;
      this.cards.forEach((c) => c.destroy());
      this.cards = [];
      this.lines = [];
      if (p.room && p.seated) for (let i = 0; i < MAX_PLAYERS; i++) this.card(i, all[i], all[i]?.id === host);
      const lv = p.room ? LEVELS[p.room.level - 1] : null;
      this.levelText.setText(lv && p.seated ? `LEVEL ${lv.n}: ${lv.name}` : '');
      const how = p.room?.mode === 'team' ? 'TOGETHER' : 'RACE';
      this.buttons.mode.set(`< ${how} >`, true);
      this.buttons.mode.show(p.isHost);
      this.modeText.setText(p.isHost || !p.seated ? '' : how);
      this.buttons.from.set(this.carryOn ? '< FROM CHECKPOINT >' : '< FROM THE START >');
      this.buttons.from.show(p.isHost && this.saved);
      for (const b of [this.buttons.up, this.buttons.down]) b.show(p.isHost);
      this.buttons.ready.show(p.seated);
      this.buttons.invite.show(p.seated && all.length < MAX_PLAYERS);
    }
    all.forEach((f, i) => {
      const away = f.way === 'gone';
      this.lines[i]?.setText(f.id === p.me ? (p.online ? '' : 'CONNECTING...') : away ? 'AWAY...' : f.way === 'server' ? 'CONNECTED' : f.ping === null ? 'DIRECT LINE' : `DIRECT LINE, ${Math.max(1, Math.round(f.ping))} MS`);
      this.cards[i]?.setAlpha(away ? 0.5 : 1);
    });
    const me = p.myself;
    const here = p.friends.filter((f) => f.way !== 'gone');
    const all_set = here.length > 0 && here.every((f) => f.ready);
    this.buttons.ready.set(p.isHost ? 'START!' : me?.ready ? 'NOT READY' : 'READY!', !p.isHost || all_set);
    if (this.time.now < this.noteUntil) return;
    if (!p.seated) this.note.setText(p.full ? 'THIS PARTY IS FULL. THREE IS THE MOST THERE IS ROOM FOR.' : this.time.now - this.since > 9000 ? 'NOBODY THERE YET. IS THE CODE RIGHT, AND IS THE GAME OPEN ON THEIR SCREEN?' : 'LOOKING FOR THE PARTY...');
    else if (p.isHost) this.note.setText(all_set ? `${here.length === 1 ? 'TWO IS ENOUGH' : 'EVERYBODY IS READY'}. PRESS START!` : here.length ? `WAITING FOR ${here.filter((f) => !f.ready).map(nameOf).join(' AND ')} TO PRESS READY, THEN YOU CAN START` : 'WAITING FOR A FRIEND TO JOIN...');
    else this.note.setText(me?.ready ? `WAITING FOR ${p.hostFriend ? nameOf(p.hostFriend) : 'YOUR FRIEND'} TO START` : `PICK A HERO, THEN PRESS READY SO ${p.hostFriend ? nameOf(p.hostFriend) : 'YOUR FRIEND'} CAN START`);
  }

  private toGame(p: Party): void {
    this.leaving = true;
    const back = p.status.run === p.room!.run && p.status.phase === 'done';
    if (back) {
      this.scene.start('party-result');
      return;
    }
    audio.sfx('victory');
    this.cameras.main.flash(250, 255, 240, 200);
    this.time.delayedCall(250, () => this.cameras.main.fadeOut(300));
    // together, the story comes first, as it does alone; not in a race, and not when the others are already off
    const film = p.room!.mode === 'team' && !p.room!.go && !p.room!.from;
    if (film) p.watchFilm();
    this.time.delayedCall(570, () => {
      const level = p.room?.level ?? 1;
      const next = { scene: 'game', data: { party: true, hero: p.myself?.hero ?? settings().lastHero, level } };
      if (film) withFilm(this, { level, part: 'intro', next });
      else this.scene.start(next.scene, next.data);
    });
  }

  update(): void {
    this.controls.update();
    if (asking() || this.leaving) return;
    const c = this.controls;
    if (this.menu) {
      this.menu.update(c);
      if (c.pressed('back')) this.exit();
      return;
    }
    const p = Party.current;
    if (!p || !this.lobbyBits) return;
    if (p.room?.phase === 'run' && p.seated) {
      this.toGame(p);
      return;
    }
    this.showLobby(p);
    if (c.pressed('left')) this.hero(-1);
    if (c.pressed('right')) this.hero(1);
    if (c.pressed('up')) this.level(1);
    if (c.pressed('down')) this.level(-1);
    if (c.pressed('confirm')) this.ready();
    if (c.pressed('back')) this.exit();
  }
}
