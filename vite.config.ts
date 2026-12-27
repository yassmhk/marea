import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'web',
  build: { outDir: '../dist', emptyOutDir: true },
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
});
