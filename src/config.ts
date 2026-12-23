/**
 * Global constants. One place for numbers that shape the feel of the game.
 *
 * Rendering: the game draws into a fixed 640x360 canvas (16:9) and Phaser's
 * FIT scaler stretches it to the window with nearest-neighbour filtering, so
 * every sprite stays crisp and every pixel is the same size on screen.
 */
export const VIEW_W = 640;
export const VIEW_H = 360;
export const TILE = 16;

/** Arcade physics. Units are pixels and seconds. */
export const PHYSICS = {
  gravity: 1000,
  /** Upward speed at the start of a full jump (about 4.5 tiles high). */
  jumpVelocity: 380,
  /** the second jump in the air is a little lower than a normal jump */
  doubleJumpVelocity: 340,
  /** extra jumps allowed in the air (1 = double jump) */
  airJumps: 1,
  /** Releasing jump early multiplies upward speed by this (variable height). */
  jumpCutMultiplier: 0.45,
  maxFallSpeed: 480,
  /** Grace period after leaving a ledge during which a jump still works. */
  coyoteMs: 90,
  /** A jump pressed this long before landing still fires on landing. */
  jumpBufferMs: 110,
  /** Ground acceleration and friction, as a fraction of top speed per second. */
  groundAccel: 9,
  groundDecel: 12,
  airAccel: 6,
  airDecel: 2.5,
  /** Friction on ice is much lower, so heroes slide. */
  iceAccel: 2.2,
  iceDecel: 0.9,
  /** Invulnerability after taking damage. */
  invulnMs: 1100,
  stompBounce: 250,
  /** Sliding down a wall you push against: top falling speed on stone and on ice. */
  wallSlide: 85,
  wallSlideIce: 170,
  /** Jumping off a wall: up, and away from it. You keep a double jump you haven't used. */
  wallJumpVelocity: 370,
  wallJumpPush: 185,
  /** Steering is ignored for this long after a wall jump, so it always clears the wall. */
  wallJumpLockMs: 130,
  /** Between two close walls you leap across on your own and hang on: top falling speed while you do. */
  wallCling: 45,
  /** ...a jump pressed this long before you get there still counts... */
  wallBufferMs: 240,
  /** ...and you only let go if you steer away for this long. */
  wallLetGoMs: 350,
} as const;

export const START_LIVES = 3;

export const DEPTH = {
  sky: -100,
  far: -90,
  mid: -80,
  near: -70,
  decorBack: -10,
  tiles: 0,
  pickups: 5,
  enemies: 10,
  player: 20,
  projectiles: 25,
  fx: 30,
  decorFront: 40,
  weather: 50,
  hud: 100,
} as const;

/** Colours used by UI and effects (pixel-art palette, kept small on purpose). */
export const COLORS = {
  ink: 0x14101e,
  night: 0x1b1d3a,
  gold: 0xf4c542,
  goldDark: 0xb07d1e,
  parchment: 0xf1e3c2,
  red: 0xd8434e,
  ice: 0x9fe3ff,
  white: 0xffffff,
} as const;
