/**
 * Water: how heroes swim and how the tide moves. Pure functions, so the feel
 * and the timing can be tested without Phaser.
 *
 * In the water you sink slowly. Every press of jump is a stroke upwards, as
 * many as you like, and holding jump lets you float. At the surface the same
 * button is a proper jump out. Nobody runs out of breath: the water is there
 * to be explored, and the danger in it is what lives there.
 */
import { PHYSICS, TILE } from '../config';

export const SWIM = {
  /** share of normal gravity while under water */
  gravity: 0.24,
  /** fastest you sink; holding jump sinks slower still */
  maxSink: 95,
  floatSink: 28,
  /** upward speed of one stroke */
  stroke: 205,
  strokeGapMs: 170,
  /** share of a hero's running speed */
  speed: 0.78,
  /** within this many pixels of the surface, jump leaps out of the water */
  leapDepth: 16,
} as const;

/** A tide: high, falling, low, rising (fractions of one cycle). */
export const TIDE_PERIOD = 15000;
const HIGH = 0.3;
const FALLEN = 0.45;
const LOW = 0.85;

/** How deep Captain Dredge floods his harbour, in pixels: over your head, but the top ledges stay dry. */
export const FLOOD_DEPTH = 112;

export interface WaterArea {
  x0: number;
  x1: number;
  /** the highest and lowest the surface gets, in pixels (the same when there's no tide) */
  high: number;
  low: number;
  bottom: number;
  /** where in its cycle the tide starts, 0-1 */
  phase: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 0 at high tide, 1 at low tide. */
export function tideAt(now: number, phase = 0): number {
  const t = (((now / TIDE_PERIOD + phase) % 1) + 1) % 1;
  if (t < HIGH) return 0;
  if (t < FALLEN) return smooth((t - HIGH) / (FALLEN - HIGH));
  if (t < LOW) return 1;
  return 1 - smooth((t - LOW) / (1 - LOW));
}

/** Where the surface is now, in pixels. */
export function surfaceY(w: WaterArea, now: number): number {
  return w.high === w.low ? w.high : w.high + (w.low - w.high) * tideAt(now, w.phase);
}

/** How deep a point is in this water: over 0 is under the surface, or null outside it. */
export function depthIn(w: WaterArea, x: number, y: number, now: number): number | null {
  if (x < w.x0 || x >= w.x1 || y > w.bottom) return null;
  return y - surfaceY(w, now);
}

export interface SwimInput {
  pressed: boolean;
  held: boolean;
  /** ms since the last stroke */
  sinceStroke: number;
  /** depth of the hero's chest below the surface, in pixels */
  depth: number;
}

export interface SwimStep {
  vy: number;
  stroke: boolean;
  leap: boolean;
}

/** One frame of swimming: gravity is off, so this decides all of the vertical speed. */
export function stepSwim(vy: number, input: SwimInput, dt: number): SwimStep {
  if (input.pressed && input.depth <= SWIM.leapDepth) {
    return { vy: -PHYSICS.jumpVelocity, stroke: false, leap: true };
  }
  if (input.pressed && input.sinceStroke >= SWIM.strokeGapMs) {
    return { vy: -SWIM.stroke, stroke: true, leap: false };
  }
  const sink = input.held ? SWIM.floatSink : SWIM.maxSink;
  let next = vy + PHYSICS.gravity * SWIM.gravity * dt;
  // the water soaks up a fast dive quickly, rather than stopping it dead
  if (next > sink) next = Math.max(sink, next - 1400 * dt);
  return { vy: next, stroke: false, leap: false };
}

/** How many tiles one stroke lifts you. */
export function strokeTiles(): number {
  return (SWIM.stroke * SWIM.stroke) / (2 * PHYSICS.gravity * SWIM.gravity) / TILE;
}
