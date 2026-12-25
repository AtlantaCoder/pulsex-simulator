import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
const p = (s: string) => fileURLToPath(new URL(s, import.meta.url));
export default defineConfig({
  resolve: {
    alias: { '@engine': p('engine/src/index.ts'), '@client': p('client/src/') },
  },
  test: {
    include: [
      'engine/**/*.test.ts',
      'server/**/*.test.ts',
      'client/**/*.{test,spec}.{ts,tsx}',
      'tests/**/*.{test,spec}.{ts,tsx}',
    ],
    exclude: ['tests/e2e/**', '**/node_modules/**', '**/dist/**'],
    environment: 'node',
    maxWorkers: 2,
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
