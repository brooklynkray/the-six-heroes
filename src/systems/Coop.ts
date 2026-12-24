/**
 * Playing a level side by side. There is one of every enemy, and somebody's
 * game runs it: whoever is closest, so the enemy in front of you always
 * answers at once. Everybody else is shown where it is and what it does. What
 * one player collects, opens or beats is done for all, the bosses take on the
 * whole party, and a hero who goes down can be picked up by a friend.
 */
import Phaser from 'phaser';
import { DEPTH, TILE } from '../config';
import { Boss } from '../enemies/Boss';
import type { Enemy } from '../enemies/Enemy';
import type { SfxName } from '../audio/Audio';
import type { GameScene } from '../scenes/GameScene';
import { DEEDS, FIRST_MINION, FIRST_RIVER, packFoe, Track, type Minion, type Act, type Deed, type Foe, type Pos } from '../net/wire';
import type { Friend } from '../net/party';
import { loadPartySave, savePartySave } from './runSave';
import { nameOf, type Mates } from './Mates';

const SEND_MS = 60;
const SYNC_MS = 2000;
/** An enemy is handed over once whoever runs it is this far off, and never in the middle of their fight. */
const HAND_OVER = 260;
const REACH = 380;
/** How long a fallen hero can wait for a friend, and how long the friend has to stand there. */
export const DOWN_MS = 14_000;
const OWN_NOISE = new Set(['hit', 'enemyDie', 'bossDown', 'lantern', 'beacon']);
/** Out on the river nobody can come and pick you up, so you climb back on by yourself. */
const BACK_ON_MS = 4000;
/** Checkpoints are numbered from 0, and the lamps of the Long Dark from here. */
const FIRST_LAMP = 40;
/** and the secret room behind the wall */
export const SECRET_ROOM = 99;
/** What arrives this soon was done before I got here: it is put in place without any fuss. */
const FRESH_MS = 4500;
const PICK_UP_MS = 900;
const PICK_UP_PX = 34;
/** Once somebody is at the last door, the others have this long. */
const DOOR_MS = 20_000;
/** A boss waits this long for everybody to finish his comic page, which lasts about 15 seconds. */
const PAGE_MS = 20_000;
/** More heroes, more boss. */
export const bossHearts = (hp: number, heroes: number): number => Math.round(hp * (1 + 0.6 * (heroes - 1)));

/** As much of a friend's hero as an enemy needs to aim at. */
interface StandIn { id: string; x: number; y: number; alive: boolean; swimming: boolean; light: number; facing: 1 | -1; body: Phaser.Geom.Rectangle & { velocity: { x: number; y: number }; center: { x: number; y: number }; blocked: { down: boolean } } }

export class Coop {
  /** Enemies see the world through this: "the player" is whichever hero is nearest to them. */
  readonly foes: GameScene;
  private target: StandIn | null = null;
  private owner = new Map<number, { who: string; seq: number }>();
  private tracks = new Map<number, Track<Foe>>();
  private byId = new Map<number, Enemy>();
  private tags = new Set<string>();
  private applying = false;
  private sentAt = 0;
  private syncAt = 0;
  private safe = { x: 0, y: 0 };
  private downAt = 0;
  private helping = { id: '', since: 0 };
  private halo: Phaser.GameObjects.Image | null = null;
  private doorAt = 0;
  private atDoor = false;
  private home = new Set<string>();
  private blows = new Map<number, number>();
  /** the enemy whose turn it is, if any */
  private acting: Enemy | null = null;
  /** the blow being dealt with is a friend's */
  private theirs = false;
  private broke = false;
  saves = 0;
  private flags = new Set<number>();
  /** what to add to this device's clock to get the one everybody shares */
  private skew = 0;
  private set = false;
  private clockAt = 0;
  private made = Math.floor(Math.random() * 900);
  private touchedAt = 0;
  private born = Date.now();
  /** the boss's comic page: 0 still reading, 1 read it, 2 on with the fight; and how far friends are */
  private page: 0 | 1 | 2 = 0;
  private pages = new Map<string, number>();
  private pageAt = 0;

  constructor(private g: GameScene, private m: Mates) {
    const bound = new Map<PropertyKey, unknown>();
    this.foes = new Proxy(g, {
      get: (real, k) => {
        if (k === 'player') return this.target ?? real.player;
        if (k === 'here') return real.player;
        if (k === 'hurtHere') return (n: number, x: number, hard = false) => real.hurtPlayer(n, x, hard);
        if (k === 'gameScene') return real;
        if (k === 'hurtPlayer') return this.hurt;
        if (k === 'addMinion') return this.callUp;
        if (k === 'touchBoss') return this.touchBoss;
        if (k === 'heroLight' && this.target) return () => this.target!.light;
        const v = Reflect.get(real, k) as unknown;
        if (typeof v !== 'function') return v;
        let f = bound.get(k);
        if (!f) bound.set(k, (f = typeof k === 'string' && Object.hasOwn(DEEDS, k) ? this.deed(k as Deed, v as (...a: unknown[]) => void) : (v as (...a: unknown[]) => unknown).bind(real)));
        return f;
      },
      set: (real, k, v) => Reflect.set(real, k, v),
    });
  }

  create(): void {
    this.safe = { x: this.g.player.x, y: this.g.player.y };
    this.m.party.onFoes = (from, foes) => this.told(from, foes);
    // whoever opened the party has the checkpoint; the others hear about it from them
    const old = this.party.room!.from && this.party.isHost ? loadPartySave(this.g.levelNo) : null;
    if (old && old.size === this.g.level.entities.length) this.done('', old.taken, old.flags);
  }

  /** Still arriving: what I hear about now is how things stand, not news. */
  private get arriving(): boolean {
    return this.m.holding || Date.now() - this.born < FRESH_MS;
  }

  /** Collected, opened, beaten or reached by somebody else, or on an earlier day. */
  private done(name: string, ids: number[], flags: number[]): void {
    const g = this.g;
    // one thing by itself has only just happened; a list is somebody bringing me up to date
    const quiet = this.arriving && !(ids.length === 1 && !flags.length && !this.m.holding);
    let reached = false;
    this.apply(() => {
      g.quiet = quiet;
      for (const id of ids) g.friendTook(id);
      for (const i of flags) {
        if (this.flags.has(i)) continue;
        this.flags.add(i);
        if (i === SECRET_ROOM) g.findRoom();
        else if (i >= FIRST_LAMP) g.dark.lightUp(i - FIRST_LAMP);
        else {
          reached = true;
          g.friendFlag(i);
          if (!quiet) g.toast(`${name} REACHED A CHECKPOINT!`);
        }
      }
      g.quiet = false;
    });
    if (!reached) return;
    this.keep();
    if (quiet) this.safe = g.startAtCheckpoint();
  }

  /** Remembered at every checkpoint, on every device. */
  private keep(): void {
    const size = this.g.level.entities.length;
    savePartySave({ level: this.g.levelNo, size, taken: [...this.g.takenIds].filter((i) => i < size), flags: [...this.flags] });
  }

  destroy(): void {
    this.m.party.onFoes = null;
  }

  private get party() {
    return this.m.party;
  }

  /** Friends still in this level, with where they are. */
  private around(): { f: Friend; at: Pos }[] {
    const now = Date.now();
    return this.party.friends.flatMap((f) => {
      const at = f.way !== 'gone' && f.status.phase !== 'done' ? this.party.tracks.get(f.id)?.at(now) : null;
      return at && at.run === this.m.run ? [{ f, at }] : [];
    });
  }

  // ------------------------------------------------------------------ one clock for everybody
  /** What the tide, the wind and the platforms go by, in ms: the same on every screen. */
  get time(): number {
    return Date.now() + this.skew;
  }

  private tellTime(now: number): void {
    if (now - this.clockAt < (this.m.holding ? 300 : SYNC_MS) || !this.party.isHost) return;
    this.clockAt = now;
    this.party.act({ k: 'clock', t: this.time });
  }

  private hearTime(from: string, t: number): void {
    const f = this.party.hostFriend;
    if (f?.id !== from) return;
    const off = t + Math.min(400, (f.ping ?? 0) / 2) - this.time;
    // a small difference is closed so slowly that nobody sees a platform hurry
    this.skew += !this.set || Math.abs(off) > 400 ? off : off * 0.15;
    this.set = true;
  }

  // ------------------------------------------------------------------ what bosses call up
  private readonly callUp = (e: Enemy): void => {
    e.entityId = FIRST_MINION + (this.party.myself?.n ?? 0) * 1000 + (this.made++ % 1000);
    this.owner.set(e.entityId, { who: this.party.me, seq: 0 });
    this.g.addMinion(e);
    this.tellOf(e);
  };

  private tellOf(e: Enemy): void {
    this.party.act({ k: 'minion', id: e.entityId!, what: e.cfg.texture as Minion, x: Math.round(e.x), y: Math.round(e.y) });
  }

  private calledUp(from: string, id: number, what: Minion, x: number, y: number): void {
    if (this.byId.has(id) || this.g.takenIds.has(id)) return;
    const e = this.g.makeMinion(what, x, y);
    e.entityId = id;
    this.owner.set(id, { who: from, seq: 0 });
    this.g.addMinion(e);
  }

  private readonly touchBoss = (): void => {
    const now = Date.now();
    if (now - this.touchedAt < 300) return;
    this.touchedAt = now;
    this.party.act({ k: 'touch' });
  };

  /** This one is run by whoever is named. */
  give(id: number, who: string): void {
    this.owner.set(id, { who, seq: 0 });
  }

  // ------------------------------------------------------------------ who runs what
  add(e: Enemy): void {
    if (e.entityId === undefined) return;
    this.byId.set(e.entityId, e);
    // whoever opened the party runs everything until somebody gets closer
    if (!this.owner.has(e.entityId)) this.owner.set(e.entityId, { who: this.party.room!.seats[0].id, seq: 0 });
  }

  mine(e: Enemy): boolean {
    return e.entityId === undefined || this.owner.get(e.entityId)?.who === this.party.me;
  }

  private latest(e: Enemy): Foe | null {
    return this.mine(e) ? null : this.tracks.get(e.entityId!)?.last ?? null;
  }

  untouchable(e: Enemy): boolean {
    const f = this.latest(e);
    return f ? f.ghostly : e.intangible;
  }

  private told(from: string, foes: Foe[]): void {
    const now = Date.now();
    for (const f of foes) {
      const o = this.owner.get(f.id);
      const e = this.byId.get(f.id);
      if (!o || !e || e.dead) continue;
      // two of us both think we run it: the later claim is right, and a tie goes the same way on both sides
      if (f.seq < o.seq || (f.seq === o.seq && from !== o.who && from > o.who)) continue;
      if (o.who !== from) {
        this.owner.set(f.id, { who: from, seq: f.seq });
        this.tracks.delete(f.id);
      } else o.seq = f.seq;
      let t = this.tracks.get(f.id);
      if (!t) this.tracks.set(f.id, (t = new Track<Foe>()));
      t.push(f, now);
    }
  }

  private take(e: Enemy): void {
    const o = this.owner.get(e.entityId!)!;
    this.owner.set(e.entityId!, { who: this.party.me, seq: o.seq + 1 });
    this.tracks.delete(e.entityId!);
    // back on its own feet, from where it was last seen
    e.body.moves = true;
    e.body.setAllowGravity(!e.flying);
    e.body.reset(e.x, e.y);
    e.setAngle(0).setVisible(true);
    e.restoreTint();
    if (e instanceof Boss) return e.inherit();
    const key = `${e.cfg.texture}-move`;
    if (this.g.anims.exists(key)) e.play(key, true);
  }

  /** Instead of e.update(): run it, or show what whoever runs it says. */
  step(e: Enemy, dt: number, around: { f: Friend; at: Pos }[]): void {
    this.target = null;
    if (e.dead || !e.body) return;
    const p = this.g.player;
    const far = (x: number, y: number) => Math.hypot(x - e.x, y - e.y);
    if (!this.mine(e)) {
      const o = this.owner.get(e.entityId!)!;
      const holder = around.find((a) => a.f.id === o.who);
      const me = far(p.x, p.y);
      const lost = !holder && !this.m.holding && !this.party.friends.some((f) => f.id === o.who && f.way !== 'gone' && f.status.phase !== 'done');
      const first = !around.some((a) => a.f.id < this.party.me);
      if (e instanceof Boss || e.bound ? lost && first : p.alive && me < REACH && (lost || (!!holder && far(holder.at.x, holder.at.y) > HAND_OVER && me + 40 < far(holder.at.x, holder.at.y)))) this.take(e);
      else return this.show(e, dt);
    }
    // aim at whoever is nearest and still standing
    let best = p.alive ? far(p.x, p.y) : Infinity;
    for (const a of around) {
      const d = far(a.at.x, a.at.y);
      if (a.at.dead || a.at.down || a.at.riding !== p.riding || d >= best) continue;
      best = d;
      this.target = this.standIn(a.f.id, a.at);
    }
    this.acting = e;
    e.update(dt);
    this.acting = null;
    // knocked off into the void
    if (!e.dead && e.y > this.g.level.height * TILE + 64) e.die();
  }

  private standIn(id: string, at: Pos): StandIn {
    const r = new Phaser.Geom.Rectangle(at.x - 8, at.y - 38, 16, 37);
    const top = this.g.waterTop(at.x, at.y - 19);
    return { id, x: at.x, y: at.y, alive: true, swimming: top !== null && at.y - 19 > top, light: at.light, facing: at.left ? -1 : 1, body: Object.assign(r, { velocity: { x: at.vx, y: at.vy }, center: { x: at.x, y: at.y - 19 }, blocked: { down: at.vy === 0 } }) };
  }

  private show(e: Enemy, dt: number): void {
    e.body.moves = false;
    e.body.setVelocity(0, 0);
    const t = this.tracks.get(e.entityId!);
    e.watch(dt, t ? Date.now() - t.heardAt : 0);
    const f = t?.at(Date.now());
    if (!f || e.dead) return;
    e.anims.stop();
    e.setPosition(f.x, f.y).setAngle(f.angle).setVisible(f.shown).setAlpha(f.alpha).setFlipX(f.left);
    e.facing = f.left ? -1 : 1;
    e.setFrame(f.frame);
    if (this.g.time.now > this.flashUntil(e)) {
      if (f.fill) e.setTintFill(f.tint);
      else if (f.tint === 0xffffff) e.clearTint();
      else e.setTint(f.tint);
    }
    e.hp = f.hp;
    e.cfg.contact = f.tame ? 0 : 1;
    if (e instanceof Boss && e.awake) this.apply(() => e.mirror(f.pose, dt));
  }

  private flashUntil(e: Enemy): number {
    return (e.getData('flash') as number | undefined) ?? 0;
  }

  // ------------------------------------------------------------------ fighting
  /** A blow on an enemy a friend is running: show it at once, and tell them. */
  hit(e: Enemy, dmg: number, dir: number, knock: number, tag: string): boolean {
    const f = this.latest(e);
    const key = `${e.entityId}:${tag}`;
    if (e.dead || !f || f.ghostly || this.tags.has(key) || (e instanceof Boss && !e.awake)) return false;
    let bounced = false;
    this.apply(() => { bounced = e.shrugs(dir, tag); });
    if (bounced) return false;
    this.tags.add(key);
    if (this.tags.size > 200) this.tags.clear();
    this.blows.set(e.entityId!, Date.now());
    e.setTintFill(0xffffff);
    e.setData('flash', this.g.time.now + 70);
    this.g.fx('spark', e.x, e.y - e.height * 0.45);
    this.g.sfx('hit');
    this.party.act({ k: 'hit', id: e.entityId!, dmg, dir: Math.sign(dir), knock: Math.round(knock), tag: `${this.party.me.slice(0, 6)}${tag}`.slice(0, 79) });
    return true;
  }

  private readonly hurt = (dmg: number, x: number, hard = false): void => {
    if (this.target) this.party.act({ k: 'hurt', to: this.target.id, dmg, x: Math.round(x), hard });
    else this.g.hurtPlayer(dmg, x, hard);
  };

  /** Something an enemy I run does to the world: do it here, and everywhere. */
  private deed(f: Deed, real: (...a: unknown[]) => void): (...a: unknown[]) => void {
    return (...a) => {
      real.apply(this.g, a);
      if (this.applying || this.g.levelDone) return;
      if (f === 'breakFloor') {
        if (this.broke) return;
        this.broke = true;
      }
      if (f === 'sfx') {
        // blows and falls make their own noise on every screen, and nobody hears what is far off
        const e = this.acting;
        if (OWN_NOISE.has(a[0] as string) || (e && !this.around().some((o) => Math.abs(o.at.x - e.x) < 380))) return;
      }
      const n = a.filter((v): v is number => typeof v === 'number');
      if (f === 'spawnEnemyShot') n.push(a[5] ? 1 : 0);
      if (f === 'spawnBossBolt' && n.length < 5) n.push(-1);
      const s = (a.find((v) => typeof v === 'string') as string | undefined) ?? '';
      this.party.act({ k: 'do', f, a: n.map((v) => Math.round(v * 1000) / 1000), s });
    };
  }

  private redo(f: Deed, a: number[], s: string): void {
    const g = this.g;
    switch (f) {
      case 'spawnBossShockwave': return g.spawnBossShockwave(a[0], a[1], a[2]);
      case 'spawnBossBolt': return g.spawnBossBolt(a[0], a[1], a[2], a[3], a[4] < 0 ? undefined : a[4]);
      case 'wallWarning': return g.wallWarning(a[0], Math.round(a[1]), Phaser.Math.Clamp(Math.round(a[2]), 0, 12));
      case 'lightLamp': return g.lightLamp(Math.round(a[0]));
      case 'fxAt': return void ((s === 'smoke' || s === 'petals') && g.fxAt(s, a[0], a[1]));
      case 'spawnBoulder': return g.spawnBoulder(a[0], a[1], a[2], a[3]);
      case 'spawnIcicleRain': return g.spawnIcicleRain(a[0]);
      case 'spawnEnemyShot': return void (g.textures.exists(s) && g.spawnEnemyShot(a[0], a[1], a[2], a[3], s, a[4] === 1));
      case 'dropHeart': return g.dropHeart(a[0], a[1]);
      case 'breakFloor': this.broke = true; return g.breakFloor();
      case 'sfx': return g.sfx(s as SfxName);
      case 'shake': return g.shake(Math.min(0.03, Math.abs(a[0])), Math.min(1500, Math.abs(a[1])));
    }
  }

  // ------------------------------------------------------------------ what we have done
  /** Collected, opened or beaten here: so it is everywhere. */
  took(id: number): void {
    if (!this.applying) this.party.act({ k: 'took', ids: [id], flags: [] });
  }

  flag(i: number): void {
    this.flags.add(i);
    if (i < FIRST_LAMP) this.keep();
    if (!this.applying) this.party.act({ k: 'took', ids: [], flags: [i] });
  }

  /** A lamp in the Long Dark burns for everybody. */
  lamp(i: number): void {
    this.flag(FIRST_LAMP + i);
  }

  bossStarted(): void {
    this.pageAt = Date.now();
    if (!this.applying) this.party.act({ k: 'boss', at: this.page });
  }

  /** I have read his comic page (1), or I am on with the fight (2). */
  turnPage(at: 1 | 2): void {
    this.page = at;
    this.party.act({ k: 'boss', at });
  }

  /** A friend is fighting him already. */
  get fightOn(): boolean {
    return this.party.friends.some((f) => f.way !== 'gone' && this.pages.get(f.id) === 2);
  }

  /** Friends who are still reading. */
  private get reading(): Friend[] {
    return this.party.friends.filter((f) => f.way !== 'gone' && f.status.phase === 'run' && !this.pages.get(f.id));
  }

  /** I have read the page, and so has everybody else (or they have had long enough). */
  get bossReady(): boolean {
    return this.page > 0 && (this.fightOn || !this.reading.length || Date.now() - this.pageAt > PAGE_MS);
  }

  /** Doing what a friend has done already, not something of my own. */
  get echo(): boolean {
    return this.applying;
  }

  /** Was the last blow on it mine, whoever was running it? */
  landedLast(e: Enemy): boolean {
    return this.applying ? Date.now() - (this.blows.get(e.entityId ?? -1) ?? 0) < 700 : !this.theirs;
  }

  private apply(fn: () => void): void {
    this.applying = true;
    try {
      fn();
    } finally {
      this.applying = false;
    }
  }

  /** Something a friend did. */
  acted(from: string, a: Act): void {
    const g = this.g;
    const name = nameOf(this.party.friends.find((f) => f.id === from) ?? { name: '', hero: 'brooklyn' });
    switch (a.k) {
      case 'took':
        this.done(name, a.ids, a.flags);
        break;
      case 'hit': {
        const e = this.byId.get(a.id);
        if (!e || e.dead || !this.mine(e)) break;
        this.theirs = true;
        e.takeHit(a.dmg, a.dir || 1, a.knock, a.tag);
        this.theirs = false;
        break;
      }
      case 'hurt':
        if (a.to === this.party.me && !this.downAt) g.hurtPlayer(a.dmg, a.x, a.hard);
        break;
      case 'save':
        if (a.to === this.party.me && this.downAt) {
          this.up(true);
          g.toast(`${name} PICKED YOU UP!`, true);
        }
        break;
      case 'boss':
        this.pages.set(from, Math.max(a.at, this.pages.get(from) ?? 0));
        if (!g.bossActive && g.boss && !g.boss.dead) {
          if (this.downAt) this.up(true);
          this.apply(() => g.joinBossFight());
          g.toast(`${name} FOUND THE BOSS!`);
        }
        break;
      case 'minion':
        this.apply(() => this.calledUp(from, a.id, a.what, a.x, a.y));
        break;
      case 'touch':
        if (g.boss && !g.boss.dead && this.mine(g.boss)) g.boss.touched();
        break;
      case 'clock':
        this.hearTime(from, a.t);
        break;
      case 'ride':
        if (g.canRide(a.at, a.n)) {
          if (this.downAt) this.up(true);
          g.toast(`${name} CALLED THE NAGA!`, true);
          g.joinRide(a.at, a.n);
        }
        break;
      case 'gauge':
        g.fillUp(a.n);
        break;
      case 'strike':
        g.teamStrike({ x: a.x, y: a.y, name });
        break;
      case 'exit':
        this.home.add(from);
        this.doorAt ||= Date.now();
        break;
      case 'do':
        this.redo(a.f, a.a, a.s);
        break;
    }
  }

  // ------------------------------------------------------------------ falling and getting up
  get down(): boolean {
    return this.downAt > 0;
  }

  /** The hero has just fallen. True: a friend may still save them, so not back to the checkpoint yet. */
  fell(): boolean {
    const g = this.g;
    if (!this.around().some((a) => !a.at.dead && !a.at.down)) {
      this.breather();
      return false;
    }
    const p = g.player;
    this.downAt = Date.now();
    if (g.riding) return true;
    g.time.delayedCall(500, () => {
      if (!this.downAt || g.levelDone) return;
      p.body.reset(this.safe.x, this.safe.y);
      p.body.setAllowGravity(false);
      p.play(`${p.def.id}-hurt`);
      p.setAngle(p.facing * -80);
      g.followHero();
      this.halo = g.add.image(this.safe.x, this.safe.y - 14, 'glow-ice').setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setAlpha(0.7).setDepth(DEPTH.decorFront);
    });
    return true;
  }

  /** Everybody is down: the boss gets his breath back too. */
  private breather(): void {
    const b = this.g.boss;
    if (this.g.bossActive && b && !b.dead && this.mine(b)) b.heroFell();
  }

  /** Out of the river and up behind the Naga's ears again. */
  private backOn(): void {
    this.downAt = 0;
    const p = this.g.player;
    p.respawn(p.x, p.y);
    p.riding = true;
    p.body.setAllowGravity(false);
    p.health = Math.max(1, Math.ceil(p.maxHealth / 2));
    this.g.sfx('checkpoint');
    this.g.toast('BACK ON!', true);
  }

  private up(saved: boolean): void {
    this.downAt = 0;
    this.halo?.destroy();
    this.halo = null;
    const p = this.g.player;
    p.setAngle(0);
    if (!saved) return this.g.backToCheckpoint();
    p.respawn(this.safe.x, this.safe.y);
    p.health = Math.max(1, Math.ceil(p.maxHealth / 2));
    this.g.sfx('checkpoint');
    this.g.fx('heal', p.x, p.y - 20);
    this.g.followHero();
  }

  private lying(around: { f: Friend; at: Pos }[]): void {
    const p = this.g.player;
    if (this.downAt) {
      const afloat = this.g.riding;
      const left = (afloat ? BACK_ON_MS : DOWN_MS) - (Date.now() - this.downAt);
      const secs = Math.max(0, Math.ceil(left / 1000));
      this.m.notice = afloat ? `SPLASH! CLIMBING BACK ON: ${secs}` : `HOLD ON! A FRIEND CAN PICK YOU UP: ${secs}`;
      const hope = around.some((a) => !a.at.down && !a.at.dead);
      if (Date.now() - this.downAt > 700 && (!hope || left <= 0)) {
        if (hope && afloat) return this.backOn();
        if (!hope) this.breather();
        this.up(false);
      }
      return;
    }
    if (!p.alive || p.riding) return;
    if (p.onGround && '#ID='.includes(this.g.cellAt(p.x, p.y + 4)) && (p.waterDepth === null || p.waterDepth <= 0)) this.safe = { x: p.x, y: p.y };
    const hurt = around.find((a) => a.at.down && Math.abs(a.at.x - p.x) < PICK_UP_PX && Math.abs(a.at.y - p.y) < 44);
    if (!hurt) {
      this.helping.id = '';
      return;
    }
    const now = Date.now();
    if (this.helping.id !== hurt.f.id) {
      this.helping = { id: hurt.f.id, since: now };
      this.g.sfx('potion');
    }
    if (Math.random() < 0.3) this.g.fx('heal', hurt.at.x, hurt.at.y - 14);
    if (now - this.helping.since < PICK_UP_MS) return;
    this.helping = { id: hurt.f.id, since: now + 1500 };
    this.saves++;
    this.party.act({ k: 'save', to: hurt.f.id });
    this.g.sfx('checkpoint');
    this.g.toast(`YOU PICKED ${nameOf(hurt.f)} UP!`, true);
  }

  // ------------------------------------------------------------------ the last door
  /** Nobody leaves without the others, unless they take for ever. */
  touchDoor(): void {
    if (this.atDoor) return;
    this.atDoor = true;
    this.doorAt ||= Date.now();
    this.party.act({ k: 'exit' });
  }

  private door(): void {
    if (!this.doorAt || this.g.levelDone) return;
    const missing = this.party.friends.filter((f) => f.way !== 'gone' && f.status.phase !== 'done' && !this.home.has(f.id));
    const left = DOOR_MS - (Date.now() - this.doorAt);
    if ((this.atDoor && !missing.length) || left <= 0) return this.g.finishTogether();

    this.m.notice = this.atDoor ? `WAITING FOR ${missing.map(nameOf).join(' AND ')}: ${Math.ceil(left / 1000)}` : `GET TO THE DOOR! ${Math.ceil(left / 1000)}`;
  }

  // ------------------------------------------------------------------ every frame
  update(dt: number): void {
    if (this.g.levelDone) return;
    const around = this.around();
    // (a copy: some of them leave while we are looking)
    for (const o of [...this.g.foeList()]) this.step(o, dt, around);
    this.target = null;
    this.m.notice = '';
    this.lying(around);
    this.door();
    if (this.g.bossActive && this.page === 1) this.m.notice = `WAITING FOR ${this.reading.map(nameOf).join(' AND ')}...`;
    const now = Date.now();
    this.tellTime(now);
    if (now - this.sentAt >= SEND_MS) {
      this.sentAt = now;
      this.send(now);
    }
    if (now - this.syncAt > SYNC_MS) {
      this.syncAt = now;
      this.party.act({ k: 'took', ids: [...this.g.takenIds], flags: [...this.flags] });
      // in case somebody missed it, or has just come back
      if (this.g.bossActive) this.party.act({ k: 'boss', at: this.page });
      if (this.g.rideCall) this.party.act({ k: 'ride', ...this.g.rideCall });
      for (const e of this.g.foeList()) if (!e.dead && (e.entityId ?? 0) >= FIRST_MINION && e.entityId! < FIRST_RIVER && this.mine(e)) this.tellOf(e);
      if (this.atDoor) this.party.act({ k: 'exit' });
    }
  }

  private send(now: number): void {
    const p = this.g.player;
    const out: number[][] = [];
    for (const e of this.g.foeList()) {
      if (e.dead || !e.body || e.entityId === undefined || !this.mine(e) || out.length >= 40) continue;
      const boss = e instanceof Boss;
      if (!boss && Math.abs(e.x - p.x) > 700) continue;
      out.push(packFoe({
        t: now, run: this.m.run, dead: false, id: e.entityId, seq: this.owner.get(e.entityId)!.seq, x: e.x, y: e.y, vx: e.body.velocity.x, vy: e.body.velocity.y,
        frame: Number(e.frame.name) || 0, tint: e.tintTopLeft & 0xffffff, fill: e.tintFill, left: e.flipX, shown: e.visible, ghostly: e.intangible, tame: e.cfg.contact <= 0, hp: Math.max(0, e.hp), angle: e.angle, alpha: Phaser.Math.Clamp(e.alpha, 0, 1), pose: boss ? e.pose() : [],
      }));
    }
    if (out.length) this.party.foes(out, now);
  }

  /** Where the party starts the boss fight: side by side. */
  get arenaStep(): number {
    return (this.party.myself?.n ?? 0) * TILE * 1.5;
  }
}
