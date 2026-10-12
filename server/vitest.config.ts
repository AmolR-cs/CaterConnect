import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-not-used-in-development',
      DB_NAME: 'caterconnect_test',
    },
    include: ['tests/api/**/*.test.ts'],
    // Test files share one MySQL test database; parallel files would truncate each other's rows.
    fileParallelism: false,
    // bcrypt cost 12 per registration makes multi-account tests slow; keep a generous ceiling.
    testTimeout: 30_000,
    passWithNoTests: true,
  },
});
