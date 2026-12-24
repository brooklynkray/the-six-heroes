/**
 * Friends in the same level. Each player runs their own copy of the world and
 * their own hero; this shows everybody else's hero where they really are,
 * what they shoot and what they shout, starts the race and keeps its clock.
 */
import Phaser from 'phaser';
import { DEPTH, PHYSICS } from '../config';
import { HEROES, type HeroId } from '../characters/definitions';
import type { HeroAnim } from '../art/heroes';
import type { GameScene } from '../scenes/GameScene';
import type { Friend, Party } from '../net/party';
import type { Act, ShotKind } from '../net/wire';
import { MOMENTS, VOICES } from '../story/voices';
import { SHOUTS, SHOUT_KINDS } from '../story/shouts';
import { text } from '../ui/text';
import { speechBubble } from '../ui/bubble';
import { Coop } from './Coop';

/** One colour for each place in the party: name tags, markers, the race strip. */
export const PARTY_COLOURS = [0x8df08a, 0x7fe3ff, 0xff9ad2] as const;
export const nameOf = (f: { name: string; hero: HeroId }): string => f.name || HEROES[f.hero].name.toUpperCase();

const SEND_MS = 48;
const COUNT_MS = 3000;
/** No word for this long and they are shown as away. */
const AWAY_MS = 2500;
const SHOUT_EVERY_MS = 1300;
const MOST_SHOTS = 40;

interface Ghost {
  sprite: Phaser.GameObjects.Sprite;
  tag: Phaser.GameObjects.Container;
  health: Phaser.GameObjects.Rectangle;
  label: string;
  hero: HeroId;
  n: number;
  anim: HeroAnim | null;
  bubble: Phaser.GameObjects.Container | null;
  shown: boolean;
}

interface Shot { s: Phaser.GameObjects.Sprite; vx: number; vy: number; until: number; falls: boolean; through: boolean }

const SHOT_LOOK: Record<ShotKind, { texture: string; anim?: string; ms: number; falls?: boolean; through?: boolean }> = {
  arrow: { texture: 'arrow', ms: 1100 },
  bolt: { texture: 'bolt', anim: 'bolt', ms: 900 },
  football: { texture: 'football', ms: 1200, falls: true },
  light: { texture: 'slash', anim: 'slash', ms: 850, through: true },
  aftershock: { texture: 'shockwave', anim: 'shockwave', ms: 620, through: true },
};

export class Mates {
  readonly run: number;
  /** side by side against the same enemies; null in a race */
  readonly coop: Coop | null;
  /** something everybody should know just now */
  notice = '';
  /** when the count reaches GO, by this device's clock; 0 until everybody has loaded */
  goAt = 0;
  /** the shout buttons are showing */
  shouting = false;
  private offAt = 0;
  private late: boolean;
  private ghosts = new Map<string, Ghost>();
  private shots: Shot[] = [];
  private n = 0;
  private sentAt = 0;
  private shoutAt = 0;
  private takenAt = 0;
  private lastFrame = 0;
  private best = 0;
  private from = 0;
  private to = 1;
  private finished = new Set<string>();
  private missing = new Set<string>();

  constructor(private g: GameScene, readonly party: Party) {
    this.run = party.room!.run;
    // the others may be away already: a reload, or a phone that took its time
    this.late = party.room!.go;
    this.coop = party.room!.mode === 'team' ? new Coop(g, this) : null;
  }

  create(): void {
    const L = this.g.level;
    this.from = L.entities.find((e) => e.type === 'start')!.x * 16;
    this.to = (L.entities.find((e) => e.type === 'exit')?.x ?? L.width) * 16;
    this.g.player.on(Phaser.Animations.Events.ANIMATION_START, () => this.n++);
    this.party.onAct = (id, a) => this.acted(id, a);
    this.party.status = { run: this.run, phase: 'lobby', won: false, ms: 0, falls: 0, coins: 0, kills: 0, saves: 0, at: 0 };
    this.coop?.create();
    this.party.tell({ phase: 'load' });
  }

  destroy(): void {
    this.party.onAct = null;
    this.coop?.destroy();
    this.ghosts.clear();
    this.shots = [];
  }

  // ------------------------------------------------------------------ the race
  /** Not off the line yet. */
  get holding(): boolean {
    return !this.offAt;
  }

  /** How long I have been going, in ms. */
  get clock(): number {
    return this.offAt ? Date.now() - this.offAt : 0;
  }

  get progress(): number {
    return this.best;
  }

  /** Side by side on the start line, so everybody can be seen. */
  get lane(): number {
    return (this.party.myself?.n ?? 0) * 22;
  }

  private count(now: number): void {
    if (this.offAt) return;
    if (!this.goAt) {
      if (this.party.room!.go) this.goAt = now + (this.late ? 900 : COUNT_MS);
      return;
    }
    if (now < this.goAt) return;
    this.offAt = this.party.setOff(this.run, now);
    this.party.tell({ phase: 'run' });
    this.g.sfx('victory');
  }

  done(won: boolean): void {
    const g = this.g;
    if (won) this.best = 1;
    this.party.tell({ phase: 'done', won, ms: this.clock, falls: g.deaths, coins: g.coins, kills: g.kills, saves: this.coop?.saves ?? 0, at: this.best });
  }

  // ------------------------------------------------------------------ every frame
  /** False once this race is no longer on: the scene is being left. */
  update(): boolean {
    const room = this.party.room;
    if (this.g.levelDone) return true;
    if (!room || !this.party.seated || room.run !== this.run || room.phase !== 'run') {
      this.g.scene.start(this.party.room ? 'party' : 'title');
      return false;
    }
    const now = Date.now();
    this.count(now);
    const g = this.g;
    const p = g.player;
    if (p.alive) this.best = Math.max(this.best, Phaser.Math.Clamp((p.x - this.from) / (this.to - this.from), 0, 0.99));
    this.party.status = { ...this.party.status, ms: this.clock, falls: g.deaths, coins: g.coins, kills: g.kills, saves: this.coop?.saves ?? 0, at: this.best };
    if (now - this.sentAt >= SEND_MS) {
      this.sentAt = now;
      const key = p.anims.currentAnim?.key ?? '';
      this.party.move({
        t: now, x: p.x, y: p.y, vx: p.body.velocity.x, vy: p.body.velocity.y, hero: p.def.id, anim: (key.slice(key.indexOf('-') + 1) || 'idle') as HeroAnim,
        n: this.n, left: p.facing < 0, dead: !p.alive, riding: p.riding, busy: g.menuOpen, down: !!this.coop?.down, hp: Phaser.Math.Clamp(p.health / p.maxHealth, 0, 1), light: g.heroLight(), run: this.run, at: this.best,
      });
    }
    const friends = this.party.friends;
    for (const f of friends) this.show(f, now);
    for (const id of [...this.ghosts.keys()]) if (!friends.some((f) => f.id === id)) this.remove(id);
    this.fly(Math.min(0.1, (now - (this.lastFrame || now)) / 1000), now);
    this.lastFrame = now;
    return true;
  }

  private show(f: Friend, now: number): void {
    this.news(f);
    const track = this.party.tracks.get(f.id);
    const at = track?.at(now);
    let gh = this.ghosts.get(f.id);
    // out on the river they sit on their own Naga, wherever that is drawn
    const seat = at?.riding && this.coop ? this.g.rideSeat(f.id) : null;
    if (!at || at.run !== this.run || (at.riding && !seat) || f.status.phase === 'done' || f.way === 'gone') {
      if (gh?.shown) this.g.fx('puff', gh.sprite.x, gh.sprite.y);
      if (gh) this.hide(gh);
      return;
    }
    if (!gh) this.ghosts.set(f.id, (gh = this.make(f)));
    const s = gh.sprite;
    if (at.hero !== gh.hero) {
      gh.hero = at.hero;
      gh.anim = null;
      s.setTexture(`hero-${at.hero}`, 0);
      this.g.fx('puff', at.x, at.y);
    }
    if (at.anim !== gh.anim || at.n !== gh.n) {
      const again = gh.anim !== null && at.n !== gh.n;
      gh.anim = at.anim;
      gh.n = at.n;
      s.play(`${at.hero}-${at.anim}`);
      if (again && at.anim === 'special') this.special(at.hero, at.x, at.y);
    }
    gh.shown = true;
    const away = now - track!.heardAt > AWAY_MS;
    const { x, y } = seat ?? at;
    s.setVisible(true).setDepth(seat ? DEPTH.player - 2.5 : DEPTH.player - 1).setPosition(x, y).setAngle(at.down ? (at.left ? 80 : -80) : 0).setFlipX(at.left).setAlpha(away || at.busy ? 0.45 : 0.92);
    const label = nameOf(f) + (at.down ? ': HELP!' : away ? ' (AWAY)' : at.busy ? ' (MENU)' : '');
    if (label !== gh.label) this.relabel(gh, f, label);
    gh.tag.setPosition(Math.round(x), Math.round(y - (at.down ? 34 : 56))).setVisible(!gh.bubble && (at.down || !at.dead));
    gh.health.setVisible(!!this.coop && !at.down).setSize(Math.max(1, Math.round(24 * at.hp)), 2).setFillStyle(at.hp > 0.35 ? 0x8df08a : 0xff5a5a);
    gh.bubble?.setPosition(Math.round(x), Math.round(y));
  }

  /** Who is home, who has gone, who is back. */
  private news(f: Friend): void {
    const name = nameOf(f);
    if (f.status.phase === 'done' && !this.finished.has(f.id)) {
      this.finished.add(f.id);
      if (this.coop && f.status.won) return;
      this.g.toast(f.status.won ? `${name} IS HOME!` : `${name} GAVE UP`);
      if (f.status.won) this.g.sfx('cheer');
    }
    const gone = f.way === 'gone';
    if (gone && !this.missing.has(f.id)) {
      this.missing.add(f.id);
      if (!this.holding) this.g.toast(`${name} HAS DROPPED OUT`);
    } else if (!gone && this.missing.delete(f.id) && !this.holding) this.g.toast(`${name} IS BACK!`);
  }

  private make(f: Friend): Ghost {
    const g = this.g;
    const sprite = g.add.sprite(0, 0, `hero-${f.hero}`, 0).setOrigin(0.5, 1).setDepth(DEPTH.player - 1);
    const tag = g.add.container(0, 0).setDepth(DEPTH.fx + 8);
    const gh: Ghost = { sprite, tag, health: g.add.rectangle(-12, 12, 24, 2, 0x8df08a).setOrigin(0, 0.5), label: '', hero: f.hero, n: -1, anim: null, bubble: null, shown: false };
    this.relabel(gh, f, nameOf(f));
    return gh;
  }

  private relabel(gh: Ghost, f: Friend, label: string): void {
    gh.label = label;
    gh.tag.remove(gh.health);
    gh.tag.removeAll(true);
    const t = text(this.g, 0, 1, label, { align: 'center' }).setTint(PARTY_COLOURS[f.n]);
    gh.tag.add([this.g.add.rectangle(0, 4, t.width + 6, 11, 0x0b0d26, 0.88), t, gh.health]);
  }

  private hide(gh: Ghost): void {
    gh.shown = false;
    gh.sprite.setVisible(false);
    gh.tag.setVisible(false);
  }

  private remove(id: string): void {
    const gh = this.ghosts.get(id)!;
    this.ghosts.delete(id);
    if (gh.shown) this.g.fx('puff', gh.sprite.x, gh.sprite.y);
    gh.sprite.destroy();
    gh.tag.destroy();
    gh.bubble?.destroy();
  }

  /** Where a friend's hero is on my screen right now, if they are in this part of the story. */
  spot(id: string): { x: number; y: number; hero: HeroId } | null {
    const gh = this.ghosts.get(id);
    return gh?.shown ? { x: gh.sprite.x, y: gh.sprite.y - 22, hero: gh.hero } : null;
  }

  lights(): { x: number; y: number; r: number; power: number }[] {
    return [...this.ghosts.values()].filter((gh) => gh.shown).map((gh) => ({ x: gh.sprite.x, y: gh.sprite.y - 20, r: 74, power: 0.75 }));
  }

  private special(hero: HeroId, x: number, y: number): void {
    const g = this.g;
    if (hero === 'sofia') g.time.delayedCall(150, () => g.fx('ring-lotus', x, y - 22));
    else if (hero === 'floyd') {
      g.time.delayedCall(220, () => {
        g.fx('shockwave', x + 26, y);
        g.fx('shockwave', x - 26, y, true);
      });
    } else if (hero === 'brooklyn') g.fx('dust', x, y);
  }

  // ------------------------------------------------------------------ what everybody does
  act(a: Act): void {
    this.party.act(a);
  }

  shot(shot: ShotKind, x: number, y: number, vx: number, vy: number): void {
    // racing down the river everybody is somewhere else: nobody could see where it came from
    if (!this.g.player.riding || this.coop) this.party.act({ k: 'shot', shot, x: Math.round(x), y: Math.round(y), vx: Math.round(vx), vy: Math.round(vy) });
  }

  private acted(id: string, a: Act): void {
    const g = this.g;
    if (g.levelDone) return;
    const gh = this.ghosts.get(id);
    if (a.k === 'shot') {
      if (!gh?.shown || this.shots.length >= MOST_SHOTS) return;
      const look = SHOT_LOOK[a.shot];
      const s = g.add.sprite(a.x, a.y, look.texture).setDepth(DEPTH.projectiles).setAlpha(0.85);
      if (look.anim) s.play({ key: look.anim, repeat: -1 });
      if (a.shot === 'arrow') s.setRotation(Math.atan2(a.vy, a.vx));
      else if (look.through) s.setFlipX(a.vx < 0);
      if (a.shot === 'light') s.setTint(0xffe9a0).setBlendMode(Phaser.BlendModes.ADD);
      this.shots.push({ s, vx: a.vx, vy: a.vy, until: Date.now() + look.ms, falls: !!look.falls, through: !!look.through });
      return;
    }
    if (a.k !== 'shout' && a.k !== 'bark') return this.coop?.acted(id, a);
    const line = a.k === 'shout' ? SHOUTS[a.hero][SHOUT_KINDS[a.m]][a.i] : VOICES[a.hero][MOMENTS[a.m]][a.i];
    if (!line) return;
    const seen = gh?.shown && g.cameras.main.worldView.contains(gh.sprite.x, gh.sprite.y - 20);
    if (a.k === 'shout') g.sfx('tag');
    if (!seen) {
      // too far off for a bubble: a shout still carries
      if (a.k === 'shout') g.events.emit('say', { who: a.hero, text: line });
      return;
    }
    const f = this.party.friends.find((o) => o.id === id);
    gh.bubble?.destroy();
    const b = speechBubble(g, gh.sprite.x, gh.sprite.y, line, PARTY_COLOURS[f?.n ?? 0]);
    gh.bubble = b;
    b.once(Phaser.GameObjects.Events.DESTROY, () => { if (gh.bubble === b) gh.bubble = null; });
  }

  private fly(dt: number, now: number): void {
    this.shots = this.shots.filter((o) => {
      if (o.falls) o.vy += PHYSICS.gravity * dt;
      o.s.setPosition(o.s.x + o.vx * dt, o.s.y + o.vy * dt);
      if (o.falls) o.s.angle += Math.sign(o.vx) * 720 * dt;
      const hit = !o.through && '#ID'.includes(this.g.cellAt(o.s.x, o.s.y));
      if (!hit && now < o.until) return true;
      if (hit) this.g.fx('spark', o.s.x, o.s.y);
      o.s.destroy();
      return false;
    });
  }

  // ------------------------------------------------------------------ shouting
  shout(kind: number): void {
    this.shouting = false;
    const now = Date.now();
    if (now < this.shoutAt || !SHOUT_KINDS[kind] || !this.g.player.alive) return;
    this.shoutAt = now + SHOUT_EVERY_MS;
    const hero = this.g.player.def.id;
    const lines = SHOUTS[hero][SHOUT_KINDS[kind]];
    const i = Math.floor(Math.random() * lines.length);
    this.g.speak(lines[i]);
    this.g.sfx('tag');
    this.act({ k: 'shout', hero, m: kind, i });
  }

  /** While the shout buttons are up, 1 to 4 pick one instead of swapping hero. */
  shoutKey(i: number): boolean {
    if (!this.shouting) return false;
    this.shout(i);
    return true;
  }

  // ------------------------------------------------------------------ one of each hero
  isTaken(id: HeroId): boolean {
    return id !== this.g.player.def.id && this.party.taken.includes(id);
  }

  tellTaken(id: HeroId): void {
    const now = Date.now();
    if (now < this.takenAt) return;
    this.takenAt = now + 1500;
    this.g.toast(`A FRIEND IS PLAYING ${HEROES[id].name}`, true);
  }
}
