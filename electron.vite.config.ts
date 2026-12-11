import { realpathSync } from 'fs';
import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

// Windows: a lowercase drive cwd (`c:\...`, e.g. the VS Code terminal) makes Rollup see one file under two ids
// and bundle main-process modules twice, which breaks `instanceof AppFailure`. Canonicalize the cwd first.
process.chdir(realpathSync.native(process.cwd()));

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src/renderer')
      }
    },
    plugins: [react()]
  }
});
