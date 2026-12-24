/**
 * What friends' games say to each other, and when to believe it. No network
 * and no Phaser in here, so all of it can be tested. Everything that arrives
 * is checked and rebuilt from known parts: anything odd is simply ignored.
 */
import { HERO_ORDER, isHeroId, type HeroId } from '../characters/definitions';
import { HERO_ANIMS, type HeroAnim } from '../art/heroes';
import { LEVELS } from '../levels';
import { MOMENTS } from '../story/voices';
import { SHOUTS, SHOUT_KINDS } from '../story/shouts';

export const MAX_PLAYERS = 3;

// ------------------------------------------------------------------ codes and names
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE = new RegExp(`^[${LETTERS}]{6}$`);

/** Short enough to read out over the phone, with no letters that look alike. */
export function newCode(): string {
  let out = '';
  while (out.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 248 && out.length < 6) out += LETTERS[b % LETTERS.length];
  return out;
}

/** The party code in whatever somebody typed or pasted: the code itself, or the whole link. */
export function codeFrom(raw: string): string | null {
  const s = raw.trim();
  const c = (/[?&]join=([^&#\s]+)/.exec(s)?.[1] ?? s).toLowerCase().replace(/[\s-]/g, '');
  return CODE.test(c) ? c : null;
}

/** Only what the game's own font can draw. */
export function cleanName(s: unknown): string {
  if (typeof s !== 'string') return '';
  return s.slice(0, 80).normalize('NFD').toUpperCase().replace(/[^A-Z0-9 .!?'+*-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
}

// ------------------------------------------------------------------ the room
export interface Seat {
  id: string;
  name: string;
  hero: HeroId;
  ready: boolean;
}

/** Everything about a party. Each change raises `rev`, and the higher `rev` wins. */
/** Side by side against the same enemies, or a race through the level. */
export type Mode = 'team' | 'race';

export interface Room {
  v: 1;
  mode: Mode;
  rev: number;
  seats: Seat[];
  level: number;
  phase: 'lobby' | 'run';
  /** which race this is, counting from 1 */
  run: number;
  /** everybody has loaded: count down and go */
  go: boolean;
  /** carrying on from the checkpoint the host has kept */
  from: boolean;
}

export const openRoom = (me: Seat, level: number): Room => ({ v: 1, mode: 'team', rev: 1, seats: [me], level, phase: 'lobby', run: 0, go: false, from: false });
export const seatOf = (r: Room | null, id: string): Seat | null => r?.seats.find((s) => s.id === id) ?? null;
const next = (r: Room, change: Partial<Room>): Room => ({ ...r, ...change, rev: r.rev + 1 });

/** The hero somebody asked for, or the next one nobody has. */
export function freeHero(taken: readonly HeroId[], want: HeroId): HeroId {
  const from = HERO_ORDER.indexOf(want);
  for (let i = 0; i < HERO_ORDER.length; i++) {
    const id = HERO_ORDER[(from + i) % HERO_ORDER.length];
    if (!taken.includes(id)) return id;
  }
  return want;
}

/** Null when there is no room left. */
export function sit(r: Room, who: Omit<Seat, 'ready'>): Room | null {
  if (seatOf(r, who.id)) return r;
  if (r.seats.length >= MAX_PLAYERS) return null;
  return next(r, { seats: [...r.seats, { ...who, hero: freeHero(r.seats.map((s) => s.hero), who.hero), ready: false }] });
}

/** One player changes their mind about their own seat. Nobody gets a hero somebody else already has. */
export function change(r: Room, id: string, want: Partial<Omit<Seat, 'id'>>): Room {
  const old = seatOf(r, id);
  if (!old) return r;
  const s = { ...old, ...want };
  if (r.seats.some((o) => o.id !== id && o.hero === s.hero)) s.hero = old.hero;
  if (s.name === old.name && s.hero === old.hero && s.ready === old.ready) return r;
  return next(r, { seats: r.seats.map((o) => (o.id === id ? s : o)) });
}

export const leave = (r: Room, id: string): Room => (seatOf(r, id) ? next(r, { seats: r.seats.filter((s) => s.id !== id) }) : r);
export const startRun = (r: Room, level: number, from = false): Room => next(r, { level, phase: 'run', run: r.run + 1, go: false, from: from && r.mode === 'team', seats: r.seats.map((s) => ({ ...s, ready: false })) });
export const sayGo = (r: Room): Room => next(r, { go: true });
export const toLobby = (r: Room): Room => next(r, { phase: 'lobby', go: false });
export const setLevel = (r: Room, level: number): Room => (level === r.level ? r : next(r, { level }));
export const setMode = (r: Room, mode: Mode): Room => (mode === r.mode ? r : next(r, { mode }));

/** Whoever has been here longest and is still here runs the party. */
export const hostOf = (r: Room | null, here: (id: string) => boolean): string | null => r?.seats.find((s) => here(s.id))?.id ?? null;

/** Should their version of the room replace mine? */
export function believe(mine: Room | null, theirs: Room): boolean {
  if (!mine) return true;
  if (theirs.run !== mine.run) return theirs.run > mine.run;
  if (theirs.rev !== mine.rev) return theirs.rev > mine.rev;
  return JSON.stringify(theirs) < JSON.stringify(mine);
}

// ------------------------------------------------------------------ checking what arrives
const num = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
const int = (n: unknown, lo: number, hi: number): n is number => num(n, lo, hi) && Number.isInteger(n);
export const isId = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]{8,40}$/.test(s);

export function readRoom(x: unknown): Room | null {
  const r = x as Room;
  if (!r || typeof r !== 'object' || r.v !== 1 || !int(r.rev, 1, 1e9) || !int(r.run, 0, 1e6) || !int(r.level, 1, LEVELS.length)) return null;
  if ((r.phase !== 'lobby' && r.phase !== 'run') || (r.mode !== 'team' && r.mode !== 'race') || !Array.isArray(r.seats) || r.seats.length > MAX_PLAYERS) return null;
  const seats: Seat[] = [];
  for (const s of r.seats) {
    if (!s || !isId(s.id) || !isHeroId(s.hero) || seats.some((o) => o.id === s.id)) return null;
    seats.push({ id: s.id, name: cleanName(s.name), hero: s.hero, ready: s.ready === true });
  }
  return { v: 1, mode: r.mode, rev: r.rev, seats, level: r.level, phase: r.phase, run: r.run, go: r.go === true, from: r.from === true };
}

/** What a guest asks for: a seat, or a change to their own. */
export function readWish(x: unknown): Partial<Omit<Seat, 'id'>> | null {
  const w = x as Partial<Seat>;
  if (!w || typeof w !== 'object') return null;
  return {
    ...(w.name !== undefined && { name: cleanName(w.name) }),
    ...(isHeroId(w.hero) && { hero: w.hero }),
    ...(typeof w.ready === 'boolean' && { ready: w.ready }),
  };
}

/** How one player is getting on. Sent again and again, so a lost message never matters. */
export interface Status {
  run: number;
  phase: 'lobby' | 'film' | 'load' | 'run' | 'done';
  won: boolean;
  ms: number;
  falls: number;
  coins: number;
  kills: number;
  /** friends picked up off the ground */
  saves: number;
  /** how far through the level, 0 to 1 */
  at: number;
}
export const FRESH: Status = { run: 0, phase: 'lobby', won: false, ms: 0, falls: 0, coins: 0, kills: 0, saves: 0, at: 0 };

export function readStatus(x: unknown): Status | null {
  const s = x as Status;
  if (!s || typeof s !== 'object' || !['lobby', 'film', 'load', 'run', 'done'].includes(s.phase)) return null;
  if (!int(s.run, 0, 1e6) || !num(s.ms, 0, 1e9) || !int(s.falls, 0, 1e5) || !int(s.coins, 0, 1e6) || !int(s.kills, 0, 1e6) || !int(s.saves, 0, 1e5) || !num(s.at, 0, 1)) return null;
  return { run: s.run, phase: s.phase, won: s.won === true, ms: s.ms, falls: s.falls, coins: s.coins, kills: s.kills, saves: s.saves, at: s.at };
}

/** First home first, then whoever got furthest, and last anybody who gave up. */
export function places(list: { id: string; status: Status }[]): string[] {
  const rank = (s: Status) => (s.phase !== 'done' ? 1 : s.won ? 0 : 2);
  return [...list].sort((a, b) => rank(a.status) - rank(b.status) || (rank(a.status) === 0 ? a.status.ms - b.status.ms : b.status.at - a.status.at) || (a.id < b.id ? -1 : 1)).map((p) => p.id);
}

// ------------------------------------------------------------------ where a hero is, many times a second
export const ANIMS = Object.keys(HERO_ANIMS) as HeroAnim[];

export interface Pos {
  /** the sender's own clock, in ms */
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hero: HeroId;
  anim: HeroAnim;
  /** goes up each time an animation starts, so two swings in a row look like two swings */
  n: number;
  left: boolean;
  dead: boolean;
  /** carried by the Naga: do not draw them */
  riding: boolean;
  /** has a menu open */
  busy: boolean;
  /** on the ground, waiting for a friend to pick them up */
  down: boolean;
  run: number;
  at: number;
  /** hearts left, 0 to 1 */
  hp: number;
  /** the light they carry in the Long Dark, 0 to 1 */
  light: number;
}

export const packPos = (p: Pos): number[] => [
  Math.round(p.t), Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.vx), Math.round(p.vy),
  HERO_ORDER.indexOf(p.hero), ANIMS.indexOf(p.anim), p.n % 256, (p.left ? 1 : 0) | (p.dead ? 2 : 0) | (p.riding ? 4 : 0) | (p.busy ? 8 : 0) | (p.down ? 16 : 0), p.run, Math.round(p.at * 1000), Math.round(p.hp * 100), Math.round(p.light * 100),
];

export function readPos(a: unknown): Pos | null {
  if (!Array.isArray(a) || a.length !== 13) return null;
  const [t, x, y, vx, vy, h, an, n, f, run, at, hp, light] = a as unknown[];
  if (!num(t, 0, 1e13) || !num(x, -2000, 200_000) || !num(y, -20_000, 200_000) || !num(vx, -5000, 5000) || !num(vy, -5000, 5000)) return null;
  if (!int(h, 0, HERO_ORDER.length - 1) || !int(an, 0, ANIMS.length - 1) || !int(n, 0, 255) || !int(f, 0, 31) || !int(hp, 0, 100) || !int(light, 0, 100) || !int(run, 0, 1e6) || !int(at, 0, 1000)) return null;
  return { t, x, y, vx, vy, hero: HERO_ORDER[h], anim: ANIMS[an], n, left: !!(f & 1), dead: !!(f & 2), riding: !!(f & 4), busy: !!(f & 8), down: !!(f & 16), run, at: at / 1000, hp: hp / 100, light: light / 100 };
}

/**
 * Where a friend is right now. Their messages arrive unevenly, so they are
 * shown a moment in the past, moving smoothly between two places they really
 * were. The moment is as short as the connection allows.
 */
/** Anything that moves and is told about in messages. */
export interface Moving {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  run: number;
  dead: boolean;
}

export class Track<P extends Moving = Pos> {
  private buf: P[] = [];
  /** the smallest (my clock - theirs) seen lately: the fastest a message has travelled */
  private offset = Infinity;
  private offsets: { at: number; d: number }[] = [];
  private lag = 90;
  heardAt = -Infinity;

  push(p: P, now: number): void {
    const last = this.buf[this.buf.length - 1];
    if (last && p.run === last.run && p.t <= last.t && now - this.heardAt < 3000) return; // late, or out of order
    if (last && (p.run !== last.run || now - this.heardAt > 3000)) this.buf = [];
    const d = now - p.t;
    this.offsets.push({ at: now, d });
    while (this.offsets.length > 1 && now - this.offsets[0].at > 6000) this.offsets.shift();
    this.offset = Math.min(...this.offsets.map((o) => o.d));
    // room for the gap between messages, and for how unevenly they arrive
    const gap = last && p.run === last.run ? Math.min(400, p.t - last.t) : 50;
    const want = Math.min(500, gap * 1.3 + (d - this.offset) + 15);
    this.lag += (want - this.lag) * (want > this.lag ? 0.3 : 0.03);
    this.buf.push(p);
    if (this.buf.length > 40) this.buf.shift();
    this.heardAt = now;
  }

  get last(): P | null {
    return this.buf[this.buf.length - 1] ?? null;
  }

  at(now: number): P | null {
    const b = this.buf;
    if (!b.length) return null;
    const t = now - this.offset - this.lag;
    let i = b.length - 1;
    while (i > 0 && b[i].t > t) i--;
    const a = b[i];
    const c = b[i + 1];
    if (!c) {
      // nothing newer yet: carry on the way they were going, briefly
      const s = Math.min(0.12, Math.max(0, (t - a.t) / 1000));
      return a.dead ? a : { ...a, x: a.x + a.vx * s, y: a.y + a.vy * s };
    }
    // back at a checkpoint: be there, do not fly there
    if (Math.abs(c.x - a.x) > 140 || Math.abs(c.y - a.y) > 160) return a;
    const f = Math.min(1, Math.max(0, (t - a.t) / (c.t - a.t)));
    return { ...a, x: a.x + (c.x - a.x) * f, y: a.y + (c.y - a.y) * f };
  }
}

// ------------------------------------------------------------------ things they do
export const SHOTS = ['arrow', 'bolt', 'football', 'light', 'aftershock'] as const;
export type ShotKind = (typeof SHOTS)[number];
export type Act =
  | { k: 'shot'; shot: ShotKind; x: number; y: number; vx: number; vy: number }
  /** things in the level that are now collected, opened or beaten, by their place in it */
  | { k: 'took'; ids: number[]; flags: number[] }
  /** a blow on an enemy that the other side is running */
  | { k: 'hit'; id: number; dmg: number; dir: number; knock: number; tag: string }
  /** an enemy the sender runs has hurt you */
  | { k: 'hurt'; to: string; dmg: number; x: number; hard: boolean }
  /** back on your feet */
  | { k: 'save'; to: string }
  /** the boss fight: 0 reading his comic page, 1 finished reading, 2 fighting */
  | { k: 'boss'; at: 0 | 1 | 2 }
  /** something a boss has called up: a crystal, a skeleton, a shark */
  | { k: 'minion'; id: number; what: Minion; x: number; y: number }
  /** the hero here has touched what the boss dropped */
  | { k: 'touch' }
  /** the time by the clock everybody shares */
  | { k: 'clock'; t: number }
  /** the Naga has been called: when, and how many times that makes */
  | { k: 'ride'; at: number; n: number }
  | { k: 'exit' }
  /** something for the TEAM gauge everybody shares */
  | { k: 'gauge'; n: number }
  /** the six-hero strike, and the middle of the screen it was called on */
  | { k: 'strike'; x: number; y: number }
  /** something an enemy did to the world, to be done here too */
  | { k: 'do'; f: Deed; a: number[]; s: string }
  | { k: 'bark'; hero: HeroId; m: number; i: number }
  | { k: 'shout'; hero: HeroId; m: number; i: number };

/** What enemies can do to the world, and how many numbers each needs. */
export const DEEDS = { spawnBossShockwave: 3, spawnBossBolt: 5, spawnBoulder: 4, spawnIcicleRain: 1, spawnEnemyShot: 5, wallWarning: 3, lightLamp: 1, dropHeart: 2, breakFloor: 0, fxAt: 2, sfx: 0, shake: 2 } as const;
export type Deed = keyof typeof DEEDS;
/** What bosses can call up, by the picture it uses. */
export const MINIONS = ['pylon', 'skeleton', 'oni', 'fish', 'shade'] as const;
export type Minion = (typeof MINIONS)[number];
/** Things made during play get numbers well clear of the ones in the level's own list. */
export const FIRST_MINION = 3000;
export const FIRST_RIVER = 7000;
const MOST_ID = 9999;
const list = (a: unknown, most: number, hi: number): a is number[] => Array.isArray(a) && a.length <= most && a.every((n) => int(n, 0, hi));

function readTeamAct(a: Record<string, unknown>): Act | null {
  switch (a.k) {
    case 'took':
      return list(a.ids, 2000, MOST_ID) && list(a.flags, 50, 100) ? { k: 'took', ids: a.ids, flags: a.flags } : null;
    case 'hit':
      return int(a.id, 0, MOST_ID) && num(a.dmg, 0, 40) && num(a.dir, -1, 1) && num(a.knock, 0, 1000) && typeof a.tag === 'string' && a.tag.length < 80 ? { k: 'hit', id: a.id, dmg: a.dmg, dir: a.dir, knock: a.knock, tag: a.tag } : null;
    case 'hurt':
      return isId(a.to) && int(a.dmg, 1, 3) && num(a.x, -2000, 200_000) ? { k: 'hurt', to: a.to, dmg: a.dmg, x: a.x, hard: a.hard === true } : null;
    case 'save':
      return isId(a.to) ? { k: 'save', to: a.to } : null;
    case 'boss':
      // (nobody who leaves it out has a page to read)
      return { k: 'boss', at: a.at === 0 || a.at === 1 ? a.at : 2 };
    case 'minion':
      return int(a.id, FIRST_MINION, FIRST_RIVER - 1) && MINIONS.includes(a.what as Minion) && num(a.x, -2000, 200_000) && num(a.y, -20_000, 200_000) ? { k: 'minion', id: a.id, what: a.what as Minion, x: a.x, y: a.y } : null;
    case 'touch':
      return { k: 'touch' };
    case 'clock':
      return num(a.t, 0, 1e13) ? { k: 'clock', t: a.t } : null;
    case 'ride':
      return num(a.at, 0, 1e13) && int(a.n, 1, 1e6) ? { k: 'ride', at: a.at, n: a.n } : null;
    case 'exit':
      return { k: 'exit' };
    case 'gauge':
      return int(a.n, 1, 100) ? { k: 'gauge', n: a.n } : null;
    case 'strike':
      return num(a.x, -2000, 200_000) && num(a.y, -20_000, 200_000) ? { k: 'strike', x: a.x, y: a.y } : null;
    case 'do': {
      if (typeof a.f !== 'string' || !Object.hasOwn(DEEDS, a.f) || !Array.isArray(a.a) || typeof a.s !== 'string' || !/^[a-zA-Z0-9-]{0,24}$/.test(a.s)) return null;
      const f = a.f as Deed;
      return a.a.length === DEEDS[f] && a.a.every((n) => num(n, -200_000, 200_000)) ? { k: 'do', f, a: a.a as number[], s: a.s } : null;
    }
  }
  return null;
}

// ------------------------------------------------------------------ enemies everybody shares
/** One enemy, as whoever runs it sees it. */
export interface Foe extends Moving {
  id: number;
  /** goes up each time somebody else takes over running it: the higher one is right */
  seq: number;
  frame: number;
  tint: number;
  fill: boolean;
  left: boolean;
  shown: boolean;
  /** cannot be touched or hit just now */
  ghostly: boolean;
  /** touching it does not hurt just now */
  tame: boolean;
  hp: number;
  angle: number;
  /** how solid it looks, 0 to 1 */
  alpha: number;
  /** a boss's own extras: which move he is in, and so on */
  pose: number[];
}

export const packFoe = (f: Foe): number[] => [
  f.id, f.seq, Math.round(f.x * 10) / 10, Math.round(f.y * 10) / 10, Math.round(f.vx), Math.round(f.vy), f.frame, f.tint,
  (f.left ? 1 : 0) | (f.fill ? 2 : 0) | (f.shown ? 4 : 0) | (f.ghostly ? 8 : 0) | (f.tame ? 16 : 0), f.hp, Math.round(f.angle), Math.round(f.alpha * 100), ...f.pose.map((n) => Math.round(n)),
];

/** `[t, run, ...foes]` */
export function readFoes(x: unknown): Foe[] | null {
  if (!Array.isArray(x) || x.length < 3 || x.length > 62) return null;
  const [t, run, ...rest] = x as unknown[];
  if (!num(t, 0, 1e13) || !int(run, 0, 1e6)) return null;
  const out: Foe[] = [];
  for (const r of rest) {
    if (!Array.isArray(r) || r.length < 12 || r.length > 20 || !r.every((n) => num(n, -200_000, 0xffffff + 1))) return null;
    const [id, seq, px, py, vx, vy, frame, tint, f, hp, angle, alpha, ...pose] = r as number[];
    if (!int(id, 0, MOST_ID) || !num(alpha, 0, 100) || !int(seq, 0, 1e6) || !int(frame, 0, 500) || !int(tint, 0, 0xffffff) || !int(f, 0, 31)) return null;
    out.push({ t, run, id, seq, x: px, y: py, vx, vy, frame, tint, hp, angle, alpha: alpha / 100, pose, dead: false, left: !!(f & 1), fill: !!(f & 2), shown: !!(f & 4), ghostly: !!(f & 8), tame: !!(f & 16) });
  }
  return out;
}

export function readAct(x: unknown): Act | null {
  const a = x as Record<string, unknown>;
  if (!a || typeof a !== 'object') return null;
  if (a.k === 'shot') {
    if (!SHOTS.includes(a.shot as ShotKind) || !num(a.x, -2000, 200_000) || !num(a.y, -20_000, 200_000) || !num(a.vx, -1000, 1000) || !num(a.vy, -1000, 1000)) return null;
    return { k: 'shot', shot: a.shot as ShotKind, x: a.x, y: a.y, vx: a.vx, vy: a.vy };
  }
  if ((a.k === 'bark' || a.k === 'shout') && isHeroId(a.hero) && int(a.i, 0, 30)) {
    // only ever lines from the game itself: nobody can put words in a hero's mouth
    if (!int(a.m, 0, (a.k === 'bark' ? MOMENTS : SHOUT_KINDS).length - 1)) return null;
    if (a.k === 'shout' && !SHOUTS[a.hero][SHOUT_KINDS[a.m]][a.i]) return null;
    return { k: a.k, hero: a.hero, m: a.m, i: a.i };
  }
  return readTeamAct(a);
}
