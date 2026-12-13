/**
 * main/infra/fonts -- Offline OS system font family discovery merged with bundled presentation fonts.
 * Layer: main/infra  Rank: 1  (imports shared/types, node:child_process, node:fs/promises, node:os, node:path)
 * Invariant: Bundled offline fonts stay pinned first; OS discovery never fails startup and caches results in memory.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { BUNDLED_FONT_FAMILIES } from '../../shared/types';
import type { FontCatalog } from '../../shared/types';

const execFileAsync = promisify(execFile);

const WEIGHT_STYLE_SUFFIX_RE =
  /(?:\s+(?:Regular|Bold|Italic|Oblique|Light|Semilight|SemiLight|Medium|Semibold|SemiBold|Demibold|DemiBold|ExtraBold|UltraBold|ExtraLight|UltraLight|Thin|Black|Heavy|Condensed|Expanded|Narrow|Book|Roman|Display|Text))+$/i;
const FORMAT_PARENS_RE = /\s*\((?:TrueType|OpenType|All res|VGA res|8514 res|Plotter)\)\s*$/i;
const FONT_EXT_RE = /\.(?:ttf|otf|ttc|woff2?)$/i;

let cached_catalog: FontCatalog | null = null;

function cleanFontFamilyName(raw_name: string): string {
  const without_format = raw_name.replace(FORMAT_PARENS_RE, '').trim();
  const base_name = without_format.split('&')[0]?.trim() ?? '';
  if (!base_name) {
    return '';
  }
  const stripped = base_name.replace(WEIGHT_STYLE_SUFFIX_RE, '').trim();
  return stripped || base_name;
}

/**
 * Parse `reg query ...\Fonts` stdout into sorted unique Windows font family names.
 */
export function parseWindowsFontRegistryOutput(stdout: string): string[] {
  const seen = new Set<string>();
  const families: string[] = [];

  for (const raw_line of stdout.replace(/\r\n?/g, '\n').split('\n')) {
    const match = /^\s+(.+?)\s+REG_SZ\s+/i.exec(raw_line);
    if (!match) {
      continue;
    }
    const family = cleanFontFamilyName(match[1]);
    if (!family) {
      continue;
    }
    const key = family.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    families.push(family);
  }

  return families.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

/**
 * Merge bundled offline fonts (pinned first) with discovered OS fonts, deduplicating case-insensitively.
 */
export function mergeFontFamilies(
  bundled: readonly string[],
  system_raw: readonly string[]
): FontCatalog {
  const bundled_list = [...bundled];
  const seen = new Set(bundled_list.map((name) => name.trim().toLowerCase()));
  const system: string[] = [];

  for (const raw_name of system_raw) {
    const trimmed = raw_name.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    system.push(trimmed);
  }

  system.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  return { bundled: bundled_list, system };
}

async function discoverWindowsFonts(): Promise<string[]> {
  const keys = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
    'HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts'
  ];
  const collected: string[] = [];
  for (const reg_key of keys) {
    try {
      const { stdout } = await execFileAsync('reg', ['query', reg_key], {
        windowsHide: true,
        timeout: 4000,
        maxBuffer: 4 * 1024 * 1024
      });
      collected.push(...parseWindowsFontRegistryOutput(stdout));
    } catch {
      // Missing HKCU fonts key or restricted query is non-fatal.
    }
  }
  return collected;
}

async function discoverPosixDirFonts(dirs: readonly string[]): Promise<string[]> {
  const collected: string[] = [];
  for (const dir of dirs) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !FONT_EXT_RE.test(entry.name)) {
          continue;
        }
        const stem = entry.name.replace(FONT_EXT_RE, '').replace(/[-_]+/g, ' ');
        const cleaned = cleanFontFamilyName(stem);
        if (cleaned) {
          collected.push(cleaned);
        }
      }
    } catch {
      // Missing font directory is non-fatal.
    }
  }
  return collected;
}

async function discoverLinuxFonts(): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync('fc-list', [':', 'family'], {
      timeout: 4000,
      maxBuffer: 4 * 1024 * 1024
    });
    return stdout
      .split(/\r?\n/)
      .flatMap((line) => line.split(','))
      .map((name) => name.trim())
      .filter((name) => name.length > 0);
  } catch {
    return discoverPosixDirFonts([
      '/usr/share/fonts',
      '/usr/local/share/fonts',
      path.join(os.homedir(), '.local', 'share', 'fonts')
    ]);
  }
}

/**
 * List bundled offline fonts and installed OS system fonts (cached after first call).
 */
export async function listFontCatalog(force_refresh = false): Promise<FontCatalog> {
  if (cached_catalog && !force_refresh) {
    return cached_catalog;
  }

  let system_fonts: string[] = [];
  if (process.platform === 'win32') {
    system_fonts = await discoverWindowsFonts();
  } else if (process.platform === 'darwin') {
    system_fonts = await discoverPosixDirFonts([
      '/System/Library/Fonts',
      '/Library/Fonts',
      path.join(os.homedir(), 'Library', 'Fonts')
    ]);
  } else {
    system_fonts = await discoverLinuxFonts();
  }

  cached_catalog = mergeFontFamilies(BUNDLED_FONT_FAMILIES, system_fonts);
  return cached_catalog;
}
