import type { Cell, EntityDef, EntityType, LevelData, LevelLayout, Section } from './types';

/**
 * A small helper for authoring levels in code. Coordinates are in tiles,
 * x to the right, y downwards, ranges inclusive.
 */
export class LevelBuilder {
  readonly w: number;
  readonly h: number;
  private rows: Cell[][];
  private ents: EntityDef[] = [];
  private secs: Section[] = [];

  constructor(w: number, h: number, fill: Cell = '.') {
    this.w = w;
    this.h = h;
    this.rows = Array.from({ length: h }, () => Array<Cell>(w).fill(fill));
  }

  get(x: number, y: number): Cell {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return '#';
    return this.rows[y][x];
  }

  fill(x0: number, y0: number, x1: number, y1: number, c: Cell): this {
    for (let y = Math.max(0, y0); y <= Math.min(this.h - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++) this.rows[y][x] = c;
    }
    return this;
  }

  /** Solid ground from row `top` down to the bottom of the map. */
  ground(x0: number, x1: number, top: number, c: Cell = '#', bottom = this.h - 1): this {
    return this.fill(x0, top, x1, bottom, c);
  }

  air(x0: number, y0: number, x1: number, y1: number): this {
    return this.fill(x0, y0, x1, y1, '.');
  }

  /** One-way plank platform. */
  plank(x: number, y: number, w: number): this {
    return this.fill(x, y, x + w - 1, y, '=');
  }

  /** Solid block platform. */
  block(x: number, y: number, w: number, h = 1, c: Cell = '#'): this {
    return this.fill(x, y, x + w - 1, y + h - 1, c);
  }

  spikes(x0: number, x1: number, y: number): this {
    return this.fill(x0, y, x1, y, '^');
  }

  add(type: EntityType, x: number, y: number, extra: Partial<EntityDef> = {}): this {
    this.ents.push({ type, x, y, ...extra });
    return this;
  }

  /** A row of coins floating at row y. */
  coins(x0: number, x1: number, y: number, secret = false): this {
    for (let x = x0; x <= x1; x++) this.add('coin', x, y, secret ? { secret } : {});
    return this;
  }

  /** Coins along a jump arc, a classic hint for where to jump. */
  coinArc(x0: number, y: number, n: number, height = 3): this {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      this.add('coin', x0 + i, y - Math.round(Math.sin(t * Math.PI) * height));
    }
    return this;
  }

  /** A gravity lift: stand in the beam (columns x0..x0+w-1) at row `bottom` and float up to row `top`. */
  lift(x0: number, w: number, top: number, bottom: number): this {
    return this.add('lift', x0, bottom, { w, to: top });
  }

  /** A floating platform w wide with its top at row y, gliding dx, dy tiles and back. */
  mover(x: number, y: number, w: number, dx: number, dy: number): this {
    return this.add('mover', x, y, { w, dx, dy });
  }

  /** A laser in column x, from row `top` down to row `bottom`; `phase` staggers neighbours. */
  laser(x: number, top: number, bottom: number, phase = 0): this {
    return this.add('laser', x, bottom, { to: top, phase });
  }

  /** Stone slabs w wide, top at row y, that crumble a moment after you stand on them. */
  crumble(x: number, y: number, w: number): this {
    return this.add('crumble', x, y, { w });
  }

  /** A taiko drum standing in row y (feet row) that bounces you up to row `apex`. */
  drum(x: number, y: number, apex: number): this {
    return this.add('drum', x, y, { to: apex });
  }

  /** Gusts across columns x0..x1, rows top..bottom, blowing `dir` (+1 right, -1 left). */
  wind(x0: number, x1: number, top: number, bottom: number, dir: number, phase = 0): this {
    return this.add('wind', x0, bottom, { w: x1 - x0 + 1, to: top, dx: dir, phase });
  }

  /** Water in columns x0..x1 from its surface at row `top` down to row `bottom`; `fall` rows lower at low tide. */
  water(x0: number, x1: number, top: number, bottom: number, fall = 0, phase = 0): this {
    return this.add('water', x0, bottom, { w: x1 - x0 + 1, to: top, dy: fall, phase });
  }

  section(name: string, x0: number, x1: number, bg: Section['bg'], world?: Section['world']): this {
    this.secs.push(world ? { name, x0, x1, bg, world } : { name, x0, x1, bg });
    return this;
  }

  build(id: string, name: string, layout: LevelLayout, rules?: LevelData['rules']): LevelData {
    return {
      id,
      name,
      rules,
      width: this.w,
      height: this.h,
      layout,
      grid: this.rows.map((r) => r.join('')),
      entities: [...this.ents],
      sections: [...this.secs],
    };
  }
}
