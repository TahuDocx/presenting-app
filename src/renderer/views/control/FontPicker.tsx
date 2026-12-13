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

function formatCssFontFamily(family_name: string): string {
  const needs_quotes = /\s/.test(family_name);
  const quoted = needs_quotes ? `"${family_name}"` : family_name;
  return `${quoted}, sans-serif`;
}

/**
 * Render a font-family `<Select>` combining bundled offline presentation fonts with discovered OS system fonts.
 */
export function FontPicker({ value, onChange, ariaLabel = 'Font Family' }: FontPickerProps) {
  const catalog = useControlStore((s) => s.fontCatalog);
  const current_family = extractPrimaryFontName(value);

  const options = useMemo<SelectOption[]>(() => {
    const items: SelectOption[] = [];
    const seen = new Set<string>();

    for (const family of catalog.bundled) {
      seen.add(family.toLowerCase());
      items.push({ value: family, label: `${family} (Bundled)` });
    }

    for (const family of catalog.system) {
      if (seen.has(family.toLowerCase())) {
        continue;
      }
      seen.add(family.toLowerCase());
      items.push({ value: family, label: family });
    }

    if (!seen.has(current_family.toLowerCase())) {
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
