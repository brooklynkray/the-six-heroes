import { describe, it, expect } from 'vitest';
import { catalog, portraitCatalog } from '../src/art/catalog';
import { HERO_ORDER } from '../src/characters/definitions';
import { CLEAR } from '../src/art/pix';
import { HERO_ANIMS } from '../src/art/heroes';

const HERO_FRAMES = Object.values(HERO_ANIMS).reduce((n, a) => n + a.count, 0);

describe('generated art', () => {
  const all = [...catalog(), ...portraitCatalog()];
  it('has every hero, enemy and the logo', () => {
    const names = new Set(all.map((e) => e.name));
    for (const id of HERO_ORDER) {
      expect(names.has(`hero-${id}`)).toBe(true);
      expect(names.has(`portrait-${id}`)).toBe(true);
    }
    for (const n of ['snake', 'skeleton', 'bat', 'spider', 'boss', 'alien', 'tiles', 'tiles-space', 'logo', 'ribbon', 'bg-castle', 'bg-space', 'bg-station']) expect(names.has(n)).toBe(true);
  });
  it('draws something in every frame of every sheet', () => {
    for (const e of all) {
      const cols = Math.floor(e.pix.w / e.frameW);
      const rows = Math.floor(e.pix.h / e.frameH);
      // the last row of a hero sheet may be part empty
      const count = e.name.startsWith('hero-') ? HERO_FRAMES : cols * rows;
      for (let f = e.name.startsWith('tiles') ? 1 : 0; f < count; f++) {
        const fx = (f % cols) * e.frameW;
        const fy = Math.floor(f / cols) * e.frameH;
        let n = 0;
        for (let y = 0; y < e.frameH && !n; y++) for (let x = 0; x < e.frameW; x++) if (e.pix.get(fx + x, fy + y) !== CLEAR) { n++; break; }
        expect(n, `${e.name} frame ${f} is empty`).toBeGreaterThan(0);
      }
    }
  });
  it('hero animations stay inside their sheets', () => {
    for (const e of all.filter((x) => x.name.startsWith('hero-'))) {
      const frames = (e.pix.w / e.frameW) * (e.pix.h / e.frameH);
      for (const [, a] of Object.entries(HERO_ANIMS)) {
        expect(a.start + a.count).toBeLessThanOrEqual(frames);
      }
    }
  });
});
