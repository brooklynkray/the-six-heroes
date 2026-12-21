import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { reachable, isReachable, canStand } from '../src/levels/reach';
import { SOLID } from '../src/levels/types';

const SECTIONS: Record<string, string[]> = {
  'frozen-kingdom': ['The Castle Entrance', 'The Frozen Courtyard', 'The Snake Dungeon', 'The Underground Chambers', "Grimfrost's Throne"],
  'star-citadel': ['The Moon Gate', 'The Crystal Ramparts', 'The Gravity Vaults', 'The Starlight Engine', "Vorlax's Throne"],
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
    const grounded = ['start', 'checkpoint', 'chest', 'snake', 'frostSnake', 'skeleton', 'exit', 'gate', 'boss'];
    for (const e of level.entities.filter((e) => grounded.includes(e.type))) {
      expect(canStand(level, e.x, e.y) || e.type === 'gate', `${e.type} at ${e.x},${e.y}`).toBe(true);
    }
  });

  it('lets a hero reach every checkpoint, the key, the boss and the exit', () => {
    for (const e of level.entities.filter((e) => ['checkpoint', 'boss', 'exit', 'bossTrigger'].includes(e.type))) {
      expect(isReachable(spots, e.x, e.y), `${e.type} at ${e.x},${e.y}`).toBe(true);
    }
    const k = level.entities.find((e) => e.type === 'key')!;
    expect(isReachable(spots, k.x, k.y), 'key').toBe(true);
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

  it('places the key before the locked gate', () => {
    const k = level.entities.find((e) => e.type === 'key')!;
    const gate = level.entities.find((e) => e.type === 'gate' && e.text !== 'boss')!;
    expect(k.x).toBeLessThan(gate.x);
  });

  it('names five sections in order', () => {
    expect(level.sections.map((s) => s.name)).toEqual(SECTIONS[level.id]);
  });

  it('has a boss gate that marks the start of the arena, before the boss', () => {
    const gate = level.entities.find((e) => e.type === 'gate' && e.text === 'boss')!;
    const boss = level.entities.find((e) => e.type === 'boss')!;
    expect(gate.x).toBeLessThan(boss.x);
    expect(level.width - 2 - (gate.x + 1)).toBeGreaterThanOrEqual(36);
  });
});
