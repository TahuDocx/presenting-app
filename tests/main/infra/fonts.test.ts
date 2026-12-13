/**
 * tests/main/infra/fonts -- Unit tests for offline OS font enumeration parsing and bundled+system font catalog merging.
 * Layer: tests/main  Rank: test  (verifies main/infra/fonts Rank 1)
 * Invariant: Bundled offline fonts stay pinned first; system fonts are deduplicated case-insensitively and sorted.
 */
import { describe, expect, it } from 'vitest';
import {
  mergeFontFamilies,
  parseWindowsFontRegistryOutput
} from '../../../src/main/infra/fonts';
import { BUNDLED_FONT_FAMILIES } from '../../../src/shared/types';

describe('main/infra/fonts', () => {
  it('parses_windows_registry_font_names_stripping_format_and_weight_suffixes', () => {
    const sample_stdout = [
      'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
      '    Arial (TrueType)    REG_SZ    arial.ttf',
      '    Arial Bold (TrueType)    REG_SZ    arialbd.ttf',
      '    Arial Bold Italic (TrueType)    REG_SZ    arialbi.ttf',
      '    Segoe UI Semibold (TrueType)    REG_SZ    seguisb.ttf',
      '    Georgia Italic (TrueType)    REG_SZ    georgiai.ttf',
      '    Cascadia Mono Regular (OpenType)    REG_SZ    CascadiaMono.otf'
    ].join('\r\n');

    expect(parseWindowsFontRegistryOutput(sample_stdout)).toEqual([
      'Arial',
      'Cascadia Mono',
      'Georgia',
      'Segoe UI'
    ]);
  });

  it('merges_bundled_and_system_fonts_deduplicating_case_insensitively', () => {
    const catalog = mergeFontFamilies(BUNDLED_FONT_FAMILIES, [
      'inter',
      'Segoe UI',
      'Georgia',
      'segoe ui',
      '  ',
      'Arial',
      'Lora'
    ]);

    expect(catalog.bundled).toEqual([...BUNDLED_FONT_FAMILIES]);
    expect(catalog.system).toEqual(['Arial', 'Georgia', 'Segoe UI']);
  });
});
