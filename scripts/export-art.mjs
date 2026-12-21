// Export every procedural sprite sheet as PNG into docs/art/ for review and docs.
// Usage: node scripts/export-art.mjs [outDir] [scale]
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from './png.mjs';

const out = process.argv[2] ?? 'docs/art';
const scale = Number(process.argv[3] ?? 1);
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const mod = await server.ssrLoadModule('/src/art/catalog.ts');
  for (const { name, pix } of mod.catalog()) {
    writeFileSync(`${out}/${name}.png`, encodePng(pix.w, pix.h, pix.rgba(), scale));
    console.log(`${name}.png ${pix.w}x${pix.h}`);
  }
} finally {
  await server.close();
}
