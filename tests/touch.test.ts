import { describe, it, expect } from 'vitest';
import { actionAt, TOUCH_PAUSE } from '../src/ui/touchZones';
import { hint, hintNames } from '../src/ui/hints';
import { buildFrozenKingdom } from '../src/levels/frozenKingdom';
import { VIEW_W, VIEW_H } from '../src/config';

describe('touch zones', () => {
  it('splits the move pad into left and right', () => {
    expect(actionAt(40, VIEW_H - 50)).toBe('left');
    expect(actionAt(150, VIEW_H - 50)).toBe('right');
  });
  it('counts touches in the black bars beside the game', () => {
    expect(actionAt(-60, VIEW_H - 50)).toBe('left');
    expect(actionAt(VIEW_W + 60, VIEW_H - 60)).toBe('jump');
  });
  it('gives every point on the right to an action button, with no dead gaps', () => {
    for (let x = 410; x < VIEW_W; x += 7) {
      for (let y = 120; y < VIEW_H; y += 7) {
        expect(['jump', 'attack', 'special', 'tag']).toContain(actionAt(x, y));
        expect(['jump', 'attack', 'special', 'tag', 'team']).toContain(actionAt(x, y, true));
      }
    }
  });
  it('maps the corners to the right buttons', () => {
    expect(actionAt(VIEW_W - 10, VIEW_H - 10)).toBe('jump');
    expect(actionAt(VIEW_W - 150, VIEW_H - 40)).toBe('attack');
    expect(actionAt(VIEW_W - 122, VIEW_H - 140)).toBe('special');
  });
  it('has a swap button, and a TEAM button only while it is charged', () => {
    expect(actionAt(VIEW_W - 208, VIEW_H - 100)).toBe('tag');
    expect(actionAt(VIEW_W - 40, VIEW_H - 156)).not.toBe('team');
    expect(actionAt(VIEW_W - 40, VIEW_H - 156, true)).toBe('team');
  });
  it('ignores the middle of the screen and the HUD', () => {
    expect(actionAt(VIEW_W / 2, VIEW_H - 40)).toBeNull();
    expect(actionAt(VIEW_W - 100, 20)).toBeNull();
  });
  it('has a pause button', () => {
    expect(actionAt(TOUCH_PAUSE.x, TOUCH_PAUSE.y)).toBe('pause');
  });
});

describe('controller hints', () => {
  it('never mentions keyboard keys to touch players', () => {
    for (const n of hintNames()) {
      const t = hint(`@${n}`, 'touch');
      expect(t).not.toMatch(/\b(SPACE|ESC|[JKD]|KEYS?)\b/);
    }
  });
  it('covers every hint used by a sign in the level', () => {
    const used = buildFrozenKingdom().entities.filter((e) => e.type === 'sign' && e.text?.startsWith('@'));
    expect(used.length).toBeGreaterThan(0);
    for (const e of used) for (const m of ['keys', 'touch', 'pad'] as const) expect(hint(e.text!, m)).not.toMatch(/^@/);
  });
});
