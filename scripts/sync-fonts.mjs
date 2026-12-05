import console from 'node:console';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';

const root_dir = resolve(process.cwd());
const fonts_out_dir = join(root_dir, 'resources', 'fonts');

const FONT_MANIFEST = [
  { family: 'inter', weights: ['400', '500', '600', '700'] },
  { family: 'noto-sans', weights: ['400', '500', '600', '700'] },
  { family: 'lora', weights: ['400', '500', '600', '700'] },
  { family: 'playfair-display', weights: ['400', '500', '600', '700'] },
  { family: 'montserrat', weights: ['400', '500', '600', '700'] },
  { family: 'bebas-neue', weights: ['400'] },
  { family: 'jetbrains-mono', weights: ['400', '500', '600', '700'] }
];

let copied_count = 0;

for (const entry of FONT_MANIFEST) {
  for (const weight of entry.weights) {
    const file_name = `${entry.family}-latin-${weight}-normal.woff2`;
    const src_path = join(root_dir, 'node_modules', '@fontsource', entry.family, 'files', file_name);
    const dst_path = join(fonts_out_dir, entry.family, file_name);
    if (!existsSync(src_path)) {
      throw new Error(`Missing bundled font source: ${src_path}`);
    }
    mkdirSync(dirname(dst_path), { recursive: true });
    copyFileSync(src_path, dst_path);
    copied_count += 1;
  }
}

console.log(`Synced ${copied_count} offline font files to resources/fonts/`);
