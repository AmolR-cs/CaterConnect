import { defineConfig } from 'vitest/config';

/** Pure unit tests (no database). Run with: npm run test:unit */
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-not-used-in-development',
    },
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    passWithNoTests: true,
  },
});
