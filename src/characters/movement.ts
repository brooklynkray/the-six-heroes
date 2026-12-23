/**
 * Platforming feel, as pure functions so it can be unit tested.
 *
 * Phaser's arcade physics moves the body and resolves collisions; these
 * functions decide what velocity to ask for: acceleration curves, ice,
 * coyote time, jump buffering and variable jump height.
 */
import { PHYSICS } from '../config';

export type Surface = 'ground' | 'ice' | 'air';

/** Move vx towards dir * top speed with surface-dependent acceleration. */
export function stepHorizontal(vx: number, dir: -1 | 0 | 1, top: number, surface: Surface, dt: number): number {
  const accel = surface === 'ice' ? PHYSICS.iceAccel : surface === 'air' ? PHYSICS.airAccel : PHYSICS.groundAccel;
  const decel = surface === 'ice' ? PHYSICS.iceDecel : surface === 'air' ? PHYSICS.airDecel : PHYSICS.groundDecel;
  const target = dir * top;
  // turning around counts as braking, which feels snappier
  const braking = dir === 0 || Math.sign(target) !== Math.sign(vx);
  const rate = (braking && vx !== 0 ? Math.max(accel, decel) : accel) * top * dt;
  if (vx < target) return Math.min(target, vx + rate);
  if (vx > target) return Math.max(target, vx - rate);
  return vx;
}

export interface JumpState {
  /** ms left in which a jump still counts after walking off a ledge */
  coyote: number;
  /** ms left in which an early jump press is remembered */
  buffer: number;
  /** true while rising from a jump the player started */
  rising: boolean;
  /** jumps left in the air (double jump); refilled on landing */
  airJumps: number;
}

export function newJumpState(): JumpState {
  return { coyote: 0, buffer: 0, rising: false, airJumps: PHYSICS.airJumps };
}

export interface JumpResult {
  /** start a jump this frame */
  jump: boolean;
  /** cut the jump short this frame (button released while rising) */
  cut: boolean;
  /** the jump started this frame is a double jump in mid-air */
  double: boolean;
}

export function stepJump(
  s: JumpState,
  input: { pressed: boolean; held: boolean },
  onGround: boolean,
  vy: number,
  dtMs: number,
): JumpResult {
  s.coyote = onGround ? PHYSICS.coyoteMs : Math.max(0, s.coyote - dtMs);
  s.buffer = input.pressed ? PHYSICS.jumpBufferMs : Math.max(0, s.buffer - dtMs);
  if (onGround && vy >= 0) {
    s.rising = false;
    s.airJumps = PHYSICS.airJumps;
  }
  let jump = false;
  let cut = false;
  let double = false;
  if (s.buffer > 0 && s.coyote > 0) {
    jump = true;
    s.buffer = 0;
    s.coyote = 0;
    s.rising = true;
  } else if (input.pressed && !onGround && s.coyote <= 0 && s.airJumps > 0) {
    // double jump: a fresh press in mid-air
    jump = true;
    double = true;
    s.airJumps--;
    s.buffer = 0;
    s.rising = true;
  } else if (s.rising && !input.held && vy < 0) {
    cut = true;
    s.rising = false;
  }
  if (vy >= 0 && !onGround && !jump) s.rising = false;
  return { jump, cut, double };
}

/** Peak height in pixels of a full jump. */
export function jumpHeight(v = PHYSICS.jumpVelocity, g = PHYSICS.gravity): number {
  return (v * v) / (2 * g);
}

/** Horizontal distance covered by a full jump landing at the same height. */
export function jumpDistance(speed: number, v = PHYSICS.jumpVelocity, g = PHYSICS.gravity): number {
  return speed * ((2 * v) / g);
}

export interface WallState {
  /** ms left in which a jump still counts after letting go of the wall */
  grace: number;
  /** the wall being slid down: -1 left, 1 right, 0 none */
  side: -1 | 0 | 1;
  /** the wall last jumped from: it can't be used again until you land or reach another, so no climbing one wall forever */
  used: -1 | 0 | 1;
  /** ms left in which a jump pressed on the way across will fire on arrival */
  buffer: number;
}

export function newWallState(): WallState {
  return { grace: 0, side: 0, used: 0, buffer: 0 };
}

/**
 * Wall sliding and wall jumping. `touching` is the wall the hero is pushing
 * into (0 for none). `leaping` is for close walls, where the hero crosses on
 * their own and hangs on: a jump then counts even on the way up, or pressed a
 * little early, so tapping jump is all it takes. Returns whether to slide, and which wall to jump off.
 */
export function stepWall(
  s: WallState,
  input: { pressed: boolean; touching: -1 | 0 | 1; leaping?: boolean },
  onGround: boolean,
  vy: number,
  dtMs: number,
): { slide: boolean; jumpFrom: -1 | 0 | 1 } {
  if (onGround) {
    s.used = s.side = 0;
    s.grace = s.buffer = 0;
    return { slide: false, jumpFrom: 0 };
  }
  const slide = input.touching !== 0 && vy > 20;
  s.buffer = input.pressed && input.leaping ? PHYSICS.wallBufferMs : Math.max(0, s.buffer - dtMs);
  if (slide || (input.leaping && input.touching !== 0)) {
    s.side = input.touching;
    s.grace = PHYSICS.coyoteMs;
  } else s.grace = Math.max(0, s.grace - dtMs);
  if ((input.pressed || s.buffer > 0) && s.grace > 0 && s.side !== 0 && s.side !== s.used) {
    s.used = s.side;
    s.grace = s.buffer = 0;
    return { slide: false, jumpFrom: s.side };
  }
  return { slide, jumpFrom: 0 };
}
