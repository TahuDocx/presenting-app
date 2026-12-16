/**
 * tests/renderer/lib/library-filters -- Unit tests for Library smart-filter predicates, tag and collection lists.
 * Layer: tests/renderer  Rank: test  (verifies renderer/model/data/library-filters)
 * Invariant: Pure functions; never mutate the song list they receive.
 */
import { describe, expect, it } from 'vitest';
import {
  RECENT_SONG_LIMIT,
  collectSongCollections,
  collectSongTags,
  filterSongs,
  formatLastUsed
} from '../../../src/renderer/model/data/library-filters';
import type { SongSummary } from '../../../src/shared/types';

function song(slug: string, extra: Partial<SongSummary> = {}): SongSummary {
  return { slug, title: slug, tags: [], collections: [], slideCount: 1, ...extra };
}

const SONGS: SongSummary[] = [
  song('amazing-grace', {
    tags: ['Hymn', 'Sunday'],
    collections: ['Sunday Worship'],
    lastPresentedAt: '2026-12-10T09:00:00.000Z'
  }),
  song('broken', { corrupt: true }),
  song('goodness-of-god', {
    author: 'Bethel',
    tags: ['sunday'],
    collections: ['sunday worship', 'Youth'],
    lastPresentedAt: '2026-12-11T09:00:00.000Z'
  }),
  song('living-hope', { tags: ['Easter'] })
];

const NO_FILTER = { smart: { kind: 'all' as const }, collection: null, query: '' };

describe('renderer/model/data/library-filters', () => {
  it('collects_tags_case_insensitively_keeping_first_spelling_sorted', () => {
    expect(collectSongTags(SONGS)).toEqual(['Easter', 'Hymn', 'Sunday']);
  });

  it('collects_collections_with_counts_case_insensitively_sorted', () => {
    expect(collectSongCollections(SONGS)).toEqual([
      { name: 'Sunday Worship', count: 2 },
      { name: 'Youth', count: 1 }
    ]);
  });

  it('filters_all_tag_flagged_and_recent_newest_first', () => {
    const slugs = (list: SongSummary[]) => list.map((item) => item.slug);
    expect(slugs(filterSongs(SONGS, NO_FILTER))).toEqual([
      'amazing-grace',
      'broken',
      'goodness-of-god',
      'living-hope'
    ]);
    expect(
      slugs(filterSongs(SONGS, { ...NO_FILTER, smart: { kind: 'tag', tag: 'SUNDAY' } }))
    ).toEqual(['amazing-grace', 'goodness-of-god']);
    expect(slugs(filterSongs(SONGS, { ...NO_FILTER, smart: { kind: 'flagged' } }))).toEqual([
      'broken'
    ]);
    expect(slugs(filterSongs(SONGS, { ...NO_FILTER, smart: { kind: 'recent' } }))).toEqual([
      'goodness-of-god',
      'amazing-grace'
    ]);
  });

  it('combines_collection_and_search_query_with_the_smart_filter', () => {
    const slugs = (list: SongSummary[]) => list.map((item) => item.slug);
    expect(slugs(filterSongs(SONGS, { ...NO_FILTER, collection: 'youth' }))).toEqual([
      'goodness-of-god'
    ]);
    expect(
      slugs(filterSongs(SONGS, { ...NO_FILTER, collection: 'Sunday Worship', query: 'bethel' }))
    ).toEqual(['goodness-of-god']);
    expect(slugs(filterSongs(SONGS, { ...NO_FILTER, query: 'easter' }))).toEqual(['living-hope']);
  });

  it('caps_recent_at_the_limit_and_never_mutates_input', () => {
    const many = Array.from({ length: RECENT_SONG_LIMIT + 5 }, (_unused, index) =>
      song(`s-${index}`, { lastPresentedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString() })
    );
    const before = many.map((item) => item.slug);
    const recent = filterSongs(many, { ...NO_FILTER, smart: { kind: 'recent' } });
    expect(recent).toHaveLength(RECENT_SONG_LIMIT);
    expect(recent[0].slug).toBe(`s-${RECENT_SONG_LIMIT + 4}`);
    expect(many.map((item) => item.slug)).toEqual(before);
  });

  it('formats_last_used_as_today_yesterday_days_ago_or_short_date_in_local_time', () => {
    const now = new Date(2026, 11, 12, 10, 30);
    const at = (year: number, month: number, day: number, hour = 9): string =>
      new Date(year, month, day, hour).toISOString();

    expect(formatLastUsed(undefined, now)).toBe('—');
    expect(formatLastUsed('not-a-date', now)).toBe('—');
    expect(formatLastUsed(at(2026, 11, 12, 0), now)).toBe('Today');
    expect(formatLastUsed(at(2026, 11, 12, 23), now)).toBe('Today');
    expect(formatLastUsed(at(2026, 11, 11, 23), now)).toBe('Yesterday');
    expect(formatLastUsed(at(2026, 11, 10), now)).toBe('2 days ago');
    expect(formatLastUsed(at(2026, 11, 6), now)).toBe('6 days ago');
    expect(formatLastUsed(at(2026, 11, 5), now)).toBe('Dec 5');
    expect(formatLastUsed(at(2025, 11, 8), now)).toBe('Dec 8, 2025');
  });

  it('orders_songs_by_fts_matched_slugs_while_respecting_collection_and_smart_filters', () => {
    const items = [
      song('alpha', { title: 'Alpha', collections: ['Sunday'] }),
      song('beta', { title: 'Beta', collections: ['Youth'] }),
      song('gamma', { title: 'Gamma', collections: ['Sunday'] })
    ];

    const by_fts = filterSongs(items, {
      smart: { kind: 'all' },
      collection: null,
      query: 'lyric match',
      matchedSlugs: ['gamma', 'alpha']
    });
    expect(by_fts.map((s) => s.slug)).toEqual(['gamma', 'alpha']);

    const with_collection = filterSongs(items, {
      smart: { kind: 'all' },
      collection: 'Sunday',
      query: 'lyric match',
      matchedSlugs: ['beta', 'gamma', 'alpha']
    });
    expect(with_collection.map((s) => s.slug)).toEqual(['gamma', 'alpha']);
  });
});
