/**
 * Hero sprites, drawn in code as 48x48 pixel art.
 *
 * Each hero is a small rig: a big expressive head, a torso, two arms and two
 * legs, each limb a shaded thick line. A Pose says where the feet, hands and
 * weapon go; the same rig then renders idle, run, jump, attack, hurt and
 * special frames, so every animation stays on-model.
 *
 * Designs come from private reference photos, kept out of this repo (hair, skin tone, build,
 * signature details) translated into an original medieval fantasy look.
 */
import { Pix, ramp, mix, type Color } from './pix';
import type { HeroId } from '../characters/definitions';

/** Each frame leaves room around the hero for big swings, trails and somersaults. */
export const HERO_W = 104;
export const HERO_H = 64;
/** Frames per row of a sheet, so it never gets too wide for a phone's graphics chip. */
export const HERO_COLS = 10;

/** Every hero animation, in the order the frames sit in the sheet. */
const ANIM_LIST = {
  idle: { count: 8, fps: 8, repeat: -1 },
  run: { count: 10, fps: 21, repeat: -1 },
  skid: { count: 1, fps: 1, repeat: 0 },
  jump: { count: 2, fps: 14, repeat: 0 },
  apex: { count: 1, fps: 1, repeat: 0 },
  fall: { count: 2, fps: 9, repeat: -1 },
  flip: { count: 8, fps: 26, repeat: 0 },
  land: { count: 3, fps: 24, repeat: 0 },
  wall: { count: 2, fps: 6, repeat: -1 },
  swim: { count: 8, fps: 12, repeat: -1 },
  tread: { count: 6, fps: 8, repeat: -1 },
  attack: { count: 8, fps: 35, repeat: 0 },
  attack2: { count: 8, fps: 35, repeat: 0 },
  hurt: { count: 2, fps: 8, repeat: 0 },
  special: { count: 8, fps: 22, repeat: 0 },
  cheer: { count: 6, fps: 10, repeat: -1 },
} as const;
export type HeroAnim = keyof typeof ANIM_LIST;

/** Frame layout of every hero sheet. */
export const HERO_ANIMS = (() => {
  let start = 0;
  const out = {} as Record<HeroAnim, { start: number; count: number; fps: number; repeat: number }>;
  for (const name of Object.keys(ANIM_LIST) as HeroAnim[]) {
    out[name] = { start, ...ANIM_LIST[name] };
    start += ANIM_LIST[name].count;
  }
  return out;
})();

type P = [number, number];

interface Pose {
  bob: number;
  lean: number;
  /** Foot offsets from the hip: [dx, lift]. */
  fFoot: P;
  bFoot: P;
  /** Hand offsets from the shoulder. */
  fHand: P;
  bHand: P;
  /** Weapon direction in radians. 0 points forward, -PI/2 points up. */
  wAng: number;
  face: 'normal' | 'blink' | 'hurt' | 'shout';
  /** 0..1 strength of a special glow effect. */
  glow: number;
  /** Extra per-hero hints. */
  shieldFront?: boolean;
  bowDraw?: number;
  spin?: number;
  /** Mimi's football: [x offset from the body centre, height off the ground] */
  ball?: P;
  sway: number;
  /** Turn the whole body by this much (radians): swimming and somersaults. */
  rot?: number;
  /** ... and lift it off the ground by this much, so an upside-down head clears the floor. */
  raise?: number;
  /** The weapon's trail: it swept here from this angle. */
  smear?: number;
}

const OUTLINE = 0x150f1e;
/** Darker line between overlapping body parts, like the chunky reference art. */
const INNER = 0x2a1d2c;
const GROUND = 63;
const CX = 51;
const SH_Y = 41;
const HIP_Y = 52;
const HEAD_Y = 31;

interface Design {
  skin: Color;
  hair: Color;
  eye: Color;
  torsoW: number;
  armW: number;
  legW: number;
  pants: Color;
  boots: Color | null;
  weapon: 'sword' | 'hammer' | 'bow' | 'staff' | 'chain' | 'ball';
}

const DESIGNS: Record<HeroId, Design> = {
  brooklyn: { skin: 0xe9b796, hair: 0xa8875c, eye: 0x3c7fd0, torsoW: 14, armW: 4, legW: 5, pants: 0x4b4651, boots: 0x6a432a, weapon: 'sword' },
  floyd: { skin: 0xa86c48, hair: 0x1d1715, eye: 0x3a2416, torsoW: 27, armW: 8, legW: 8, pants: 0x2a2f45, boots: 0x4a2f22, weapon: 'hammer' },
  alisha: { skin: 0xb0714f, hair: 0x231816, eye: 0x2e1a12, torsoW: 12, armW: 3, legW: 4, pants: 0x5a2d4c, boots: 0x7a4a2c, weapon: 'bow' },
  sofia: { skin: 0xe6b28c, hair: 0x1c1416, eye: 0x2a1812, torsoW: 12, armW: 3, legW: 4, pants: 0xb51f37, boots: 0xe0b04a, weapon: 'staff' },
  michael: { skin: 0x262b47, hair: 0x101016, eye: 0x1a1a1a, torsoW: 23, armW: 6, legW: 7, pants: 0x121218, boots: null, weapon: 'chain' },
  // the legs are her red football socks; white shorts are drawn with the torso
  mimi: { skin: 0xf2c6a6, hair: 0xe2c072, eye: 0x5a88bc, torsoW: 11, armW: 3, legW: 4, pants: 0xd4202c, boots: 0xf2f2f4, weapon: 'ball' },
};

/** Sleeve colours over the upper arm. */
const SLEEVES: Partial<Record<HeroId, Color>> = { alisha: 0xee86b0, mimi: 0xd4202c };

/** Who gets the softer face, big lashed eyes and no stubble shading. */
const GIRLS: ReadonlySet<HeroId> = new Set(['alisha', 'sofia', 'mimi']);

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

function base(): Pose {
  return {
    bob: 0, lean: 0, fFoot: [3, 0], bFoot: [-3, 0], fHand: [3, 9], bHand: [-2, 9],
    wAng: -0.9, face: 'normal', glow: 0, sway: 0,
  };
}

const mid = (a: number, b: number, t: number) => a + (b - a) * t;
const midP = (a: P, b: P, t: number): P => [Math.round(mid(a[0], b[0], t)), Math.round(mid(a[1], b[1], t))];

/** The pose part of the way from one to another: this is where the smoothness comes from. */
function between(a: Pose, b: Pose, t: number): Pose {
  const near = t < 0.5 ? a : b;
  return {
    ...near,
    bob: Math.round(mid(a.bob, b.bob, t)),
    lean: Math.round(mid(a.lean, b.lean, t)),
    fFoot: midP(a.fFoot, b.fFoot, t),
    bFoot: midP(a.bFoot, b.bFoot, t),
    fHand: midP(a.fHand, b.fHand, t),
    bHand: midP(a.bHand, b.bHand, t),
    wAng: mid(a.wAng, b.wAng, t),
    glow: mid(a.glow, b.glow, t),
    sway: Math.round(mid(a.sway, b.sway, t)),
    bowDraw: a.bowDraw === undefined || b.bowDraw === undefined ? near.bowDraw : mid(a.bowDraw, b.bowDraw, t),
    ball: a.ball && b.ball ? midP(a.ball, b.ball, t) : near.ball,
  };
}

/** Pick poses along a list of key poses: 1.5 is halfway between the second and the third. */
function along(keys: Pose[], at: number[]): Pose[] {
  return at.map((t) => {
    const i = Math.min(keys.length - 1, Math.floor(t));
    return between(keys[i], keys[Math.min(keys.length - 1, i + 1)], t - i);
  });
}

function idlePoses(): Pose[] {
  return Array.from({ length: 8 }, (_, i) => {
    const p = base();
    const breath = (1 - Math.cos((i / 8) * Math.PI * 2)) / 2;
    p.bob = Math.round(breath);
    // the hands follow the chest a moment later
    const late = (1 - Math.cos(((i - 1.5) / 8) * Math.PI * 2)) / 2;
    p.fHand = [3, 9 + Math.round(late)];
    p.bHand = [-2, 9 + Math.round(breath)];
    p.wAng = -0.9 + late * 0.07;
    p.face = i === 7 ? 'blink' : 'normal';
    p.sway = Math.round(late);
    return p;
  });
}

function runPoses(): Pose[] {
  return Array.from({ length: 10 }, (_, i) => {
    const t = (i / 10) * Math.PI * 2;
    const s = Math.sin(t);
    const c = Math.cos(t);
    const p = base();
    p.lean = 2;
    // low when the feet are far apart, high as they pass
    p.bob = -Math.round(Math.abs(c) * 2);
    p.fFoot = [Math.round(s * 8), Math.round(Math.max(0, c) * 5)];
    p.bFoot = [Math.round(-s * 8), Math.round(Math.max(0, -c) * 5)];
    p.fHand = [Math.round(-s * 6) + 3, 7 - Math.round(Math.max(0, -s) * 2)];
    p.bHand = [Math.round(s * 6) - 1, 7 - Math.round(Math.max(0, s) * 2)];
    p.wAng = -0.6 + s * 0.22;
    p.sway = Math.round(c * 2) - 1;
    return p;
  });
}

const pose = (p: Partial<Pose>): Pose => ({ ...base(), ...p });

const skidPose = (): Pose => pose({ lean: -3, bob: 2, fFoot: [9, 0], bFoot: [1, 0], fHand: [6, 5], bHand: [-7, 5], wAng: -1.1, sway: 3 });

function jumpPoses(): Pose[] {
  return [
    pose({ lean: 1, bob: -2, fFoot: [4, 1], bFoot: [-5, -1], fHand: [6, -1], bHand: [-5, 5], wAng: -1.3, sway: 3 }),
    pose({ lean: 1, fFoot: [6, 8], bFoot: [-4, 3], fHand: [6, 1], bHand: [-6, 2], wAng: -1.2, sway: 2 }),
  ];
}

const apexPose = (): Pose => pose({ fFoot: [5, 7], bFoot: [-3, 5], fHand: [7, 4], bHand: [-7, 3], wAng: -0.8 });

function fallPoses(): Pose[] {
  return [0, 1].map((i) => pose({ fFoot: [4, 2 + i], bFoot: [-4, 4 - i], fHand: [8, 1 + i], bHand: [-7, 1 - i], wAng: -0.6 + i * 0.12, sway: -2 - i }));
}

/** The double jump: a tucked somersault. */
function flipPoses(): Pose[] {
  return Array.from({ length: 8 }, (_, i) => {
    const tuck = Math.sin(((i + 0.5) / 8) * Math.PI);
    return pose({
      rot: ((i + 1) / 8) * Math.PI * 2, raise: Math.round(tuck * 9), bob: 1,
      fFoot: [3 + Math.round(tuck * 3), 4 + Math.round(tuck * 7)], bFoot: [Math.round(tuck * 3) - 2, 3 + Math.round(tuck * 6)],
      fHand: [6, 7], bHand: [2, 8], wAng: 0.5, sway: 2,
    });
  });
}

function landPoses(): Pose[] {
  const deep = pose({ bob: 5, lean: 2, fFoot: [6, 0], bFoot: [-6, 0], fHand: [6, 8], bHand: [-7, 6], wAng: -0.4, sway: -2 });
  return along([deep, base()], [0, 0.35, 0.75]);
}

/** Back to the wall, one hand and both feet braking. The sprite faces the wall, so "forward" is into it. */
function wallPoses(): Pose[] {
  return [0, 1].map((i) => pose({ lean: 1, fFoot: [6, 8 + i], bFoot: [4, 2], fHand: [6, -5 + i], bHand: [-4, 6], wAng: 1.8, sway: 3 - i }));
}

/** Front crawl: stretched out flat, arms rolling over and legs fluttering. */
function swimPoses(): Pose[] {
  return Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * Math.PI * 2;
    const kick = Math.round(Math.sin(t * 2) * 3);
    return pose({
      rot: 1.05 + Math.sin(t) * 0.06, bob: 0,
      fFoot: [kick, 0], bFoot: [-kick, 0],
      fHand: [Math.round(Math.sin(t) * 9), Math.round(-Math.cos(t) * 9)],
      bHand: [Math.round(-Math.sin(t) * 9), Math.round(Math.cos(t) * 9)],
      wAng: -1.4 + Math.sin(t) * 0.5, sway: 3,
    });
  });
}

function treadPoses(): Pose[] {
  return Array.from({ length: 6 }, (_, i) => {
    const t = (i / 6) * Math.PI * 2;
    const s = Math.sin(t);
    return pose({
      bob: Math.round(-1 + Math.cos(t)), rot: 0.12,
      fFoot: [3 + Math.round(s * 3), 2 + Math.round(Math.max(0, s) * 3)], bFoot: [-3 - Math.round(s * 3), 2 + Math.round(Math.max(0, -s) * 3)],
      fHand: [7, 4 + Math.round(s * 3)], bHand: [-7, 4 - Math.round(s * 3)], wAng: -0.7 + s * 0.15, sway: Math.round(s * 2),
    });
  });
}

function cheerPoses(): Pose[] {
  return Array.from({ length: 6 }, (_, i) => {
    const up = Math.max(0, Math.sin((i / 6) * Math.PI * 2));
    const lift = Math.round(up * 5);
    return pose({ bob: lift ? -Math.round(up * 3) : 1, fFoot: [4, lift], bFoot: [-4, lift], fHand: [9, -9], bHand: [-8, -8], wAng: -1.35, face: 'shout', glow: up, sway: Math.round(-up * 2) });
  });
}

/** Where the eight frames of an attack fall between its four key poses: a slow wind-up, a snap, a long follow through. */
const SNAP = [0, 0.25, 1, 1.5, 2, 2.2, 2.6, 3];

function attackPoses(w: Design['weapon'], back = false): Pose[] {
  const keys = attackKeys(w, back);
  const out = along(keys, SNAP);
  if (w === 'sword' || w === 'hammer' || w === 'chain') {
    // the blade leaves a trail while it is moving fast
    out[2].smear = back ? 2.0 : -2.2;
    out[3].smear = back ? 0.9 : -1.4;
    out[4].smear = back ? -0.3 : -0.3;
  }
  return out;
}

function attackKeys(w: Design['weapon'], back: boolean): Pose[] {
  const out: Pose[] = [];
  if (w === 'bow') {
    const steps: [P, P, number][] = [
      [[7, 5], [2, 6], 0.3],
      [[9, 4], [-1, 4], 1],
      [[9, 4], [3, 5], 0],
      [[6, 6], [0, 7], 0],
    ];
    steps.forEach(([f, b, draw], i) => {
      const p = base();
      p.fHand = f;
      p.bHand = b;
      p.bowDraw = draw;
      p.lean = i === 2 ? -1 : 0;
      p.fFoot = [5, 0];
      p.bFoot = [-5, 0];
      out.push(p);
    });
    return out;
  }
  if (w === 'staff') {
    const steps: [P, number, number][] = [
      [[2, 2], -1.9, 0.3],
      [[9, 3], -1.2, 1],
      [[10, 4], -1.15, 0.6],
      [[5, 7], -1.4, 0],
    ];
    steps.forEach(([f, ang, g], i) => {
      const p = base();
      p.fHand = f;
      p.bHand = [-1, 6];
      p.wAng = ang;
      p.glow = g;
      p.lean = i === 1 || i === 2 ? 2 : 0;
      p.fFoot = [5, 0];
      p.bFoot = [-5, 0];
      p.face = i === 1 ? 'shout' : 'normal';
      out.push(p);
    });
    return out;
  }
  if (w === 'ball') {
    // a proper kick: plant, swing the leg through, follow through high
    const steps: [P, P, number, P | undefined][] = [
      [[-5, 3], [-3, 0], -1, [9, 0]],
      [[9, 4], [-4, 0], 1, [13, 3]],
      [[10, 9], [-3, 0], 2, undefined],
      [[5, 2], [-4, 0], 0, undefined],
    ];
    steps.forEach(([ff, bf, lean, ball], i) => {
      const p = base();
      p.fFoot = ff;
      p.bFoot = bf;
      p.lean = lean;
      p.ball = ball;
      // arms out for balance
      p.fHand = [-5, 5];
      p.bHand = [5, 4];
      p.face = i === 1 ? 'shout' : 'normal';
      out.push(p);
    });
    return out;
  }
  // swinging weapons: sword, hammer, chain
  const steps: [P, number, number][] = back
    ? [ // the return swing: up from the hip
        [[-3, 8], 2.4, 0],
        [[8, 5], 0.1, 3],
        [[6, -4], -1.3, 1],
        [[4, 3], -1.1, 0],
      ]
    : [
        [[-2, -4], -2.6, -2],
        [[9, 2], -0.25, 3],
        [[7, 7], 0.9, 3],
        [[4, 7], 0.4, 1],
      ];
  steps.forEach(([f, ang, lean], i) => {
    const p = base();
    p.fHand = f;
    p.bHand = i === 0 ? [-4, 6] : [-3, 8];
    p.wAng = ang;
    p.lean = lean;
    p.fFoot = [6, 0];
    p.bFoot = [-5, 0];
    p.bob = i === 2 ? 1 : 0;
    p.face = i === 1 ? 'shout' : 'normal';
    out.push(p);
  });
  return out;
}

function hurtPoses(): Pose[] {
  return [0, 1].map((i) => {
    const p = base();
    p.lean = -2;
    p.bob = 1;
    p.fHand = [5, -1 + i];
    p.bHand = [-6, 0 + i];
    p.fFoot = [5, 2];
    p.bFoot = [-2, 0];
    p.wAng = -1.8;
    p.face = 'hurt';
    p.sway = -2;
    return p;
  });
}

function specialPoses(id: HeroId): Pose[] {
  const out = along(specialKeys(id), [0, 0.4, 1, 1.4, 2, 2.4, 2.7, 3]);
  if (id === 'michael') out.forEach((p, i) => (p.spin = (i / 8) * Math.PI * 2));
  if (id === 'floyd') out[3].smear = out[4].smear = -1.7;
  return out;
}

function specialKeys(id: HeroId): Pose[] {
  const out: Pose[] = [];
  for (let i = 0; i < 4; i++) {
    const p = base();
    p.glow = [0.4, 1, 1, 0.6][i];
    switch (id) {
      case 'brooklyn':
        p.shieldFront = true;
        p.lean = [1, 3, 3, 2][i];
        p.bob = 1;
        p.fFoot = [7, 0];
        p.bFoot = [-6, 0];
        p.bHand = [9, 3];
        p.fHand = [-2, 7];
        p.wAng = 0.9;
        p.face = 'shout';
        break;
      case 'floyd':
        p.fHand = i < 2 ? [1, -7] : [9, 8];
        p.bHand = i < 2 ? [-1, -6] : [6, 8];
        p.wAng = i < 2 ? -1.9 : 1.2;
        p.bob = i < 2 ? -1 : 3;
        p.lean = i < 2 ? -1 : 2;
        p.fFoot = [6, 0];
        p.bFoot = [-6, 0];
        p.face = 'shout';
        break;
      case 'alisha':
        p.fHand = [9, 0];
        p.bHand = [-1, 1];
        p.bowDraw = i < 3 ? 1 : 0;
        p.fFoot = [6, 0];
        p.bFoot = [-5, 0];
        p.lean = -1;
        break;
      case 'sofia':
        p.fHand = [3, -8];
        p.bHand = [-4, -4];
        p.wAng = -1.57;
        p.bob = [0, -1, -2, -1][i];
        p.face = 'shout';
        p.sway = [1, 2, -2, -1][i];
        break;
      case 'mimi':
        // Hat-Trick: a big power strike, then arms up to celebrate
        if (i < 2) {
          p.fFoot = i === 0 ? [-5, 4] : [10, 8];
          p.bFoot = [-3, 0];
          p.lean = i === 0 ? -1 : 2;
          p.ball = i === 0 ? [10, 2] : undefined;
          p.fHand = [-5, 4];
          p.bHand = [5, 3];
        } else {
          p.fHand = [9, -9];
          p.bHand = [-8, -9];
          p.bob = i === 2 ? -2 : -1;
        }
        p.face = 'shout';
        break;
      case 'michael':
        p.spin = (i / 4) * Math.PI * 2;
        p.fHand = [7, 3];
        p.bHand = [-6, 3];
        p.fFoot = [6, 0];
        p.bFoot = [-6, 0];
        p.bob = 1;
        p.face = 'shout';
        break;
    }
    out.push(p);
  }
  return out;
}

export function heroPoses(id: HeroId): Record<HeroAnim, Pose[]> {
  const d = DESIGNS[id];
  const idle = idlePoses();
  const run = runPoses();
  const cheer = cheerPoses();
  if (id === 'mimi') {
    // keepy-uppies while she waits, the ball at her feet when she runs
    idle.forEach((p, i) => {
      const up = Math.abs(Math.sin((i / 8) * Math.PI));
      p.ball = [7, 1 + Math.round(up * 9)];
      p.fFoot = [5, up < 0.3 ? 2 : 0];
    });
    run.forEach((p, i) => (p.ball = [12, Math.round(Math.abs(Math.sin((i / 10) * Math.PI * 2)) * 1.4)]));
  }
  return {
    idle,
    run,
    skid: [skidPose()],
    jump: jumpPoses(),
    apex: [apexPose()],
    fall: fallPoses(),
    flip: flipPoses(),
    land: landPoses(),
    wall: wallPoses(),
    swim: swimPoses(),
    tread: treadPoses(),
    attack: attackPoses(d.weapon),
    attack2: attackPoses(d.weapon, true),
    hurt: hurtPoses(),
    special: specialPoses(id),
    cheer,
  };
}

// ---------------------------------------------------------------------------
// Rig drawing
// ---------------------------------------------------------------------------

interface Rig {
  p: Pix;
  d: Design;
  id: HeroId;
  pose: Pose;
  skin: [Color, Color, Color, Color];
  hx: number;
  hy: number;
  shY: number;
  hipY: number;
  tx: number;
  fSh: P;
  bSh: P;
  fHand: P;
  bHand: P;
  fHip: P;
  bHip: P;
  fFoot: P;
  bFoot: P;
}

function limb(p: Pix, a: P, b: P, w: number, c: Color, bend: number): P {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // bend perpendicular to the limb
  const ex = mx + (-(b[1] - a[1]) / len) * bend;
  const ey = my + ((b[0] - a[0]) / len) * bend;
  p.thick(a[0], a[1], ex, ey, w, c);
  p.thick(ex, ey, b[0], b[1], w, c);
  return [Math.round(ex), Math.round(ey)];
}

function drawLeg(r: Rig, hip: P, foot: P, front: boolean): void {
  const { p, d } = r;
  const pants = ramp(d.pants);
  const col = front ? pants[2] : pants[1];
  const knee = limb(p, hip, foot, d.legW, col, foot[1] < GROUND ? -2 : -0.6);
  if (r.id === 'mimi') {
    // red socks stop just below the knee: bare thigh and knee above them
    const kx = knee[0] + (foot[0] - knee[0]) * 0.25;
    const ky = knee[1] + (foot[1] - knee[1]) * 0.25;
    p.thick(hip[0], hip[1], knee[0], knee[1], d.legW, front ? r.skin[2] : r.skin[1]);
    p.thick(knee[0], knee[1], kx, ky, d.legW, front ? r.skin[2] : r.skin[1]);
    p.thick(kx, ky, kx, ky, d.legW, 0xf4f4f4); // white sock top
  }
  // highlight down the front of the shin and thigh
  if (front && r.id !== 'mimi') {
    p.line(hip[0] + 1, hip[1] + 1, knee[0] + 1, knee[1], pants[3]);
  }
  const fx = foot[0];
  const fy = foot[1];
  if (d.boots !== null) {
    const boot = ramp(d.boots);
    const bc = front ? boot[2] : boot[1];
    p.rect(fx - 2, fy - 4, d.legW, 4, bc);
    p.rect(fx - 2, fy - 1, d.legW + 2, 2, bc);
    p.hline(fx - 2, fx + d.legW - 1, fy - 4, front ? boot[3] : boot[2]);
    p.hline(fx - 2, fx + d.legW - 1, fy, boot[0]);
    if (r.id === 'mimi') {
      // white boots with a red flash and dark studs
      p.set(fx, fy - 2, 0xd4202c);
      p.set(fx + 1, fy - 2, 0xd4202c);
      p.set(fx - 1, fy, 0x2a2a30);
      p.set(fx + 2, fy, 0x2a2a30);
    }
  } else {
    // bare painted foot (Michael)
    p.rect(fx - 2, fy - 1, d.legW + 2, 2, front ? r.skin[2] : r.skin[1]);
    p.set(fx + d.legW - 1, fy - 1, r.skin[3]);
  }
}

function drawArm(r: Rig, sh: P, hand: P, front: boolean, sleeve: Color | null, sleeveFrac = 0.45): void {
  const { p, d, id } = r;
  const sk = r.skin;
  const col = front ? sk[2] : sk[1];
  const layer = new Pix(p.w, p.h);
  const elbow = limb(layer, sh, hand, d.armW, col, front ? 1.5 : 1);
  // muscle highlight on top of the upper arm
  layer.line(sh[0], sh[1] - 1 + (d.armW > 4 ? 0 : 1), elbow[0], elbow[1] - 1, front ? sk[3] : sk[2]);
  if (id === 'floyd' || id === 'michael') {
    // big bicep bulge and a round deltoid
    const big = 2;
    layer.ellipse(sh[0], sh[1], 3 + big, 3 + big, col);
    layer.set(sh[0] - 1, sh[1] - 2 - big, front ? sk[3] : sk[2]);
    layer.ellipse((sh[0] * 2 + elbow[0]) / 3, (sh[1] * 2 + elbow[1]) / 3 + 1, 3 + big, 2.5 + big, col);
    layer.set((sh[0] * 2 + elbow[0]) / 3, (sh[1] * 2 + elbow[1]) / 3, front ? sk[3] : sk[2]);
  }
  if (id === 'brooklyn') {
    // tattoo sleeves. Facing right, the front arm is his LEFT (helmet and a
    // little green buddy: grey-blue ink with a green dot); the back arm is
    // his RIGHT (black Fijian-style tribal bands below a red warrior piece).
    for (let y = 0; y < layer.h; y++) {
      for (let x = 0; x < layer.w; x++) {
        if (layer.get(x, y) === -1) continue;
        if (Math.hypot(x - hand[0], y - hand[1]) < 2.2) continue;
        const upper = Math.hypot(x - sh[0], y - sh[1]) < Math.hypot(x - elbow[0], y - elbow[1]);
        if (front) {
          if ((x + y * 2) % 3 === 0) layer.set(x, y, 0x55627a);
          if (!upper && (x + y) % 5 === 0) layer.set(x, y, 0x6aa04a);
        } else if (upper) {
          if ((x + y) % 3 === 0) layer.set(x, y, 0xa0283a);
          else if ((x * 2 + y) % 5 === 0) layer.set(x, y, 0x1a1414);
        } else if ((y + Math.abs(x - elbow[0])) % 3 === 0) {
          layer.set(x, y, 0x161214);
        }
      }
    }
  }
  if (sleeve !== null) {
    const s = ramp(sleeve);
    const sx = sh[0] + (elbow[0] - sh[0]) * sleeveFrac * 2;
    const sy = sh[1] + (elbow[1] - sh[1]) * sleeveFrac * 2;
    layer.thick(sh[0], sh[1], sx, sy, d.armW + 1, front ? s[2] : s[1]);
  }
  p.blit(layer, 0, 0);
  // hand
  const hw = d.armW > 4 ? 4 : 3;
  p.rect(hand[0] - 1, hand[1] - 1, hw, hw, front ? sk[2] : sk[1]);
  p.set(hand[0] - 1, hand[1] - 1, front ? sk[3] : sk[2]);
  // bracers and wristbands sit on the forearm just above the hand
  const wx = Math.round(hand[0] + (elbow[0] - hand[0]) * 0.3);
  const wy = Math.round(hand[1] + (elbow[1] - hand[1]) * 0.3);
  if (id === 'michael') {
    // Grenada colours: red, gold, green
    p.thick(wx, wy - 1, wx, wy - 1, d.armW, 0xce1126);
    p.thick(wx, wy, wx, wy, d.armW, 0xfcd116);
    p.thick(wx, wy + 1, wx, wy + 1, d.armW, 0x007a5e);
  } else if (id === 'brooklyn' || id === 'floyd' || id === 'alisha') {
    const lb = ramp(0x6e4528);
    p.thick(wx, wy, wx, wy, d.armW + 1, front ? lb[2] : lb[1]);
    p.set(wx, wy - 1, lb[3]);
  } else if (id === 'sofia') {
    p.thick(wx, wy, wx, wy, d.armW, 0xf2c14e);
  }
  if (id === 'mimi' && front) {
    // captain's armband just below the sleeve
    const ax = Math.round(sh[0] + (elbow[0] - sh[0]) * 1.05);
    const ay = Math.round(sh[1] + (elbow[1] - sh[1]) * 1.05);
    p.thick(ax, ay, ax, ay, d.armW - 1, 0xf4d020);
  }
}

function torsoPoly(r: Rig, topW: number, botW: number, top = r.shY, bot = r.hipY): number[] {
  const t = r.tx;
  return [t - topW / 2, top, t + topW / 2, top, t + botW / 2 - r.pose.lean * 0.5, bot, t - botW / 2 - r.pose.lean * 0.5, bot];
}

/** Hourglass torso for the women: shoulders, a nipped waist, then hips. */
function curvyPoly(r: Rig, shoulder: number, waist: number, hip: number, top = r.shY, bot = r.hipY): number[] {
  const t = r.tx;
  const l = r.pose.lean * 0.5;
  const mid = top + Math.round((bot - top) * 0.62);
  return [t - shoulder / 2, top, t + shoulder / 2, top, t + waist / 2 - l * 0.5, mid, t + hip / 2 - l, bot, t - hip / 2 - l, bot, t - waist / 2 - l * 0.5, mid];
}

/** Soft bust shading on the front of a fitted top. */
function bust(p: Pix, r: Rig, light: Color, dark: Color): void {
  const y = r.shY + 4;
  p.paint(r.tx + 2, y - 1, light);
  p.paint(r.tx + 3, y - 1, light);
  p.paint(r.tx + 4, y, light);
  p.paint(r.tx + 1, y + 2, dark);
  p.paint(r.tx + 2, y + 2, dark);
  p.paint(r.tx + 3, y + 2, dark);
  p.paint(r.tx + 4, y + 1, dark);
}

function shadeTorso(r: Rig, light: Color, dark: Color, top = r.shY, bot = r.hipY): void {
  const { p } = r;
  for (let y = top; y <= bot; y++) {
    let x0 = -1;
    let x1 = -1;
    for (let x = 0; x < p.w; x++) {
      if (p.get(x, y) === -1) continue;
      if (x0 < 0) x0 = x;
      x1 = x;
    }
    if (x0 < 0) continue;
    p.paint(x0 + 1, y, light);
    p.paint(x1, y, dark);
    p.paint(x1 - 1, y, dark);
  }
}

function drawTorso(r: Rig): void {
  const { p, id, d } = r;
  const tw = d.torsoW;
  const layer = new Pix(p.w, p.h);
  const L: Rig = { ...r, p: layer };
  switch (id) {
    case 'brooklyn': {
      // black tunic with blue trim (from the user's vest), mail skirt, steel pauldron
      const tun = ramp(0x2a2b36);
      layer.poly(torsoPoly(L, tw, tw - 3), tun[2]);
      shadeTorso(L, tun[3], tun[1]);
      // neckline and armhole trim in royal blue
      const blue = 0x3f7fe0;
      layer.line(r.tx - 3, r.shY, r.tx, r.shY + 4, blue);
      layer.line(r.tx + 3, r.shY, r.tx, r.shY + 4, blue);
      layer.vline(r.tx - tw / 2 + 1, r.shY + 1, r.shY + 5, blue);
      // red, white and blue stitched crest on the chest
      layer.rect(r.tx + 1, r.shY + 5, 3, 3, 0xf4f4f4);
      layer.set(r.tx + 2, r.shY + 5, 0xc8202f);
      layer.set(r.tx + 2, r.shY + 6, 0xc8202f);
      layer.set(r.tx + 2, r.shY + 7, 0xc8202f);
      layer.set(r.tx + 1, r.shY + 6, 0xc8202f);
      layer.set(r.tx + 3, r.shY + 6, 0xc8202f);
      // belt
      layer.hline(r.tx - tw / 2 + 1, r.tx + tw / 2 - 2, r.hipY - 2, 0x5b3a22);
      layer.hline(r.tx - tw / 2 + 1, r.tx + tw / 2 - 2, r.hipY - 1, 0x45291a);
      layer.rect(r.tx, r.hipY - 2, 2, 2, 0xe2b64b);
      // chain-mail skirt
      for (let y = r.hipY; y < r.hipY + 4; y++) {
        for (let x = r.tx - tw / 2 + 1; x < r.tx + tw / 2 - 1; x++) {
          layer.set(x - r.pose.lean * 0.5, y, (x + y) % 2 ? 0x8f97a8 : 0x5d6475);
        }
      }
      p.blit(layer, 0, 0);
      break;
    }
    case 'floyd': {
      // big stocky warrior: traps, wide chest, six-pack, open navy vest
      // (a nod to his wedding suit), green-and-gold sash, fur mantle
      const vest = ramp(0x34457a);
      const sk = r.skin;
      // trapezius sloping up to the neck
      layer.poly([r.tx - tw / 2 + 3, r.shY + 2, r.tx - 2, r.shY - 4, r.tx + 6, r.shY - 4, r.tx + tw / 2 - 3, r.shY + 2], sk[1]);
      layer.poly(torsoPoly(L, tw + 1, tw - 7), sk[2]);
      // pecs
      layer.ellipse(r.tx - 2, r.shY + 4, 4.5, 3, sk[2]);
      layer.ellipse(r.tx + 5, r.shY + 4, 4.5, 3, sk[2]);
      layer.hline(r.tx - 5, r.tx + 8, r.shY + 7, sk[0]);
      layer.hline(r.tx - 4, r.tx, r.shY + 2, sk[3]);
      layer.hline(r.tx + 3, r.tx + 7, r.shY + 2, sk[3]);
      layer.vline(r.tx + 2, r.shY + 1, r.hipY - 3, sk[1]);
      // six-pack
      for (const yy of [r.shY + 9, r.shY + 11, r.shY + 13]) {
        layer.hline(r.tx - 1, r.tx + 5, yy, sk[1]);
        layer.set(r.tx, yy - 1, sk[3]);
        layer.set(r.tx + 4, yy - 1, sk[3]);
      }
      // open vest panels at the sides with steel studs
      layer.poly([r.tx - tw / 2 - 1, r.shY, r.tx - 5, r.shY, r.tx - 4, r.hipY, r.tx - tw / 2 + 4, r.hipY], vest[2]);
      layer.poly([r.tx + 9, r.shY, r.tx + tw / 2 + 1, r.shY, r.tx + tw / 2 - 3, r.hipY, r.tx + 8, r.hipY], vest[1]);
      for (const yy of [r.shY + 3, r.shY + 6, r.shY + 9]) layer.set(r.tx - 6, yy, 0xc9ced8);
      shadeTorso(L, vest[3], vest[0]);
      // green and gold sash (South African sporting colours)
      layer.thick(r.tx - tw / 2 + 2, r.shY + 1, r.tx + tw / 2 - 4, r.hipY - 3, 2, 0x1d7a3a);
      layer.line(r.tx - tw / 2 + 2, r.shY, r.tx + tw / 2 - 4, r.hipY - 4, 0xf2b631);
      // heavy belt with a big buckle
      layer.rect(r.tx - tw / 2 + 3, r.hipY - 2, tw - 6, 3, 0x4a2c1c);
      layer.rect(r.tx, r.hipY - 2, 5, 3, 0xe9b949);
      layer.set(r.tx + 2, r.hipY - 1, 0x8a5d14);
      // leather tassets
      for (let i = 0; i < 5; i++) layer.rect(r.tx - tw / 2 + 3 + i * 4, r.hipY + 1, 3, 5, i % 2 ? 0x6b3f25 : 0x7d4b2c);
      p.blit(layer, 0, 0);
      // fur mantle over the shoulders
      const fur = ramp(0x7a5534);
      for (let x = r.tx - tw / 2 - 2; x <= r.tx + tw / 2 + 1; x++) {
        if (x > r.tx - 5 && x < r.tx + 9) continue;
        const h = 2 + ((x * 7) % 3);
        p.vline(x, r.shY - 2, r.shY - 2 + h, (x % 2) ? fur[2] : fur[1]);
        p.set(x, r.shY - 2, fur[3]);
      }
      break;
    }
    case 'alisha': {
      // pink tunic with a laced corset bodice (from her photo)
      const pink = ramp(0xee86b0);
      layer.poly(curvyPoly(L, tw, tw - 5, tw + 1), pink[2]);
      shadeTorso(L, pink[3], pink[1]);
      bust(layer, r, pink[3], pink[1]);
      const lace = ramp(0xf9c4d8);
      layer.poly(curvyPoly(L, tw - 4, tw - 6, tw - 1, r.shY + 6, r.hipY), lace[2]);
      for (let y = r.shY + 6; y < r.hipY; y += 2) {
        layer.set(r.tx - 1, y, 0xffffff);
        layer.set(r.tx + 1, y, 0xffffff);
        layer.set(r.tx, y + 1, 0xb4577e);
      }
      // green-and-gold beaded quiver strap
      for (let i = 0; i < 9; i++) {
        layer.set(r.tx - tw / 2 + 1 + i, r.shY + i, i % 2 ? 0xf2b631 : 0x1d7a3a);
      }
      // short flared skirt with a lace hem
      const sk: number[] = [r.tx - tw / 2 - 1, r.hipY - 1, r.tx + tw / 2 + 1, r.hipY - 1, r.tx + tw / 2 + 4, r.hipY + 5, r.tx - tw / 2 - 4, r.hipY + 5];
      layer.poly(sk, pink[2]);
      for (let x = r.tx - tw / 2 - 4; x < r.tx + tw / 2 + 4; x++) layer.set(x, r.hipY + 5, x % 2 ? 0xffffff : lace[2]);
      layer.vline(r.tx + tw / 2 + 1, r.hipY + 1, r.hipY + 4, pink[1]);
      p.blit(layer, 0, 0);
      break;
    }
    case 'sofia': {
      // red halter dress with a gold collar, long skirt with Thai-inspired gold hem
      const red = ramp(0xc8243a);
      layer.poly(curvyPoly(L, tw - 1, tw - 6, tw, r.shY + 1, r.hipY - 1), red[2]);
      // halter V
      layer.poly([r.tx - 1, r.shY + 1, r.tx + 2, r.shY + 1, r.tx + 1, r.shY + 6], r.skin[2]);
      shadeTorso(L, red[3], red[1], r.shY + 1, r.hipY - 2);
      bust(layer, r, red[3], red[1]);
      layer.line(r.tx - 4, r.shY - 1, r.tx, r.shY + 5, 0xf2c14e);
      layer.line(r.tx + 4, r.shY - 1, r.tx + 1, r.shY + 5, 0xf2c14e);
      // gold waist band
      layer.hline(r.tx - 3, r.tx + 3, r.shY + 8, 0xf2c14e);
      layer.hline(r.tx - 3, r.tx + 3, r.shY + 9, 0xb8862a);
      // skirt, swaying with movement
      const s = r.pose.sway;
      const top = r.hipY - 2;
      const bot = GROUND - 2;
      layer.poly([r.tx - tw / 2, top, r.tx + tw / 2, top, r.tx + tw / 2 + 4 - s, bot, r.tx - tw / 2 - 4 - s, bot], red[2]);
      for (let y = top; y <= bot; y++) {
        // fold lines
        const k = (y - top) / (bot - top);
        layer.paint(Math.round(r.tx - 2 - s * k), y, red[1]);
        layer.paint(Math.round(r.tx + 3 - s * k), y, red[3]);
      }
      shadeTorso(L, red[3], red[1], top, bot);
      // kanok-style gold hem pattern
      for (let x = r.tx - tw / 2 - 4 - s; x <= r.tx + tw / 2 + 4 - s; x++) {
        layer.paint(x, bot, 0xf2c14e);
        layer.paint(x, bot - 1, x % 3 === 0 ? 0xf2c14e : red[0]);
        layer.paint(x, bot - 2, x % 3 === 1 ? 0xb8862a : layer.get(x, bot - 2));
      }
      p.blit(layer, 0, 0);
      break;
    }
    case 'mimi': {
      // red football shirt (Man United red, with England white trim),
      // a little St George cross badge, white shorts
      const red = ramp(0xd4202c);
      layer.poly(torsoPoly(L, tw, tw - 1, r.shY, r.hipY), red[2]);
      shadeTorso(L, red[3], red[1], r.shY, r.hipY);
      // white V collar
      layer.line(r.tx - 2, r.shY, r.tx, r.shY + 3, 0xf4f4f4);
      layer.line(r.tx + 2, r.shY, r.tx, r.shY + 3, 0xf4f4f4);
      layer.set(r.tx, r.shY + 1, r.skin[2]);
      layer.set(r.tx - 1, r.shY, r.skin[2]);
      layer.set(r.tx + 1, r.shY, r.skin[2]);
      // England badge: white with a red cross
      layer.rect(r.tx + 1, r.shY + 4, 3, 3, 0xf8f8f8);
      layer.set(r.tx + 2, r.shY + 4, 0xc8102e);
      layer.set(r.tx + 2, r.shY + 5, 0xc8102e);
      layer.set(r.tx + 2, r.shY + 6, 0xc8102e);
      layer.set(r.tx + 1, r.shY + 5, 0xc8102e);
      layer.set(r.tx + 3, r.shY + 5, 0xc8102e);
      // white shorts
      const wht = ramp(0xeeeef2);
      layer.rect(r.tx - tw / 2 - r.pose.lean * 0.5, r.hipY - 1, tw, 3, wht[2]);
      layer.hline(r.tx - tw / 2 - r.pose.lean * 0.5, r.tx + tw / 2 - 1 - r.pose.lean * 0.5, r.hipY + 1, wht[1]);
      p.blit(layer, 0, 0);
      break;
    }
    case 'michael': {
      // painted bare torso, crossed chains, Grenada-colour sash, black shorts
      layer.poly([r.tx - tw / 2 + 3, r.shY + 2, r.tx - 1, r.shY - 3, r.tx + 5, r.shY - 3, r.tx + tw / 2 - 3, r.shY + 2], r.skin[1]);
      layer.poly(torsoPoly(L, tw + 1, tw - 6), r.skin[2]);
      shadeTorso(L, r.skin[3], r.skin[1]);
      // muscles picked out by the oily sheen of the paint
      const sheen = 0x6f7cb0;
      layer.hline(r.tx - 4, r.tx - 1, r.shY + 2, sheen);
      layer.hline(r.tx + 3, r.tx + 6, r.shY + 2, sheen);
      layer.hline(r.tx - 4, r.tx + 7, r.shY + 6, r.skin[0]);
      layer.vline(r.tx + 2, r.shY + 2, r.hipY - 3, r.skin[0]);
      for (const yy of [r.shY + 8, r.shY + 10]) {
        layer.set(r.tx, yy, 0x4f5a88);
        layer.set(r.tx + 4, yy, 0x4f5a88);
        layer.hline(r.tx - 1, r.tx + 5, yy + 1, r.skin[0]);
      }
      // crossed chains
      for (let i = 0; i < 13; i++) {
        const c = i % 2 ? 0xb9c1cc : 0x6c7480;
        layer.set(r.tx - tw / 2 + 3 + i, r.shY + Math.round(i * 0.85), c);
        layer.set(r.tx + tw / 2 - 2 - i, r.shY + Math.round(i * 0.85), c);
      }
      // padlock hanging at the crossing
      layer.rect(r.tx + 1, r.shY + 10, 3, 3, 0xd9a93a);
      layer.set(r.tx + 2, r.shY + 9, 0x8b8f99);
      layer.set(r.tx + 2, r.shY + 11, 0x5a4416);
      // sash in red, gold and green
      layer.hline(r.tx - tw / 2 + 1, r.tx + tw / 2 - 2, r.hipY - 2, 0xce1126);
      layer.hline(r.tx - tw / 2 + 1, r.tx + tw / 2 - 2, r.hipY - 1, 0xfcd116);
      layer.hline(r.tx - tw / 2 + 1, r.tx + tw / 2 - 2, r.hipY, 0x007a5e);
      layer.rect(r.tx + tw / 2 - 3, r.hipY, 2, 5, 0xce1126);
      // shorts
      layer.rect(r.tx - tw / 2 + 1, r.hipY + 1, tw - 3, 4, 0x15151c);
      layer.vline(r.tx, r.hipY + 2, r.hipY + 4, 0x2a2a36);
      p.blit(layer, 0, 0);
      break;
    }
  }
}

function drawHead(r: Rig): void {
  const { p, id, hx, hy } = r;
  const sk = r.skin;
  const hair = ramp(r.d.hair, 0x05030a, 0x9a8a9a);
  const face = r.pose.face;

  // --- hair behind the head
  if (id === 'floyd') {
    // ponytail swinging behind
    const s = r.pose.sway;
    p.thick(hx - 7, hy - 3, hx - 10 - s, hy + 4, 3, hair[1]);
    p.thick(hx - 10 - s, hy + 4, hx - 11 - s * 2, hy + 11, 3, hair[1]);
    p.set(hx - 8, hy - 3, 0xb8862a);
    p.set(hx - 8, hy - 2, 0xb8862a);
  }
  if (id === 'sofia') {
    p.ellipse(hx - 8, hy - 4, 3.5, 3.5, hair[2]);
    p.set(hx - 9, hy - 6, hair[3]);
  }
  if (id === 'alisha') {
    // chin-length bob, back mass
    p.ellipse(hx - 2, hy + 1, 8, 7.5, hair[1]);
  }
  if (id === 'mimi') {
    // blonde ponytail swinging behind, tied with a red band
    const s = r.pose.sway;
    p.thick(hx - 7, hy - 4, hx - 11 - s, hy + 1, 3, hair[2]);
    p.thick(hx - 11 - s, hy + 1, hx - 12 - s * 2, hy + 7, 2, hair[1]);
    p.set(hx - 12 - s * 2, hy + 8, hair[1]);
    p.set(hx - 8, hy - 4, 0xd4202c);
    p.set(hx - 8, hy - 3, 0xd4202c);
  }

  // --- head shape (slightly squarer jaw for the men)
  p.ellipse(hx, hy, 8, 7.5, sk[2]);
  if (id === 'floyd' || id === 'brooklyn' || id === 'michael') {
    p.rect(hx - 2, hy + 3, 9, 4, sk[2]);
  }
  // shading: underside and back of head darker, forehead highlight.
  // The women get only a soft rim, never a dark lower face (it reads as a beard).
  const woman = GIRLS.has(id);
  for (let y = hy - 8; y <= hy + 8; y++) {
    for (let x = hx - 9; x <= hx + 9; x++) {
      if (p.get(x, y) !== sk[2]) continue;
      if (woman) {
        if (x <= hx - 7 || (y >= hy + 7 && p.get(x, y + 1) === -1)) p.set(x, y, mix(sk[1], sk[2], 0.4));
      } else if (y >= hy + 5 || x <= hx - 6) p.set(x, y, sk[1]);
    }
  }
  if (woman) {
    // soft cheek highlight and rosy cheeks
    p.set(hx + 5, hy + 2, sk[3]);
    p.set(hx + 1, hy + 2, sk[3]);
  }
  p.hline(hx + 1, hx + 4, hy - 5, sk[3]);
  p.set(hx + 6, hy - 1, sk[3]);
  // nose
  p.set(hx + 8, hy + 1, sk[2]);
  p.set(hx + 8, hy + 2, GIRLS.has(id) ? sk[2] : sk[1]);
  // ear (the women's hair covers theirs)
  if (id !== 'alisha' && id !== 'sofia') {
    p.rect(hx - 3, hy, 2, 3, sk[1]);
    p.set(hx - 2, hy + 1, sk[0]);
  }

  // --- facial hair
  if (id === 'brooklyn') {
    // stubble
    const beard = mix(sk[1], r.d.hair, 0.55);
    for (let y = hy + 3; y <= hy + 7; y++) {
      for (let x = hx - 1; x <= hx + 8; x++) {
        if (p.get(x, y) === -1) continue;
        if ((x + y) % 2 === 0 || y >= hy + 6) p.set(x, y, beard);
      }
    }
  }
  if (id === 'floyd') {
    // moustache and a trimmed beard along the jaw, skin still showing
    for (let y = hy + 1; y <= hy + 8; y++) {
      for (let x = hx - 3; x <= hx + 8; x++) {
        if (p.get(x, y) === -1) continue;
        const moustache = y === hy + 3 && x >= hx + 3 && x <= hx + 8;
        const jaw = y >= hy + 6 && (x + y) % 2 === 0;
        const chin = y >= hy + 6 && x >= hx + 3;
        const sideburn = x <= hx - 1 && x >= hx - 3 && y <= hy + 5;
        if (moustache || chin) p.set(x, y, hair[2]);
        else if (jaw || sideburn) p.set(x, y, mix(sk[1], r.d.hair, 0.6));
      }
    }
  }

  // --- eyes
  const ey = hy - 1;
  const eyes: number[] = [hx + 1, hx + 5];
  const girl = GIRLS.has(id);
  for (const ex of eyes) {
    if (face === 'blink') {
      p.hline(ex, ex + (girl ? 2 : 1), ey + 1, 0x2a1a1a);
      if (girl) p.set(ex + 2, ey, 0x2a1a1a);
    } else if (face === 'hurt') {
      p.set(ex, ey, 0x2a1a1a);
      p.set(ex + 1, ey + 1, 0x2a1a1a);
      p.set(ex, ey + 2, 0x2a1a1a);
    } else if (girl) {
      // big bright eyes with long lashes and a sparkle
      p.set(ex, ey, 0xffffff);
      p.set(ex, ey + 1, 0xffffff);
      p.rect(ex + 1, ey, 2, 3, r.d.eye);
      p.set(ex + 2, ey + 2, 0x120808);
      p.set(ex + 1, ey + 2, mix(r.d.eye, 0xffffff, 0.4));
      p.set(ex + 2, ey, 0xffffff);
      // slim lash line with a flick at the outer corner of the near eye
      p.hline(ex, ex + 2, ey - 1, 0x2a1418);
      if (ex > hx + 2) p.set(ex + 3, ey - 2, 0x2a1418);
    } else {
      p.set(ex, ey, 0xffffff);
      p.set(ex, ey + 1, 0xffffff);
      p.set(ex + 1, ey, r.d.eye);
      p.set(ex + 1, ey + 1, r.d.eye);
      p.set(ex + 1, ey + 2, 0x1a1010);
      p.set(ex, ey + 2, sk[1]);
      p.hline(ex, ex + 1, ey - 1, 0x2a1a1a);
    }
    // brows: thin and arched for the women, heavier for the men
    if (id !== 'michael') {
      const by = face === 'shout' ? ey - 3 : ey - 2;
      if (girl) {
        // light, high, gently arched brows
        const bc = mix(hair[2], sk[2], 0.35);
        p.set(ex, by - 1, bc);
        p.set(ex + 1, by - 2, bc);
        p.set(ex + 2, by - 2, bc);
      } else {
        p.hline(ex, ex + 1, by, hair[1]);
        if (face === 'shout' || id === 'floyd') p.set(ex + 2, by + 1, hair[1]);
      }
    }
  }
  // soft blush for Alisha and Sofia
  if (girl) {
    p.set(hx + 7, hy + 3, mix(sk[2], 0xff5577, 0.4));
    p.set(hx + 6, hy + 3, mix(sk[2], 0xff5577, 0.25));
    p.set(hx + 1, hy + 3, mix(sk[2], 0xff5577, 0.25));
  }

  // --- mouth
  const my = hy + 4;
  if (face === 'shout' || face === 'hurt') {
    p.rect(hx + 4, my, 3, 2, 0x5a1a22);
    p.hline(hx + 4, hx + 6, my, 0xffffff);
  } else if (id === 'michael') {
    // big white J'ouvert grin, bright against the paint
    p.hline(hx + 3, hx + 7, my, 0xffffff);
    p.set(hx + 3, my - 1, 0x0b0b14);
    p.hline(hx + 4, hx + 6, my + 1, 0x7a1f2a);
  } else if (id === 'mimi') {
    // her big toothy grin, as in both photos
    p.hline(hx + 3, hx + 6, my, 0xffffff);
    p.hline(hx + 3, hx + 6, my + 1, 0xb84a50);
    p.set(hx + 2, my - 1, 0xb84a50);
    p.set(hx + 7, my - 1, 0xb84a50);
    // a few freckles
    p.set(hx + 2, hy + 2, mix(sk[2], 0xa86a40, 0.45));
    p.set(hx + 6, hy + 1, mix(sk[2], 0xa86a40, 0.45));
  } else if (id === 'alisha' || id === 'sofia') {
    // fuller lips with a little shine
    const lip = id === 'alisha' ? 0xe0567e : 0xe8506a;
    p.hline(hx + 4, hx + 6, my, lip);
    p.set(hx + 5, my + 1, mix(lip, 0xffffff, 0.35));
    p.set(hx + 7, my - 1, lip);
  } else {
    p.hline(hx + 4, hx + 6, my, 0x7a3a34);
    p.set(hx + 7, my - 1, 0x7a3a34);
  }

  // --- hair on top
  switch (id) {
    case 'brooklyn': {
      // shaved head: blond-brown stubble over the scalp, a shine on the crown
      const fuzz = mix(sk[2], r.d.hair, 0.6);
      const fuzzDark = mix(sk[1], r.d.hair, 0.7);
      for (let y = hy - 9; y <= hy + 1; y++) {
        for (let x = hx - 9; x <= hx + 8; x++) {
          const nx = (x - hx) / 8.3;
          const ny = (y - hy + 0.5) / 8;
          if (nx * nx + ny * ny > 1) continue;
          const top = y <= hy - 4 + Math.max(0, (hx - 2 - x)) * 0.6;
          const side = x <= hx - 5 && y <= hy;
          if (!top && !side) continue;
          p.set(x, y, (x * 3 + y) % 4 === 0 ? fuzzDark : fuzz);
        }
      }
      p.hline(hx - 1, hx + 3, hy - 7, sk[3]);
      p.hline(hx, hx + 2, hy - 6, mix(sk[3], 0xffffff, 0.3));
      break;
    }
    case 'floyd': {
      // long hair slicked back
      for (let y = hy - 9; y <= hy + 3; y++) {
        for (let x = hx - 9; x <= hx + 8; x++) {
          const nx = (x - hx) / 8.6;
          const ny = (y - hy + 0.5) / 8.2;
          if (nx * nx + ny * ny > 1) continue;
          const top = y <= hy - 4 + Math.max(0, hx - x) * 0.25;
          const back = x <= hx - 5;
          if (top || back) p.set(x, y, (x - y) % 5 === 0 ? hair[3] : hair[2]);
        }
      }
      // shine streaks combed backwards
      p.line(hx + 4, hy - 7, hx - 4, hy - 6, hair[3]);
      break;
    }
    case 'alisha': {
      // side-swept fringe, sparkly hair jewel
      for (let y = hy - 9; y <= hy - 1; y++) {
        for (let x = hx - 9; x <= hx + 9; x++) {
          const nx = (x - hx) / 8.8;
          const ny = (y - hy + 0.5) / 8.4;
          if (nx * nx + ny * ny > 1) continue;
          const fringe = y <= hy - 3 - Math.max(0, x - hx - 2) * 0.5 || x <= hx - 4;
          if (fringe) p.set(x, y, (x + y) % 5 === 0 ? hair[3] : hair[2]);
        }
      }
      p.vline(hx + 8, hy - 3, hy + 3, hair[2]);
      p.vline(hx + 9, hy - 1, hy + 4, hair[1]);
      // jewel
      p.set(hx + 3, hy - 9, 0xffffff);
      p.set(hx + 2, hy - 8, 0xff9ccf);
      p.set(hx + 4, hy - 8, 0xff9ccf);
      p.set(hx + 3, hy - 8, 0xffe9f4);
      break;
    }
    case 'sofia': {
      // sleek hair pulled back into a bun, gold Thai-inspired hair ornament
      for (let y = hy - 9; y <= hy + 2; y++) {
        for (let x = hx - 9; x <= hx + 8; x++) {
          const nx = (x - hx) / 8.6;
          const ny = (y - hy + 0.5) / 8.2;
          if (nx * nx + ny * ny > 1) continue;
          const top = y <= hy - 4 + Math.max(0, hx - x) * 0.3;
          const back = x <= hx - 5 && y <= hy + 2;
          if (top || back) p.set(x, y, hair[2]);
        }
      }
      p.line(hx + 4, hy - 7, hx - 5, hy - 5, hair[3]);
      // gold ornament with a red gem, like a dok mai flower pin
      p.set(hx - 8, hy - 8, 0xf2c14e);
      p.set(hx - 9, hy - 7, 0xf2c14e);
      p.set(hx - 7, hy - 7, 0xf2c14e);
      p.set(hx - 8, hy - 7, 0xd8243a);
      p.set(hx - 8, hy - 6, 0xb8862a);
      // little gold tiara point
      p.set(hx + 2, hy - 9, 0xf2c14e);
      p.set(hx + 2, hy - 10, 0xfff0a0);
      p.hline(hx, hx + 4, hy - 8, 0xf2c14e);
      break;
    }
    case 'mimi': {
      // blonde hair pulled back off the face, a few loose wisps at the temple
      for (let y = hy - 9; y <= hy + 1; y++) {
        for (let x = hx - 9; x <= hx + 8; x++) {
          const nx = (x - hx) / 8.6;
          const ny = (y - hy + 0.5) / 8.2;
          if (nx * nx + ny * ny > 1) continue;
          const top = y <= hy - 4 + Math.max(0, hx - x) * 0.35;
          const back = x <= hx - 5 && y <= hy;
          if (top || back) p.set(x, y, (x * 2 - y) % 5 === 0 ? hair[3] : hair[2]);
        }
      }
      // combed-back shine, and loose strands framing the face
      p.line(hx + 5, hy - 7, hx - 5, hy - 6, mix(hair[3], 0xffffff, 0.4));
      p.vline(hx + 7, hy - 4, hy - 2, hair[2]);
      p.vline(hx - 4, hy - 1, hy + 4, hair[2]);
      break;
    }
    case 'michael': {
      // Jab Jab horned headpiece over short twists
      const cap = ramp(0x1b1b24);
      for (let y = hy - 9; y <= hy - 3; y++) {
        for (let x = hx - 9; x <= hx + 8; x++) {
          const nx = (x - hx) / 8.6;
          const ny = (y - hy + 0.5) / 8.2;
          if (nx * nx + ny * ny > 1) continue;
          p.set(x, y, (x + y) % 3 === 0 ? cap[3] : cap[2]);
        }
      }
      // red cloth band with gold studs
      p.hline(hx - 8, hx + 7, hy - 4, 0xb3172b);
      p.hline(hx - 8, hx + 7, hy - 3, 0x7d0f1f);
      for (let x = hx - 6; x <= hx + 6; x += 4) p.set(x, hy - 4, 0xfcd116);
      // horns curving up and outward
      const horn = ramp(0xe9dcc0);
      const back: P[] = [[-6, -6], [-9, -8], [-11, -10], [-12, -12]];
      const front: P[] = [[5, -7], [8, -9], [10, -10], [11, -12]];
      for (const pts of [back, front]) {
        for (let i = 0; i < pts.length - 1; i++) {
          const w = i === 0 ? 3 : i === 1 ? 2 : 1;
          const c = i === pts.length - 2 ? 0x6b5a46 : horn[i === 0 ? 1 : 2];
          p.thick(hx + pts[i][0], hy + pts[i][1], hx + pts[i + 1][0], hy + pts[i + 1][1], w, c);
        }
      }
      p.set(hx + 7, hy - 9, horn[3]);
      p.set(hx - 8, hy - 8, horn[3]);
      // green aviator shades, as in his photo
      p.hline(hx - 1, hx + 8, ey - 1, 0xd9a93a);
      p.rect(hx, ey, 3, 2, 0x2f8f5a);
      p.rect(hx + 5, ey, 3, 2, 0x2f8f5a);
      p.set(hx, ey, 0xa6f0c4);
      p.set(hx + 5, ey, 0xa6f0c4);
      p.set(hx + 1, ey + 2, 0x1d5c3a);
      p.set(hx + 6, ey + 2, 0x1d5c3a);
      // white paint highlights on the cheekbone
      p.set(hx + 7, hy + 2, 0x4f5a88);
      break;
    }
  }
}

function drawWeapon(r: Rig, back: boolean): void {
  const { p, d, pose } = r;
  const hand = r.fHand;
  const a = pose.wAng;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const steel = ramp(0xb7c2d0);
  const wood = ramp(0x80532d);
  const gold = ramp(0xe6b23c);
  if (back) return;
  switch (d.weapon) {
    case 'sword': {
      const len = 17;
      const tipX = hand[0] + dx * len;
      const tipY = hand[1] + dy * len;
      const bx = hand[0] + dx * 3;
      const by = hand[1] + dy * 3;
      p.thick(bx, by, tipX, tipY, 2, steel[2]);
      p.line(bx - dy, by + dx, tipX - dy * 0.5, tipY + dx * 0.5, steel[3]);
      p.set(tipX, tipY, steel[3]);
      // crossguard
      p.thick(bx - dy * 3, by + dx * 3, bx + dy * 3, by - dx * 3, 2, gold[2]);
      // grip and pommel
      p.line(hand[0] - dx * 2, hand[1] - dy * 2, bx, by, 0x5b3a22);
      p.thick(hand[0] - dx * 3, hand[1] - dy * 3, hand[0] - dx * 3, hand[1] - dy * 3, 2, gold[3]);
      if (pose.glow > 0) p.line(bx, by, tipX, tipY, 0xffffff);
      break;
    }
    case 'hammer': {
      const len = 18;
      const tx = hand[0] + dx * len;
      const ty = hand[1] + dy * len;
      p.thick(hand[0] - dx * 4, hand[1] - dy * 4, tx, ty, 2, wood[2]);
      p.line(hand[0] - dx * 4, hand[1] - dy * 4, tx, ty, wood[3]);
      // big steel head, perpendicular to the shaft
      const hx = tx;
      const hy = ty;
      p.thick(hx - dy * 5, hy + dx * 5, hx + dy * 5, hy - dx * 5, 7, steel[1]);
      p.thick(hx - dy * 5, hy + dx * 5, hx + dy * 5, hy - dx * 5, 5, steel[2]);
      p.line(hx - dy * 5 - dx, hy + dx * 5 - dy, hx + dy * 5 - dx, hy - dx * 5 - dy, steel[3]);
      // gold bands and rivets
      p.thick(hx - dy * 2, hy + dx * 2, hx - dy * 2, hy + dx * 2, 2, gold[2]);
      p.thick(hx + dy * 2, hy - dx * 2, hx + dy * 2, hy - dx * 2, 2, gold[2]);
      if (pose.glow > 0) {
        p.set(hx, hy, 0xffffff);
        p.set(hx + dy * 3, hy - dx * 3, 0xffffff);
      }
      break;
    }
    case 'bow': {
      const draw = pose.bowDraw ?? 0;
      const bx = hand[0] + 1;
      const by = hand[1];
      const tilt = draw > 0 ? -0.25 : 0;
      const pts: P[] = [];
      for (let i = -10; i <= 10; i++) {
        const t = i / 10;
        const y = by + i;
        const x = bx + Math.round((1 - t * t) * 3 - Math.abs(t) * Math.abs(t) * 1.5 + i * tilt);
        pts.push([x, y]);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        p.thick(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], i > 6 && i < 14 ? 1 : 2, i % 4 === 0 ? gold[2] : wood[2]);
      }
      const top = pts[0];
      const bot = pts[pts.length - 1];
      const nock: P = draw > 0 ? [r.bHand[0] + 1, r.bHand[1]] : [bx - 1, by];
      p.line(top[0], top[1], nock[0], nock[1], 0xe8e8f0);
      p.line(bot[0], bot[1], nock[0], nock[1], 0xe8e8f0);
      if (draw > 0) {
        // arrow on the string
        p.line(nock[0], nock[1], bx + 7, by, wood[3]);
        p.set(bx + 8, by, steel[3]);
        p.set(bx + 7, by - 1, steel[2]);
        p.set(bx + 7, by + 1, steel[2]);
        p.set(nock[0] - 1, nock[1] - 1, 0xffffff);
        p.set(nock[0] - 1, nock[1] + 1, 0xffffff);
        if (pose.glow > 0) {
          p.set(bx + 9, by, 0xfff3b0);
          p.set(bx + 6, by - 2, 0xfff3b0);
          p.set(bx + 6, by + 2, 0xfff3b0);
        }
      }
      break;
    }
    case 'staff': {
      const len = 26;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const topX = hand[0] + ux * 11;
      const topY = hand[1] + uy * 11;
      const botX = hand[0] - ux * (len - 11);
      const botY = hand[1] - uy * (len - 11);
      p.thick(botX, botY, topX, topY, 2, wood[1]);
      p.line(botX, botY, topX, topY, gold[2]);
      // lotus head: pink petals around a glowing core
      const g = pose.glow;
      const petal = ramp(0xf07ab8);
      p.ellipse(topX + ux * 2, topY + uy * 2, 3, 3, petal[2]);
      p.set(topX + ux * 2 - 3, topY + uy * 2 - 2, petal[3]);
      p.set(topX + ux * 2 + 3, topY + uy * 2 - 2, petal[3]);
      p.set(topX + ux * 4, topY + uy * 4 - 1, petal[3]);
      p.thick(topX + ux * 2, topY + uy * 2, topX + ux * 2, topY + uy * 2, 2, g > 0.5 ? 0xffffff : 0xfff0a0);
      p.hline(Math.round(topX - 3), Math.round(topX + 3), Math.round(topY + 1), gold[2]);
      if (g > 0) {
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + g;
          p.set(topX + ux * 2 + Math.cos(ang) * 5, topY + uy * 2 + Math.sin(ang) * 5, i % 2 ? 0xfff0a0 : 0xffb3e0);
        }
      }
      break;
    }
    case 'ball': {
      if (!pose.ball) break;
      // a classic white football with black patches
      const bx = CX + pose.lean + pose.ball[0];
      const by = GROUND - 3 - pose.ball[1];
      p.ellipse(bx, by, 3, 3, 0xf6f6f6);
      p.set(bx, by, 0x18181e);
      p.set(bx - 2, by - 1, 0x18181e);
      p.set(bx + 2, by - 1, 0x18181e);
      p.set(bx - 1, by + 2, 0x18181e);
      p.set(bx + 1, by + 2, 0x18181e);
      p.set(bx - 1, by - 2, 0xffffff);
      if (pose.glow > 0.5) p.ring(bx, by, 5, 5, 0xffd23a);
      break;
    }
    case 'chain': {
      const link = (x: number, y: number, i: number) => {
        p.set(x, y, i % 2 ? 0xc9d0da : 0x6c7480);
        p.set(x + 1, y, i % 2 ? 0x8f97a3 : 0x4c5360);
      };
      let tip: P;
      if (pose.spin !== undefined) {
        // chain whirling in a full circle around him
        const cxp = r.tx;
        const cyp = r.shY + 5;
        for (let i = 0; i < 36; i++) {
          const ang = pose.spin + (i / 36) * Math.PI * 1.6;
          link(Math.round(cxp + Math.cos(ang) * 17), Math.round(cyp + Math.sin(ang) * 11), i);
        }
        const ang = pose.spin + Math.PI * 1.6;
        tip = [Math.round(cxp + Math.cos(ang) * 17), Math.round(cyp + Math.sin(ang) * 11)];
        // motion streaks
        for (let i = 0; i < 10; i++) {
          const a2 = pose.spin - (i / 10) * 0.8;
          p.set(cxp + Math.cos(a2) * 19, cyp + Math.sin(a2) * 13, 0xfcd116);
        }
      } else {
        const len = 16;
        const swing = Math.abs(Math.sin(a)) < 0.5;
        const n = 12;
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const sag = swing ? 0 : Math.sin(t * Math.PI) * 3;
          link(Math.round(hand[0] + dx * len * t), Math.round(hand[1] + dy * len * t + sag), i);
        }
        tip = [Math.round(hand[0] + dx * len), Math.round(hand[1] + dy * len)];
      }
      // heavy padlock on the end, a classic Jab Jab detail
      p.rect(tip[0] - 2, tip[1] - 1, 5, 5, 0xd9a93a);
      p.hline(tip[0] - 2, tip[0] + 2, tip[1] + 3, 0x8a6418);
      p.set(tip[0] - 1, tip[1] - 1, 0xffe9a0);
      p.set(tip[0], tip[1] + 1, 0x3a2a0a);
      p.ring(tip[0], tip[1] - 2, 1.5, 1.5, 0x9aa3ad);
      break;
    }
  }
}

function drawShield(r: Rig, x: number, y: number): void {
  const { p } = r;
  const field = ramp(0x2b54a8);
  // heater shield: blue field, red rim, white stripe, gold boss
  const pts = [x - 6, y - 7, x + 6, y - 7, x + 6, y + 1, x, y + 8, x - 6, y + 1];
  p.poly(pts, 0xb3262f);
  p.poly([x - 5, y - 6, x + 5, y - 6, x + 5, y + 1, x, y + 7, x - 5, y + 1], 0xf2f2f2);
  p.poly([x - 4, y - 5, x + 4, y - 5, x + 4, y + 1, x, y + 6, x - 4, y + 1], field[2]);
  p.vline(x - 3, y - 5, y + 1, field[3]);
  p.hline(x - 4, x + 4, y - 5, field[3]);
  p.ellipse(x, y - 1, 1.5, 1.5, 0xe6b23c);
  p.set(x - 1, y - 2, 0xfff0a0);
  // lion-gold chevron
  p.line(x - 3, y + 2, x, y + 4, 0xe6b23c);
  p.line(x + 3, y + 2, x, y + 4, 0xe6b23c);
}

function drawQuiver(r: Rig): void {
  const { p } = r;
  const x = r.tx - 6;
  const y = r.shY - 1;
  p.thick(x, y, x - 3, y + 10, 4, 0x6e4528);
  p.line(x + 1, y, x - 2, y + 10, 0x8f6038);
  // fletching
  for (let i = 0; i < 3; i++) {
    p.set(x + i - 1, y - 2 - (i % 2), 0xffffff);
    p.set(x + i - 1, y - 1, 0xf07ab8);
  }
}

export /** Draw one body part on its own layer, give it an inner outline, then composite. */
function part(r: Rig, fn: (r: Rig) => void): void {
  const layer = new Pix(r.p.w, r.p.h);
  fn({ ...r, p: layer });
  layer.outline(INNER);
  r.p.blit(layer, 0, 0);
}

export function drawHero(id: HeroId, pose: Pose): Pix {
  const d = DESIGNS[id];
  let p = new Pix(HERO_W, HERO_H);
  const skin = id === 'michael' ? ([0x151930, 0x232a4e, 0x323c6c, 0x5c6cae] as [Color, Color, Color, Color]) : ramp(d.skin);
  // the big men stand taller: longer torso and legs, head higher
  // ... and Mimi, still growing, stands a little shorter
  const lift = id === 'floyd' ? 3 : id === 'michael' ? 2 : id === 'mimi' ? -2 : 0;
  // Michael's horns already reach the top of the frame, so his head stays put
  const headLift = id === 'michael' ? 0 : lift;
  const shY = SH_Y + pose.bob - lift;
  const hipY = HIP_Y + pose.bob - Math.ceil(lift / 2);
  const tx = CX + pose.lean;
  const tw = d.torsoW;
  const fSh: P = [tx + Math.floor(tw / 2) - 2, shY + 2];
  const bSh: P = [tx - Math.floor(tw / 2) + 2, shY + 2];
  const stance = id === 'floyd' ? 4 : id === 'michael' ? 3 : 2;
  const fHip: P = [CX + stance, hipY + 1];
  const bHip: P = [CX - stance, hipY + 1];
  const r: Rig = {
    p, d, id, pose, skin,
    hx: tx + 2,
    hy: HEAD_Y + pose.bob - headLift,
    shY, hipY, tx,
    fSh, bSh,
    // Floyd's big arms hang wider so they do not hide his chest
    fHand: [fSh[0] + pose.fHand[0] + (id === 'floyd' ? 3 : 0), fSh[1] + pose.fHand[1]],
    bHand: [bSh[0] + pose.bHand[0] - (id === 'floyd' ? 2 : 0), bSh[1] + pose.bHand[1]],
    fHip, bHip,
    fFoot: [fHip[0] + pose.fFoot[0], GROUND - pose.fFoot[1]],
    bFoot: [bHip[0] + pose.bFoot[0], GROUND - pose.bFoot[1]],
  };
  // keep legs inside the frame when bobbing up
  if (pose.bob < 0) {
    r.fFoot[1] = Math.min(r.fFoot[1], GROUND);
    r.bFoot[1] = Math.min(r.bFoot[1], GROUND);
  }

  // 1. things behind the body
  if (pose.smear !== undefined) drawSmear(r, pose.smear);
  if (id === 'alisha') drawQuiver(r);
  // 2. back arm
  drawArm(r, bSh, r.bHand, false, SLEEVES[id] ?? null);
  // 3. legs
  drawLeg(r, bHip, r.bFoot, false);
  part(r, (q) => drawLeg(q, fHip, q.fFoot, true));
  // 4. torso and outfit
  part(r, drawTorso);
  // 5. Brooklyn's shield, held on the back arm in front of the body
  if (id === 'brooklyn' && !pose.shieldFront) drawShield(r, r.bHand[0] + 1, r.bHand[1] - 2);
  // 6. head
  part(r, drawHead);
  // 7. Brooklyn's steel pauldron over the front shoulder
  if (id === 'brooklyn') {
    const st = ramp(0xaab4c4);
    p.ellipse(fSh[0], fSh[1] - 1, 3.5, 2.5, st[2]);
    p.hline(fSh[0] - 2, fSh[0] + 2, fSh[1] - 3, st[3]);
    p.set(fSh[0] + 1, fSh[1], st[1]);
  }
  // 8. weapon, then the front arm over its grip
  drawWeapon(r, false);
  part(r, (q) => drawArm(q, fSh, q.fHand, true, SLEEVES[id] ?? null));
  if (id === 'brooklyn' && pose.shieldFront) {
    drawShield(r, r.bHand[0] + 2, r.bHand[1] - 2);
    // shield aura
    if (pose.glow > 0.5) {
      p.vline(r.bHand[0] + 10, r.bHand[1] - 9, r.bHand[1] + 6, 0x9fe3ff);
    }
  }
  if (id === 'floyd' && pose.glow > 0.9 && pose.wAng > 0) {
    // dust burst under the hammer
    for (let i = 0; i < 6; i++) p.set(r.fHand[0] + 14 + i * 2, GROUND - (i % 3), 0xd8cbb0);
  }

  if (pose.rot) p = turned(p, pose.rot, CX, SH_Y + 5, pose.raise ?? 0);
  p.outline(OUTLINE);
  return p;
}

/** The same picture turned about a point. Nearest pixel, so it stays pixel art. */
function turned(src: Pix, a: number, cx: number, cy: number, raise: number): Pix {
  const out = new Pix(src.w, src.h);
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      const v = src.get(cx + (x - cx) * c + (y - cy) * s, cy - (x - cx) * s + (y - cy) * c);
      if (v !== -1) out.set(x, y - raise, v);
    }
  }
  return out;
}

const TRAILS: Partial<Record<Design['weapon'], [number, Color, Color]>> = {
  sword: [20, 0xffffff, 0x9fd8ff],
  hammer: [24, 0xfff4d8, 0xe8b060],
  chain: [20, 0xfff0a0, 0xfcd116],
};

/** A crescent of light behind a fast weapon, thick at the blade and thin at the tail. */
function drawSmear(r: Rig, from: number): void {
  const t = TRAILS[r.d.weapon];
  if (!t) return;
  const [len, bright, soft] = t;
  const to = r.pose.wAng;
  const n = Math.ceil(Math.abs(to - from) * len * 1.5);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = from + (to - from) * k;
    const depth = 1 + k * 7;
    for (let d = 0; d < depth; d += 0.7) {
      // the tail breaks up into speckles
      if (k < 0.35 && (i + Math.round(d)) % 2) continue;
      r.p.set(r.fHand[0] + Math.cos(a) * (len - d), r.fHand[1] + Math.sin(a) * (len - d), d < 2 + k * 2 ? bright : soft);
    }
  }
}

export function drawHeroFrames(id: HeroId): Pix[] {
  const all = heroPoses(id);
  return (Object.keys(HERO_ANIMS) as HeroAnim[]).flatMap((name) => {
    if (all[name].length !== HERO_ANIMS[name].count) throw new Error(`${id} ${name}: ${all[name].length} frames, expected ${HERO_ANIMS[name].count}`);
    return all[name].map((p) => drawHero(id, p));
  });
}
