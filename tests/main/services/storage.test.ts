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
  deleteSong,
  duplicateSong,
  importSong,
  listSongs,
  readSong,
  resolveSongFilePath,
  saveSong,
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
});
