import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { reachable, isReachable, canStand } from '../src/levels/reach';
import { SOLID } from '../src/levels/types';

const SECTIONS: Record<string, string[]> = {
  'frozen-kingdom': ['The Frozen Village', 'The Frozen Lake', 'Avalanche Ridge', 'The Ice Caves', 'The Great Hall', "Grimfrost's Throne"],
  'star-citadel': ['The Launch Bay', 'The Moon Spire', 'The Sky Bridges', 'The Gravity Vaults', 'The Starlight Engine', "Vorlax's Throne"],
  'mount-fuji': ['The Sakura Village', 'The Bamboo Steps', 'The Windy Ridge', 'The Lava Caves', 'The Cloud Path', "Kagemaru's Crater"],
  'sunken-isle': ['The Spice Beach', 'The Broken Galleon', 'The Tide Flats', 'The Drowned Caves', 'The Storm Reef', "Dredge's Harbour"],
  'hollow-castle': ['The Dead Road', 'The Wing of Winter', 'The Wing of Stars', 'The Wing of Spring', 'The Wing of the Sea', 'The Long Dark', 'The River of Lanterns', 'The Hollow Throne'],
};

describe.each(LEVELS.map((d) => [d.name, d] as const))('%s', (_name, def) => {
  const level = def.build();
  const start = level.entities.find((e) => e.type === 'start')!;
  const spots = reachable(level, start.x, start.y);

  it('has a consistent grid', () => {
    expect(level.grid).toHaveLength(level.height);
    for (const row of level.grid) expect(row).toHaveLength(level.width);
  });

  it('has exactly one start, boss and exit', () => {
    for (const t of ['start', 'boss', 'exit'] as const) {
      expect(level.entities.filter((e) => e.type === t)).toHaveLength(1);
    }
  });

  it('keeps every entity inside the map and out of solid rock', () => {
    for (const e of level.entities) {
      expect(e.x, `${e.type} x`).toBeGreaterThanOrEqual(0);
      expect(e.x, `${e.type} x`).toBeLessThan(level.width);
      expect(e.y, `${e.type} y`).toBeGreaterThanOrEqual(0);
      expect(e.y, `${e.type} y`).toBeLessThan(level.height);
      expect(SOLID.has(level.grid[e.y][e.x]), `${e.type} at ${e.x},${e.y} is inside rock`).toBe(false);
    }
  });

  it('puts walkers, chests and checkpoints on solid footing', () => {
    const grounded = ['start', 'checkpoint', 'chest', 'snake', 'frostSnake', 'skeleton', 'ghost', 'ninja', 'drum', 'brazier', 'exit', 'gate', 'boss'];
    for (const e of level.entities.filter((e) => grounded.includes(e.type))) {
      expect(canStand(level, e.x, e.y) || e.type === 'gate', `${e.type} at ${e.x},${e.y}`).toBe(true);
    }
  });

  // the gate opens with the key, or (level 2) with every Star Core
  const unlocks = level.entities.filter((e) => e.type === 'key' || e.type === 'core');

  it('lets a hero reach every checkpoint, the key or cores, the boss and the exit', () => {
    for (const e of level.entities.filter((e) => ['checkpoint', 'boss', 'exit', 'bossTrigger', 'key', 'core'].includes(e.type))) {
      expect(isReachable(spots, e.x, e.y), `${e.type} at ${e.x},${e.y}`).toBe(true);
    }
    expect(unlocks.length).toBeGreaterThan(0);
  });

  it('lets a hero get back to the main path after every key or core (no dead ends)', () => {
    const gate = level.entities.find((e) => e.type === 'gate' && e.text !== 'boss')!;
    for (const u of unlocks) {
      const after = reachable(level, u.x, u.y);
      expect(isReachable(after, gate.x - 1, gate.y), `${u.type} at ${u.x},${u.y}`).toBe(true);
    }
  });

  it('puts machinery where it works: lifts and platforms in open air, lifts with a floor', () => {
    for (const e of level.entities.filter((e) => e.type === 'lift')) {
      expect(canStand(level, e.x, e.y), `lift foot at ${e.x},${e.y}`).toBe(true);
      for (let y = e.to!; y <= e.y; y++) expect(SOLID.has(level.grid[y][e.x]), `lift at ${e.x},${y}`).toBe(false);
    }
    for (const e of level.entities.filter((e) => e.type === 'mover')) {
      for (let i = 0; i < e.w!; i++) {
        expect(level.grid[e.y][e.x + i], `mover start ${e.x + i},${e.y}`).toBe('.');
        expect(level.grid[e.y + e.dy!][e.x + i + e.dx!], `mover end ${e.x + i + e.dx!},${e.y + e.dy!}`).toBe('.');
      }
    }
  });

  it('makes every coin collectable (standing or by jumping up to it)', () => {
    for (const c of level.entities.filter((e) => e.type === 'coin' || e.type === 'gem')) {
      let ok = false;
      // secret treasure may need a double jump: about 7 tiles high, so a
      // ledge 6 up plus the hero's own height
      const reachUp = c.secret ? 8 : 4;
      for (let dy = 0; dy <= reachUp && !ok; dy++) for (let dx = -4; dx <= 4 && !ok; dx++) if (isReachable(spots, c.x + dx, c.y + dy)) ok = true;
      expect(ok, `coin at ${c.x},${c.y}`).toBe(true);
    }
  });

  it('places the key or cores before the locked gate', () => {
    const gate = level.entities.find((e) => e.type === 'gate' && e.text !== 'boss')!;
    for (const u of unlocks) expect(u.x).toBeLessThan(gate.x);
  });

  it('has no way round a locked gate, however well you climb', () => {
    const gate = level.entities.find((e) => e.type === 'gate' && e.text !== 'boss')!;
    const exit = level.entities.find((e) => e.type === 'exit')!;
    // flood through every open cell, as if heroes could fly: only the gate and the wall above it may stop them
    const shut = new Set<number>();
    for (let y = gate.y; y >= 0 && !SOLID.has(level.grid[y][gate.x]); y--) shut.add(y);
    const seen = new Set<number>([start.y * level.width + start.x]);
    const queue = [...seen];
    for (const at of queue) {
      const x = at % level.width;
      const y = (at - x) / level.width;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) continue;
        const k = ny * level.width + nx;
        if (seen.has(k) || SOLID.has(level.grid[ny][nx]) || (nx === gate.x && shut.has(ny))) continue;
        seen.add(k);
        queue.push(k);
      }
    }
    expect(seen.has(exit.y * level.width + exit.x)).toBe(false);
  });

  it('names its sections in order', () => {
    expect(level.sections.map((s) => s.name)).toEqual(SECTIONS[level.id]);
  });

  it('has a boss gate that marks the start of the arena, before the boss', () => {
    const gate = level.entities.find((e) => e.type === 'gate' && e.text === 'boss')!;
    const boss = level.entities.find((e) => e.type === 'boss')!;
    expect(gate.x).toBeLessThan(boss.x);
    expect(level.width - 2 - (gate.x + 1)).toBeGreaterThanOrEqual(36);
  });
});
