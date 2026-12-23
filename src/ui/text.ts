import Phaser from 'phaser';
import { FONTS } from '../art/textures';

export type FontName = keyof typeof FONTS;

/** Crisp pixel text. Everything is upper-cased: the font is a classic all-caps console face. */
export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  opts: { font?: FontName; scale?: number; align?: 'left' | 'center' | 'right'; depth?: number } = {},
): Phaser.GameObjects.BitmapText {
  const t = scene.add.bitmapText(x, y, FONTS[opts.font ?? 'white'], str.toUpperCase());
  t.setScale(opts.scale ?? 1);
  if (opts.align === 'center') t.setOrigin(0.5, 0);
  else if (opts.align === 'right') t.setOrigin(1, 0);
  if (opts.depth !== undefined) t.setDepth(opts.depth);
  return t;
}

/** Minutes and seconds: 3:07 */
export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Word-wrap to a column count (the font is monospaced). */
export function wrap(str: string, cols: number): string {
  const out: string[] = [];
  for (const para of str.split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      if ((line + ' ' + w).trim().length > cols) {
        out.push(line.trim());
        line = w;
      } else line += ' ' + w;
    }
    out.push(line.trim());
  }
  return out.join('\n');
}
