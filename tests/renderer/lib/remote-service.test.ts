/**
 * tests/renderer/lib/remote-service -- Unit tests for M19 service snapshot + insert slot helpers sent to phone remotes.
 * Layer: tests/renderer  Rank: test  (pure functions from renderer/model/data/remote)
 * Invariant: Phone adds land after the live item, else at the end of the service plan.
 */
import { describe, expect, it } from 'vitest';
import type { ServiceItem, ServicePlaylist } from '../../../src/shared/types';
import {
  buildRemoteServiceSnapshot,
  resolveRemoteInsertIndex
} from '../../../src/renderer/model/data/remote';

const ITEMS: ServiceItem[] = [
  { id: 'a', kind: 'song', title: 'Way Maker', subtitle: 'Key E · 6 slides', songSlug: 'way-maker' },
  { id: 'b', kind: 'verse', title: 'John 3:16', subtitle: 'KJV · 1 verse' },
  { id: 'c', kind: 'note', title: 'Offering', note: 'Pass the plates' }
];

const PLAYLIST: ServicePlaylist = {
  schemaVersion: 1,
  id: 'pl-1',
  name: 'Sunday Service',
  createdAt: '2026-12-14T00:00:00.000Z',
  updatedAt: '2026-12-14T00:00:00.000Z',
  items: ITEMS
} as ServicePlaylist;

describe('renderer/model/data/remote (M19)', () => {
  it('inserts_after_the_live_item_or_at_the_end', () => {
    expect(resolveRemoteInsertIndex(ITEMS, 'a')).toBe(1);
    expect(resolveRemoteInsertIndex(ITEMS, 'c')).toBe(3);
    expect(resolveRemoteInsertIndex(ITEMS, null)).toBe(3);
    expect(resolveRemoteInsertIndex(ITEMS, 'missing')).toBe(3);
    expect(resolveRemoteInsertIndex([], null)).toBe(0);
  });

  it('builds_a_phone_snapshot_with_only_display_fields', () => {
    expect(buildRemoteServiceSnapshot(PLAYLIST, 'b')).toEqual({
      playlistName: 'Sunday Service',
      items: [
        { id: 'a', kind: 'song', title: 'Way Maker', subtitle: 'Key E · 6 slides' },
        { id: 'b', kind: 'verse', title: 'John 3:16', subtitle: 'KJV · 1 verse' },
        { id: 'c', kind: 'note', title: 'Offering' }
      ],
      activeItemId: 'b',
      insertIndex: 2
    });
  });

  it('builds_an_empty_snapshot_without_a_playlist', () => {
    expect(buildRemoteServiceSnapshot(null, 'b')).toEqual({
      playlistName: null,
      items: [],
      activeItemId: null,
      insertIndex: 0
    });
  });
});
