import { defineConfig } from 'vitest/config';

// Core tests live next to the code. A module's own tests live inside the module folder.
export default defineConfig({
  test: { include: ['src/**/*.test.ts', '../modules/*/**/*.test.ts'] },
});
