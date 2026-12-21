import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// base './' so the build works from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  // the version shown on the title screen comes from package.json
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
