/**
 * renderer/lib/media-filter -- Pure search and type-chip filtering for the Media bin tab.
 * Layer: renderer/lib  Rank: 2  (no React, no stores)
 * Invariant: the query matches the file name only (case-insensitive, trimmed); `all` never narrows by kind.
 */
import type { MediaKind } from '../../shared/types';

/** Active type chip of the Media tab: every kind, or one media kind. */
export type MediaKindFilter = 'all' | MediaKind;

const KIND_ORDER: readonly MediaKind[] = ['video', 'image', 'audio'];
const KIND_LABELS: Record<MediaKind, string> = { video: 'Video', image: 'Image', audio: 'Audio' };

/**
 * Keep the items whose name contains `query` and whose kind matches `kind_filter`.
 * Returns the matching items in their original order.
 */
export function filterMediaItems<T extends { name: string; kind: MediaKind }>(
  items: readonly T[],
  query: string,
  kind_filter: MediaKindFilter
): T[] {
  const needle = query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (kind_filter === 'all' || item.kind === kind_filter) &&
      (needle === '' || item.name.toLowerCase().includes(needle))
  );
}

/**
 * Build the type chips for the Media tab: `All` plus every kind that occurs in `items`, in a fixed order.
 */
export function mediaKindChips(
  items: readonly { kind: MediaKind }[]
): { value: MediaKindFilter; label: string }[] {
  const present = new Set(items.map((item) => item.kind));
  const chips: { value: MediaKindFilter; label: string }[] = [{ value: 'all', label: 'All' }];
  for (const kind of KIND_ORDER) {
    if (present.has(kind)) {
      chips.push({ value: kind, label: KIND_LABELS[kind] });
    }
  }
  return chips;
}
