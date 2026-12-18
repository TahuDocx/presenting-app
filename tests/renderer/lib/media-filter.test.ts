/**
 * tests/renderer/lib/media-filter -- Media tab search and type-chip filter.
 * Layer: tests  Rank: 5
 * Invariant: the query matches the file name (case-insensitive, trimmed); the kind chip narrows by media kind.
 */
import { describe, expect, it } from 'vitest';
import { filterMediaItems, mediaKindChips } from '../../../src/renderer/lib/media-filter';

const items = [
  { id: 'a', name: 'Amber Particles Loop.mp4', kind: 'video' as const },
  { id: 'b', name: 'Mountain Dawn Still.jpg', kind: 'image' as const },
  { id: 'c', name: 'Church Logo Dark.png', kind: 'image' as const },
  { id: 'd', name: 'Piano Pad.wav', kind: 'audio' as const }
];

describe('filterMediaItems', () => {
  it('returns every item for an empty query and the all chip', () => {
    expect(filterMediaItems(items, '', 'all').map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('matches the file name case-insensitively and ignores surrounding spaces', () => {
    expect(filterMediaItems(items, '  dawn ', 'all').map((i) => i.id)).toEqual(['b']);
    expect(filterMediaItems(items, 'LOOP', 'all').map((i) => i.id)).toEqual(['a']);
  });

  it('narrows by kind chip', () => {
    expect(filterMediaItems(items, '', 'image').map((i) => i.id)).toEqual(['b', 'c']);
    expect(filterMediaItems(items, '', 'audio').map((i) => i.id)).toEqual(['d']);
  });

  it('combines the query and the kind chip', () => {
    expect(filterMediaItems(items, 'logo', 'image').map((i) => i.id)).toEqual(['c']);
    expect(filterMediaItems(items, 'logo', 'video')).toEqual([]);
  });
});

describe('mediaKindChips', () => {
  it('lists All plus the kinds present, in a fixed order', () => {
    expect(mediaKindChips(items).map((c) => c.value)).toEqual(['all', 'video', 'image', 'audio']);
    expect(mediaKindChips([items[1]]).map((c) => c.value)).toEqual(['all', 'image']);
    expect(mediaKindChips([])).toEqual([{ value: 'all', label: 'All' }]);
  });
});
