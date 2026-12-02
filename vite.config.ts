import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const syncServerTarget = process.env.WORSHIPFLOW_SYNC_TARGET ?? 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: {
      '/socket.io': {
        target: syncServerTarget,
        ws: true,
        changeOrigin: true,
        xfwd: true,
      },
      '/api': {
        target: syncServerTarget,
        changeOrigin: true,
        xfwd: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    proxy: {
      '/socket.io': {
        target: syncServerTarget,
        ws: true,
        changeOrigin: true,
        xfwd: true,
      },
      '/api': {
        target: syncServerTarget,
        changeOrigin: true,
        xfwd: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/test/**/*.{test,spec}.{ts,tsx}'],
    css: false,
  },
});
