import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const electron_bin = require('electron');
const vitest_bin = resolve('node_modules/vitest/vitest.mjs');
const extra_args = process.argv.slice(2);

const result = spawnSync(
  electron_bin,
  [vitest_bin, 'run', '--project', 'main', ...extra_args],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1'
    }
  }
);

process.exit(result.status ?? 1);
