/**
 * tests/main/services/playlists -- Unit & integration tests for M5 service playlist persistence under playlists/.
 * Layer: tests/main  Rank: test  (TDD suite written before main/services/playlists implementation)
 * Invariant: Verifies CRUD, mixed item kinds with per-item notes, ordering persistence, and corrupt JSON resilience.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  createPlaylist,
  deletePlaylist,
  listPlaylists,
  readPlaylist,
  savePlaylist
} from '../../../src/main/services/playlists';
import type { ServiceItem } from '../../../src/shared/types';

describe('main/services/playlists', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-playlists-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('creates_reads_updates_orders_mixed_items_and_deletes_service_playlists', async () => {
    const data_paths = resolveDataPaths(temp_dir);

    const initial_list = await listPlaylists(data_paths);
    expect(initial_list).toEqual({ playlists: [], corruptCount: 0 });

    const mixed_items: ServiceItem[] = [
      {
        id: 'item-1',
        kind: 'song',
        title: 'Amazing Grace',
        subtitle: 'Key G',
        songSlug: 'amazing-grace',
        note: 'Acoustic intro'
      },
      {
        id: 'item-2',
        kind: 'verse',
        title: 'John 3:16-17 (KJV)',
        subtitle: '2 verses',
        bibleRef: {
          translationId: 'kjv',
          translationAbbreviation: 'KJV',
          reference: 'John 3:16-17',
          verses: [
            { bookId: 43, bookName: 'John', chapter: 3, verse: 16, text: 'For God so loved the world.' },
            { bookId: 43, bookName: 'John', chapter: 3, verse: 17, text: 'For God sent not his Son.' }
          ]
        }
      },
      {
        id: 'item-3',
        kind: 'media',
        title: 'DuskWorship.mp4',
        subtitle: 'Background Video',
        mediaId: 'med-1',
        mediaKind: 'video',
        mediaSrc: 'media://local/DuskWorship.mp4',
        durationSec: 30
      },
      {
        id: 'item-4',
        kind: 'note',
        title: 'Benediction',
        note: 'Pastor steps up — dim house lights'
      }
    ];

    const created = await createPlaylist(data_paths, 'Sunday Morning Service', mixed_items);
    expect(created.name).toBe('Sunday Morning Service');
    expect(created.schemaVersion).toBe(1);
    expect(created.items).toHaveLength(4);

    const listed = await listPlaylists(data_paths);
    expect(listed.corruptCount).toBe(0);
    expect(listed.playlists).toHaveLength(1);
    expect(listed.playlists[0].itemCount).toBe(4);

    const loaded = await readPlaylist(data_paths, created.id);
    expect(loaded.items.map((item) => item.id)).toEqual(['item-1', 'item-2', 'item-3', 'item-4']);
    expect(loaded.items[3].note).toBe('Pastor steps up — dim house lights');

    const reordered = await savePlaylist(data_paths, {
      ...loaded,
      items: [loaded.items[1], loaded.items[0], loaded.items[2], loaded.items[3]]
    });
    expect(reordered.items.map((item) => item.id)).toEqual(['item-2', 'item-1', 'item-3', 'item-4']);

    await deletePlaylist(data_paths, created.id);
    const after_delete = await listPlaylists(data_paths);
    expect(after_delete.playlists).toHaveLength(0);
  });

  it('surfaces_corrupt_playlist_json_without_blocking_valid_playlists', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await createPlaylist(data_paths, 'Valid Service', []);
    await fs.writeFile(path.join(data_paths.playlistsDir, 'broken.json'), '{not valid json', 'utf8');

    const listed = await listPlaylists(data_paths);
    expect(listed.corruptCount).toBe(1);
    expect(listed.playlists.some((pl) => pl.name === 'Valid Service' && !pl.corrupt)).toBe(true);
    expect(listed.playlists.some((pl) => pl.id === 'broken' && pl.corrupt === true)).toBe(true);
  });
});
