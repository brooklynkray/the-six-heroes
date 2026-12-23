/**
 * A tiny pixel canvas that runs anywhere (browser or Node tests).
 *
 * All game art is authored in code on top of this: heroes, enemies, tiles,
 * backgrounds, UI chrome and the bitmap font. Colours are 0xRRGGBB numbers;
 * -1 means transparent. Nothing here anti-aliases, so every pixel is placed
 * on purpose.
 */
export type Color = number;
export const CLEAR = -1;

export class Pix {
  readonly w: number;
  readonly h: number;
  /** One entry per pixel: 0xRRGGBB, or CLEAR. */
  readonly px: Int32Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Int32Array(w * h).fill(CLEAR);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x: number, y: number): Color {
    x = Math.round(x);
    y = Math.round(y);
    return this.inside(x, y) ? this.px[y * this.w + x] : CLEAR;
  }

  set(x: number, y: number, c: Color): void {
    x = Math.round(x);
    y = Math.round(y);
    if (this.inside(x, y)) this.px[y * this.w + x] = c;
  }

  /** Set only where something is already drawn (for shading inside a shape). */
  paint(x: number, y: number, c: Color): void {
    if (this.get(x, y) !== CLEAR) this.set(x, y, c);
  }

  rect(x: number, y: number, w: number, h: number, c: Color): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  hline(x0: number, x1: number, y: number, c: Color): void {
    const a = Math.min(x0, x1);
    const b = Math.max(x0, x1);
    for (let x = a; x <= b; x++) this.set(x, y, c);
  }

  vline(x: number, y0: number, y1: number, c: Color): void {
    const a = Math.min(y0, y1);
    const b = Math.max(y0, y1);
    for (let y = a; y <= b; y++) this.set(x, y, c);
  }

  /** Bresenham line. */
  line(x0: number, y0: number, x1: number, y1: number, c: Color): void {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** A line with a square brush of the given width. */
  thick(x0: number, y0: number, x1: number, y1: number, width: number, c: Color): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    const r0 = -Math.floor((width - 1) / 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      for (let j = 0; j < width; j++) for (let i = 0; i < width; i++) this.set(x + r0 + i, y + r0 + j, c);
    }
  }

  /** Filled ellipse centred on (cx, cy). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx + 0.35);
        const ny = (y - cy) / (ry + 0.35);
        if (nx * nx + ny * ny <= 1) this.set(x, y, c);
      }
    }
  }

  /** Ellipse outline only. */
  ring(cx: number, cy: number, rx: number, ry: number, c: Color): void {
    const n = Math.ceil((rx + ry) * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.set(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, c);
    }
  }

  /** Fill a polygon (even-odd rule) given as [x0,y0,x1,y1,...]. */
  poly(points: number[], c: Color): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < points.length; i += 2) {
      minY = Math.min(minY, points[i]);
      maxY = Math.max(maxY, points[i]);
    }
    const n = points.length / 2;
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < n; i++) {
        const ax = points[i * 2];
        const ay = points[i * 2 + 1];
        const bx = points[((i + 1) % n) * 2];
        const by = points[((i + 1) % n) * 2 + 1];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) {
          xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, c);
      }
    }
  }

  /** Copy another canvas in, skipping transparent pixels. */
  blit(src: Pix, dx: number, dy: number, flipX = false): void {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const c = src.px[y * src.w + (flipX ? src.w - 1 - x : x)];
        if (c !== CLEAR) this.set(dx + x, dy + y, c);
      }
    }
  }

  /**
   * Add a one-pixel outline around everything drawn. `diagonal` also fills
   * corner neighbours for a heavier, rounder outline.
   */
  outline(c: Color, diagonal = false): void {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.px[y * this.w + x] !== CLEAR) continue;
        const n =
          this.get(x - 1, y) !== CLEAR ||
          this.get(x + 1, y) !== CLEAR ||
          this.get(x, y - 1) !== CLEAR ||
          this.get(x, y + 1) !== CLEAR ||
          (diagonal &&
            (this.get(x - 1, y - 1) !== CLEAR ||
              this.get(x + 1, y - 1) !== CLEAR ||
              this.get(x - 1, y + 1) !== CLEAR ||
              this.get(x + 1, y + 1) !== CLEAR));
        if (n) add.push(y * this.w + x);
      }
    }
    for (const i of add) this.px[i] = c;
  }

  /** Replace one exact colour with another everywhere. */
  swap(from: Color, to: Color): void {
    for (let i = 0; i < this.px.length; i++) if (this.px[i] === from) this.px[i] = to;
  }

  clone(): Pix {
    const p = new Pix(this.w, this.h);
    p.px.set(this.px);
    return p;
  }

  /** Count drawn pixels (used by tests to make sure frames are not empty). */
  filled(): number {
    let n = 0;
    for (const c of this.px) if (c !== CLEAR) n++;
    return n;
  }

  /** Bounding box of drawn pixels, or null when empty. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.px[y * this.w + x] === CLEAR) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
    return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  /** RGBA bytes, ready for ImageData. */
  rgba(): Uint8ClampedArray {
    const out = new Uint8ClampedArray(this.w * this.h * 4);
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i];
      if (c === CLEAR) continue;
      out[i * 4] = (c >> 16) & 255;
      out[i * 4 + 1] = (c >> 8) & 255;
      out[i * 4 + 2] = c & 255;
      out[i * 4 + 3] = 255;
    }
    return out;
  }
}

/** Lay frames side by side into one sprite sheet, starting a new row every `cols`. */
export function sheet(frames: Pix[], cols = frames.length): Pix {
  if (frames.length === 0) throw new Error('sheet() needs at least one frame');
  const { w, h } = frames[0];
  const out = new Pix(w * Math.min(cols, frames.length), h * Math.ceil(frames.length / cols));
  frames.forEach((f, i) => {
    if (f.w !== w || f.h !== h) throw new Error('all frames in a sheet must be the same size');
    out.blit(f, (i % cols) * w, Math.floor(i / cols) * h);
  });
  return out;
}

/** Small deterministic random generator so procedural art is identical every load. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Mix two colours. t=0 gives a, t=1 gives b. */
export function mix(a: Color, b: Color, t: number): Color {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Four-step shade ramp from one base colour: [shadow, dark, base, light]. */
export function ramp(base: Color, shadowTint: Color = 0x1a1030, lightTint: Color = 0xfff4dc): [Color, Color, Color, Color] {
  return [mix(base, shadowTint, 0.55), mix(base, shadowTint, 0.28), base, mix(base, lightTint, 0.35)];
}
