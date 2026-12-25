import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: here('client/'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@engine': here('engine/src/index.ts'),
      '@client': here('client/src/'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    fs: { allow: [here('./')] },
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: false },
      '/ws': { target: 'ws://127.0.0.1:4000', ws: true, changeOrigin: false },
      '/healthz': { target: 'http://127.0.0.1:4000' },
    },
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    assetsDir: 'assets',
    sourcemap: false,
  },
});
