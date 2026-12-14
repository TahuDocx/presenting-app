import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: resolve(__dirname, 'src/remote'),
  base: './',
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, 'out/remote'),
    emptyOutDir: true
  }
});
