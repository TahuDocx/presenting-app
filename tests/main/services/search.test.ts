/**
 * tests/main/services/search -- SQLite FTS5 library search tests (M15).
 * Layer: tests/main  Rank: test  (TDD suite written before main/services/search implementation)
 * Invariant: Tests real library.sqlite FTS5 with unicode61 remove_diacritics 2, NFC queries, ranking, incremental reindex, corrupt recovery, and remote lyric hits.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  querySearchIndex,
  rebuildSearchIndex,
  removeSearchItem,
  searchRemoteSongs,
  syncSearchIndex,
  upsertPresentationInIndex,
  upsertSongInIndex
} from '../../../src/main/services/search';
import {
  createNewSong,
  deleteSong,
  listSongs,
  saveSong
} from '../../../src/main/services/storage';
import {
  createPresentation,
  deletePresentation,
  savePresentation
} from '../../../src/main/services/presentations';

describe('main/services/search (M15)', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-search-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('folds_diacritics_and_case_when_searching_song_lyrics_and_titles', async () => {
    const paths = resolveDataPaths(temp_dir);
    await createNewSong(paths, {
      title: 'Kásih Setia',
      author: 'Wira Negara',
      tags: ['Penyembahan'],
      lyricsText: '[Verse 1]\nTuhan sungguh baik\nDalam hidupku'
    });
    await createNewSong(paths, {
      title: 'Amazing Grace',
      author: 'John Newton',
      tags: ['Hymn'],
      lyricsText: '[Verse 1]\nAmazing grace how sweet the sound\n[Chorus]\nKasih Tuhan kekal selamanya'
    });

    const stats = await rebuildSearchIndex(paths);
    expect(stats.songsIndexed).toBe(2);
    expect(stats.presentationsIndexed).toBe(0);

    // Search "kasih" matches both Kásih Setia (title) and Amazing Grace (lyric body), title ranked first
    const kasih_res = await querySearchIndex(paths, 'kasih', 'song');
    expect(kasih_res.songSlugs).toEqual(['kasih-setia', 'amazing-grace']);

    // Accent/NFC/NFD query "kásih" or uppercase "KASIH" matches identically
    const accented_res = await querySearchIndex(paths, 'k\u00e1sih'.normalize('NFD'), 'song');
    expect(accented_res.songSlugs).toEqual(['kasih-setia', 'amazing-grace']);

    // Lyric-only match
    const lyric_res = await querySearchIndex(paths, 'sweet the sound', 'song');
    expect(lyric_res.songSlugs).toEqual(['amazing-grace']);

    // Author and tag match
    expect((await querySearchIndex(paths, 'Newton', 'song')).songSlugs).toEqual(['amazing-grace']);
    expect((await querySearchIndex(paths, 'penyembahan', 'song')).songSlugs).toEqual(['kasih-setia']);
  });

  it('strips_section_headers_chords_and_directives_from_indexed_lyrics', async () => {
    const paths = resolveDataPaths(temp_dir);
    await createNewSong(paths, {
      title: 'Clean Lyrics Test',
      lyricsText: [
        '[Bridge]',
        '@note: Whisper softly here',
        '@dwell: 4500',
        '\\[LiteralAtSign]',
        'Through [G]many dangers [D]toils and snares'
      ].join('\n')
    });

    await rebuildSearchIndex(paths);

    // Directive keywords & section labels are not indexed as lyric words
    expect((await querySearchIndex(paths, 'Whisper', 'song')).songSlugs).toEqual([]);
    expect((await querySearchIndex(paths, 'Bridge', 'song')).songSlugs).toEqual([]);
    // Chords stripped so "many dangers" is contiguous
    expect((await querySearchIndex(paths, 'many dangers toils', 'song')).songSlugs).toEqual([
      'clean-lyrics-test'
    ]);
  });

  it('indexes_presentations_title_tags_and_slide_text', async () => {
    const paths = resolveDataPaths(temp_dir);
    await createPresentation(paths, {
      title: 'Sunday Announcements',
      tags: ['Announcements', 'Youth'],
      slides: [
        {
          sectionLabel: 'Slide 1',
          body: 'Youth Camp Registration closes Friday'
        }
      ]
    });

    const stats = await rebuildSearchIndex(paths);
    expect(stats.presentationsIndexed).toBe(1);

    const by_slide = await querySearchIndex(paths, 'Youth Camp Registration', 'presentation');
    expect(by_slide.presentationSlugs).toEqual(['sunday-announcements']);

    const by_tag = await querySearchIndex(paths, 'announcements', 'presentation');
    expect(by_tag.presentationSlugs).toEqual(['sunday-announcements']);
  });

  it('updates_index_incrementally_on_save_and_delete_and_syncs_external_changes', async () => {
    const paths = resolveDataPaths(temp_dir);
    const created = await createNewSong(paths, {
      title: 'Original Title',
      lyricsText: 'Alpha beta gamma'
    });
    await upsertSongInIndex(paths, created);

    expect((await querySearchIndex(paths, 'Alpha', 'song')).songSlugs).toEqual(['original-title']);

    // Save updated lyrics via storage (which should update index incrementally)
    const updated = await saveSong(paths, {
      slug: created.slug,
      meta: {
        title: created.title,
        maxLinesPerSlide: created.maxLinesPerSlide,
        tags: created.tags,
        collections: created.collections
      },
      lyricsRaw: '[Verse 1]\nOmega delta epsilon'
    });
    await upsertSongInIndex(paths, updated);

    expect((await querySearchIndex(paths, 'Alpha', 'song')).songSlugs).toEqual([]);
    expect((await querySearchIndex(paths, 'Omega', 'song')).songSlugs).toEqual(['original-title']);

    // Presentation incremental upsert & delete
    const pres = await createPresentation(paths, {
      title: 'Sermon Notes',
      slides: [{ body: 'Faithfulness' }]
    });
    await upsertPresentationInIndex(paths, pres);
    expect((await querySearchIndex(paths, 'Faithfulness', 'presentation')).presentationSlugs).toEqual([
      'sermon-notes'
    ]);

    await savePresentation(paths, {
      slug: pres.slug,
      title: pres.title,
      tags: pres.tags,
      collections: pres.collections,
      sections: [
        {
          id: 'sec-1',
          label: 'Slide 1',
          type: 'other',
          slides: [
            {
              id: 's1',
              lines: ['Perseverance'],
              elements: [
                { id: 't1', type: 'text', x: 0, y: 0, w: 1, h: 1, z: 1, style: {}, text: 'Perseverance' }
              ]
            }
          ]
        }
      ]
    });
    expect((await querySearchIndex(paths, 'Faithfulness', 'presentation')).presentationSlugs).toEqual([]);
    expect((await querySearchIndex(paths, 'Perseverance', 'presentation')).presentationSlugs).toEqual([
      'sermon-notes'
    ]);

    await deletePresentation(paths, pres.slug);
    await removeSearchItem(paths, 'presentation', pres.slug);
    expect((await querySearchIndex(paths, 'Perseverance', 'presentation')).presentationSlugs).toEqual([]);

    // Startup sync picks up external file writes and deletions
    await deleteSong(paths, created.slug);
    await fs.mkdir(path.join(paths.songsDir, 'external-song'), { recursive: true });
    await fs.writeFile(
      path.join(paths.songsDir, 'external-song', 'song.json'),
      JSON.stringify({ schemaVersion: 1, title: 'External Song', tags: [], collections: [] }),
      'utf8'
    );
    await fs.writeFile(
      path.join(paths.songsDir, 'external-song', 'lyrics.txt'),
      '[Verse 1]\nSynced from disk directly',
      'utf8'
    );
    await syncSearchIndex(paths);

    expect((await querySearchIndex(paths, 'Omega', 'song')).songSlugs).toEqual([]);
    expect((await querySearchIndex(paths, 'Synced from disk', 'song')).songSlugs).toEqual([
      'external-song'
    ]);
  });

  it('recovers_automatically_when_library_sqlite_is_corrupt', async () => {
    const paths = resolveDataPaths(temp_dir);
    await createNewSong(paths, {
      title: 'Resilient Song',
      lyricsText: 'Unbreakable hope'
    });
    await rebuildSearchIndex(paths);

    // Corrupt library.sqlite on disk
    await fs.writeFile(paths.libraryDb, 'not-a-valid-sqlite-database', 'utf8');

    const res = await querySearchIndex(paths, 'Unbreakable', 'song');
    expect(res.songSlugs).toEqual(['resilient-song']);
  });

  it('upgrades_remote_searchSongs_to_match_lyrics_via_fts5', async () => {
    const paths = resolveDataPaths(temp_dir);
    await createNewSong(paths, {
      title: 'Blessed Assurance',
      author: 'Fanny Crosby',
      key: 'D',
      lyricsText: '[Chorus]\nThis is my story this is my song\nPraising my Savior all the day long'
    });
    await rebuildSearchIndex(paths);

    const { songs } = await listSongs(paths);
    const hits = await searchRemoteSongs(paths, songs, 'Savior all the day');
    expect(hits).toEqual([
      {
        slug: 'blessed-assurance',
        title: 'Blessed Assurance',
        author: 'Fanny Crosby',
        key: 'D'
      }
    ]);
  });
});
