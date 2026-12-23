import { describe, it, expect } from 'vitest';
import { stepHorizontal, newJumpState, stepJump, jumpHeight, jumpDistance, newWallState, stepWall } from '../src/characters/movement';
import { PHYSICS, TILE } from '../src/config';

describe('horizontal movement', () => {
  it('accelerates towards top speed and never overshoots', () => {
    let vx = 0;
    for (let i = 0; i < 120; i++) vx = stepHorizontal(vx, 1, 150, 'ground', 1 / 60);
    expect(vx).toBe(150);
  });
  it('stops on the ground quickly but slides on ice', () => {
    let g = 150;
    let ice = 150;
    for (let i = 0; i < 10; i++) {
      g = stepHorizontal(g, 0, 150, 'ground', 1 / 60);
      ice = stepHorizontal(ice, 0, 150, 'ice', 1 / 60);
    }
    expect(g).toBe(0);
    expect(ice).toBeGreaterThan(50);
  });
  it('turns around faster than it starts', () => {
    const fromStill = stepHorizontal(0, -1, 150, 'ground', 1 / 60);
    const turning = stepHorizontal(150, -1, 150, 'ground', 1 / 60) - 150;
    expect(Math.abs(turning)).toBeGreaterThanOrEqual(Math.abs(fromStill));
  });
});

describe('jumping', () => {
  it('jumps immediately when grounded', () => {
    const s = newJumpState();
    expect(stepJump(s, { pressed: true, held: true }, true, 0, 16).jump).toBe(true);
  });
  it('allows a jump shortly after leaving a ledge (coyote time)', () => {
    const s = newJumpState();
    stepJump(s, { pressed: false, held: false }, true, 0, 16);
    const late = stepJump(s, { pressed: true, held: true }, false, 10, PHYSICS.coyoteMs - 20);
    expect(late.jump).toBe(true);
  });
  it('refuses a ground jump long after leaving a ledge (once the air jump is used)', () => {
    const s = newJumpState();
    stepJump(s, { pressed: false, held: false }, true, 0, 16);
    s.airJumps = 0;
    stepJump(s, { pressed: false, held: false }, false, 10, PHYSICS.coyoteMs + 50);
    expect(stepJump(s, { pressed: true, held: true }, false, 20, 16).jump).toBe(false);
  });
  it('remembers an early press until landing (jump buffer, air jump used)', () => {
    const s = newJumpState();
    s.airJumps = 0;
    stepJump(s, { pressed: true, held: true }, false, 100, 16);
    expect(stepJump(s, { pressed: false, held: true }, true, 0, 40).jump).toBe(true);
  });
  it('cuts the jump when the button is released while rising', () => {
    const s = newJumpState();
    stepJump(s, { pressed: true, held: true }, true, 0, 16);
    expect(stepJump(s, { pressed: false, held: false }, false, -200, 16).cut).toBe(true);
  });
  it('a full jump clears about four tiles and reaches across four', () => {
    expect(jumpHeight() / TILE).toBeGreaterThan(4);
    expect(jumpDistance(126) / TILE).toBeGreaterThan(5);
  });
  it('allows one double jump in mid-air', () => {
    const s = newJumpState();
    stepJump(s, { pressed: true, held: true }, true, 0, 16); // ground jump
    stepJump(s, { pressed: false, held: true }, false, -300, 200); // rising, coyote gone
    const second = stepJump(s, { pressed: true, held: true }, false, -50, 16);
    expect(second.jump).toBe(true);
    expect(second.double).toBe(true);
    stepJump(s, { pressed: false, held: false }, false, 100, 16);
    expect(stepJump(s, { pressed: true, held: true }, false, 120, 16).jump).toBe(false); // no triple jump
  });
  it('gives the double jump back on landing', () => {
    const s = newJumpState();
    stepJump(s, { pressed: true, held: true }, true, 0, 16);
    stepJump(s, { pressed: false, held: false }, false, -100, 200);
    stepJump(s, { pressed: true, held: true }, false, 50, 16); // use it
    stepJump(s, { pressed: false, held: false }, true, 0, 16); // land
    stepJump(s, { pressed: true, held: true }, true, 0, 16); // jump again
    stepJump(s, { pressed: false, held: true }, false, -300, 200);
    expect(stepJump(s, { pressed: true, held: true }, false, -40, 16).double).toBe(true);
  });
  it('a normal ground jump is not a double jump', () => {
    const s = newJumpState();
    const r = stepJump(s, { pressed: true, held: true }, true, 0, 16);
    expect(r.jump).toBe(true);
    expect(r.double).toBe(false);
  });
  it('walking off a ledge still leaves the air jump', () => {
    const s = newJumpState();
    stepJump(s, { pressed: false, held: false }, true, 0, 16);
    stepJump(s, { pressed: false, held: false }, false, 50, 300); // fell off, coyote expired
    expect(stepJump(s, { pressed: true, held: true }, false, 80, 16).double).toBe(true);
  });
});

describe('walls', () => {
  const air = (s: ReturnType<typeof newWallState>, touching: -1 | 0 | 1, pressed = false, vy = 60) => stepWall(s, { pressed, touching }, false, vy, 16);
  it('slides only while falling and pushing into a wall', () => {
    const s = newWallState();
    expect(air(s, 1).slide).toBe(true);
    expect(air(s, 0).slide).toBe(false);
    expect(air(newWallState(), 1, false, -100).slide).toBe(false);
  });
  it('jumps off a wall, even a moment after letting go', () => {
    const s = newWallState();
    air(s, 1);
    expect(air(s, 0, true).jumpFrom).toBe(1);
  });
  it('can zigzag between two walls but never climb one', () => {
    const s = newWallState();
    air(s, 1);
    expect(air(s, 1, true).jumpFrom).toBe(1);
    air(s, 1);
    expect(air(s, 1, true).jumpFrom).toBe(0);
    air(s, -1);
    expect(air(s, -1, true).jumpFrom).toBe(-1);
    air(s, 1);
    expect(air(s, 1, true).jumpFrom).toBe(1);
  });
  it('saves an early press for the next wall when leaping between two', () => {
    const s = newWallState();
    const leap = (touching: -1 | 0 | 1, pressed = false) => stepWall(s, { pressed, touching, leaping: true }, false, -150, 16);
    expect(leap(0, true).jumpFrom).toBe(0);
    leap(0);
    // still rising as he arrives, and off he goes again
    expect(leap(1).jumpFrom).toBe(1);
    // the press is spent
    expect(leap(-1).jumpFrom).toBe(0);
    expect(leap(-1, true).jumpFrom).toBe(-1);
  });
  it('forgets the last wall on landing', () => {
    const s = newWallState();
    air(s, 1);
    air(s, 1, true);
    stepWall(s, { pressed: false, touching: 0 }, true, 0, 16);
    air(s, 1);
    expect(air(s, 1, true).jumpFrom).toBe(1);
  });
});
