import { parsePartySave } from '../src/systems/runSave';
import { moverAt } from '../src/systems/mover';
import { WAVES } from '../src/systems/river';
import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../src/art/font';
import { HERO_ORDER } from '../src/characters/definitions';
import { LEVELS } from '../src/levels';
import { MAX_BARK } from '../src/story/voices';
import { SHOUTS, SHOUT_KINDS, SHOUT_LABELS } from '../src/story/shouts';
import { believe, change, cleanName, codeFrom, freeHero, FRESH, hostOf, leave, newCode, openRoom, packPos, places, packFoe, readAct, readFoes, readPos, readRoom, readStatus, sayGo, setLevel, setMode, sit, startRun, toLobby, Track, type Pos, type Room, type Seat } from '../src/net/wire';

const seat = (id: string, hero: Seat['hero'] = 'brooklyn'): Seat => ({ id: `${id}aaaaaaa`, name: id.toUpperCase(), hero, ready: false });
const A = 'aaaaaaaa';
const B = 'baaaaaaa';
const C = 'caaaaaaa';
const three = (): Room => sit(sit(openRoom(seat('a'), 1), seat('b', 'sofia'))!, seat('c', 'michael'))!;
const pos = (t: number, x: number, more: Partial<Pos> = {}): Pos => ({ t, x, y: 100, vx: 100, vy: 0, hero: 'sofia', anim: 'run', n: 1, left: false, dead: false, riding: false, busy: false, down: false, hp: 1, light: 0.5, run: 1, at: 0.25, ...more });

describe('party codes and names', () => {
  it('makes codes that read back, typed any way or as a whole link', () => {
    for (let i = 0; i < 200; i++) {
      const c = newCode();
      expect(codeFrom(c)).toBe(c);
      expect(codeFrom(` ${c.toUpperCase().slice(0, 3)}-${c.slice(3)} `)).toBe(c);
      expect(codeFrom(`https://example.com/six/?play=1&join=${c}#x`)).toBe(c);
    }
    for (const bad of ['', 'abc', 'abcdefg', 'abcde1', 'https://example.com/', '<b>abc']) expect(codeFrom(bad)).toBeNull();
  });
  it('keeps only names the font can draw', () => {
    expect(cleanName('  Zoë\u202e\n <b>  ')).toBe('ZOE B');
    expect(cleanName('a very long name indeed')).toBe('A VERY LONG');
    expect(cleanName('สวัสดี')).toBe('');
    expect(cleanName(12)).toBe('');
    for (const ch of cleanName("AZ09.!?'+*-").replace(' ', '')) expect(FONT_CHARS).toContain(ch);
  });
});

describe('the party', () => {
  it('seats three and no more, each with a hero of their own', () => {
    let r = openRoom(seat('a'), 2);
    r = sit(r, seat('b'))!;
    r = sit(r, seat('c'))!;
    expect(new Set(r.seats.map((s) => s.hero)).size).toBe(3);
    expect(sit(r, seat('d'))).toBeNull();
    expect(sit(r, seat('b'))).toBe(r);
  });
  it('never hands out a hero a friend already has', () => {
    const r = three();
    expect(change(r, A, { hero: 'sofia' })).toBe(r);
    expect(change(r, A, { hero: 'mimi' }).seats[0].hero).toBe('mimi');
    expect(freeHero(['brooklyn', 'floyd'], 'brooklyn')).toBe('alisha');
    expect(change(r, 'nobody00', { ready: true })).toBe(r);
  });
  it('passes the party on when whoever runs it vanishes', () => {
    const r = three();
    expect(hostOf(r, () => true)).toBe(A);
    expect(hostOf(r, (id) => id !== A)).toBe(B);
    expect(hostOf(leave(r, A), () => true)).toBe(B);
    expect(hostOf(r, () => false)).toBeNull();
  });
  it('believes the newest version, and both sides pick the same one in a tie', () => {
    const r = three();
    const x = change(r, B, { ready: true });
    const y = change(r, C, { ready: true });
    expect(believe(r, x)).toBe(true);
    expect(believe(x, r)).toBe(false);
    expect(believe(x, y)).toBe(!believe(y, x));
    expect(believe(x, x)).toBe(false);
    // a race that has started beats any amount of fiddling in the lobby
    expect(believe({ ...x, rev: 900 }, startRun(r, 1))).toBe(true);
  });
  it('starts, goes and comes back to the lobby', () => {
    const r = startRun(change(three(), B, { ready: true }), 3);
    expect([r.phase, r.level, r.run, r.go, r.seats.some((s) => s.ready)]).toEqual(['run', 3, 1, false, false]);
    expect(sayGo(r).go).toBe(true);
    expect(toLobby(sayGo(r))).toMatchObject({ phase: 'lobby', go: false, run: 1 });
  });
  it('reads its own rooms back and throws nonsense away', () => {
    const r = three();
    expect(readRoom(JSON.parse(JSON.stringify(r)))).toEqual(r);
    for (const bad of [null, 3, 'x', {}, { ...r, v: 2 }, { ...r, rev: -1 }, { ...r, level: 99 }, { ...r, phase: 'x' }, { ...r, seats: 'x' }, { ...r, seats: [null] }, { ...r, seats: [...r.seats, seat('d')] },
      { ...r, seats: [r.seats[0], r.seats[0]] }, { ...r, seats: [{ ...r.seats[0], hero: 'gandalf' }] }, { ...r, seats: [{ ...r.seats[0], id: '<script>' }] }]) expect(readRoom(bad)).toBeNull();
  });
});

describe('the start line', () => {
  it('has firm ground and headroom for three side by side in every level', () => {
    for (const d of LEVELS) {
      const L = d.build();
      const s = L.entities.find((e) => e.type === 'start')!;
      for (let x = s.x; x <= s.x + 3; x++) {
        expect('#ID=', `${d.name} ${x}`).toContain(L.grid[s.y + 1][x]);
        for (const up of [0, 1, 2]) expect('#ID^', `${d.name} ${x}`).not.toContain(L.grid[s.y - up][x]);
      }
    }
  });
});

describe('who won', () => {
  it('ranks the finished by time, then the rest by how far they got, then anybody who gave up', () => {
    const s = (id: string, x: object) => ({ id, status: { ...FRESH, ...x } });
    expect(places([
      s('quit', { phase: 'done', won: false, at: 0.9 }), s('slow', { phase: 'done', won: true, ms: 200 }), s('near', { phase: 'run', at: 0.8 }), s('far', { phase: 'run', at: 0.2 }), s('fast', { phase: 'done', won: true, ms: 100 }),
    ])).toEqual(['fast', 'slow', 'near', 'far', 'quit']);
  });
  it('checks every status that arrives', () => {
    const s = { ...FRESH, phase: 'done' as const, won: true, ms: 1234.5, at: 1 };
    expect(readStatus({ ...s, extra: 1 })).toEqual(s);
    for (const bad of [null, {}, { ...s, ms: -1 }, { ...s, ms: NaN }, { ...s, at: 2 }, { ...s, phase: 'x' }, { ...s, falls: 1.5 }]) expect(readStatus(bad)).toBeNull();
  });
});

describe('seeing a friend move', () => {
  it('packs and unpacks a position', () => {
    const p = pos(1_700_000_000_000, 123.4, { left: true, busy: true, n: 200 });
    expect(readPos(JSON.parse(JSON.stringify(packPos(p))))).toEqual(p);
    const a = packPos(p);
    for (const bad of [null, [], a.slice(1), [...a, 1], a.map(() => 'x'), a.map(() => 1e99), Object.assign([...a], { 5: 6 }), Object.assign([...a], { 6: 99 })]) expect(readPos(bad)).toBeNull();
  });
  /** 20 messages a second from somebody running at 100 pixels a second, over a line with this delay. */
  const watch = (delay: (i: number) => number, lose: (i: number) => boolean = () => false, clock = 5000) => {
    const t = new Track();
    const inbox = Array.from({ length: 120 }, (_, i) => ({ at: i * 50 + delay(i), p: pos(clock + i * 50, i * 5) })).filter((_, i) => !lose(i)).sort((a, b) => a.at - b.at);
    const seen: { late: number; step: number }[] = [];
    let before: number | null = null;
    for (let now = 0; now < 5800; now += 16) {
      while (inbox.length && inbox[0].at <= now) t.push(inbox.shift()!.p, now);
      const p = t.at(now);
      if (p && now > 2000) seen.push({ late: now - (p.x / 100) * 1000, step: before === null ? 1.6 : p.x - before });
      before = p?.x ?? null;
    }
    return { late: Math.max(...seen.map((s) => s.late)), back: Math.min(...seen.map((s) => s.step)), jump: Math.max(...seen.map((s) => s.step)) };
  };
  it('moves smoothly and never backwards on a good line, whatever their clock says', () => {
    for (const clock of [0, 5000, 9e11]) {
      const r = watch(() => 20, undefined, clock);
      expect(r.back).toBeGreaterThanOrEqual(0);
      expect(r.jump).toBeLessThan(3.5);
      expect(r.late).toBeLessThan(140);
    }
  });
  it('stays smooth from the other side of the world, with messages late, lost and out of order', () => {
    const wobble = (i: number) => 130 + ((i * 37) % 60);
    const r = watch(wobble, (i) => i % 11 === 0);
    expect(r.back).toBeGreaterThan(-0.5);
    expect(r.jump).toBeLessThan(6);
    expect(r.late).toBeLessThan(420);
  });
  it('is at the checkpoint at once after a fall, instead of flying there', () => {
    const t = new Track();
    t.push(pos(0, 3000), 0);
    t.push(pos(50, 3005), 50);
    t.push(pos(100, 400), 100);
    t.push(pos(150, 405), 150);
    for (let now = 100; now < 400; now += 10) {
      const x = t.at(now)!.x;
      expect(x > 2990 || x < 430, `${x}`).toBe(true);
    }
  });
  it('follows them again after they reload or start another race', () => {
    const t = new Track();
    t.push(pos(9000, 50), 100);
    t.push(pos(10, 80), 200);
    expect(t.last!.x).toBe(50);
    t.push(pos(20, 90), 4000);
    expect(t.last!.x).toBe(90);
    t.push(pos(5, 10, { run: 2 }), 4050);
    expect(t.last!.x).toBe(10);
  });
});

describe('what friends call out', () => {
  it('gives every hero their own short lines the font can draw', () => {
    const all: string[] = [];
    for (const id of HERO_ORDER) for (const k of SHOUT_KINDS) {
      expect(SHOUTS[id][k].length).toBeGreaterThanOrEqual(2);
      all.push(...SHOUTS[id][k]);
    }
    expect(new Set(all).size).toBe(all.length);
    for (const l of [...all, ...Object.values(SHOUT_LABELS)]) {
      expect(l.length, l).toBeLessThanOrEqual(MAX_BARK);
      for (const ch of l.toUpperCase()) if (ch !== ' ') expect(FONT_CHARS, `${ch} in ${l}`).toContain(ch);
    }
  });
  it('only passes on lines and shots that are in the game', () => {
    expect(readAct({ k: 'shout', hero: 'mimi', m: 0, i: 1, text: 'rude' })).toEqual({ k: 'shout', hero: 'mimi', m: 0, i: 1 });
    expect(readAct({ k: 'shot', shot: 'arrow', x: 1, y: 2, vx: 3, vy: 4 })).toEqual({ k: 'shot', shot: 'arrow', x: 1, y: 2, vx: 3, vy: 4 });
    for (const bad of [null, {}, { k: 'shout', hero: 'mimi', m: 9, i: 0 }, { k: 'shout', hero: 'mimi', m: 0, i: 9 }, { k: 'shot', shot: 'nuke', x: 1, y: 1, vx: 1, vy: 1 }, { k: 'shot', shot: 'arrow', x: Infinity, y: 1, vx: 1, vy: 1 }]) expect(readAct(bad)).toBeNull();
  });
});

describe('playing together', () => {
  const foe = { id: 7, seq: 2, t: 1000, run: 1, x: 10.5, y: 20, vx: 3, vy: 0, frame: 4, tint: 0xffffff, fill: false, left: true, shown: true, ghostly: false, tame: true, hp: 3, angle: 0, alpha: 0.5, pose: [2, 1], dead: false };
  it('is the usual way to play, and changing level keeps whatever was chosen', () => {
    const r = openRoom(seat('a'), 1);
    expect(r.mode).toBe('team');
    expect(setMode(r, 'race').mode).toBe('race');
    for (let n = 1; n <= LEVELS.length; n++) {
      expect(startRun(setLevel(r, n), n).mode).toBe('team');
      expect(setLevel(setMode(r, 'race'), n).mode).toBe('race');
    }
    expect(readRoom(JSON.parse(JSON.stringify(r)))?.mode).toBe('team');
    expect(readRoom({ ...r, mode: 'other' })).toBeNull();
  });
  it('sends an enemy and gets the same one back', () => {
    expect(readFoes([1000, 1, packFoe(foe)])).toEqual([foe]);
  });
  it('turns away enemies that make no sense', () => {
    const good = packFoe(foe);
    for (const bad of [null, [], [1000, 1], [1000, 1, [1, 2]], [1000, 1, good.map(() => NaN)], [1000, 1, [-1, ...good.slice(1)]], ['x', 1, good]]) expect(readFoes(bad)).toBeNull();
  });
  it('only does to the world what an enemy is allowed to do', () => {
    expect(readAct({ k: 'do', f: 'spawnBoulder', a: [1, 2, 3, 4], s: '' })).not.toBeNull();
    for (const bad of [{ f: 'finish', a: [], s: '' }, { f: 'toString', a: [], s: '' }, { f: 'spawnBoulder', a: [1], s: '' }, { f: 'sfx', a: [], s: '../x' }, { f: 'dropHeart', a: [1, Infinity], s: '' }]) expect(readAct({ k: 'do', ...bad })).toBeNull();
    expect(readAct({ k: 'minion', id: 3001, what: 'fish', x: 5, y: 6 })).not.toBeNull();
    for (const bad of [{ id: 12, what: 'fish' }, { id: 3001, what: 'boss' }, { id: 7001, what: 'fish' }]) expect(readAct({ k: 'minion', x: 5, y: 6, ...bad })).toBeNull();
    expect(readAct({ k: 'ride', at: 5, n: 0 })).toBeNull();
    expect(readAct({ k: 'clock', t: Infinity })).toBeNull();
    expect(readAct({ k: 'hit', id: 3, dmg: 9999, dir: 1, knock: 1, tag: 'x' })).toBeNull();
    expect(readAct({ k: 'took', ids: [1, 'x'], flags: [] })).toBeNull();
  });
});

describe('things everybody shares', () => {
  it('glides from end to end, waits at both, and never jumps', () => {
    const length = 160;
    const seen = Array.from({ length: 2400 }, (_, i) => moverAt(i * 5, length));
    expect(Math.min(...seen)).toBe(0);
    expect(Math.max(...seen)).toBe(1);
    for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i] - seen[i - 1]) * length).toBeLessThan(0.3);
    expect(moverAt(5000, 0)).toBe(0);
  });
  it('has a number of its own for everything in the river', () => {
    expect(WAVES.reduce((n, w) => n + w.n, 0)).toBeLessThan(99);
  });
});

describe('a party that carries on another day', () => {
  it('only from a checkpoint, and never in a race', () => {
    const r = openRoom(seat('a'), 2);
    expect(startRun(r, 2).from).toBe(false);
    expect(startRun(r, 2, true).from).toBe(true);
    expect(startRun(setMode(r, 'race'), 2, true).from).toBe(false);
    expect(readRoom(JSON.parse(JSON.stringify(startRun(r, 2, true))))?.from).toBe(true);
  });
  it('checks what was saved', () => {
    const s = { level: 2, size: 50, taken: [1, 49], flags: [0, 41] };
    expect(parsePartySave(JSON.stringify(s))).toEqual(s);
    for (const bad of [null, 'x', '{}', JSON.stringify({ ...s, taken: [50] }), JSON.stringify({ ...s, flags: [] }), JSON.stringify({ ...s, flags: [-1] })]) expect(parsePartySave(bad)).toBeNull();
  });
});
