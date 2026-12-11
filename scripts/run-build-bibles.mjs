import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const electron_bin = require('electron');
const script_path = resolve('scripts/build-bibles.ts');

const result = spawnSync(electron_bin, [script_path], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1'
  }
});

process.exit(result.status ?? 1);
