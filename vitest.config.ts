import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@frontend': path.resolve(__dirname, 'frontend'),
      '@backend': path.resolve(__dirname, 'backend'),
      '@': path.resolve(__dirname, 'src'),
      cn: path.resolve(__dirname, 'frontend/lib/utils.ts'),
    },
  },
  test: {
    include: ['backend/__tests__/**/*.test.ts'],
  },
});
