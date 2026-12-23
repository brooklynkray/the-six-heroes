// Friends in separate browsers, playing together for real.
//   npx vite --port 5190 &   node tools/party.mjs [race|team|boss|awkward|three|relay|touch|trouble]   SHOTS=<folder> for pictures, BASE=<url> to test another copy
import { chromium } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://localhost:5190/', SHOTS = process.env.SHOTS, want = process.argv[2];
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? '  pass' : '  FAIL', n, x); return c; };
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', env: { ...process.env, VK_DRIVER_FILES: '/usr/share/vulkan/icd.d/intel_icd.json' }, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const person = async (name, hero, url = BASE, opts = {}) => {
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, ...opts });
  await c.addInitScript(([name, hero]) => { if (!localStorage.getItem('five-heroes-settings-v1')) localStorage.setItem('five-heroes-settings-v1', JSON.stringify({ friendName: name, lastHero: hero, unlocked: 5, touch: 'auto' })); }, [name, hero]);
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
async function start(people, mode = 'race') {
  await people[0].evaluate((m) => window.__party().pickMode(m), mode);
  for (const p of people.slice(1)) { await p.waitForTimeout(200); await key(p, 'Enter'); }
  await until(people[0], () => window.__party().friends.every((f) => f.ready));
  await people[0].waitForTimeout(300);
  await key(people[0], 'Enter');
  for (const p of people) await scene(p, 'game');
}
const going = (p) => until(p, () => { const m = window.__game.scene.getScene('game').mates; return m && !m.holding; });
const win = (p) => g(p, '(s) => { const e = s.level.entities.find((e) => e.type === "exit"); s.finish(true); return e.x; }');
/** put a hero down somewhere */
const put = (p, x, y) => g(p, '(s, pa, a) => { s.player.body.reset(a[0], a[1]); s.player.setPosition(a[0], a[1]); }', [x, y]);
const foe = (p, id) => g(p, '(s, pa, id) => { const e = s.foeList().find((e) => e.entityId === id); return e && { x: e.x, y: e.y, hp: e.hp, dead: e.dead, mine: s.mates.coop.mine(e) }; }', id);
const safe = (p, on = true) => g(p, '(s, pa, on) => { const P = s.player; if (on) P.hurt = () => false; else delete P.hurt; P.invulnUntil = 0; }', on);
const jobs = {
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
    for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').boss.awake);
    const h = await Promise.all([a, c].map((p) => g(p, '(s) => [s.boss.cfg.hp, s.theme.boss.hp]'))); ok('he is tougher for two', h[0][0] > h[0][1] && h[0][0] === h[1][0], JSON.stringify(h));
    const poses = [new Set(), new Set()]; let worst = 0;
    for (let i = 0; i < 24; i++) { const r = await Promise.all([a, c].map((p) => g(p, '(s) => [s.boss.mode, s.boss.x, s.hazards.getLength()]'))); r.forEach((x, j) => poses[j].add(x[0])); if (r[0][0] === 'walk' && r[1][0] === 'walk') worst = Math.max(worst, Math.abs(r[0][1] - r[1][1])); if (i === 12) { await shot(a, 'boss-a'); await shot(c, 'boss-c'); } await a.waitForTimeout(400); }
    ok('we see the same fight', poses[0].size > 2 && [...poses[0]].filter((m) => poses[1].has(m)).length >= 3 && worst < 40, `${[...poses[0]].join('/')} | ${[...poses[1]].join('/')} | ${worst.toFixed(0)} px`);
    const bash = async (p, to) => { for (let i = 0; i < 90; i++) { if (await g(p, `(s, pa, to) => { if (s.boss.dead || s.boss.hp <= to) return true; s.strike(s.boss, 2, 1, 0, 't' + Math.random()); return false; }`, to)) return true; await p.waitForTimeout(110); } return false; };
    await bash(c, h[0][0] / 3); ok('the floor goes for both', await until(a, () => window.__game.scene.getScene('game').floorGone, null, 12000) && await until(c, () => window.__game.scene.getScene('game').floorGone, null, 12000));
    await a.waitForTimeout(2200); await shot(a, 'cavern-a'); await shot(c, 'cavern-c');
    ok('and we land in the same place', (await g(a, '(s) => s.arena.floor')) === (await g(c, '(s) => s.arena.floor')) && (await g(c, '(s) => s.player.y <= s.arena.floor + 1')));
    await Promise.all([bash(c, 0), bash(a, 0)]); ok('beaten together', await until(a, () => window.__game.scene.getScene('game').boss.dead, null, 8000) && await until(c, () => window.__game.scene.getScene('game').boss.dead, null, 8000));
    for (const p of [a, c]) await until(p, () => window.__game.scene.getScene('game').exit?.body.enable); await a.waitForTimeout(1200);
    const door = (p) => g(p, '(s) => { s.player.body.reset(s.exit.x, s.arena.floor); }'); await door(a); await a.waitForTimeout(700); await shot(a, 'door');
    ok('the door waits for both', (await g(a, '(s) => !s.levelDone && /WAITING/.test(s.mates.notice)')) && (await g(c, '(s) => /DOOR/.test(s.mates.notice)'))); await door(c);
    ok('we finish together', await scene(a, 'party-result') && await scene(c, 'party-result')); await until(a, () => window.__party().allDone); await a.waitForTimeout(700); await shot(a, 'team-result');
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
    await safe(c); await g(a, '(s) => { s.player.body.reset(s.bossTriggerX + 30, s.level.layout.floor * 16); }'); await until(c, () => window.__game.scene.getScene('game').boss?.awake);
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
    await tap(c, 548, 320); ok('ready by finger', await until(a, () => window.__party().friends[0].ready)); await key(a, 'Enter'); await scene(c, 'game'); ok('sets off', await going(c)); await c.waitForTimeout(500);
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
