/**
 * Enemy and boss sprites, drawn in code to match the heroes: same outline,
 * same shading ramps, facing right (flipped at runtime).
 */
import { Pix, ramp, mix, type Color } from './pix';

const OUTLINE = 0x120c18;

export interface SheetSpec {
  frameW: number;
  frameH: number;
  frames: Pix[];
  anims: Record<string, { start: number; count: number; fps: number; repeat: number }>;
}

// ---------------------------------------------------------------------------
// Snake: purple, orange eyes, slithers and lunges
// ---------------------------------------------------------------------------
function snakeFrame(phase: number, lunge: number, hurt: boolean, variant: 'purple' | 'frost'): Pix {
  const p = new Pix(40, 24);
  const body = ramp(variant === 'purple' ? 0x6a4bb0 : 0x4aa0c8);
  const belly = variant === 'purple' ? 0xd8b8e8 : 0xd8f4ff;
  const pts: [number, number][] = [];
  // tail on the left, head raised on the right
  for (let i = 0; i <= 26; i++) {
    const x = 4 + i;
    const amp = i < 20 ? 2 : 0;
    const y = 19 - Math.sin(i * 0.5 + phase) * amp;
    pts.push([x, y]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const w = i < 4 ? 2 : i < 10 ? 3 : 4;
    p.thick(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, body[2]);
  }
  // neck rising up
  const nx = 30 + lunge * 4;
  const ny = 12 - lunge;
  p.thick(30, 18, nx, ny + 2, 4, body[2]);
  // underbelly and pattern
  for (let i = 4; i < pts.length; i++) {
    p.paint(pts[i][0], pts[i][1] + 1, belly);
    if (i % 4 === 0) p.paint(pts[i][0], pts[i][1] - 1, body[0]);
    if (i % 4 === 1) p.paint(pts[i][0], pts[i][1] - 2, body[3]);
  }
  // head
  p.ellipse(nx + 2, ny, 4, 3, body[2]);
  p.hline(nx, nx + 4, ny - 3, body[3]);
  p.set(nx + 3, ny - 1, hurt ? 0xffffff : 0xffa424);
  p.set(nx + 4, ny - 1, 0x2a0a00);
  // flicking tongue
  if (phase % 2 < 1 || lunge > 0) {
    p.line(nx + 6, ny + 1, nx + 9, ny + 1, 0xe8425a);
    p.set(nx + 10, ny, 0xe8425a);
    p.set(nx + 10, ny + 2, 0xe8425a);
  }
  p.outline(OUTLINE);
  return p;
}

export function snakeSheet(variant: 'purple' | 'frost'): SheetSpec {
  const frames: Pix[] = [];
  for (let i = 0; i < 4; i++) frames.push(snakeFrame((i / 4) * Math.PI * 2, 0, false, variant));
  frames.push(snakeFrame(0, 1, false, variant));
  frames.push(snakeFrame(0.5, 2, false, variant));
  frames.push(snakeFrame(0, 0, true, variant));
  return {
    frameW: 40, frameH: 24, frames,
    anims: {
      move: { start: 0, count: 4, fps: 8, repeat: -1 },
      attack: { start: 4, count: 2, fps: 8, repeat: 0 },
      hurt: { start: 6, count: 1, fps: 1, repeat: 0 },
    },
  };
}

// ---------------------------------------------------------------------------
// Skeleton: bone white, green eyes, rusty sword
// ---------------------------------------------------------------------------
function skeletonFrame(step: number, swing: number, hurt: boolean): Pix {
  const p = new Pix(48, 48);
  const bone = ramp(0xd9d4c2);
  const cx = 22;
  const g = 47;
  // legs
  const lf = Math.round(Math.sin(step) * 4);
  for (const [dx, c] of [[-lf, bone[1]], [lf, bone[2]]] as [number, Color][]) {
    p.thick(cx - 1, 34, cx - 1 + dx, 41, 2, c);
    p.thick(cx - 1 + dx, 41, cx - 1 + dx, g - 1, 2, c);
    p.rect(cx - 2 + dx, g - 1, 4, 2, c);
  }
  // pelvis
  p.rect(cx - 4, 32, 9, 3, bone[2]);
  p.set(cx, 33, bone[0]);
  // spine and ribs
  p.vline(cx, 21, 32, bone[2]);
  for (let y = 22; y <= 29; y += 2) {
    p.hline(cx - 5, cx + 5, y, bone[2]);
    p.set(cx - 5, y + 1, bone[1]);
    p.set(cx + 5, y + 1, bone[1]);
  }
  // tattered purple cloth (from the reference's caged skeleton)
  p.poly([cx - 6, 20, cx - 2, 20, cx - 5, 31, cx - 8, 28], 0x5b2a7a);
  p.set(cx - 7, 27, 0x8a4ab0);
  // back arm
  p.thick(cx - 4, 22, cx - 7, 29 - swing * 2, 2, bone[1]);
  // skull
  p.ellipse(cx + 1, 14, 6, 6, bone[2]);
  p.rect(cx - 1, 18, 7, 4, bone[2]);
  p.hline(cx - 2, cx + 4, 9, bone[3]);
  // eye sockets with green glow
  p.rect(cx + 1, 13, 2, 3, 0x1a1a1a);
  p.rect(cx + 4, 13, 2, 3, 0x1a1a1a);
  p.set(cx + 2, 14, hurt ? 0xffffff : 0x7dff6a);
  p.set(cx + 5, 14, hurt ? 0xffffff : 0x7dff6a);
  p.set(cx + 6, 17, 0x1a1a1a);
  for (let x = cx; x <= cx + 5; x += 1) p.set(x, 20, x % 2 ? 0x1a1a1a : bone[3]);
  // crack in the skull
  p.line(cx - 2, 10, cx, 13, bone[0]);
  // front arm and rusty sword
  const ang = [-2.3, -0.2, 0.8][Math.max(0, Math.min(2, swing))];
  const hx = cx + 4 + (swing === 1 ? 5 : swing === 2 ? 4 : 1);
  const hy = 26 + (swing === 0 ? -6 : swing === 2 ? 3 : 0);
  const steel = ramp(0x9a8f86);
  const tx = hx + Math.cos(ang) * 15;
  const ty = hy + Math.sin(ang) * 15;
  p.thick(hx, hy, tx, ty, 2, steel[2]);
  p.line(hx + Math.cos(ang) * 4, hy + Math.sin(ang) * 4, tx, ty, steel[3]);
  p.set(hx + Math.cos(ang) * 9, hy + Math.sin(ang) * 9, 0x8a4a2a);
  p.thick(hx - Math.sin(ang) * 3, hy + Math.cos(ang) * 3, hx + Math.sin(ang) * 3, hy - Math.cos(ang) * 3, 2, 0x7a5a3a);
  p.thick(cx + 3, 22, hx, hy, 2, bone[2]);
  p.rect(hx - 1, hy - 1, 2, 2, bone[3]);
  p.outline(OUTLINE);
  return p;
}

export function skeletonSheet(): SheetSpec {
  const frames: Pix[] = [];
  for (let i = 0; i < 4; i++) frames.push(skeletonFrame((i / 4) * Math.PI * 2, 0, false));
  for (let i = 0; i < 3; i++) frames.push(skeletonFrame(0, i, false));
  frames.push(skeletonFrame(0, 0, true));
  return {
    frameW: 48, frameH: 48, frames,
    anims: {
      move: { start: 0, count: 4, fps: 6, repeat: -1 },
      attack: { start: 4, count: 3, fps: 7, repeat: 0 },
      hurt: { start: 7, count: 1, fps: 1, repeat: 0 },
    },
  };
}

// ---------------------------------------------------------------------------
// Bat: leathery purple wings, red eyes
// ---------------------------------------------------------------------------
function batFrame(flap: number, hurt: boolean): Pix {
  const p = new Pix(32, 24);
  const fur = ramp(0x4a3a6a);
  const wing = ramp(0x6b4a8a);
  const cx = 16;
  const cy = 12;
  const wy = [-7, -2, 3, -2][flap];
  for (const s of [-1, 1]) {
    const tip: [number, number] = [cx + s * 14, cy + wy];
    p.poly([cx + s * 2, cy - 2, tip[0], tip[1], cx + s * 11, cy + 4 + wy * 0.3, cx + s * 7, cy + 2, cx + s * 4, cy + 4], wing[2]);
    p.line(cx + s * 2, cy - 2, tip[0], tip[1], wing[3]);
    p.line(cx + s * 8, cy - 1 + wy * 0.5, cx + s * 7, cy + 2, wing[1]);
  }
  p.ellipse(cx, cy + 1, 4, 4, fur[2]);
  p.set(cx - 3, cy - 4, fur[2]);
  p.set(cx + 3, cy - 4, fur[2]);
  p.set(cx - 2, cy - 3, fur[2]);
  p.set(cx + 2, cy - 3, fur[2]);
  p.set(cx - 1, cy, hurt ? 0xffffff : 0xff3a3a);
  p.set(cx + 2, cy, hurt ? 0xffffff : 0xff3a3a);
  p.set(cx, cy + 3, 0xffffff);
  p.set(cx + 1, cy + 3, 0xffffff);
  p.outline(OUTLINE);
  return p;
}

export function batSheet(): SheetSpec {
  const frames = [0, 1, 2, 3].map((i) => batFrame(i, false));
  frames.push(batFrame(1, true));
  return {
    frameW: 32, frameH: 24, frames,
    anims: {
      move: { start: 0, count: 4, fps: 12, repeat: -1 },
      hurt: { start: 4, count: 1, fps: 1, repeat: 0 },
    },
  };
}

// ---------------------------------------------------------------------------
// Spider: frost spider, dark body with ice-blue markings
// ---------------------------------------------------------------------------
function spiderFrame(step: number, hurt: boolean): Pix {
  const p = new Pix(32, 24);
  const body = ramp(0x2c2440);
  const cx = 16;
  const cy = 13;
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const ph = Math.sin(step + i * 1.3 + (s > 0 ? Math.PI : 0)) * 2;
      const kx = cx + s * (6 + i * 1.5);
      const ky = cy - 5 + ph * 0.5;
      const fx = cx + s * (9 + i * 2);
      const fy = 22 + (ph > 0 ? -1 : 0);
      p.line(cx + s * 2, cy, kx, ky, body[1]);
      p.line(kx, ky, fx, fy, body[1]);
    }
  }
  p.ellipse(cx - 1, cy + 1, 7, 5, body[2]);
  p.ellipse(cx + 6, cy + 2, 4, 3, body[2]);
  // ice markings
  p.hline(cx - 4, cx + 1, cy - 2, 0x9fe3ff);
  p.set(cx - 2, cy, 0x9fe3ff);
  p.set(cx - 2, cy + 2, 0x9fe3ff);
  p.hline(cx - 6, cx + 3, cy - 3, body[3]);
  // eyes
  for (const [x, y] of [[cx + 7, cy + 1], [cx + 9, cy + 1], [cx + 8, cy]] as [number, number][]) {
    p.set(x, y, hurt ? 0xffffff : 0xff4a4a);
  }
  p.set(cx + 10, cy + 4, 0xd8d8e8);
  p.outline(OUTLINE);
  return p;
}

export function spiderSheet(): SheetSpec {
  const frames = [0, 1, 2, 3].map((i) => spiderFrame((i / 4) * Math.PI * 2, false));
  frames.push(spiderFrame(0, true));
  return {
    frameW: 32, frameH: 24, frames,
    anims: {
      move: { start: 0, count: 4, fps: 10, repeat: -1 },
      hurt: { start: 4, count: 1, fps: 1, repeat: 0 },
    },
  };
}

// ---------------------------------------------------------------------------
// Boss: Grimfrost, the Frost Troll King
// ---------------------------------------------------------------------------
type BossPose = { step: number; arms: 'down' | 'up' | 'slam' | 'throw'; mouth: boolean; hurt: boolean; enraged: boolean };

function bossFrame(b: BossPose): Pix {
  const S = 96;
  const p = new Pix(S, S);
  const skin = ramp(b.enraged ? 0x6a8fb8 : 0x7fa6c4, 0x101830, 0xf0ffff);
  const fur = ramp(0x3a2a3a);
  const iceC = ramp(0xaee8ff, 0x204060, 0xffffff);
  const g = 95;
  const cx = 46;
  const lf = Math.round(Math.sin(b.step) * 4);
  // legs
  for (const [dx, c] of [[-10 - lf, skin[1]], [8 + lf, skin[2]]] as [number, Color][]) {
    p.thick(cx + dx, 66, cx + dx, g - 4, 10, c);
    p.rect(cx + dx - 7, g - 6, 15, 7, fur[2]);
    p.hline(cx + dx - 7, cx + dx + 7, g - 6, fur[3]);
  }
  // loincloth of dark fur
  p.poly([cx - 20, 60, cx + 20, 60, cx + 16, 76, cx - 16, 76], fur[2]);
  for (let x = cx - 16; x <= cx + 16; x += 3) p.vline(x, 70, 77 + (x % 2), fur[1]);
  // huge torso
  p.ellipse(cx, 46, 24, 20, skin[2]);
  // pale belly and chest fur
  p.ellipse(cx + 5, 52, 13, 10, mix(skin[2], skin[3], 0.45));
  for (let x = cx - 8; x <= cx + 14; x += 2) p.vline(x, 30, 33 + (x % 3), fur[2]);
  p.hline(cx - 14, cx + 18, 29, fur[3]);
  // frost crystals growing on shoulders
  for (const [x, y, h] of [[cx - 20, 30, 10], [cx - 14, 27, 13], [cx + 14, 27, 12], [cx + 20, 31, 9]] as [number, number, number][]) {
    p.poly([x - 3, y + 4, x, y - h, x + 3, y + 4], iceC[2]);
    p.line(x - 1, y + 2, x, y - h + 2, iceC[3]);
  }
  // arms
  const armSets: Record<BossPose['arms'], [number, number, number, number]> = {
    down: [cx - 30, 70, cx + 32, 70],
    up: [cx - 30, 10, cx + 30, 10],
    slam: [cx - 34, 84, cx + 36, 84],
    throw: [cx - 30, 66, cx + 34, 14],
  };
  const [lx, ly, rx, ry] = armSets[b.arms];
  p.thick(cx - 20, 38, lx, ly, 9, skin[1]);
  p.ellipse(lx, ly, 7, 6, skin[1]);
  p.thick(cx + 20, 38, rx, ry, 9, skin[2]);
  p.ellipse(rx, ry, 7, 6, skin[2]);
  p.hline(rx - 4, rx + 3, ry - 5, skin[3]);
  if (b.arms === 'throw') {
    p.ellipse(rx, ry - 9, 7, 6, iceC[2]);
    p.set(rx - 3, ry - 12, iceC[3]);
  }
  // head with a crown of ice
  const hy = 20 + (b.arms === 'slam' ? 6 : 0);
  p.ellipse(cx + 6, hy, 13, 11, skin[2]);
  p.hline(cx - 2, cx + 12, hy - 9, skin[3]);
  // brow, eyes
  p.rect(cx + 2, hy - 3, 13, 3, skin[0]);
  const eye = b.hurt ? 0xffffff : b.enraged ? 0xff5a3a : 0x6affff;
  p.rect(cx + 4, hy - 1, 3, 2, eye);
  p.rect(cx + 11, hy - 1, 3, 2, eye);
  // mouth and tusks
  if (b.mouth) {
    p.rect(cx + 4, hy + 4, 11, 5, 0x2a0a18);
    p.hline(cx + 5, cx + 13, hy + 4, 0xffffff);
  } else {
    p.hline(cx + 4, cx + 14, hy + 5, skin[0]);
  }
  p.poly([cx + 4, hy + 6, cx + 6, hy + 6, cx + 5, hy + 1], 0xf4f0e0);
  p.poly([cx + 13, hy + 6, cx + 15, hy + 6, cx + 14, hy + 1], 0xf4f0e0);
  // beard of icicles
  for (let x = cx; x <= cx + 14; x += 3) p.poly([x - 1, hy + 9, x + 1, hy + 9, x, hy + 15 + (x % 2) * 2], iceC[2]);
  // crown
  const crown = ramp(0x9fe3ff, 0x204060, 0xffffff);
  for (let i = 0; i < 5; i++) {
    const x = cx - 4 + i * 5;
    p.poly([x - 2, hy - 9, x + 2, hy - 9, x, hy - 17 - (i % 2) * 4], crown[2]);
    p.set(x, hy - 13, crown[3]);
  }
  p.hline(cx - 6, cx + 18, hy - 9, 0xf2c14e);
  p.hline(cx - 6, cx + 18, hy - 8, 0xb8862a);
  p.outline(OUTLINE);
  return p;
}

export function bossSheet(): SheetSpec {
  const frames: Pix[] = [];
  const base = { mouth: false, hurt: false, enraged: false };
  // 0-1 idle, 2-5 walk, 6-8 slam, 9-10 throw, 11 roar, 12 hurt, 13-16 enraged walk
  frames.push(bossFrame({ ...base, step: 0, arms: 'down' }));
  frames.push(bossFrame({ ...base, step: 0.3, arms: 'down' }));
  for (let i = 0; i < 4; i++) frames.push(bossFrame({ ...base, step: (i / 4) * Math.PI * 2, arms: 'down' }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'up', mouth: true }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'slam', mouth: true }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'down' }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'down' }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'throw', mouth: true }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'up', mouth: true, enraged: true }));
  frames.push(bossFrame({ ...base, step: 0, arms: 'down', hurt: true }));
  for (let i = 0; i < 4; i++) frames.push(bossFrame({ ...base, step: (i / 4) * Math.PI * 2, arms: 'down', enraged: true }));
  return {
    frameW: 96, frameH: 96, frames,
    anims: {
      idle: { start: 0, count: 2, fps: 3, repeat: -1 },
      walk: { start: 2, count: 4, fps: 6, repeat: -1 },
      slam: { start: 6, count: 3, fps: 6, repeat: 0 },
      throw: { start: 9, count: 2, fps: 5, repeat: 0 },
      roar: { start: 11, count: 1, fps: 1, repeat: 0 },
      hurt: { start: 12, count: 1, fps: 1, repeat: 0 },
      rage: { start: 13, count: 4, fps: 9, repeat: -1 },
    },
  };
}
