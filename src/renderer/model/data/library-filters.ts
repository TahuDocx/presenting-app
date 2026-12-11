/**
 * renderer/model/data/library-filters -- Pure Library smart filters (All / Recent / Flagged / tag), collections, search.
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
  const filtered = songs.filter((item) => {
    if (options.collection !== null && !hasValue(item.collections, options.collection)) {
      return false;
    }
    if (query && !matchesQuery(item, query)) {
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
  if (smart.kind !== 'recent') {
    return filtered;
  }
  return filtered
    .sort((a, b) => (b.lastPresentedAt ?? '').localeCompare(a.lastPresentedAt ?? ''))
    .slice(0, RECENT_SONG_LIMIT);
}
