// Friends in separate browsers, playing together for real.
//   npx vite --port 5190 &   node tools/party.mjs [story|strike|carry|race|team|boss|awkward|three|relay|touch|trouble|world|fight|gone|ride|dark|solo]  (world, fight, gone and solo take a level: fight 3)   SHOTS=<folder> for pictures, BASE=<url> to test another copy
import { chromium } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://localhost:5190/', SHOTS = process.env.SHOTS, want = process.argv[2];
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? '  pass' : '  FAIL', n, x); return c; };
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', env: { ...process.env, VK_DRIVER_FILES: '/usr/share/vulkan/icd.d/intel_icd.json' }, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const person = async (name, hero, url = BASE, opts = {}) => {
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, ...opts });
  await c.addInitScript(([name, hero]) => { if (!localStorage.getItem('five-heroes-settings-v1')) localStorage.setItem('five-heroes-settings-v1', JSON.stringify({ friendName: name, lastHero: hero, unlocked: 5, purse: 300, touch: 'auto' })); }, [name, hero]);
  const p = await c.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => errs.push(`${name}: ${e.stack?.split("\n").slice(0, 6).join(" ") ?? e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
  const u = new URL(url);
  if (!u.searchParams.has('join')) u.searchParams.set('scene', 'party');
  if (opts.relay) u.searchParams.set('relay', '1');
  await p.goto(u.href);
  await scene(p, 'party');
  return p;
};
const until = (p, f, a, timeout = 20000) => p.waitForFunction(f, a, { timeout }).then(() => true, () => false);
const scene = (p, k) => until(p, (k) => window.__game?.scene.isActive(k), k);
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
const key = async (p, k, ms = 90) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); await p.waitForTimeout(60); };
const g = (p, f, a) => p.evaluate(`(${f})(window.__game.scene.getScene('game'), window.__party(), ${JSON.stringify(a ?? null)})`);
/** open a party and bring everybody in */
async function meet(names, opts = {}) {
  const people = [await person(...names[0], BASE, opts)];
  await people[0].waitForTimeout(500);
  await key(people[0], 'Enter');
  await until(people[0], () => window.__party()?.room);
  const link = await people[0].evaluate(() => window.__party().link);
  for (const n of names.slice(1)) {
    const p = await person(...n, link, opts);
    await p.waitForTimeout(500);
    await key(p, 'Enter');
    people.push(p);
  }
  for (const p of people) await until(p, (n) => window.__party()?.everyone.length === n, names.length);
  return people;
}
async function start(people, mode = 'race', level = 1) {
  await people[0].evaluate(([m, l]) => { window.__party().pickLevel(l); window.__party().pickMode(m); }, [mode, level]);
  for (const p of people.slice(1)) { await p.waitForTimeout(200); await key(p, 'Enter'); }
  await until(people[0], () => window.__party().friends.every((f) => f.ready));
  await people[0].waitForTimeout(300);
  await key(people[0], 'Enter');
  if (mode === 'team') await Promise.all(people.map(skipFilm));
  for (const p of people) await scene(p, 'game');
}
/** out of a story film or a comic page */
async function skip(p, k) { await scene(p, k); await p.waitForTimeout(500); while (await p.evaluate((k) => window.__game.scene.isActive(k), k)) { await key(p, 'Escape'); await p.waitForTimeout(450); } }
const skipFilm = (p) => skip(p, 'story');
const going = (p) => until(p, () => { const m = window.__game.scene.getScene('game').mates; return m && !m.holding; });
const win = (p) => g(p, '(s) => { const e = s.level.entities.find((e) => e.type === "exit"); s.finish(true); return e.x; }');
/** put a hero down somewhere */
const put = (p, x, y) => g(p, '(s, pa, a) => { s.player.body.reset(a[0], a[1]); s.player.setPosition(a[0], a[1]); }', [x, y]);
const foe = (p, id) => g(p, '(s, pa, id) => { const e = s.foeList().find((e) => e.entityId === id); return e && { x: e.x, y: e.y, hp: e.hp, dead: e.dead, mine: s.mates.coop.mine(e) }; }', id);
const safe = (p, on = true) => g(p, '(s, pa, on) => { const P = s.player; if (on) P.hurt = () => false; else delete P.hurt; P.invulnUntil = 0; }', on);
const both = (ps, f, a) => Promise.all(ps.map((p) => g(p, f, a)));
const levels = (from = 2) => (process.argv[3] ? [Number(process.argv[3])] : [2, 3, 4, 5].filter((n) => n >= from));
/** one go at whatever the fight needs next, by this player */
const PLAY = `(s, pa, dmg) => {
  const b = s.boss, P = s.player, A = s.arena; if (!b || b.dead || !b.awake || !P.alive) return b?.dead ? 'won' : 'wait';
  const hit = (e, d, dir) => s.strike(e, d, dir, 0, 't' + Math.random());
  const near = (x, y) => { P.body.reset(Math.max(A.left + 20, Math.min(A.right - 20, x)), y); };
  const py = s.foeList().find((e) => e.cfg.texture === 'pylon' && !e.dead);
  if (py) { near(py.x - 14, py.y); hit(py, 1, 1); return 'pylon'; }
  if (b.stone) { near(b.stone.x, b.stone.y + 20); return 'stone'; }
  if (s.night) { const l = s.night.lamps.find((l) => !l.lit); if (l) { near(l.x, l.y + 26); return 'lamp'; } }
  if (b.shielded) return 'shield';
  near(b.x - b.facing * 40, A.floor); hit(b, dmg, b.facing); return 'boss';
}`;
/** his tricks, one after another, so that a test sees all of them without waiting for luck */
const TRICKS = { 2: ['warnLaser', 'openHole', 'summon', 'teleport', 'volley'], 3: ['startGame', 'erupt', 'startGust', 'throwStars'], 4: ['rise', 'broadside', 'windUp'], 5: [] };
const TRICK = `(s, pa, todo) => { window.__todo = todo; const t = setInterval(() => { const b = s.boss, l = window.__todo[b?.phase]; if (!b || b.dead) return clearInterval(t);
  if (!l?.length || Date.now() < (window.__calm ?? 0) || !/float|stance|walk/.test(b.mode) || (b.mode === 'float' && !b.shielded) || (l[0] === 'startGust' && b.gust)) return; window.__calm = Date.now() + 2600; b[l.shift()](700); }, 8); }`;
/** walk everybody into the boss */
async function toBoss(ps) {
  await g(ps[0], '(s) => { s.player.body.reset(s.bossTriggerX + 30, s.level.layout.floor * 16); }');
  await Promise.all(ps.map((p) => skip(p, 'comic')));
  for (const p of ps) await until(p, () => { const s = window.__game.scene.getScene('game'); return s.bossActive && s.boss.awake && s.player.x > s.arena.left; });
}
const LOOK = `(s) => ({ mode: s.boss.mode, phase: s.boss.phase, hp: s.boss.hp, x: s.boss.x, y: s.boss.y, shield: s.boss.shielded, dead: s.boss.dead, flood: s.arenaWater ? s.arena.floor - s.arenaWater.area.high : 0, help: s.foeList().filter((e) => e.entityId >= 3000 && !e.dead).map((e) => e.entityId).sort().join(), night: !!s.night, morning: !!s.morning, lamps: s.night ? s.night.lamps.filter((l) => l.lit).length : 0, stone: !!s.boss.stone, lava: !!s.boss.lava, wind: !!s.boss.gust, beam: !!s.boss.beam, hole: !!s.boss.hole, shots: s.hazards.getLength() })`;
const jobs = {
  /** the level itself: machinery, tides and every kind of enemy, side by side */
  async world() {
    for (const n of levels()) {
      const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]); await start([a, c], 'team', n);
      ok(`level ${n}: both set off together`, (await going(a)) && (await going(c)) && (await g(c, '(s) => (s.mates.coop ? s.levelNo : 0)')) === n); await both([a, c], '(s) => { s.player.hurt = () => false; s.tryOpenGate = () => {}; }'); await a.waitForTimeout(2500);
      const spots = await g(a, `(s) => { const seen = new Set(), out = []; for (const e of s.foeList()) if (e !== s.boss && !seen.has(e.cfg.texture)) { seen.add(e.cfg.texture); out.push([e.entityId, e.cfg.texture, e.x, e.y]); } return out; }`);
      const off = [];
      for (const [id, what, x, y] of spots) {
        await both([a, c], '(s, pa, [x, y]) => { s.player.body.reset(x - 70 - pa.myself.n * 20, y - 30); s.player.body.setAllowGravity(false); }', [x, y]); await a.waitForTimeout(1300);
        let worst = 0; const run = new Set();
        for (let i = 0; i < 8; i++) { await both([a, c], '(s, pa, [x, y]) => s.player.body.reset(x - 70 - pa.myself.n * 20, y - 30)', [x, y]); const [e, f] = await Promise.all([foe(a, id), foe(c, id)]); if (!e || !f || e.dead) break; run.add(`${e.mine}${f.mine}`); worst = Math.max(worst, Math.hypot(e.x - f.x, e.y - f.y)); await a.waitForTimeout(120); }
        off.push([what, worst, [...run].join('/')]);
        if (what !== 'skeleton') { await shot(a, `world${n}-${what}-a`); await shot(c, `world${n}-${what}-c`); }
      }
      ok(`level ${n}: every kind of enemy is in the same place for both`, off.every((o) => o[1] < 42 && !/truetrue|falsefalse/.test(o[2])), off.map((o) => `${o[0]} ${o[1].toFixed(0)}px`).join(', '));
      const mach = `(s) => new Promise((done) => { const at = Math.ceil(Date.now() / 400) * 400 + 200; setTimeout(() => done({ t: s.worldNow - Date.now(), movers: s.movers.map((m) => [m.sprite.x, m.sprite.y]), winds: s.winds.map((w) => w.state).join(), water: s.waters.map((w) => w.line.y) }), at - Date.now()); })`;
      // (one gust can turn between two looks at it: a real difference is there every time)
      let m1, m2; for (let i = 0; i < 4 && (!m1 || m1.winds !== m2.winds); i++) [m1, m2] = await both([a, c], mach);
      const far = Math.max(0, ...m1.movers.map((m, i) => Math.hypot(m[0] - m2.movers[i][0], m[1] - m2.movers[i][1]))), tide = Math.max(0, ...m1.water.map((y, i) => Math.abs(y - m2.water[i])));
      ok(`level ${n}: platforms, wind and tide agree`, far < 6 && tide < 4 && m1.winds === m2.winds && Math.abs(m1.t - m2.t) < 60, `${m1.movers.length} platforms ${far.toFixed(1)}px, ${m1.water.length} waters ${tide.toFixed(1)}px, clocks ${Math.abs(m1.t - m2.t).toFixed(0)}ms`);
      if (m1.movers.length) {
        const top = await g(c, '(s) => { s.player.body.setAllowGravity(true); const m = s.movers.find((m) => Math.abs(m.bx - m.ax) > 30) ?? s.movers[0]; s.__m = m; s.player.body.reset(m.sprite.x, m.sprite.y - 2); s.winds.length = 0; return m.sprite.y; }'); await c.waitForTimeout(1800); // (on Mount Fuji the wind would blow you along it)
        ok(`level ${n}: a platform carries you`, await g(c, '(s) => { const m = s.__m, p = s.player; return Math.abs(p.y - m.sprite.y) < 4 && Math.abs(p.x - m.sprite.x) < 24; }'), String(top)); await shot(c, `world${n}-platform`);
      }
      for (const p of [a, c]) await p.context().close();
    }
  },
  /** each boss, start to finish, with the friend who does not run him doing the most */
  async fight() {
    for (const n of levels()) {
      const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]); await start([a, c], 'team', n); await going(a); await going(c); await safe(a); await safe(c); await toBoss([a, c]);
      const h = await both([a, c], '(s) => [s.boss.cfg.hp, s.boss.hp, s.theme.boss.hp]'); ok(`boss ${n}: tougher, and the same for both`, h[0][0] > h[0][2] && h[0][0] === h[1][0], JSON.stringify(h));
      const seen = [{}, {}], modes = [new Set(), new Set()], did = [new Set(), new Set()], phases = [new Set(), new Set()]; let worst = 0, same = 0, all = 0, help = 0, helpBad = 0, won = false, snap = new Set();
      const t0 = Date.now(), LONG = 85000; await g(a, TRICK, n === 3 ? { 2: ['startGame', 'startGust'], 3: ['erupt', 'throwStars'] } : { 2: TRICKS[n], 3: TRICKS[n] });
      while (Date.now() - t0 < LONG && !won) {
        const r = await both([a, c], LOOK).catch(() => null); if (!r) break;
        r.forEach((x, i) => { modes[i].add(x.mode); phases[i].add(x.phase); for (const k of ['flood', 'night', 'morning', 'lamps', 'stone', 'lava', 'wind', 'beam', 'hole', 'shield', 'shots']) if (x[k]) seen[i][k] = Math.max(seen[i][k] ?? 0, Number(x[k])); });
        all++; if (r[0].mode === r[1].mode) { same++; if (/walk|stance|float|kneel|down|stuck|planted/.test(r[0].mode)) worst = Math.max(worst, Math.hypot(r[0].x - r[1].x, r[0].y - r[1].y)); }
        if (r[0].help || r[1].help) { help++; if (r[0].help !== r[1].help) helpBad++; }
        const k = `${r[1].mode}${r[1].phase}`; if (SHOTS && !snap.has(k) && r[0].mode === r[1].mode) { snap.add(k); await Promise.all([shot(a, `boss${n}-${r[1].phase}-${r[1].mode}-a`), shot(c, `boss${n}-${r[1].phase}-${r[1].mode}-c`)]); }
        // let him show what he can do, and then lay into him
        const slow = r[0].mode === 'pick' ? 2 : Date.now() - t0 < (n === 5 ? 0 : 4000) || await g(a, '(s) => !!window.__todo[s.boss.phase]?.length || Date.now() < (window.__calm ?? 0)') ? 0 : 2;
        const w = [slow ? await g(c, PLAY, slow) : 0, slow && Math.random() < 0.3 ? await g(a, PLAY, 1) : 0]; w.forEach((x, i) => x && did[1 - i].add(x)); won = w.includes('won');
        if (process.env.LOG && all % 10 === 0) console.log(((Date.now() - t0) / 1000).toFixed(0), JSON.stringify(r.map((x) => [x.mode, x.phase, x.hp, Math.round(x.x), x.help])), w.join());
        await a.waitForTimeout(90);
      }
      ok(`boss ${n}: beaten together`, await until(a, () => window.__game.scene.getScene('game').boss.dead, null, 5000) && await until(c, () => window.__game.scene.getScene('game').boss.dead, null, 5000), `${((Date.now() - t0) / 1000).toFixed(0)} s, friend did: ${[...did[1]].join(' ')}`);
      const missed = [...modes[0]].filter((m) => !modes[1].has(m) && m !== 'idle'); ok(`boss ${n}: the friend saw every move`, missed.length <= 1 && same / all > 0.6, `${[...modes[1]].join('/')}, missed: ${missed.join() || 'none'}, in step ${(100 * same / all).toFixed(0)}%`);
      ok(`boss ${n}: in the same place`, worst < 60, `${worst.toFixed(0)} px at worst`); ok(`boss ${n}: every phase on both screens`, phases[0].size === phases[1].size && phases[1].size === (n === 5 ? 5 : 3), `${[...phases[0]]} | ${[...phases[1]]}`);
      ok(`boss ${n}: the same helpers`, helpBad <= help * 0.15 + 3, `${helpBad} of ${help} looks differed`); const ks = Object.keys(seen[0]).filter((k) => !(k in seen[1])); ok(`boss ${n}: and all his tricks`, !ks.length, JSON.stringify(seen[1]) + (ks.length ? ` MISSING ${ks}` : ''));
      for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').exit?.body.enable); await a.waitForTimeout(1200); await shot(c, `boss${n}-after`);
      for (const p of [a, c]) await g(p, '(s) => { s.player.body.reset(s.exit.x, s.arena.floor); }'); await Promise.all([a, c].map(async (p) => { await skipFilm(p); if (n === 5) await skip(p, "ending"); })); ok(`boss ${n}: out of the door together`, await scene(a, 'party-result') && await scene(c, 'party-result')); await a.waitForTimeout(600); await shot(a, `boss${n}-result`);
      for (const p of [a, c]) await p.context().close();
    }
  },
  /** whoever runs the boss drops out in the middle of it */
  async gone() {
    for (const n of levels()) {
      const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]); await start([a, c], 'team', n); await going(a); await going(c); await safe(a); await safe(c); await toBoss([a, c]); await c.waitForTimeout(6000);
      const before = await g(c, LOOK); await a.context().close();
      ok(`boss ${n}: somebody else takes him over`, await until(c, () => { const s = window.__game.scene.getScene('game'); return s.mates.coop.mine(s.boss); }, null, 30000), before.mode);
      const modes = new Set(), t0 = Date.now(); let won = false, last = null;
      while (Date.now() - t0 < 90000 && !won) { last = await g(c, LOOK); modes.add(last.mode); won = (await g(c, PLAY, 3)) === 'won'; await c.waitForTimeout(90); }
      ok(`boss ${n}: and he can still be beaten`, won, `${((Date.now() - t0) / 1000).toFixed(0)} s, ${[...modes].join('/')} ${won ? '' : JSON.stringify(last)}`); await c.context().close();
    }
  },
  /** down the river on two Nagas */
  async ride() {
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]); await start([a, c], 'team', 5); await going(a); await going(c); await safe(a);
    await g(a, '(s) => s.player.body.reset(s.ride.pier.x + 20, s.ride.pier.y)'); ok('calling the Naga brings everybody', await until(c, () => window.__game.scene.getScene('game').riding, null, 5000)); await c.waitForTimeout(2000); await shot(c, 'ride-call'); await c.waitForTimeout(3500); await shot(c, 'ride-rise');
    for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').ride.state === 'ride'); await safe(c); await c.waitForTimeout(1500);
    const t = await both([a, c], `(s) => new Promise((done) => { const at = Math.ceil(Date.now() / 300) * 300 + 200; setTimeout(() => done([s.ride.t, s.player.def.id, s.ride.riders.map((r) => r.id).sort().join(), s.ride.others.size]), at - Date.now()); })`);
    ok('the river runs in step', Math.abs(t[0][0] - t[1][0]) < 0.08, `${(Math.abs(t[0][0] - t[1][0]) * 1000).toFixed(0)} ms apart`); ok('everybody keeps their hero, and the rest are shared out', t[0][1] === 'brooklyn' && t[1][1] === 'sofia' && t[0][2] === t[1][2] && t[0][2].split(',').length === 4 && t[0][3] === 1 && t[1][3] === 1, t[0][2]);
    await c.keyboard.down('Space'); await c.keyboard.down('KeyJ'); await a.waitForTimeout(350);
    const gap = await both([a, c], '(s, pa) => { const m = s.mates.spot(pa.friends[0].id); return { me: [s.player.x, s.player.y - 22], them: m && [m.x, m.y] }; }'); await c.keyboard.up('Space');
    await a.waitForTimeout(300); await shot(a, 'ride-a'); await shot(c, 'ride-c'); ok('and where they are on theirs', gap[0].them && Math.hypot(gap[0].them[0] - gap[1].me[0], gap[0].them[1] - gap[1].me[1]) < 45, JSON.stringify(gap));
    let worst = 0; const kinds = new Set(), snap = new Set(); let lit;
    const THINGS = '(s) => ({ t: s.ride.t, lit: s.ride.lit, state: s.ride.state, things: s.ride.things.filter((e) => !e.dead && e.active).map((e) => [e.entityId, e.cfg.texture, e.x, e.y]) })';
    for (let i = 0; i < 260; i++) {
      const r = await both([a, c], THINGS); lit = r.map((x) => x.lit); if (r.every((x) => x.state !== 'ride')) break;
      for (const [id, what, x, y] of r[0].things) { kinds.add(what); const o = r[1].things.find((e) => e[0] === id); if (o && x < 100000) worst = Math.max(worst, Math.hypot(o[2] - x, o[3] - y)); }
      for (const k of [10, 18, 24, 32, 42]) if (r[1].t > k && !snap.has(k)) { snap.add(k); await shot(a, `ride-${k}-a`); await shot(c, `ride-${k}-c`); }
      if (r[1].t > 26 && !snap.has('fall')) { snap.add('fall'); await safe(c, false); await g(c, '(s) => { s.player.die(); s.playerDied(); }'); await c.waitForTimeout(1200); await shot(c, 'ride-fall-c'); await shot(a, 'ride-fall-a'); ok('falling in, you climb back on', await until(c, () => window.__game.scene.getScene('game').player.alive, null, 7000) && await g(c, '(s) => s.riding && s.player.riding')); await safe(c); }
      if (i % 3 === 0) await g(i % 2 ? a : c, `(s) => { const l = s.ride.things.find((e) => !e.dead && e.x < s.ride.mid + 190); if (l) s.strikeFrom(l, 1, 'x' + Math.random()); }`);
      await a.waitForTimeout(200);
    }
    ok('the same things come down it for both', worst < 90 && kinds.size >= 3, `${[...kinds].join()}, ${worst.toFixed(0)} px at worst`); ok('lanterns count for both', Math.abs(lit[0] - lit[1]) <= 1 && lit[0] > 4, lit.join());
    ok('the Dread waits at the end for both', await until(a, () => window.__game.scene.getScene('game').ride.boss, null, 15000) && await until(c, () => window.__game.scene.getScene('game').ride.boss, null, 5000), String(await g(c, '(s) => s.ride.boss?.cfg.hp'))); await a.waitForTimeout(3500); await shot(a, 'dread-a'); await shot(c, 'dread-c');
    for (let i = 0; i < 60 && !(await g(c, '(s) => !s.ride.boss || s.ride.boss.dead')); i++) { await g(i % 2 ? a : c, `(s) => s.strikeFrom(s.ride.boss, 3, 'x' + Math.random())`); await a.waitForTimeout(120); }
    ok('both land on the far bank', await until(a, () => { const r = window.__game.scene.getScene('game').ride; return r.state === 'done'; }, null, 12000) && await until(c, () => window.__game.scene.getScene('game').ride.state === 'done', null, 12000)); await a.waitForTimeout(1500); await shot(a, 'bank-a'); await shot(c, 'bank-c');
    ok('on their own feet, as themselves', (await both([a, c], '(s) => !s.player.riding && s.player.x > s.ride.bank.x - 20 && s.player.def.id')).join() === 'brooklyn,sofia');
  },
  /** nobody else there: the ordinary game must not have changed */
  async solo() {
    // 6 is the river of level 5 on its own
    for (const want of process.argv[3] ? levels() : [1, 2, 3, 4, 5, 6]) {
      const n = Math.min(want, 5), river = want === 6, p = await person('SOLO', 'brooklyn'); await p.goto(`${BASE}?play=brooklyn&level=${n}`); await scene(p, 'game'); await p.waitForTimeout(1200); await safe(p);
      ok(`level ${n} alone: no friends in it`, await g(p, '(s) => !s.mates'));
      if (river) {
        await g(p, '(s) => s.player.body.reset(s.ride.pier.x + 20, s.ride.pier.y)'); const up = await until(p, () => window.__game.scene.getScene('game').ride.state === 'ride'); await p.waitForTimeout(1500); await shot(p, 'solo-ride');
        const r = await g(p, '(s) => [s.player.def.id, s.ride.riders.length, s.ride.others.size]'); ok('the ride alone: Sofia at the front and everybody aboard', up && r[0] === 'sofia' && r[1] === 5 && r[2] === 0, JSON.stringify(r));
        const boss = await until(p, () => window.__game.scene.getScene('game').ride.boss, null, 80000); for (let i = 0; i < 80 && (await g(p, '(s) => s.ride.boss && !s.ride.boss.dead')); i++) { await g(p, `(s) => s.strikeFrom(s.ride.boss, 3, 'x' + Math.random())`); await p.waitForTimeout(120); }
        ok('the ride alone: the Dread comes', boss); ok('the ride alone: over the river, and himself again', await until(p, () => { const s = window.__game.scene.getScene('game'); return s.ride.state === 'done' && s.player.def.id === 'brooklyn' && !s.player.riding; }), String(await g(p, '(s) => s.player.def.id'))); await shot(p, 'solo-bank'); await p.context().close(); continue;
      }
      await toBoss([p]); const hp = await g(p, '(s) => [s.boss.cfg.hp, s.theme.boss.hp]'), modes = new Set(), t0 = Date.now(); let won = false;
      while (Date.now() - t0 < (n === 5 ? 200000 : 80000) && !won) { const l = await g(p, LOOK); modes.add(l.mode); if (Date.now() - t0 > (n === 5 ? 0 : 12000) || l.phase > 1) won = (await g(p, PLAY, 3)) === 'won'; await p.waitForTimeout(420); } // no faster than a person: every blow makes him flinch
      ok(`level ${n} alone: the boss is his usual self, and can be beaten`, won && hp[0] === hp[1], `${hp[0]} health, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${[...modes].join('/')}`); await p.context().close();
    }
  },
  /** both fall in, and the ride starts again; and the lamps of the Long Dark */
  async dark() {
    const [a, c] = await meet([['ALPHA', 'floyd'], ['BRAVO', 'mimi']]); await start([a, c], 'team', 5); await going(a); await going(c);
    await g(a, '(s) => s.player.body.reset(s.ride.pier.x + 20, s.ride.pier.y)'); for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').ride.state === 'ride'); await a.waitForTimeout(600);
    await both([a, c], '(s) => { s.player.die(); s.playerDied(); }'); ok('if everybody falls in, everybody starts again', await until(a, () => { const s = window.__game.scene.getScene('game'); return s.player.alive && !s.player.riding; }, null, 8000) && await until(c, () => { const s = window.__game.scene.getScene('game'); return s.player.alive && !s.player.riding; }, null, 8000));
    await a.waitForTimeout(2300); ok('and nobody is dragged back to the old ride', !(await both([a, c], '(s) => s.riding')).some(Boolean)); await g(c, '(s) => s.player.body.reset(s.ride.pier.x + 20, s.ride.pier.y)');
    ok('and can call him again', await until(a, () => window.__game.scene.getScene('game').riding, null, 5000) && (await g(a, '(s) => s.ride.n')) === 2); await both([a, c], '(s) => { s.ride.reset(); s.followHero(); }');
    const lamp = await g(a, '(s) => { const l = s.dark.lamps[1]; return [l.x, l.y + 26]; }'); await safe(a); await safe(c); await put(a, lamp[0] - 60, lamp[1]); await put(c, lamp[0] - 160, lamp[1]); await a.waitForTimeout(1500); await shot(c, 'dark-before'); await put(a, ...lamp);
    ok('a lamp one of us lights burns for both', await until(c, () => window.__game.scene.getScene('game').dark.lamps[1].lit, null, 3000)); await c.waitForTimeout(900); await shot(a, 'dark-a'); await shot(c, 'dark-c');
    ok('each carries their own light', await until(c, () => { const s = window.__game.scene.getScene('game'); return s.dark.light < 0.9; }, null, 5000) && (await g(a, '(s) => s.dark.light')) > 0.9, (await both([a, c], '(s) => s.dark.light.toFixed(2)')).join());
  },
  async team() {
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]);
    await a.waitForTimeout(400); await shot(a, 'team-lobby'); await shot(c, 'team-lobby-guest');
    await start([a, c], 'team'); ok('both set off', (await going(a)) && (await going(c))); await safe(a); await safe(c);
    const pick = await g(a, `(s) => { const e = s.foeList().find((e) => e.cfg.texture === 'skeleton'); return { id: e.entityId, x: e.x, y: e.y, hp: e.hp }; }`);
    await put(a, pick.x - 90, pick.y); await put(c, pick.x - 60, pick.y); await a.waitForTimeout(1500);
    const [e1, e2] = await Promise.all([foe(a, pick.id), foe(c, pick.id)]);
    ok('the same enemy, in the same place, on both screens', Math.hypot(e1.x - e2.x, e1.y - e2.y) < 12, `${Math.hypot(e1.x - e2.x, e1.y - e2.y).toFixed(1)} px apart`);
    ok('one of us runs it', e1.mine !== e2.mine, JSON.stringify([e1.mine, e2.mine])); await shot(a, 'team-fight-a'); await shot(c, 'team-fight-c');
    const strike = (p, n) => g(p, `(s, pa, a) => s.strike(s.foeList().find((e) => e.entityId === a[0]), a[1], 1, 0, 'test' + Math.random())`, [pick.id, n]);
    await strike(a, 1); await a.waitForTimeout(400); await strike(c, 1); await a.waitForTimeout(500);
    const hp = [(await foe(a, pick.id))?.hp, (await foe(c, pick.id))?.hp]; ok('both our blows hurt it', hp[0] === pick.hp - 2 && hp[1] === pick.hp - 2, hp.join());
    const k0 = await Promise.all([a, c].map((p) => g(p, '(s) => s.kills'))); const last = e1.mine ? c : a; await strike(last, 9); await a.waitForTimeout(600);
    ok('beaten for both', (await Promise.all([a, c].map((p) => g(p, '(s, pa, id) => s.takenIds.has(id)', pick.id)))).every(Boolean));
    const k1 = await Promise.all([a, c].map((p) => g(p, '(s) => s.kills'))); ok('and counted once, for whoever landed the last blow', k1[0] + k1[1] - k0[0] - k0[1] === 1 && (last === a ? k1[0] > k0[0] : k1[1] > k0[1]), JSON.stringify([k0, k1]));
    // an enemy changes hands as we part
    const far = await g(a, `(s, pa, x) => { const e = s.foeList().filter((e) => e.x > x + 900 && !e.flying && !['frostling'].includes(e.cfg.texture))[0]; return { id: e.entityId, x: e.x, y: e.y }; }`, pick.x);
    await put(c, far.x - 120, far.y); ok('whoever is near takes over', await until(c, (id) => { const s = window.__game.scene.getScene('game'); const e = s.foeList().find((e) => e.entityId === id); return !!e && s.mates.coop.mine(e); }, far.id, 5000)); await c.waitForTimeout(800);
    ok('and only one does', !(await foe(a, far.id))?.mine);
    // things to collect, gates and checkpoints
    const core = await g(c, `(s) => { const i = s.pickups.getChildren().filter((o) => o.kind === 'core')[0]; const id = i.entityId; s.collect(i); return id; }`);
    ok('a find counts for both', await until(a, (id) => { const s = window.__game.scene.getScene('game'); return s.takenIds.has(id) && s.cores === 1; }, core, 3000));
    await g(c, '(s) => { const f = s.checkpoints[1]; s.player.body.reset(f.x, f.y); }'); ok('so does a checkpoint', await until(a, () => window.__game.scene.getScene('game').checkpoints[1].on, null, 3000));
    await g(c, `(s) => { s.cores = s.coresTotal; s.gateToastAt = 0; s.tryOpenGate(s.gates.find((o) => !o.boss)); }`); ok('and a gate', await until(a, () => window.__game.scene.getScene('game').gates.find((o) => !o.boss).open, null, 3000));
    // going down, and being picked up
    const spot = await g(a, '(s) => { const f = s.checkpoints[0]; return [f.x, f.y]; }'); await put(a, spot[0] - 150, spot[1]); await put(c, ...spot); await c.waitForTimeout(700);
    await g(c, '(s) => { s.player.die(); s.playerDied(); }'); await a.waitForTimeout(1300); await shot(a, 'down-a'); await shot(c, 'down-c');
    ok('a fallen hero waits for help', await g(c, '(s) => s.mates.coop.down') && !(await g(c, '(s) => s.player.alive')));
    await put(a, spot[0] - 10, spot[1]); ok('and is picked up', await until(c, () => window.__game.scene.getScene('game').player.alive, null, 5000)); ok('right there', Math.abs((await g(c, '(s) => s.player.x')) - spot[0]) < 40);
    await a.waitForTimeout(300); await shot(a, 'picked-up'); ok('which is remembered', (await g(a, '(s) => s.mates.coop.saves')) === 1);
    await put(a, spot[0] - 900, spot[1]); await safe(a); await g(a, '(s) => { s.player.die(); s.playerDied(); }'); await g(c, '(s) => { s.player.die(); s.playerDied(); }');
    ok('if everybody falls, everybody starts again', await until(a, () => window.__game.scene.getScene('game').player.alive, null, 6000) && await until(c, () => window.__game.scene.getScene('game').player.alive, null, 6000));
  },
  async boss() {
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]); await start([a, c], 'team'); await going(a); await going(c); await safe(a); await safe(c);
    await g(a, '(s) => { s.player.body.reset(s.bossTriggerX + 30, s.level.layout.floor * 16); }');
    ok('everybody is brought to the boss', await until(c, () => { const s = window.__game.scene.getScene('game'); return s.bossActive && s.player.x > s.arena.left; }));
    await Promise.all([a, c].map((p) => skip(p, 'comic')));
    for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').boss.awake);
    const h = await Promise.all([a, c].map((p) => g(p, '(s) => [s.boss.cfg.hp, s.theme.boss.hp]'))); ok('he is tougher for two', h[0][0] > h[0][1] && h[0][0] === h[1][0], JSON.stringify(h));
    const poses = [new Set(), new Set()]; let worst = 0;
    for (let i = 0; i < 24; i++) { const r = await Promise.all([a, c].map((p) => g(p, '(s) => [s.boss.mode, s.boss.x, s.hazards.getLength()]'))); r.forEach((x, j) => poses[j].add(x[0])); if (r[0][0] === 'walk' && r[1][0] === 'walk') worst = Math.max(worst, Math.abs(r[0][1] - r[1][1])); if (i === 12) { await shot(a, 'boss-a'); await shot(c, 'boss-c'); } await a.waitForTimeout(400); }
    ok('we see the same fight', poses[0].size > 2 && [...poses[0]].filter((m) => poses[1].has(m)).length >= 3 && worst < 40, `${[...poses[0]].join('/')} | ${[...poses[1]].join('/')} | ${worst.toFixed(0)} px`);
    const bash = async (p, to) => { for (let i = 0; i < 300; i++) { if (await g(p, `(s, pa, to) => { if (s.boss.dead || s.boss.hp <= to) return true; s.strike(s.boss, 2, 1, 0, 't' + Math.random()); return false; }`, to)) return true; await p.waitForTimeout(110); } return false; };
    await bash(c, h[0][0] / 3); ok('the floor goes for both', await until(a, () => window.__game.scene.getScene('game').floorGone, null, 12000) && await until(c, () => window.__game.scene.getScene('game').floorGone, null, 12000));
    await a.waitForTimeout(2200); await shot(a, 'cavern-a'); await shot(c, 'cavern-c');
    ok('and we land in the same place', (await g(a, '(s) => s.arena.floor')) === (await g(c, '(s) => s.arena.floor')) && (await g(c, '(s) => s.player.y <= s.arena.floor + 1')));
    await Promise.all([bash(c, 0), bash(a, 0)]); ok('beaten together', await until(a, () => window.__game.scene.getScene('game').boss.dead, null, 8000) && await until(c, () => window.__game.scene.getScene('game').boss.dead, null, 8000));
    for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').exit?.body.enable); await a.waitForTimeout(1200);
    const door = (p) => g(p, '(s) => { s.player.body.reset(s.exit.x, s.arena.floor); }'); await door(a); await a.waitForTimeout(700); await shot(a, 'door');
    ok('the door waits for both', (await g(a, '(s) => !s.levelDone && /WAITING/.test(s.mates.notice)')) && (await g(c, '(s) => /DOOR/.test(s.mates.notice)'))); await door(c);
    await Promise.all([a, c].map(skipFilm)); ok('we finish together', await scene(a, 'party-result') && await scene(c, 'party-result')); await until(a, () => window.__party().allDone); await a.waitForTimeout(700); await shot(a, 'team-result');
  },
  /** the story, the comic pages and the shop are there for friends too */
  async story() {
    const n = Number(process.argv[3] ?? 1), on = (p, k) => p.evaluate((k) => window.__game.scene.isActive(k), k), G = () => window.__game.scene.getScene('game');
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'mimi']]);
    await a.waitForTimeout(400); await shot(a, 'lobby');
    await key(c, 'KeyB'); ok('the shop opens from the lobby', await scene(c, 'shop')); await c.waitForTimeout(500); await key(c, 'Enter'); await c.waitForTimeout(300); await shot(c, 'shop');
    ok('and sells you something', await c.evaluate(() => { const s = JSON.parse(localStorage.getItem('five-heroes-settings-v1')); return s.purse === 220 && s.upgrades.length === 1; }));
    ok('and the seat is kept', await a.evaluate(() => window.__party().everyone.length === 2 && window.__party().friends[0].way !== 'gone'));
    await key(c, 'Escape'); ok('and leads back to the lobby', await scene(c, 'party')); await c.waitForTimeout(500);
    await a.evaluate((n) => window.__party().pickLevel(n), n); await key(c, 'Enter'); await until(a, () => window.__party().friends[0].ready); await c.waitForTimeout(300);
    await key(c, 'KeyB'); await scene(c, 'shop'); await key(a, 'Enter');
    ok('the film plays for both, even from the shop', (await Promise.all([scene(a, 'story'), scene(c, 'story')])).every(Boolean)); await a.waitForTimeout(1200); await shot(a, 'film');
    await skipFilm(a); await scene(a, 'game'); await a.waitForTimeout(16500); await shot(a, 'film-wait');
    ok('the level waits for whoever is still watching', (await g(a, '(s) => s.mates.holding')) && await on(c, 'story'));
    await skipFilm(c); ok('and then both set off', (await going(a)) && (await going(c)));
    await safe(a); await safe(c); await g(a, '(s) => { s.player.body.reset(s.bossTriggerX + 30, s.level.layout.floor * 16); }');
    ok('the comic page comes down for both', (await Promise.all([scene(a, 'comic'), scene(c, 'comic')])).every(Boolean));
    ok('each with their own hero', (await a.evaluate(() => window.__game.scene.getScene('comic').hero)) === 'brooklyn' && (await c.evaluate(() => window.__game.scene.getScene('comic').hero)) === 'mimi');
    await skip(a, 'comic'); await a.waitForTimeout(700); await shot(a, 'comic-wait'); ok('no menu behind it', !(await on(a, 'pause')));
    ok('the boss waits for the slower reader', (await g(a, '(s) => !s.boss.awake && !s.introUntil && /WAITING FOR BRAVO/.test(s.mates.notice)')) && await on(c, 'comic'));
    await c.waitForTimeout(8500); await shot(c, 'comic-last');
    // nobody touches anything: the page turns itself
    const at = (p) => p.waitForFunction(() => window.__game.scene.getScene('game').introUntil > 0 && Date.now(), null, { timeout: 15000 }).then((h) => h.jsonValue());
    const t = await Promise.all([at(a), at(c)]); ok('he makes his entrance on both screens at once', Math.abs(t[0] - t[1]) < 500, `${Math.abs(t[0] - t[1])} ms apart`); await a.waitForTimeout(900); await shot(a, 'entrance-a'); await shot(c, 'entrance-c');
    ok('and the fight is on for both', await until(a, () => window.__game.scene.getScene('game').boss.awake) && await until(c, () => window.__game.scene.getScene('game').boss.awake));
    await both([a, c], '(s) => s.finishTogether()'); ok('the ending plays for both', (await Promise.all([scene(a, 'story'), scene(c, 'story')])).every(Boolean)); await skipFilm(a);
    if (n === 5) { ok('and the credits', await scene(a, 'ending')); await skip(a, 'ending'); }
    ok('then the result', await scene(a, 'party-result') && await until(a, () => window.__party().allDone)); await a.waitForTimeout(700); await shot(a, 'result');
    if (n === 5) return;
    await key(a, 'ArrowDown'); await key(a, 'ArrowDown'); await key(a, 'ArrowDown'); await key(a, 'Enter'); ok('the shop opens from the result', await scene(a, 'shop')); await a.waitForTimeout(400); await key(a, 'Escape'); ok('and leads back to it', await scene(a, 'party-result'));
    await a.waitForTimeout(400); await key(a, 'Enter'); await skipFilm(a); await scene(a, 'game'); await a.waitForTimeout(1500);
    ok('the next level waits for the end of the last film', (await g(a, '(s) => s.mates.holding')) && await on(c, 'story')); await skipFilm(c); await skipFilm(c); ok('and off we go again', (await going(a)) && (await going(c)));
  },
  /** the TEAM attack belongs to everybody, and what we win together counts */
  async strike() {
    const mobile = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true };
    const [a] = await meet([['ALPHA', 'brooklyn']]); const c = await person('BRAVO', 'mimi', await a.evaluate(() => window.__party().link), mobile); await c.waitForTimeout(500); await key(c, 'Enter'); await until(a, () => window.__party().friends.length === 1);
    await start([a, c], 'team'); await going(a); await going(c); await safe(a); await safe(c);
    const sk = await g(a, `(s) => { const e = s.foeList().find((e) => e.cfg.texture === 'skeleton'); return { id: e.entityId, x: e.x, y: e.y }; }`);
    await put(a, sk.x - 90, sk.y); await put(c, sk.x - 60, sk.y); await a.waitForTimeout(700);
    await g(c, `(s, pa, id) => s.strike(s.foeList().find((e) => e.entityId === id), 1, 1, 0, 'one')`, sk.id); await a.waitForTimeout(400);
    const one = await both([a, c], '(s) => s.gauge'); ok('one hit fills the bar for both', one[0] > 0 && one[0] === one[1], one.join(' and '));
    await g(c, `(s, pa, id) => s.strike(s.foeList().find((e) => e.entityId === id), 40, 1, 0, 'two')`, sk.id); await a.waitForTimeout(600);
    const two = await both([a, c], '(s) => s.gauge'); ok('a kill counts as a kill, whoever ran it', two[0] === two[1] && two[0] - one[0] === 8, two.join(' and '));
    await g(c, '(s) => s.addGauge(100)'); await until(a, () => window.__game.scene.getScene('game').gauge >= 100); await c.waitForTimeout(400); await shot(c, 'team-button');
    ok('the TEAM button comes up on a touch screen', await c.evaluate(() => { const t = window.__game.scene.getScene('hud').touch; return t.teamReady && t.teamLabel.visible; }));
    // one enemy in front of both of them: hurt once, not twice
    const foe2 = await g(a, `(s) => { const e = s.foeList().find((e) => !e.dead && e !== s.boss && !e.flying && e.cfg.texture !== 'skeleton') ?? s.foeList().find((e) => !e.dead && e !== s.boss); return { id: e.entityId, x: e.x, y: e.y }; }`);
    await put(a, foe2.x - 90, foe2.y - 10); await put(c, foe2.x - 60, foe2.y - 10); await a.waitForTimeout(900); await both([a, c], '(s, pa, id) => { const e = s.foeList().find((e) => e.entityId === id); e.hp = 60; e.cfg.hp = 60; }', foe2.id); await a.waitForTimeout(400); const h0 = Math.max((await foe(a, foe2.id)).hp, (await foe(c, foe2.id)).hp);
    const r = await c.evaluate(() => { const r = window.__game.canvas.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); await c.touchscreen.tap(r[0] + ((640 - 44) / 640) * r[2], r[1] + ((360 - 152) / 360) * r[3]);
    ok('a tap sets it off, on both screens', (await Promise.all([a, c].map((p) => until(p, () => { const s = window.__game.scene.getScene('game'); return s.strikeUntil > s.time.now; }, null, 3000)))).every(Boolean)); await a.waitForTimeout(500); await shot(a, 'strike-friend'); await shot(c, 'strike-caller');
    await a.waitForTimeout(2200); const h1 = [(await foe(a, foe2.id))?.hp ?? 0, (await foe(c, foe2.id))?.hp ?? 0]; ok('it hits once, not once for each of us', h1[0] === h1[1] && h0 - h1[0] === 8, `${h0} to ${h1.join(' and ')}`);
    ok('and time goes on for both', (await both([a, c], '(s) => !s.physics.world.isPaused && s.gauge < 100')).every(Boolean));
    await g(c, '(s) => { s.findRoom(); s.mates.coop.flag(99); }'); ok('a secret room counts for both', await until(a, () => window.__game.scene.getScene('game').secretsFound.has('wall'), null, 3000));
    for (const p of [a, c]) await p.evaluate(() => { const s = window.__game.scene.getScene('game'); s.finishTogether(); }); await Promise.all([a, c].map(skipFilm)); await scene(a, 'party-result'); await a.waitForTimeout(700); await shot(a, 'result-stars');
    ok('the stars are kept', ((await a.evaluate(() => JSON.parse(localStorage.getItem('five-heroes-settings-v1')).stars?.[1])) & 1) === 1);
  },
  /** stop at a checkpoint, and carry on from it in a new party, opened by the other one */
  async carry() {
    const n = Number(process.argv[3] ?? 1), G = '(s) => ({ x: s.player.x, start: s.level.entities.find((e) => e.type === "start").x * 16, respawn: s.respawn.x, coins: s.coins, gems: s.gems, taken: s.takenIds.size, foes: s.foeList().filter((e) => !e.dead && e.entityId < 3000).length, on: s.checkpoints.filter((c) => c.on).length, room: s.secretsFound.size, key: s.hasKey, cores: s.cores })';
    let [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'mimi']]); await start([a, c], 'team', n); await going(a); await going(c); await safe(a); await safe(c); await a.waitForTimeout(2500);
    await g(a, `(s) => { let k = 0; for (const o of [...s.pickups.getChildren()]) if (o.entityId !== undefined && (['key', 'core', 'chest', 'gem'].includes(o.kind) || (o.kind === 'coin' && k++ < 12))) s.collect(o); s.foeList().filter((e) => e !== s.boss).slice(0, 4).forEach((e) => s.strike(e, 90, 1, 0, 'x')); }`); await a.waitForTimeout(900);
    const last = await g(a, '(s) => { const c = s.checkpoints[Math.min(1, s.checkpoints.length - 1)]; s.player.body.reset(c.x, c.y); return c.x; }'); ok('a checkpoint is kept on both devices', await until(c, () => !!localStorage.getItem('six-heroes-party-run-v1')) && await a.evaluate(() => !!localStorage.getItem('six-heroes-party-run-v1'))); await a.waitForTimeout(500);
    const was = await g(a, G), purse = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('five-heroes-settings-v1')).purse);
    // everybody goes home; next time it is BRAVO who opens the party
    const url = (p, q) => p.goto(`${BASE}?${q}`); await a.evaluate(() => window.__party().leave()); await c.evaluate(() => window.__party().leave()); await a.evaluate(() => { localStorage.removeItem('six-heroes-party-run-v1'); }); await url(c, 'scene=party'); await scene(c, 'party'); await c.waitForTimeout(500); await key(c, 'Enter'); await until(c, () => window.__party()?.room);
    await url(a, new URL(await c.evaluate(() => window.__party().link)).search.slice(1)); await scene(a, 'party'); await a.waitForTimeout(500); await key(a, 'Enter'); await until(c, () => window.__party().friends.length === 1); await c.evaluate((n) => window.__party().pickLevel(n), n); await a.waitForTimeout(700); await key(a, 'Enter'); await until(c, () => window.__party().friends[0].ready); await c.waitForTimeout(400); await shot(c, 'carry-lobby');
    const p0 = [await purse(a), await purse(c)]; await key(c, 'Enter'); ok('straight back in, without the film', await scene(c, 'game') && await scene(a, 'game') && await going(a) && await going(c)); await safe(a); await safe(c); await a.waitForTimeout(700); await shot(a, 'carry-on');
    const now = await both([a, c], G); ok('both of us at the checkpoint', now.every((o) => Math.abs(o.x - last) < 90 && o.respawn === was.respawn && o.on === was.on), JSON.stringify(now.map((o) => o.x)));
    const got = (o) => [o.taken, o.foes, o.key, o.cores, o.room].join(); ok('with everything we had won', now.every((o) => got(o) === got(was) && o.coins > 0), `${got(was)} | ${now.map(got).join(' | ')}`);
    await both([a, c], '(s) => s.bankCoins()'); ok('both were paid at the checkpoint', p0.every((x) => x > 300)); ok('and nobody is paid twice', (await purse(a)) === p0[0] && (await purse(c)) === p0[1], `${p0} then ${[await purse(a), await purse(c)]}`);
    await both([a, c], '(s) => s.finishTogether()'); await skipFilm(a); if (n === 5) await skip(a, 'ending'); await scene(a, 'party-result'); ok('and once it is won there is nothing left to carry on with', await c.evaluate(() => !localStorage.getItem('six-heroes-party-run-v1')));
  },
  async race() {
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'brooklyn']]);
    ok('friend joins by link', (await c.evaluate(() => window.__party().everyone.map((f) => f.name).join())) === 'ALPHA,BRAVO');
    ok('nobody shares a hero', (await a.evaluate(() => new Set(window.__party().everyone.map((f) => f.hero)).size)) === 2);
    ok('a direct line opens', await until(a, () => window.__party().friends[0].way === 'direct') && await until(c, () => window.__party().friends[0].way === 'direct'), `${await a.evaluate(() => window.__party().friends[0].ping)} ms`);
    await key(c, 'ArrowRight');
    ok('changing hero shows on both', await until(a, () => window.__party().friends[0].hero === 'alisha') && await until(c, () => window.__party().myself.hero === 'alisha'));
    await shot(a, 'lobby-host'); await shot(c, 'lobby-guest');
    await start([a, c]);
    await a.waitForTimeout(1500); await shot(a, 'count');
    ok('both set off', (await going(a)) && (await going(c)));
    const off = await Promise.all([a, c].map((p) => g(p, '(s) => Date.now() - s.mates.clock')));
    ok('at the same moment', Math.abs(off[0] - off[1]) < 400, `${Math.abs(off[0] - off[1])} ms apart`);
    for (const p of [a, c]) await g(p, '(s) => { s.player.hurt = () => false; }'); // nothing bites while we measure
    await Promise.all([key(a, 'KeyD', 700), key(c, 'KeyD', 400)]);
    await a.waitForTimeout(1200);
    const seen = async (p, q) => { const [x, y] = await Promise.all([g(p, '(s, pa) => s.mates.spot(pa.friends[0].id)'), g(q, '(s) => ({ x: s.player.x, y: s.player.y - 22 })')]); return x ? Math.hypot(x.x - y.x, x.y - y.y) : 999; };
    const near = [await seen(a, c), await seen(c, a)];
    ok('each sees the other where they really are', Math.max(...near) < 3, `${near.map((n) => n.toFixed(1)).join(' and ')} px off`);
    await shot(a, 'together');
    // smoothness of a friend running, measured on this screen
    const run = key(c, 'KeyD', 1000);
    await a.waitForTimeout(250);
    const steps = await g(a, `(s, pa) => new Promise((done) => { const xs = []; const f = () => { const p = s.mates.spot(pa.friends[0].id); xs.push([performance.now(), p?.x ?? NaN]); xs.length < 36 ? requestAnimationFrame(f) : done(xs); }; f(); })`);
    await run;
    const v = steps.slice(1).map((s, i) => (s[1] - steps[i][1]) / Math.max(1, s[0] - steps[i][0]) * 1000);
    ok('a friend runs smoothly', Math.min(...v) > -5 && Math.max(...v) < 420, `${Math.round(Math.min(...v))} to ${Math.round(Math.max(...v))} px/s`);
    await key(c, 'KeyT'); await key(c, 'Digit1');
    ok('a shout arrives', await until(a, () => [...window.__game.scene.getScene('game').mates.ghosts.values()].some((x) => x.bubble) || !!window.__game.scene.getScene('hud').bubble));
    await shot(a, 'shout');
    await g(a, '(s) => { window.__shots = []; const m = s.mates, o = m.party.onAct; m.party.onAct = (id, x) => { o(id, x); if (x.k === "shot") window.__shots.push([x.shot, m.shots.length]); }; }');
    await c.waitForTimeout(300); await key(c, 'KeyJ'); ok('their arrows fly on my screen', await until(a, () => window.__shots.some((x) => x[1] > 0), null, 3000), JSON.stringify([await a.evaluate(() => window.__shots), await g(c, '(s) => [s.player.x, s.player.state, s.time.now]'), await g(a, '(s) => [...s.mates.ghosts.values()].map((x) => [x.shown, x.sprite.x])')]));
    await c.waitForTimeout(500); await key(c, 'KeyK'); await a.waitForTimeout(150); await shot(a, 'special');
    await key(c, 'Digit1');
    ok('cannot swap to a hero a friend is playing', (await g(c, '(s) => s.player.def.id')) === 'alisha');
    await c.waitForTimeout(400); await key(c, 'Digit4');
    ok('swapping hero shows on their screen', await until(a, () => [...window.__game.scene.getScene('game').mates.ghosts.values()][0].hero === 'sofia'));
    await key(c, 'Escape'); await c.waitForTimeout(400);
    ok('a menu does not stop the race', await g(c, '(s) => s.menuOpen && !s.scene.isPaused()')); await shot(c, 'menu'); await a.waitForTimeout(300); await shot(a, 'friend-in-menu');
    await key(c, 'Escape'); ok('and closes again', await until(c, () => !window.__game.scene.getScene('game').menuOpen && !window.__game.scene.isActive('pause')));
    const before = await g(a, '(s) => localStorage.getItem("six-heroes-run-v1")');
    // straight to the boss
    await g(a, '(s) => { s.player.body.reset(s.bossTriggerX + 30, s.level.layout.floor * 16); }');
    ok('the boss turns up without stopping for his comic', await until(a, () => window.__game.scene.getScene('game').introUntil > 0) && !(await a.evaluate(() => window.__game.scene.isActive('comic'))));
    await c.waitForTimeout(600); await shot(c, 'far-away');
    await until(a, () => window.__game.scene.getScene('game').introUntil === 0);
    await g(a, '(s) => { s.player.invulnUntil = 0; s.player.die(); s.playerDied(); }');
    ok('a fall costs no lives', (await g(a, '(s) => s.lives')) === 3 && await until(a, () => window.__game.scene.getScene('game').player.alive));
    await win(a); await scene(a, 'party-result'); await a.waitForTimeout(700); await shot(a, 'first-home');
    ok('waits for the others', await a.evaluate(() => !window.__party().allDone)); await shot(c, 'friend-home');
    await win(c); await scene(c, 'party-result');
    ok('both agree who won', await until(a, () => window.__party().allDone) && await until(c, () => window.__party().allDone) && (await a.evaluate(() => window.__party().order.join())) === (await c.evaluate(() => window.__party().order.join())) && (await a.evaluate(() => window.__party().order[0] === window.__party().me)));
    await a.waitForTimeout(700); await shot(a, 'result-host'); await shot(c, 'result-guest');
    ok('my saved adventure is untouched', before === (await g(a, '(s) => localStorage.getItem("six-heroes-run-v1")')) && (await a.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('five-heroes-settings-v1')).stars ?? {}))) === '{}');
    await key(a, 'ArrowDown'); await key(a, 'ArrowUp'); await key(a, 'Enter');
    ok('the next race starts for both', await until(a, () => window.__party().room.run === 2) && await scene(a, 'game') && await scene(c, 'game') && await going(a) && await going(c));
    await g(c, '(s) => s.giveUp()'); await win(a);
    ok('giving up comes last', await until(a, () => window.__party().allDone) && await a.evaluate(() => window.__party().order[1] !== window.__party().me));
    await scene(a, 'party-result'); await a.evaluate(() => window.__party().backToLobby());
    ok('back to the lobby together', await scene(a, 'party') && await scene(c, 'party'));
    await c.waitForTimeout(400); await key(c, 'Escape');
    ok('leaving frees the seat', await until(a, () => window.__party().everyone.length === 1));
  },
  async awkward() {
    const relay = process.argv[3] === 'relay';
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']], { relay }); await start([a, c], 'team'); await going(a); await going(c); await safe(a);
    const sk = await g(a, `(s) => { const e = s.foeList().find((e) => e.cfg.texture === 'skeleton'); return { id: e.entityId, x: e.x, y: e.y }; }`);
    await put(a, sk.x - 110, sk.y); await until(a, (id) => { const s = window.__game.scene.getScene('game'); return s.mates.coop.mine(s.foeList().find((e) => e.entityId === id)); }, sk.id, 4000); await a.waitForTimeout(300);
    await put(c, sk.x - 32, sk.y); const h0 = await g(c, '(s) => { s.player.invulnUntil = 0; return s.player.health; }'); const mine = (await foe(a, sk.id)).mine;
    ok('an enemy one of us runs can hurt the other', await until(c, (h) => window.__game.scene.getScene('game').player.health < h, h0, 9000), `run by ${mine ? 'the friend' : 'me'}`);
    await safe(c); await g(a, '(s) => { s.player.body.reset(s.bossTriggerX + 30, s.level.layout.floor * 16); }'); await Promise.all([a, c].map((p) => skip(p, 'comic'))); await until(c, () => window.__game.scene.getScene('game').boss?.awake);
    await c.reload(); await scene(c, 'party'); await c.waitForTimeout(600); await key(c, 'Enter'); await scene(c, 'game');
    ok('after a reload you are back in the boss fight', await until(c, () => { const s = window.__game.scene.getScene('game'); return s.bossActive && s.boss.awake && s.player.x > s.arena.left; })); await safe(c); await c.waitForTimeout(1500);
    const [b1, b2] = await Promise.all([a, c].map((p) => g(p, '(s) => [s.boss.x, s.boss.hp, s.boss.cfg.hp, s.mates.coop.mine(s.boss)]'))); ok('against the same boss', b1[2] === b2[2] && b1[3] && !b2[3], JSON.stringify([b1, b2]));
    await a.context().close(); ok('if whoever runs him vanishes, the fight goes on', await until(c, () => { const s = window.__game.scene.getScene('game'); return s.mates.coop.mine(s.boss); }, null, 25000));
    const seen = new Set(); for (let i = 0; i < 16; i++) { seen.add(await g(c, '(s) => s.boss.mode')); await c.waitForTimeout(300); } ok('and he still has all his moves', seen.size > 2, [...seen].join('/'));
  },
  async three() {
    const p = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia'], ['CHARLIE', 'michael']]);
    ok('three lines, all direct', (await Promise.all(p.map((q) => until(q, () => window.__party().friends.length === 2 && window.__party().friends.every((f) => f.way === 'direct'))))).every(Boolean));
    const d = await person('DELTA', 'mimi', await p[0].evaluate(() => window.__party().link)); await d.waitForTimeout(500); await key(d, 'Enter');
    ok('a fourth is told it is full', await until(d, () => window.__party()?.full)); await d.context().close();
    await shot(p[1], 'three-lobby'); await start(p);
    ok('all three set off', (await Promise.all(p.map(going))).every(Boolean));
    await Promise.all([key(p[0], 'KeyD', 1200), key(p[1], 'KeyD', 800), key(p[2], 'KeyD', 500)]); await p[1].waitForTimeout(500);
    ok('everybody sees everybody', (await Promise.all(p.map((q) => g(q, '(s, pa) => pa.friends.every((f) => s.mates.spot(f.id))')))).every(Boolean)); await shot(p[1], 'three-together');
    // whoever opened the party vanishes without a word
    await p[0].context().close();
    ok('the next one takes over', await until(p[1], () => window.__party().isHost, null, 25000)); await win(p[1]); await win(p[2]);
    ok('and can start another', await until(p[1], () => window.__party().allDone)); await scene(p[1], 'party-result'); await scene(p[2], 'party-result'); await p[1].evaluate(() => window.__party().start(2));
    ok('on another level', await until(p[2], () => window.__game.scene.isActive('game') && window.__game.scene.getScene('game').levelNo === 2) && await going(p[2])); await p[2].waitForTimeout(800); await shot(p[2], 'level-two');
  },
  async relay() {
    const [a, c] = await meet([['ALPHA', 'floyd'], ['BRAVO', 'mimi']], { relay: true });
    ok('no direct line, still connected', await until(a, () => window.__party().friends[0].way === 'server')); await start([a, c]); ok('both set off', (await going(a)) && (await going(c)));
    await key(c, 'KeyD', 1200); await a.waitForTimeout(900);
    const [x, y] = await Promise.all([g(a, '(s, pa) => s.mates.spot(pa.friends[0].id)?.x ?? -1'), g(c, '(s) => s.player.x')]);
    ok('still sees them in the right place', Math.abs(x - y) < 4, `${Math.abs(x - y).toFixed(1)} px off`); await win(a); await win(c); ok('and the result gets through', await until(a, () => window.__party().allDone) && await until(c, () => window.__party().allDone));
  },
  async touch() {
    const tablet = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true };
    const at = async (p, x, y) => { const r = await p.evaluate(() => { const r = window.__game.canvas.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); return [r[0] + (x / 640) * r[2], r[1] + (y / 360) * r[3]]; };
    const tap = async (p, x, y) => { await p.touchscreen.tap(...(await at(p, x, y))); await p.waitForTimeout(250); };
    const a = await person('ALPHA', 'brooklyn'), code = async () => a.evaluate(() => window.__party().code);
    await a.waitForTimeout(400); await shot(a, 'menu-first'); await key(a, 'Enter'); await until(a, () => window.__party()?.room);
    const c = await person('', 'sofia', BASE, tablet); await c.evaluate(() => { const k = 'five-heroes-settings-v1', s = JSON.parse(localStorage.getItem(k)); delete s.friendName; localStorage.setItem(k, JSON.stringify(s)); }); await c.reload(); await scene(c, 'party'); await c.waitForTimeout(500);
    await tap(c, 320, 188); await c.waitForSelector('.fh-input'); await c.fill('.fh-input', (await code()).toUpperCase()); await shot(c, 'touch-code'); await c.tap('.fh-btn:not(.secondary)');
    ok('asks a newcomer their name', await c.waitForSelector('.fh-title:has-text("YOUR NAME")').then(() => true, () => false)); await c.fill('.fh-input', 'Zoe'); await c.tap('.fh-btn:not(.secondary)');
    ok('joins with a typed code', await until(c, () => window.__party()?.seated) && await until(a, () => window.__party().friends[0]?.name === 'ZOE')); await c.waitForTimeout(600); await shot(c, 'touch-lobby');
    await tap(c, 400, 320); ok('changes hero by finger', await until(a, () => window.__party().friends[0].hero === 'michael'));
    await tap(c, 548, 320); ok('ready by finger', await until(a, () => window.__party().friends[0].ready)); await key(a, 'Enter'); await skipFilm(a); await scene(c, 'story'); await c.waitForTimeout(600); await shot(c, 'touch-film'); await tap(c, 600, 15); ok('skips the film by finger', await scene(c, 'game')); ok('sets off', await going(c)); await c.waitForTimeout(500);
    await tap(c, 320, 342); await c.waitForTimeout(150); await shot(c, 'touch-shout'); ok('shout buttons open', await g(c, '(s) => s.mates.shouting')); await tap(c, 277, 340);
    ok('and a shout goes out', await until(a, () => [...window.__game.scene.getScene('game').mates.ghosts.values()].some((x) => x.bubble), null, 4000)); await shot(c, 'touch-play');
  },
  async trouble() {
    const [a, c] = await meet([['ALPHA', 'brooklyn'], ['BRAVO', 'sofia']]); await start([a, c]); await going(a); await going(c); await key(c, 'KeyD', 500);
    const t0 = await g(c, '(s) => Date.now() - s.mates.clock');
    await c.reload(); await scene(c, 'party'); await c.waitForTimeout(600); await key(c, 'Enter');
    ok('after a reload you are back in the race', await scene(c, 'game') && await going(c)); ok('with the clock still running', Math.abs((await g(c, '(s) => Date.now() - s.mates.clock')) - t0) < 50);
    ok('and seen again', await until(a, () => { const s = window.__game.scene.getScene('game'); return !!s.mates.spot(window.__party().friends[0].id); }));
    await c.context().setOffline(true); await c.waitForTimeout(12000); await c.context().setOffline(false);
    ok('a lost connection mends itself', await until(a, () => window.__party().friends[0]?.way !== 'gone', null, 30000) && await until(c, () => window.__party().friends[0]?.way !== 'gone', null, 30000));
    await win(a); await win(c); ok('and the result still gets through', await until(a, () => window.__party().allDone && window.__party().everyone.length === 2, null, 30000));
  },
};
for (const k of want ? [want] : Object.keys(jobs)) { console.log(k); await jobs[k]().catch((e) => ok(`${k} ran to the end`, false, e.message.split('\n').slice(0, 3).join(' '))); for (const c of b.contexts()) await c.close(); }
ok('no errors', !errs.length, errs.slice(0, 3).join(' | '));
await b.close();
process.exit(bad ? 1 : 0);
