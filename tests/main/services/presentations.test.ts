/**
 * tests/main/services/presentations -- Main service tests for presentations/<slug>/presentation.json CRUD, collisions, and song conversion.
 * Layer: tests/main  Rank: test  (verifies main/services/presentations Rank 4)
 * Invariant: Canonical JSON lives under presentations/<slug>/presentation.json; corrupt decks flag & skip cleanly without crashing.
 */
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import type { DataPaths } from '../../../src/main/infra/paths';
import {
  convertSongToPresentation,
  createPresentation,
  deletePresentation,
  duplicatePresentation,
  listPresentations,
  readPresentation,
  savePresentation,
  setPresentationCollections
} from '../../../src/main/services/presentations';
import { createNewSong } from '../../../src/main/services/storage';

describe('main/services/presentations', () => {
  let tmp_dir = '';
  let data_paths: DataPaths;

  beforeEach(async () => {
    tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-app-m23-2-'));
    data_paths = resolveDataPaths(tmp_dir, null);
  });

  afterEach(async () => {
    if (tmp_dir) {
      await fs.rm(tmp_dir, { recursive: true, force: true });
      tmp_dir = '';
    }
  });

  it('creates_reads_saves_duplicates_and_deletes_presentations_with_slug_collision_suffixes', async () => {
    const first = await createPresentation(data_paths, {
      title: 'Sunday Sermon — John 3',
      tags: ['Sermon', 'Sunday AM'],
      collections: ['Sermons'],
      slides: [
        { sectionLabel: 'Opening', title: 'For God So Loved', body: 'John 3:16\nPastor Agus' },
        { sectionLabel: 'Point 1', body: 'Grace meets us where we are' }
      ]
    });
    expect(first.slug).toBe('sunday-sermon-john-3');
    expect(first.schemaVersion).toBe(1);
    expect(first.sections).toHaveLength(2);
    expect(first.sections[0].slides[0].lines).toEqual(['For God So Loved', 'John 3:16', 'Pastor Agus']);

    // Duplicate title allocates -2 collision suffix cleanly.
    const second = await createPresentation(data_paths, {
      title: 'Sunday Sermon — John 3'
    });
    expect(second.slug).toBe('sunday-sermon-john-3-2');

    // Save keeps slug immutable even when title changes.
    const updated = await savePresentation(data_paths, {
      slug: first.slug,
      title: 'Sunday Sermon — Updated',
      tags: ['Sermon'],
      collections: ['Sermons', 'Archive'],
      defaultTemplate: 'title-card',
      sections: first.sections
    });
    expect(updated.slug).toBe('sunday-sermon-john-3');
    expect(updated.title).toBe('Sunday Sermon — Updated');
    expect(updated.defaultTemplate).toBe('title-card');

    const reloaded = await readPresentation(data_paths, first.slug);
    expect(reloaded.title).toBe('Sunday Sermon — Updated');

    const copy = await duplicatePresentation(data_paths, first.slug);
    expect(copy.slug).not.toBe(first.slug);
    expect(copy.title).toContain('(Copy)');

    const with_cols = await setPresentationCollections(data_paths, first.slug, ['  Liturgy  ', 'Liturgy']);
    expect(with_cols.collections).toEqual(['Liturgy']);

    await deletePresentation(data_paths, second.slug);
    const listed = await listPresentations(data_paths);
    expect(listed.presentations.map((item) => item.slug)).not.toContain(second.slug);
    expect(listed.corruptCount).toBe(0);
  });

  it('skips_and_flags_corrupt_presentations_and_guards_against_traversal_slugs', async () => {
    await createPresentation(data_paths, { title: 'Valid Deck' });
    const bad_dir = path.join(data_paths.presentationsDir, 'broken-deck');
    await fs.mkdir(bad_dir, { recursive: true });
    await fs.writeFile(path.join(bad_dir, 'presentation.json'), '{not-json', 'utf8');

    const listed = await listPresentations(data_paths);
    expect(listed.corruptCount).toBe(1);
    const bad_summary = listed.presentations.find((item) => item.slug === 'broken-deck');
    expect(bad_summary?.corrupt).toBe(true);
    expect(listed.presentations.find((item) => item.slug === 'valid-deck')?.corrupt).toBeFalsy();

    await expect(readPresentation(data_paths, '../outside')).rejects.toThrow();
    await expect(deletePresentation(data_paths, '../outside')).rejects.toThrow();
  });

  it('converts_a_song_into_a_presentation_preserving_sections_and_slide_lines', async () => {
    const song = await createNewSong(data_paths, {
      title: 'Amazing Grace',
      tags: ['Hymn'],
      lyricsText: 'Title: Amazing Grace\nKey: G\n\n[Verse 1]\nAmazing grace how sweet\nThat saved a wretch\n\n[Chorus]\nMy chains are gone\n'
    });

    const converted = await convertSongToPresentation(data_paths, song.slug);
    expect(converted.title).toBe('Amazing Grace');
    expect(converted.tags).toContain('Hymn');
    expect(converted.sections.length).toBeGreaterThanOrEqual(2);
    expect(converted.sections[0].slides[0].lines).toEqual([
      'Amazing grace how sweet',
      'That saved a wretch'
    ]);
  });
});
