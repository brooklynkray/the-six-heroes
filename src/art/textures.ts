/**
 * Turns the procedural art catalog into Phaser textures and animations.
 * Runs once in BootScene. Everything is drawn into canvases, so the game
 * ships no image files at all.
 */
import Phaser from 'phaser';
import { catalog } from './catalog';
import { Pix } from './pix';
import { buildFont, FONT_CHARS, CELL_W, CELL_H, FONT_COLS } from './font';
import { HERO_ANIMS } from './heroes';
import { HERO_ORDER } from '../characters/definitions';
import { panel } from './world';

export function pixToCanvas(p: Pix): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.putImageData(new ImageData(p.rgba() as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), 0, 0);
  return c;
}

/** Add a canvas texture with numbered frames laid out left to right. */
export function addSheet(scene: Phaser.Scene, key: string, p: Pix, fw: number, fh: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, pixToCanvas(p));
  if (!tex) return;
  const cols = Math.floor(p.w / fw);
  const rows = Math.floor(p.h / fh);
  let i = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) tex.add(i++, 0, x * fw, y * fh, fw, fh);
}

export function addPanel(scene: Phaser.Scene, w: number, h: number, fill?: number): string {
  const key = `panel-${w}x${h}-${fill ?? 'd'}`;
  if (!scene.textures.exists(key)) addSheet(scene, key, panel(w, h, fill), w, h);
  return key;
}

/** Little icons drawn from text: one character is one pixel. */
function addIcon(scene: Phaser.Scene, key: string, rows: string[], colours: Record<string, number>): void {
  const p = new Pix(rows[0].length, rows.length);
  rows.forEach((r, y) => [...r].forEach((c, x) => c in colours && p.set(x, y, colours[c])));
  addSheet(scene, key, p, p.w, p.h);
}

const STAR = [
  '.....o.....',
  '....oyo....',
  '....oyo....',
  '.oooyyyooo.',
  'oyyywyyyyyo',
  '.oyyyyyyyo.',
  '..oyyyyyo..',
  '..oyyyyyo..',
  '.oyyooyydo.',
  '.oyo..oydo.',
  '.oo....ooo.',
];
const STONE = [
  '.....oo.....',
  '....owyo....',
  '...owwyyo...',
  '..owwyyydo..',
  '.owwyyyyddo.',
  'owwyyyyydddo',
  'oyyyyyyddddo',
  '.oyyyyydddo.',
  '..oyyydddo..',
  '...oyyddo...',
  '....oydo....',
  '.....oo.....',
];

export const FONTS = { white: 'font', gold: 'font-gold', dark: 'font-dark', ice: 'font-ice' } as const;

function addFont(scene: Phaser.Scene, key: string, fill: number, shadow: number): void {
  addSheet(scene, `${key}-img`, buildFont(fill, shadow), CELL_W, CELL_H);
  const data = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: `${key}-img`,
    width: CELL_W,
    height: CELL_H,
    chars: FONT_CHARS,
    charsPerRow: FONT_COLS,
    'offset.x': 0,
    'offset.y': 0,
    'spacing.x': 0,
    'spacing.y': 0,
    lineSpacing: 2,
  });
  scene.cache.bitmapFont.add(key, data);
}

/** Soft round light used behind torches and magic (not pixel art, deliberately smooth). */
function addGlow(scene: Phaser.Scene, key: string, color: number, r: number): void {
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  const rgb = `${(color >> 16) & 255},${(color >> 8) & 255},${color & 255}`;
  g.addColorStop(0, `rgba(${rgb},0.55)`);
  g.addColorStop(0.4, `rgba(${rgb},0.22)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, r * 2, r * 2);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, c);
}

export function registerAllArt(scene: Phaser.Scene): void {
  for (const e of catalog()) addSheet(scene, e.name, e.pix, e.frameW, e.frameH);
  addIcon(scene, 'star', STAR, { o: 0x5a3208, y: 0xffd23c, w: 0xfff6c0, d: 0xe09a1c });
  addIcon(scene, 'dawn-stone', STONE, { o: 0x7a3a08, y: 0xffc23c, w: 0xfff4c8, d: 0xe8801c });
  addGlow(scene, 'glow-torch', 0xffa040, 64);
  addGlow(scene, 'glow-ice', 0x9fe3ff, 48);
  addGlow(scene, 'glow-pink', 0xff8ac8, 48);

  addFont(scene, FONTS.white, 0xffffff, 0x1a1030);
  addFont(scene, FONTS.gold, 0xffd86a, 0x4a2a00);
  addFont(scene, FONTS.dark, 0x2a1d2c, 0xc8b890);
  addFont(scene, FONTS.ice, 0xbfeeff, 0x10203a);

  const a = scene.anims;
  for (const id of HERO_ORDER) {
    for (const [name, def] of Object.entries(HERO_ANIMS)) {
      a.create({
        key: `${id}-${name}`,
        frames: a.generateFrameNumbers(`hero-${id}`, { start: def.start, end: def.start + def.count - 1 }),
        frameRate: def.fps,
        repeat: def.repeat,
      });
    }
  }
  for (const e of catalog()) {
    if (!e.anims) continue;
    for (const [name, def] of Object.entries(e.anims)) {
      a.create({
        key: `${e.name}-${name}`,
        frames: a.generateFrameNumbers(e.name, { start: def.start, end: def.start + def.count - 1 }),
        frameRate: def.fps,
        repeat: def.repeat,
      });
    }
  }
  const loop = (key: string, end: number, fps: number, start = 0) =>
    a.create({ key, frames: a.generateFrameNumbers(key, { start, end }), frameRate: fps, repeat: -1 });
  loop('torch', 3, 9);
  loop('torch-space', 3, 9);
  loop('toro', 3, 6);
  loop('ramen', 3, 6);
  loop('coin', 5, 10);
  loop('gem', 3, 6);
  loop('exit', 3, 6);
  loop('bolt', 2, 14);
  loop('banner', 2, 4);
  a.create({ key: 'checkpoint-wave', frames: a.generateFrameNumbers('checkpoint', { start: 1, end: 3 }), frameRate: 6, repeat: -1 });
  a.create({ key: 'shockwave', frames: a.generateFrameNumbers('shockwave', { start: 0, end: 2 }), frameRate: 14, repeat: 0 });
  a.create({ key: 'slash', frames: a.generateFrameNumbers('slash', { start: 0, end: 2 }), frameRate: 24, repeat: 0 });
  a.create({ key: 'spark', frames: a.generateFrameNumbers('spark', { start: 0, end: 2 }), frameRate: 20, repeat: 0 });
  a.create({ key: 'ring-lotus', frames: a.generateFrameNumbers('ring-lotus', { start: 0, end: 3 }), frameRate: 14, repeat: 0 });
  a.create({ key: 'ring-frost', frames: a.generateFrameNumbers('ring-frost', { start: 0, end: 3 }), frameRate: 14, repeat: 0 });
}
