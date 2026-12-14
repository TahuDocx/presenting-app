/**
 * Unit tests for M19 phone-remote song search over SongSummary lists (title/author, diacritic-insensitive).
 */
import { describe, expect, it } from 'vitest';
import type { SongSummary } from '../../../src/shared/types';
import { searchSongHits } from '../../../src/main/server/library-query';

function makeSong(slug: string, title: string, extra?: Partial<SongSummary>): SongSummary {
  return { slug, title, tags: [], collections: [], slideCount: 4, ...extra };
}

const LIBRARY: SongSummary[] = [
  makeSong('way-maker', 'Way Maker', { author: 'Sinach', key: 'E' }),
  makeSong('amazing-grace', 'Amazing Grace', { author: 'John Newton', key: 'G' }),
  makeSong('kasih-setia', 'Kásih Setia'),
  makeSong('grace-alone', 'Grace Alone', { author: 'Dustin Kensrue' }),
  makeSong('broken', 'Broken Song', { corrupt: true })
];

describe('main/server/library-query', () => {
  it('matches_title_or_author_case_and_diacritic_insensitive', () => {
    expect(searchSongHits(LIBRARY, 'kasih').map((hit) => hit.slug)).toEqual(['kasih-setia']);
    expect(searchSongHits(LIBRARY, 'NEWTON').map((hit) => hit.slug)).toEqual(['amazing-grace']);
  });

  it('ranks_title_prefix_matches_before_other_matches', () => {
    expect(searchSongHits(LIBRARY, 'grace').map((hit) => hit.slug)).toEqual([
      'grace-alone',
      'amazing-grace'
    ]);
  });

  it('skips_corrupt_songs_and_returns_hit_fields_only', () => {
    expect(searchSongHits(LIBRARY, 'broken')).toEqual([]);
    expect(searchSongHits(LIBRARY, 'way')).toEqual([
      { slug: 'way-maker', title: 'Way Maker', author: 'Sinach', key: 'E' }
    ]);
  });

  it('returns_alphabetical_library_for_blank_text_capped_by_limit', () => {
    expect(searchSongHits(LIBRARY, '  ', 2).map((hit) => hit.slug)).toEqual([
      'amazing-grace',
      'grace-alone'
    ]);
  });
});
