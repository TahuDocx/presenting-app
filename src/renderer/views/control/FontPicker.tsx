/**
 * renderer/views/control/FontPicker -- Bundled offline + OS system font family picker for ElementProps.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Bundled offline fonts stay pinned first; installed system fonts remain selectable and round-trip cleanly.
 */
import { useMemo } from 'react';
import { useControlStore } from '../../model/stores/control-store';
import { Select } from '../ui';
import type { SelectOption } from '../ui';

export interface FontPickerProps {
  value: string;
  onChange: (font_family_css: string) => void;
  ariaLabel?: string;
}

/**
 * Extract the primary unquoted font family name from a CSS `fontFamily` string.
 */
export function extractPrimaryFontName(font_family?: string): string {
  if (!font_family) {
    return 'Inter';
  }
  const first = font_family.split(',')[0]?.replace(/['"]/g, '').trim();
  return first && first.length > 0 ? first : 'Inter';
}

const PINNED_FONT_PREFIX = 'pinned:';

function formatCssFontFamily(family_name: string): string {
  const clean_name = family_name.startsWith(PINNED_FONT_PREFIX)
    ? family_name.slice(PINNED_FONT_PREFIX.length)
    : family_name;
  const needs_quotes = /\s/.test(clean_name);
  const quoted = needs_quotes ? `"${clean_name}"` : clean_name;
  return `${quoted}, sans-serif`;
}

/**
 * Render a font-family `<Select>` pinning built-in offline fonts at the top and also including
 * them in the full alphabetical list alongside discovered OS system fonts.
 */
export function FontPicker({ value, onChange, ariaLabel = 'Font Family' }: FontPickerProps) {
  const catalog = useControlStore((s) => s.fontCatalog);
  const current_family = extractPrimaryFontName(value);

  const options = useMemo<SelectOption[]>(() => {
    const items: SelectOption[] = [];
    const seen_full = new Set<string>();
    const full_families: string[] = [];

    // Pin built-in app fonts at the top (prefixed value keeps Radix Select keys unique).
    for (const family of catalog.bundled) {
      items.push({ value: `${PINNED_FONT_PREFIX}${family}`, label: `${family} (Bundled)` });
      const key = family.toLowerCase();
      if (!seen_full.has(key)) {
        seen_full.add(key);
        full_families.push(family);
      }
    }

    // Build full alphabetical list combining built-in and installed device fonts.
    for (const family of catalog.system) {
      const key = family.toLowerCase();
      if (seen_full.has(key)) {
        continue;
      }
      seen_full.add(key);
      full_families.push(family);
    }

    full_families.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    for (const family of full_families) {
      items.push({ value: family, label: family });
    }

    if (!seen_full.has(current_family.toLowerCase())) {
      items.push({ value: current_family, label: `${current_family} (Custom)` });
    }

    return items;
  }, [catalog.bundled, catalog.system, current_family]);

  return (
    <Select
      ariaLabel={ariaLabel}
      options={options}
      value={current_family}
      onValueChange={(family) => onChange(formatCssFontFamily(family))}
    />
  );
}
