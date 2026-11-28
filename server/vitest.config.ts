import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Core tests live next to the code. A module's own tests live inside the module folder.
// Modules import "@platform", so tests that start the whole app need the same alias the server uses.
export default defineConfig({
  resolve: { alias: { '@platform': path.resolve(__dirname, 'src/platform/index.ts') } },
  test: { include: ['src/**/*.test.ts', '../modules/*/**/*.test.ts'] },
});
