/**
 * tests/renderer/stores/remote-routing -- M19 phone remote command routing through control-store.handleRemoteCommand.
 * Layer: tests/renderer  Rank: test  (control-store with a minimal mocked PresenterBridge)
 * Invariant: Phone adds land after the live item as one undoable action; unknown songs / references are rejected.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  BibleLookupResult,
  IpcResult,
  ServicePlaylist,
  Song,
  SongSummary
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';

const SONGS: SongSummary[] = [
  { slug: 'way-maker', title: 'Way Maker', key: 'E', tags: [], collections: [], slideCount: 6 },
  { slug: 'broken', title: 'Broken', tags: [], collections: [], slideCount: 0, corrupt: true }
];

function makePlaylist(): ServicePlaylist {
  return {
    schemaVersion: 1,
    id: 'pl-1',
    name: 'Sunday Service',
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
    items: [
      { id: 'a', kind: 'note', title: 'Welcome' },
      { id: 'b', kind: 'note', title: 'Offering' }
    ]
  };
}

const JOHN_3_16: BibleLookupResult = {
  translationId: 'kjv',
  translationAbbreviation: 'KJV',
  reference: {
    bookId: 43,
    bookName: 'John',
    chapter: 3,
    verseStart: 16,
    verseEnd: 16,
    wholeChapter: false,
    normalizedRef: 'John 3:16'
  },
  verses: [{ bookId: 43, bookName: 'John', chapter: 3, verse: 16, text: 'For God so loved the world' }]
};

function installBridge(): {
  lookupBibleReference: ReturnType<
    typeof vi.fn<(id: string, ref: string) => Promise<IpcResult<BibleLookupResult>>>
  >;
} {
  const lookupBibleReference = vi.fn(
    async (_id: string, ref: string): Promise<IpcResult<BibleLookupResult>> =>
      ref === 'John 3:16'
        ? { ok: true, data: JOHN_3_16 }
        : { ok: false, error: { code: 'NOT_FOUND', message: `Bible reference not recognized: "${ref}".` } }
  );
  const bridge: Partial<PresenterBridge> = {
    savePlaylist: vi.fn(async (playlist: ServicePlaylist) => ({ ok: true as const, data: playlist })),
    lookupBibleReference
  };
  (window as unknown as { presenter?: Partial<PresenterBridge> }).presenter = bridge;
  return { lookupBibleReference };
}

describe('control-store.handleRemoteCommand (M19)', () => {
  beforeEach(() => {
    useToastsStore.getState().reset();
    useHistoryStore.getState().reset();
    useControlStore.setState({
      songs: SONGS,
      activePlaylist: makePlaylist(),
      activeServiceItemId: 'a'
    });
  });

  it('adds_a_song_after_the_live_item_as_one_undoable_action', async () => {
    installBridge();
    await useControlStore.getState().handleRemoteCommand({ type: 'addSong', slug: 'way-maker' });

    const items = useControlStore.getState().activePlaylist?.items ?? [];
    expect(items.map((item) => item.title)).toEqual(['Welcome', 'Way Maker', 'Offering']);
    expect(items[1]).toMatchObject({ kind: 'song', songSlug: 'way-maker' });
    expect(useHistoryStore.getState().canUndo).toBe(true);
  });

  it('appends_when_nothing_is_live', async () => {
    installBridge();
    useControlStore.setState({ activeServiceItemId: null });
    await useControlStore.getState().handleRemoteCommand({ type: 'addSong', slug: 'way-maker' });
    const items = useControlStore.getState().activePlaylist?.items ?? [];
    expect(items.map((item) => item.title)).toEqual(['Welcome', 'Offering', 'Way Maker']);
  });

  it('rejects_unknown_or_corrupt_song_slugs_without_changing_the_plan', async () => {
    installBridge();
    await useControlStore.getState().handleRemoteCommand({ type: 'addSong', slug: 'missing' });
    await useControlStore.getState().handleRemoteCommand({ type: 'addSong', slug: 'broken' });
    expect(useControlStore.getState().activePlaylist?.items).toHaveLength(2);
    expect(useToastsStore.getState().toasts.some((toast) => /Remote add rejected/.test(toast.title))).toBe(
      true
    );
  });

  it('adds_a_resolved_passage_as_one_verse_item_after_the_live_item', async () => {
    const { lookupBibleReference } = installBridge();
    await useControlStore
      .getState()
      .handleRemoteCommand({ type: 'addPassage', translationId: 'kjv', reference: 'John 3:16' });

    expect(lookupBibleReference).toHaveBeenCalledWith('kjv', 'John 3:16');
    const items = useControlStore.getState().activePlaylist?.items ?? [];
    expect(items).toHaveLength(3);
    expect(items[1]).toMatchObject({
      kind: 'verse',
      bibleRef: { translationId: 'kjv', translationAbbreviation: 'KJV' }
    });
  });

  it('rejects_an_unknown_reference_without_changing_the_plan', async () => {
    installBridge();
    await useControlStore
      .getState()
      .handleRemoteCommand({ type: 'addPassage', translationId: 'kjv', reference: 'Nope 99:99' });
    expect(useControlStore.getState().activePlaylist?.items).toHaveLength(2);
    expect(useToastsStore.getState().toasts.some((toast) => /Remote add rejected/.test(toast.title))).toBe(
      true
    );
  });

  it('triggers_a_known_service_item_live_on_slide_1_and_ignores_unknown_ids', async () => {
    installBridge();
    const selectSpy = vi.fn(async () => {});
    useControlStore.setState({ selectServiceItem: selectSpy });
    await useControlStore.getState().handleRemoteCommand({ type: 'triggerServiceItem', itemId: 'b' });
    await useControlStore
      .getState()
      .handleRemoteCommand({ type: 'triggerServiceItem', itemId: 'missing' });
    expect(selectSpy).toHaveBeenCalledTimes(1);
    expect(selectSpy).toHaveBeenCalledWith('b', { presentFirst: true });
  });

  it('routes_timer_start_pause_and_reset_for_known_timers_only', async () => {
    installBridge();
    const toggleSpy = vi.fn();
    const resetSpy = vi.fn();
    useControlStore.setState({ toggleTimerStartPause: toggleSpy, resetTimerById: resetSpy });
    const store = useControlStore.getState();
    await store.handleRemoteCommand({ type: 'timerStartPause', timerId: 'timer-countdown' });
    await store.handleRemoteCommand({ type: 'timerReset', timerId: 'timer-countdown' });
    await store.handleRemoteCommand({ type: 'timerReset', timerId: 'nope' });
    expect(toggleSpy).toHaveBeenCalledWith('timer-countdown');
    expect(resetSpy).toHaveBeenCalledTimes(1);
    expect(resetSpy).toHaveBeenCalledWith('timer-countdown');
  });

  it('routes_setSongArrangement_for_the_active_song_and_rejects_mismatched_invalid_or_readOnly', async () => {
    const active_song: Song = {
      schemaVersion: 1,
      slug: 'way-maker',
      title: 'Way Maker',
      tags: [],
      collections: [],
      lyricsRaw: '',
      sections: [
        { id: 's1', label: 'Verse 1', type: 'verse', slides: [{ id: 'sl1', lines: ['Line 1'] }] },
        { id: 's2', label: 'Chorus', type: 'chorus', slides: [{ id: 'sl2', lines: ['Line 2'] }] }
      ]
    };
    const setArrangementSpy = vi.fn(async () => true);
    useControlStore.setState({
      activeSong: active_song,
      activeSongSlug: 'way-maker',
      libraryLock: { state: 'acquired', readOnly: false, stale: false },
      setSongArrangement: setArrangementSpy
    });

    const store = useControlStore.getState();
    await store.handleRemoteCommand({
      type: 'setSongArrangement',
      slug: 'way-maker',
      arrangement: ['chorus', 'Verse 1', 'Chorus']
    });
    expect(setArrangementSpy).toHaveBeenLastCalledWith('way-maker', [
      'Chorus',
      'Verse 1',
      'Chorus'
    ]);

    await store.handleRemoteCommand({
      type: 'setSongArrangement',
      slug: 'way-maker',
      arrangement: null
    });
    expect(setArrangementSpy).toHaveBeenLastCalledWith('way-maker', null);

    // Unknown section label, wrong slug, and read-only lock are ignored.
    setArrangementSpy.mockClear();
    await store.handleRemoteCommand({
      type: 'setSongArrangement',
      slug: 'way-maker',
      arrangement: ['Unknown Section']
    });
    await store.handleRemoteCommand({
      type: 'setSongArrangement',
      slug: 'other-song',
      arrangement: ['Chorus']
    });
    useControlStore.setState({
      libraryLock: { state: 'locked', readOnly: true, stale: false }
    });
    await store.handleRemoteCommand({
      type: 'setSongArrangement',
      slug: 'way-maker',
      arrangement: ['Chorus']
    });
    expect(setArrangementSpy).not.toHaveBeenCalled();
  });
});
