/**
 * Two or three friends playing together: who is here, what they play, when
 * the race starts and how everybody is doing. Scenes look at it every frame;
 * nothing in here draws. Whoever has been in the party longest runs it, and if
 * they vanish the next one takes over.
 */
import type { HeroId } from '../characters/definitions';
import type { Mesh, Way } from './mesh';
import {
  believe, change, freeHero, FRESH, hostOf, leave, newCode, openRoom, packPos, places, readAct, readPos, readRoom, readStatus, readWish, sayGo, readFoes, seatOf, setLevel, setMode, sit, startRun, toLobby, Track,
  type Act, type Foe, type Mode, type Pos, type Room, type Seat, type Status,
} from './wire';

/** Quiet for this long and somebody else runs the party meanwhile. */
const HOST_QUIET_MS = 8000;
/** Quiet for this long and the seat is given up. Long enough to leave the game and send a friend the link. */
const SEAT_QUIET_MS = 60_000;
const LOAD_WAIT_MS = 15_000;
/** Somebody watching the story is waited for a good deal longer. */
const FILM_WAIT_MS = 180_000;

export interface Friend extends Seat {
  status: Status;
  /** 0 to 2: their place at the table, which gives them their colour */
  n: number;
  way: Way;
  ping: number | null;
}

type Wish = Partial<Omit<Seat, 'id'>>;
const agrees = (s: Seat, w: Wish): boolean => (Object.keys(w) as (keyof Wish)[]).every((k) => s[k] === w[k]);

/** One identity for each tab, kept when the page is reloaded. A copied tab gets its own. */
async function identity(): Promise<string> {
  const grab = (id: string) => new Promise<boolean>((done) => {
    if (!navigator.locks) return done(true);
    void navigator.locks.request(`six-heroes-${id}`, { ifAvailable: true }, (l) => {
      done(!!l);
      return l ? new Promise(() => {}) : undefined;
    }).catch(() => done(true));
  });
  const KEY = 'six-heroes-me';
  let old: string | null = null;
  try {
    old = sessionStorage.getItem(KEY);
  } catch { /* private mode */ }
  // the page this one replaced may need a moment to let go
  for (let i = 0; old && i < 4; i++) {
    if (await grab(old)) return old;
    await new Promise((r) => setTimeout(r, 200));
  }
  const id = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    sessionStorage.setItem(KEY, id);
  } catch { /* private mode */ }
  await grab(id);
  return id;
}
let mine: Promise<string> | null = null;

export class Party {
  static current: Party | null = null;

  room: Room | null = null;
  /** three already here */
  full = false;
  status: Status = { ...FRESH };
  readonly tracks = new Map<string, Track>();
  /** what a friend just did: arrows, shouts. Set by whichever scene can show it. */
  onAct: ((from: string, act: Act) => void) | null = null;
  /** where the enemies are that a friend is running */
  onFoes: ((from: string, foes: Foe[]) => void) | null = null;
  private others = new Map<string, Status>();
  private mesh!: Mesh;
  private timer = 0;
  private beat = 0;
  private startedAt = 0;
  private gone = false;
  private wish: Wish = {};
  private wishUntil = 0;

  private constructor(readonly code: string, readonly me: string, private name: string, private hero: HeroId) {}

  static async host(name: string, hero: HeroId, level: number): Promise<Party> {
    const p = new Party(newCode(), await (mine ??= identity()), name, hero);
    p.room = openRoom({ id: p.me, name, hero, ready: false }, level);
    return p.connect();
  }

  static async join(code: string, name: string, hero: HeroId): Promise<Party> {
    return new Party(code, await (mine ??= identity()), name, hero).connect();
  }

  private async connect(): Promise<Party> {
    // only people who play together ever load this part
    const { Mesh } = await import('./mesh');
    Party.current?.leave();
    Party.current = this;
    const direct = !new URLSearchParams(location.search).has('relay');
    this.mesh = new Mesh(this.code, this.me, (f, k, b) => this.receive(f, k, b), () => this.greet(), direct);
    this.timer = window.setInterval(() => this.tick(), 250);
    try {
      const u = new URL(location.href);
      u.searchParams.set('join', this.code);
      history.replaceState(null, '', u);
    } catch { /* only so that a reload comes back here */ }
    return this;
  }

  get link(): string {
    return `${location.origin}${location.pathname}?join=${this.code}`;
  }

  get online(): boolean {
    return this.mesh.up;
  }

  // ------------------------------------------------------------------ who is here
  private readonly here = (id: string): boolean => id === this.me || this.mesh.quietFor(id) < HOST_QUIET_MS;

  get seated(): boolean {
    return !!seatOf(this.room, this.me);
  }

  get isHost(): boolean {
    return this.seated && hostOf(this.room, this.here) === this.me;
  }

  /** Everybody in the party, me included, in the order they sat down. */
  get everyone(): Friend[] {
    return (this.room?.seats ?? []).map((s, n) => {
      const me = s.id === this.me;
      const seat = me && performance.now() < this.wishUntil ? { ...s, ...this.wish } : s;
      return { ...seat, n, status: this.statusOf(s.id), way: me ? 'direct' : this.mesh.way(s.id), ping: me ? null : this.mesh.ping(s.id) };
    });
  }

  get friends(): Friend[] {
    return this.everyone.filter((f) => f.id !== this.me);
  }

  get myself(): Friend | null {
    return this.everyone.find((f) => f.id === this.me) ?? null;
  }

  get hostFriend(): Friend | null {
    const id = hostOf(this.room, this.here);
    return this.everyone.find((f) => f.id === id) ?? null;
  }

  private statusOf(id: string): Status {
    const s = id === this.me ? this.status : this.others.get(id);
    // how somebody did last time says nothing about this race
    return s && s.run === (this.room?.run ?? 0) ? s : { ...FRESH, run: this.room?.run ?? 0 };
  }

  /** Ids, best first. */
  get order(): string[] {
    return places(this.everyone);
  }

  /** Everybody who is still here has finished or given up. */
  get allDone(): boolean {
    return this.everyone.every((f) => f.status.phase === 'done' || f.way === 'gone');
  }

  /** Still here, but watching the story before this level, or the end of the last one. */
  private watching(f: Friend): boolean {
    if (f.way === 'gone') return false;
    const s = f.id === this.me ? this.status : this.others.get(f.id);
    return !!s && (s.run === this.room?.run ? s.phase === 'film' : s.phase === 'done');
  }

  /** Heroes a friend is playing right now. */
  get taken(): HeroId[] {
    return this.friends.filter((f) => f.way !== 'gone').map((f) => {
      const p = this.tracks.get(f.id)?.last;
      return p && p.run === this.room!.run ? p.hero : f.hero;
    });
  }

  // ------------------------------------------------------------------ what I do
  /** Change my own name, hero or readiness. It shows at once and the host is told. */
  ask(w: Wish): void {
    if (w.name !== undefined) this.name = w.name;
    if (w.hero) this.hero = w.hero;
    if (!this.room || !this.seated) return;
    if (this.isHost) {
      this.set(change(this.room, this.me, w));
      return;
    }
    this.wish = performance.now() < this.wishUntil ? { ...this.wish, ...w } : w;
    this.wishUntil = performance.now() + 2500;
    this.mesh.send('wish', this.wish);
  }

  /** The next hero in line that no friend has. */
  nextHero(from: HeroId, step: 1 | -1, order: readonly HeroId[]): HeroId {
    const taken = this.friends.map((f) => f.hero);
    let i = order.indexOf(from);
    for (let k = 0; k < order.length; k++) {
      i = (i + step + order.length) % order.length;
      if (!taken.includes(order[i])) return order[i];
    }
    return freeHero(taken, from);
  }

  pickLevel(n: number): void {
    if (this.isHost && this.room) this.set(setLevel(this.room, n));
  }

  pickMode(m: Mode): void {
    if (this.isHost && this.room) this.set(setMode(this.room, m));
  }

  start(level = this.room?.level ?? 1, from = false): void {
    if (this.isHost && this.room) this.set(startRun(this.room, level, from));
  }

  backToLobby(): void {
    if (this.isHost && this.room) this.set(toLobby(this.room));
  }

  /** The story before a level: everybody watches their own, and the level waits. */
  watchFilm(): void {
    this.status = { ...FRESH, run: this.room?.run ?? 0 };
    this.tell({ phase: 'film' });
  }

  tell(s: Partial<Status>): void {
    const was = this.status.phase;
    this.status = { ...this.status, ...s };
    if (this.status.phase !== was) this.mesh.send('st', this.status);
  }

  move(p: Pos): void {
    this.mesh.send('p', packPos(p), true);
  }

  foes(list: number[][], t: number): void {
    this.mesh.send('e', [t, this.room?.run ?? 0, ...list], true);
  }

  act(a: Act): void {
    this.mesh.send('act', a);
  }

  leave(): void {
    if (this.gone) return;
    this.gone = true;
    this.mesh.send('bye', 0);
    this.mesh.close();
    clearInterval(this.timer);
    this.onAct = this.onFoes = null;
    if (Party.current === this) Party.current = null;
    try {
      const u = new URL(location.href);
      u.searchParams.delete('join');
      history.replaceState(null, '', u);
    } catch { /* nothing to tidy */ }
  }

  // ------------------------------------------------------------------ the clock for a race
  /**
   * When I set off, by this device's own clock. Kept through a reload, so
   * dropping out does not win anybody time.
   */
  setOff(run: number, at: number): number {
    const key = `six-heroes-off-${this.code}-${run}`;
    try {
      const old = Number(sessionStorage.getItem(key));
      if (old > 0 && old <= at) return old;
      sessionStorage.setItem(key, String(at));
    } catch { /* private mode: the clock simply starts again */ }
    return at;
  }

  // ------------------------------------------------------------------ talking
  private set(r: Room): void {
    if (r === this.room) return;
    if (r.run !== this.room?.run) this.startedAt = performance.now();
    this.room = r;
    this.mesh.want(r.seats.map((s) => s.id).filter((id) => id !== this.me));
    this.mesh.cast('room', r);
    this.mesh.send('room', r);
  }

  private greet(): void {
    if (!this.seated) this.mesh.cast('hello', { name: this.name, hero: this.hero });
    else this.mesh.cast('room', this.room);
  }

  private receive(from: string, kind: string, body: unknown): void {
    if (this.gone) return;
    const room = this.room;
    switch (kind) {
      case 'p': {
        const p = readPos(body);
        if (!p || !seatOf(room, from)) return;
        let t = this.tracks.get(from);
        if (!t) this.tracks.set(from, (t = new Track()));
        t.push(p, Date.now());
        break;
      }
      case 'e': {
        const f = readFoes(body);
        if (f?.length && seatOf(room, from) && f[0].run === room!.run) this.onFoes?.(from, f);
        break;
      }
      case 'st': {
        const s = readStatus(body);
        if (s && seatOf(room, from)) this.others.set(from, s);
        break;
      }
      case 'act': {
        const a = readAct(body);
        if (a && seatOf(room, from)) this.onAct?.(from, a);
        break;
      }
      case 'room': {
        const r = readRoom(body);
        // once I have a room, only somebody who sits in it may change it
        if (!r || !r.seats.length || (room && this.seated && !seatOf(room, from)) || !believe(room, r)) return;
        if (r.run !== room?.run) this.startedAt = performance.now();
        this.room = r;
        const me = seatOf(r, this.me);
        this.full = !me && r.seats.length >= 3;
        if (me && performance.now() < this.wishUntil && agrees(me, this.wish)) this.wishUntil = 0;
        this.mesh.want(me ? r.seats.map((s) => s.id).filter((id) => id !== this.me) : []);
        break;
      }
      case 'hello': {
        if (!room || !this.isHost) return;
        const w = readWish(body);
        if (!w) return;
        const r = sit(room, { id: from, name: w.name ?? '', hero: w.hero ?? 'brooklyn' });
        if (r && r !== room) this.set(r);
        else this.mesh.cast('room', room, [from]);
        break;
      }
      case 'wish': {
        const w = readWish(body);
        if (!w || !room || !this.isHost) return;
        const r = change(room, from, w);
        if (r !== room) this.set(r);
        else this.mesh.send('room', room);
        break;
      }
      case 'bye':
        this.others.delete(from);
        this.tracks.delete(from);
        // whoever is left first in line tidies up
        if (room && seatOf(room, from) && hostOf(leave(room, from), this.here) === this.me) this.set(leave(room, from));
        break;
    }
  }

  private tick(): void {
    this.beat++;
    const r = this.room;
    if (!this.seated) {
      if (this.beat % 8 === 0) this.greet();
      return;
    }
    if (this.beat % 6 === 0) this.mesh.send('st', this.status);
    if (!r || !this.isHost) return;
    if (this.beat % 12 === 0) this.mesh.send('room', r);
    if (r.phase === 'run' && !r.go) {
      const waited = performance.now() - this.startedAt;
      const loaded = this.everyone.every((f) => f.way === 'gone' || f.status.phase === 'run' || f.status.phase === 'load');
      if ((loaded && waited > 600) || waited > (this.everyone.some((f) => this.watching(f)) ? FILM_WAIT_MS : LOAD_WAIT_MS)) this.set(sayGo(r));
      return;
    }
    // give up the seat of somebody who has been gone a long time, unless it is me who is cut off
    if (!this.mesh.up) return;
    for (const s of r.seats) if (s.id !== this.me && !this.mesh.isPresent(s.id) && this.mesh.quietFor(s.id) > SEAT_QUIET_MS) return this.set(leave(r, s.id));
  }
}
