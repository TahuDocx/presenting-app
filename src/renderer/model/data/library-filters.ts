/**
 * renderer/model/data/library-filters -- Pure Library smart filters (All / Recent / Flagged / tag), collections, search, last-used labels.
 * Layer: renderer/model/data  Rank: 2  (imports shared/types only; NEVER imports model/stores)
 * Invariant: Pure and non-mutating; tag and collection matching is case-insensitive.
 */
import type { SongSummary } from '../../../shared/types';

export const RECENT_SONG_LIMIT = 20;

export type LibrarySmartFilter =
  { kind: 'all' } | { kind: 'recent' } | { kind: 'flagged' } | { kind: 'tag'; tag: string };

export interface SongFilterOptions {
  smart: LibrarySmartFilter;
  collection: string | null;
  query: string;
  matchedSlugs?: readonly string[] | null;
}

export interface CollectionCount {
  name: string;
  count: number;
}

function uniqueCaseInsensitive(values: readonly string[]): Map<string, string> {
  const by_key = new Map<string, string>();
  for (const value of values) {
    const key = value.trim().toLowerCase();
    if (key && !by_key.has(key)) {
      by_key.set(key, value.trim());
    }
  }
  return by_key;
}

function byName(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

/**
 * Return every tag used by `songs`, deduplicated case-insensitively (first spelling wins), sorted by name.
 */
export function collectSongTags(songs: readonly SongSummary[]): string[] {
  return [...uniqueCaseInsensitive(songs.flatMap((item) => item.tags)).values()].sort(byName);
}

/**
 * Return every collection used by `songs` with how many songs it holds, sorted by name.
 */
export function collectSongCollections(songs: readonly SongSummary[]): CollectionCount[] {
  const names = uniqueCaseInsensitive(songs.flatMap((item) => item.collections));
  return [...names.entries()]
    .map(([key, name]) => ({
      name,
      count: songs.filter((item) =>
        item.collections.some((entry) => entry.trim().toLowerCase() === key)
      ).length
    }))
    .sort((a, b) => byName(a.name, b.name));
}

function hasValue(values: readonly string[], wanted: string): boolean {
  const key = wanted.trim().toLowerCase();
  return values.some((value) => value.trim().toLowerCase() === key);
}

function matchesQuery(song: SongSummary, query: string): boolean {
  const haystack = `${song.title} ${song.author ?? ''} ${song.key ?? ''} ${song.ccli ?? ''} ${song.tags.join(' ')} ${song.slug}`;
  return haystack.toLowerCase().includes(query);
}

/**
 * Apply the smart filter, optional collection, and free-text query to `songs`.
 * `recent` keeps only presented songs, newest first, capped at `RECENT_SONG_LIMIT`; other filters keep input order.
 */
export function filterSongs(
  songs: readonly SongSummary[],
  options: SongFilterOptions
): SongSummary[] {
  const query = options.query.trim().toLowerCase();
  const smart = options.smart;
  const fts_order =
    query && Array.isArray(options.matchedSlugs)
      ? new Map(options.matchedSlugs.map((slug, idx) => [slug, idx]))
      : null;
  const filtered = songs.filter((item) => {
    if (options.collection !== null && !hasValue(item.collections, options.collection)) {
      return false;
    }
    if (fts_order) {
      if (!fts_order.has(item.slug)) {
        return false;
      }
    } else if (query && !matchesQuery(item, query)) {
      return false;
    }
    switch (smart.kind) {
      case 'recent':
        return Boolean(item.lastPresentedAt);
      case 'flagged':
        return item.corrupt === true;
      case 'tag':
        return hasValue(item.tags, smart.tag);
      case 'all':
        return true;
    }
  });
  if (smart.kind === 'recent') {
    return filtered
      .sort((a, b) => (b.lastPresentedAt ?? '').localeCompare(a.lastPresentedAt ?? ''))
      .slice(0, RECENT_SONG_LIMIT);
  }
  if (fts_order) {
    return filtered.sort(
      (a, b) => (fts_order.get(a.slug) ?? 0) - (fts_order.get(b.slug) ?? 0)
    );
  }
  return filtered;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Format a song's `lastPresentedAt` ISO timestamp for the Songs table LAST USED column, by local calendar day:
 * `Today`, `Yesterday`, `N days ago` (2–6), `Dec 5` (same year) or `Dec 8, 2025`; `—` when missing or invalid.
 * Side effect: none (pure; `now` is passed in).
 */
export function formatLastUsed(last_presented_at: string | undefined, now: Date): string {
  if (!last_presented_at) {
    return '—';
  }
  const when = new Date(last_presented_at);
  if (Number.isNaN(when.getTime())) {
    return '—';
  }
  const startOfDay = (date: Date): number =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const day_diff = Math.round((startOfDay(now) - startOfDay(when)) / DAY_MS);
  if (day_diff === 0) {
    return 'Today';
  }
  if (day_diff === 1) {
    return 'Yesterday';
  }
  if (day_diff >= 2 && day_diff <= 6) {
    return `${day_diff} days ago`;
  }
  const label = `${SHORT_MONTHS[when.getMonth()]} ${when.getDate()}`;
  return when.getFullYear() === now.getFullYear() ? label : `${label}, ${when.getFullYear()}`;
}
