/**
 * tests/main/services/storage -- Unit tests for M3 song disk storage (lyrics.txt + song.json), ASCII slug collisions, and resilient load.
 * Layer: tests/main  Rank: test  (verifies main/services/storage)
 * Invariant: Canonical plain text/JSON lives under songs/<slug>/; corrupt song.json entries are skipped & flagged without crashing listSongs.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppFailure } from '../../../src/main/infra/error';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  CURRENT_SONG_SCHEMA_VERSION,
  createNewSong,
  deleteSong,
  duplicateSong,
  importSong,
  listSongs,
  markSongPresented,
  readSong,
  resolveSongFilePath,
  saveSong,
  setSongCollections,
  setSongSlideBackground,
  updateSongArrangement,
  updateSongProperties,
  updateSongSectionType
} from '../../../src/main/services/storage';
import type { SongMeta } from '../../../src/shared/types';

describe('main/services/storage', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-storage-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('returns_empty_list_when_songs_directory_does_not_exist', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const result = await listSongs(data_paths);

    expect(result).toEqual({ songs: [], corruptCount: 0 });
  });

  it('imports_lyrics_with_ASCII_slug_collisions_maxLinesPerSlide_and_reads_back_cleanly', async () => {
    const data_paths = resolveDataPaths(temp_dir);

    const first = await importSong(data_paths, {
      lyricsText: [
        'Title: Kásih Bapa',
        'Author: Sari Simorangkir',
        'Key: D',
        '',
        '[Bait 1]',
        '[D]Line one',
        '[G]Line two',
        '[A]Line three',
        '[D]Line four'
      ].join('\n'),
      maxLinesPerSlide: 2
    });

    expect(first.slug).toBe('kasih-bapa');
    expect(first.title).toBe('Kásih Bapa');
    expect(first.author).toBe('Sari Simorangkir');
    expect(first.key).toBe('D');
    expect(first.maxLinesPerSlide).toBe(2);
    expect(first.sections).toHaveLength(1);
    expect(first.sections[0].slides).toHaveLength(2);
    expect(first.sections[0].slides[0].lines).toEqual(['Line one', 'Line two']);

    const meta_raw = JSON.parse(
      await fs.readFile(path.join(data_paths.songsDir, 'kasih-bapa', 'song.json'), 'utf8')
    ) as SongMeta;
    expect(meta_raw.schemaVersion).toBe(CURRENT_SONG_SCHEMA_VERSION);
    expect(meta_raw.slug).toBe('kasih-bapa');

    const second = await importSong(data_paths, {
      lyricsText: 'Title: Kásih Bapa\n\n[Reff]\nLine one'
    });
    const third = await importSong(data_paths, {
      lyricsText: 'Title: Kásih Bapa\n\n[Reff]\nLine two'
    });
    expect(second.slug).toBe('kasih-bapa-2');
    expect(third.slug).toBe('kasih-bapa-3');

    const reread = await readSong(data_paths, 'kasih-bapa');
    expect(reread.sections[0].slides).toHaveLength(2);
    expect(resolveSongFilePath(data_paths, 'kasih-bapa')).toBe(
      path.join(data_paths.songsDir, 'kasih-bapa', 'song.json')
    );
  });

  it('skips_and_flags_corrupt_song_json_without_crashing_listSongs', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await importSong(data_paths, {
      lyricsText: 'Title: Valid Hymn\n\n[Verse 1]\nLine 1\nLine 2'
    });

    const broken_dir = path.join(data_paths.songsDir, 'broken-song');
    await fs.mkdir(broken_dir, { recursive: true });
    await fs.writeFile(path.join(broken_dir, 'song.json'), '{not-valid-json', 'utf8');
    await fs.writeFile(path.join(broken_dir, 'lyrics.txt'), '[Verse 1]\nOrphan', 'utf8');

    const result = await listSongs(data_paths);
    expect(result.corruptCount).toBe(1);
    expect(result.songs).toHaveLength(2);

    const valid = result.songs.find((s) => s.slug === 'valid-hymn');
    const broken = result.songs.find((s) => s.slug === 'broken-song');
    expect(valid).toMatchObject({
      slug: 'valid-hymn',
      title: 'Valid Hymn',
      slideCount: 1,
      corrupt: false
    });
    expect(broken).toMatchObject({
      slug: 'broken-song',
      corrupt: true
    });
    expect(broken?.errorMessage).toBeTruthy();

    await expect(readSong(data_paths, 'broken-song')).rejects.toBeInstanceOf(AppFailure);
  });

  it('updates_section_type_duplicates_saves_and_deletes_songs_safely', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const imported = await importSong(data_paths, {
      lyricsText: 'Title: Alpha Praise\n\n[Bait 1]\nLine 1\n\n[Reff]\nLine 2'
    });
    expect(imported.sections.map((s) => s.type)).toEqual(['verse', 'chorus']);

    const recolored = await updateSongSectionType(data_paths, 'alpha-praise', 'Bait 1', 'bridge');
    expect(recolored.sectionTypes).toEqual({ 'Bait 1': 'bridge' });
    expect(recolored.sections[0].type).toBe('bridge');
    expect(recolored.sections[1].type).toBe('chorus');

    const copy = await duplicateSong(data_paths, 'alpha-praise');
    expect(copy.slug).toBe('alpha-praise-2');
    expect(copy.title).toBe('Alpha Praise');
    expect(copy.sectionTypes).toEqual({ 'Bait 1': 'bridge' });

    const updated = await saveSong(data_paths, {
      slug: 'alpha-praise',
      meta: {
        title: 'Alpha Praise Edited',
        author: 'Grace Choir',
        tags: ['worship'],
        collections: ['sunday'],
        maxLinesPerSlide: 3,
        sectionTypes: { 'Bait 1': 'verse', Reff: 'chorus' }
      },
      lyricsRaw: 'Title: Alpha Praise Edited\n\n[Bait 1]\nLine 1\n\n[Reff]\nLine 2'
    });
    expect(updated.title).toBe('Alpha Praise Edited');
    expect(updated.sections[1].type).toBe('chorus');

    await deleteSong(data_paths, 'alpha-praise-2');
    const after_delete = await listSongs(data_paths);
    expect(after_delete.songs.map((s) => s.slug)).toEqual(['alpha-praise']);

    await expect(deleteSong(data_paths, 'missing-slug')).rejects.toMatchObject({
      appError: { code: 'NOT_FOUND' }
    });
    await expect(readSong(data_paths, '../escape')).rejects.toMatchObject({
      appError: { code: 'INVALID_INPUT' }
    });
  });

  it('creates_new_song_with_unique_slug_and_maxLinesPerSlide', async () => {
    const data_paths = resolveDataPaths(temp_dir);

    const created = await createNewSong(
      data_paths,
      {
        title: 'Great Are You Lord',
        maxLinesPerSlide: 3
      },
      2
    );

    expect(created.slug).toBe('great-are-you-lord');
    expect(created.title).toBe('Great Are You Lord');
    expect(created.maxLinesPerSlide).toBe(3);
    expect(created.tags).toEqual([]);
    expect(created.lyricsRaw).toContain('Title: Great Are You Lord');

    const stored_meta = JSON.parse(
      await fs.readFile(path.join(data_paths.songsDir, 'great-are-you-lord', 'song.json'), 'utf8')
    ) as SongMeta;
    expect(stored_meta.schemaVersion).toBe(CURRENT_SONG_SCHEMA_VERSION);
    expect(stored_meta.maxLinesPerSlide).toBe(3);

    const collision = await createNewSong(
      data_paths,
      {
        title: 'Great Are You Lord',
        lyricsText: '[Verse 1]\nLine 1\nLine 2\nLine 3\nLine 4'
      },
      2
    );
    expect(collision.slug).toBe('great-are-you-lord-2');
    expect(collision.maxLinesPerSlide).toBe(2);
    expect(collision.sections[0].slides).toHaveLength(2);

    const with_details = await createNewSong(
      data_paths,
      {
        title: 'Amazing Mercy',
        maxLinesPerSlide: 3,
        lyricsText: '[Verse 1]\nLine 1\nLine 2\nLine 3\nLine 4',
        author: ' Worship Team ',
        key: ' A ',
        ccli: ' 998877 ',
        copyright: ' Public Domain ',
        tags: [' worship ', 'Opener', 'WORSHIP', '']
      },
      2
    );
    expect(with_details.slug).toBe('amazing-mercy');
    expect(with_details.author).toBe('Worship Team');
    expect(with_details.key).toBe('A');
    expect(with_details.ccli).toBe('998877');
    expect(with_details.copyright).toBe('Public Domain');
    expect(with_details.tags).toEqual(['worship', 'Opener']);
    expect(with_details.sections[0].slides).toHaveLength(2);

    const lyrics_only = await createNewSong(
      data_paths,
      {
        lyricsText:
          'Title: Holy Forever\nAuthor: Chris Tomlin\nKey: G\n\n[Verse 1]\nLine 1\nLine 2\nLine 3\nLine 4',
        key: 'A',
        tags: ['praise']
      },
      2
    );
    expect(lyrics_only.slug).toBe('holy-forever');
    expect(lyrics_only.title).toBe('Holy Forever');
    expect(lyrics_only.author).toBe('Chris Tomlin');
    expect(lyrics_only.key).toBe('A');
    expect(lyrics_only.tags).toEqual(['praise']);
    expect(lyrics_only.sections[0].slides).toHaveLength(2);

    await expect(
      createNewSong(data_paths, { title: '   ', maxLinesPerSlide: 2 }, 2)
    ).rejects.toMatchObject({
      appError: { code: 'INVALID_INPUT' }
    });
  });

  it('updates_song_properties_preserving_immutable_slug_and_unrelated_metadata', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await importSong(data_paths, {
      lyricsText: [
        'Title: Original Title',
        'Author: Original Author',
        'Key: C',
        '',
        '[Bait 1]',
        'Line one',
        'Line two',
        'Line three',
        'Line four'
      ].join('\n'),
      maxLinesPerSlide: 2,
      sectionTypes: { 'Bait 1': 'bridge' }
    });

    await saveSong(data_paths, {
      slug: 'original-title',
      meta: {
        title: 'Original Title',
        author: 'Original Author',
        key: 'C',
        tags: [],
        collections: ['sunday-am'],
        maxLinesPerSlide: 2,
        sectionTypes: { 'Bait 1': 'bridge' }
      },
      lyricsRaw: [
        'Title: Original Title',
        'Author: Original Author',
        'Key: C',
        '',
        '[Bait 1]',
        'Line one',
        'Line two',
        'Line three',
        'Line four'
      ].join('\n')
    });

    const updated = await updateSongProperties(data_paths, {
      slug: 'original-title',
      title: 'Renamed Praise Song',
      author: '   ',
      ccli: ' 7654321 ',
      key: ' G ',
      copyright: ' Public Domain ',
      tags: [' worship ', 'Opener', 'WORSHIP', '', ' sunday '],
      maxLinesPerSlide: 4
    });

    expect(updated.slug).toBe('original-title');
    expect(updated.title).toBe('Renamed Praise Song');
    expect(updated.author).toBeUndefined();
    expect(updated.ccli).toBe('7654321');
    expect(updated.key).toBe('G');
    expect(updated.copyright).toBe('Public Domain');
    expect(updated.tags).toEqual(['worship', 'Opener', 'sunday']);
    expect(updated.collections).toEqual(['sunday-am']);
    expect(updated.sectionTypes).toEqual({ 'Bait 1': 'bridge' });
    expect(updated.maxLinesPerSlide).toBe(4);
    expect(updated.sections[0].slides).toHaveLength(1);
    expect(updated.sections[0].type).toBe('bridge');

    await expect(fs.stat(path.join(data_paths.songsDir, 'renamed-praise-song'))).rejects.toThrow();

    const reread = await readSong(data_paths, 'original-title');
    expect(reread.title).toBe('Renamed Praise Song');
    expect(reread.author).toBeUndefined();
    expect(reread.tags).toEqual(['worship', 'Opener', 'sunday']);

    const list_result = await listSongs(data_paths);
    expect(list_result.songs[0]).toMatchObject({
      slug: 'original-title',
      title: 'Renamed Praise Song',
      key: 'G',
      ccli: '7654321',
      tags: ['worship', 'Opener', 'sunday'],
      slideCount: 1
    });

    await expect(
      updateSongProperties(data_paths, { slug: 'original-title', title: '   ', tags: [] })
    ).rejects.toMatchObject({ appError: { code: 'INVALID_INPUT' } });

    await expect(
      updateSongProperties(data_paths, { slug: 'does-not-exist', title: 'Valid', tags: [] })
    ).rejects.toMatchObject({ appError: { code: 'NOT_FOUND' } });
  });

  it('marks_songs_presented_and_keeps_lastPresentedAt_across_metadata_rewrites', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await importSong(data_paths, {
      lyricsText: 'Title: Grace\n\n[Verse 1]\nAmazing grace',
      maxLinesPerSlide: 2
    });

    const presented = await markSongPresented(
      data_paths,
      'grace',
      new Date('2026-12-11T09:00:00.000Z')
    );
    expect(presented.lastPresentedAt).toBe('2026-12-11T09:00:00.000Z');
    expect((await listSongs(data_paths)).songs[0].lastPresentedAt).toBe('2026-12-11T09:00:00.000Z');

    await updateSongProperties(data_paths, { slug: 'grace', title: 'Grace (New)', tags: ['hymn'] });
    await updateSongSectionType(data_paths, 'grace', 'Verse 1', 'chorus');
    expect((await readSong(data_paths, 'grace')).lastPresentedAt).toBe('2026-12-11T09:00:00.000Z');

    const copy = await duplicateSong(data_paths, 'grace');
    expect(copy.lastPresentedAt).toBeUndefined();
  });

  it('sets_song_collections_trimmed_and_deduplicated_without_touching_other_fields', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await importSong(data_paths, {
      lyricsText: 'Title: Grace\n\n[Verse 1]\nAmazing grace',
      maxLinesPerSlide: 2
    });
    await markSongPresented(data_paths, 'grace', new Date('2026-12-11T09:00:00.000Z'));

    const updated = await setSongCollections(data_paths, 'grace', [
      ' Sunday Worship ',
      'Hymns',
      'sunday worship',
      ''
    ]);
    expect(updated.collections).toEqual(['Sunday Worship', 'Hymns']);

    const reread = await readSong(data_paths, 'grace');
    expect(reread.collections).toEqual(['Sunday Worship', 'Hymns']);
    expect(reread.lastPresentedAt).toBe('2026-12-11T09:00:00.000Z');
    expect(reread.lyricsRaw).toContain('Amazing grace');

    await expect(setSongCollections(data_paths, 'missing', ['Hymns'])).rejects.toMatchObject({
      appError: { code: 'NOT_FOUND' }
    });
  });

  it('updates_arrangement_and_slide_backgrounds_preserving_them_across_property_and_lyric_saves', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await importSong(data_paths, {
      lyricsText: 'Title: Grace\n\n[Verse 1]\nLine 1\n\n[Chorus]\nChorus line',
      maxLinesPerSlide: 2
    });

    const arranged = await updateSongArrangement(data_paths, 'grace', [
      'Verse 1',
      'Chorus',
      'Verse 1',
      'Chorus'
    ]);
    expect(arranged.arrangement).toEqual(['Verse 1', 'Chorus', 'Verse 1', 'Chorus']);

    const bg = { kind: 'image' as const, src: 'media://bg-chorus.png', fit: 'cover' as const };
    const with_bg = await setSongSlideBackground(data_paths, 'grace', 'Chorus#1', bg);
    expect(with_bg.slideBackgrounds).toEqual({ 'Chorus#1': bg });

    // Property updates and section type updates preserve both arrangement and slideBackgrounds.
    await updateSongProperties(data_paths, { slug: 'grace', title: 'Grace Updated', tags: ['hymn'] });
    await updateSongSectionType(data_paths, 'grace', 'Chorus', 'chorus');
    const reread = await readSong(data_paths, 'grace');
    expect(reread.arrangement).toEqual(['Verse 1', 'Chorus', 'Verse 1', 'Chorus']);
    expect(reread.slideBackgrounds).toEqual({ 'Chorus#1': bg });

    // Duplicate copies slideBackgrounds cleanly.
    const dup = await duplicateSong(data_paths, 'grace');
    expect(dup.slideBackgrounds).toEqual({ 'Chorus#1': bg });

    // Clearing slide background removes the entry; clearing arrangement resets to undefined.
    const cleared_bg = await setSongSlideBackground(data_paths, 'grace', 'Chorus#1', null);
    expect(cleared_bg.slideBackgrounds).toBeUndefined();
    const cleared_arr = await updateSongArrangement(data_paths, 'grace', null);
    expect(cleared_arr.arrangement).toBeUndefined();
  });
});
