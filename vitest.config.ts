import { defineConfig, type UserConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react() as NonNullable<UserConfig['plugins']>[number]],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // The first test of a file also waits for its lazily loaded pages.
    testTimeout: 20000,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
