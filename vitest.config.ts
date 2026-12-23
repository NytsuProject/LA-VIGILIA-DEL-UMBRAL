import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/encounters/**/*.test.ts'],
    environment: 'node',
    // Los encuentros simulan combates enteros a 200 Hz: varios segundos cada uno en un runner lento.
    testTimeout: 30_000,
  },
});
