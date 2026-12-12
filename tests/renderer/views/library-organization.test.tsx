/**
 * tests/renderer/views/library-organization -- Component tests for M6.1 Library smart filters, collections, and live reload.
 * Layer: tests/renderer  Rank: test  (SongsTab pills/Collections/submenu, ControlRoot `library:changed` subscription)
 * Invariant: Filters narrow the visible song rows only; collection edits persist through control-store IPC.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  IpcResult,
  LibraryChange,
  OutputState,
  Song,
  SongListResult,
  SongSummary
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import { useSettingsStore } from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';
import { SongsTab } from '../../../src/renderer/views/control/SongsTab';

beforeAll(() => {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => {};
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
});

function summary(slug: string, title: string, extra: Partial<SongSummary> = {}): SongSummary {
  return { slug, title, tags: [], collections: [], slideCount: 1, ...extra };
}

const SONGS: SongSummary[] = [
  summary('amazing-grace', 'Amazing Grace', {
    tags: ['Hymn'],
    collections: ['Sunday Worship'],
    lastPresentedAt: '2026-12-10T09:00:00.000Z'
  }),
  summary('broken-song', 'Broken Song', { corrupt: true, errorMessage: 'bad json' }),
  summary('goodness-of-god', 'Goodness of God', {
    collections: ['Sunday Worship'],
    lastPresentedAt: '2026-12-11T09:00:00.000Z'
  }),
  summary('living-hope', 'Living Hope', { tags: ['Easter'], collections: ['Youth'] })
];

function visibleSlugs(): string[] {
  return screen
    .getAllByTestId(/^library-song-(?!list$)/)
    .map((row) => row.getAttribute('data-testid')?.replace('library-song-', '') ?? '');
}

function installBridge(): {
  setSongCollections: ReturnType<typeof vi.fn>;
  listSongs: ReturnType<typeof vi.fn>;
  emitLibraryChanged: (change: LibraryChange) => void;
} {
  let libraryListener: ((change: LibraryChange) => void) | null = null;
  const setSongCollections = vi.fn(
    async (slug: string, collections: string[]): Promise<IpcResult<Song>> => ({
      ok: true,
      data: {
        schemaVersion: 1,
        slug,
        title: slug,
        tags: [],
        collections,
        lyricsRaw: '',
        sections: []
      }
    })
  );
  const listSongs = vi.fn(async (): Promise<IpcResult<SongListResult>> => ({
    ok: true,
    data: { songs: SONGS, corruptCount: 1 }
  }));
  const bridge: Partial<PresenterBridge> = {
    setSongCollections,
    listSongs,
    broadcastOutput: vi.fn(async (state: OutputState): Promise<IpcResult<OutputState>> => ({
      ok: true,
      data: state
    })),
    onLibraryChanged: (listener) => {
      libraryListener = listener;
      return () => {
        libraryListener = null;
      };
    }
  };
  Object.defineProperty(window, 'presenter', { value: bridge, configurable: true, writable: true });
  return {
    setSongCollections,
    listSongs,
    emitLibraryChanged: (change) => libraryListener?.(change)
  };
}

describe('M6.1 library organization (views)', () => {
  let mocks: ReturnType<typeof installBridge>;

  beforeEach(() => {
    mocks = installBridge();
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
    useControlStore.setState({ songs: SONGS });
  });

  it('filters_rows_by_tag_pills_and_sidebar_recent_flagged_lists', async () => {
    const user = userEvent.setup();
    render(<SongsTab />);

    const pills = screen.getByTestId('library-smart-filters');
    expect(
      within(pills)
        .getAllByRole('button')
        .map((pill) => pill.textContent)
    ).toEqual(['All', 'Easter', 'Hymn']);
    expect(visibleSlugs()).toEqual([
      'amazing-grace',
      'broken-song',
      'goodness-of-god',
      'living-hope'
    ]);

    await user.click(within(pills).getByRole('button', { name: 'Hymn' }));
    expect(visibleSlugs()).toEqual(['amazing-grace']);
    expect(within(pills).getByRole('button', { name: 'Hymn' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(screen.getByTestId('library-smart-recent'));
    expect(visibleSlugs()).toEqual(['goodness-of-god', 'amazing-grace']);
    expect(screen.getByTestId('library-smart-recent')).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByTestId('library-smart-flagged'));
    expect(visibleSlugs()).toEqual(['broken-song']);

    await user.click(within(pills).getByRole('button', { name: 'All' }));
    expect(visibleSlugs()).toHaveLength(4);
  });

  it('lists_collections_with_counts_and_toggles_a_collection_filter', async () => {
    const user = userEvent.setup();
    render(<SongsTab />);

    const sunday = screen.getByTestId('library-collection-Sunday Worship');
    expect(sunday).toHaveTextContent('Sunday Worship');
    expect(sunday).toHaveTextContent('2');
    expect(screen.getByTestId('library-collection-Youth')).toHaveTextContent('1');

    await user.click(sunday);
    expect(visibleSlugs()).toEqual(['amazing-grace', 'goodness-of-god']);
    expect(sunday).toHaveAttribute('aria-pressed', 'true');

    await user.click(sunday);
    expect(visibleSlugs()).toHaveLength(4);
  });

  it('adds_a_song_to_an_existing_or_new_collection_from_the_row_menu', async () => {
    const user = userEvent.setup();
    render(<SongsTab />);

    fireEvent.contextMenu(screen.getByTestId('library-song-living-hope'));
    const menu = await screen.findByRole('menu');
    const trigger = within(menu).getByRole('menuitem', { name: /Collections/ });
    trigger.focus();
    await user.keyboard('{ArrowRight}');
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Sunday Worship' }));
    await waitFor(() =>
      expect(mocks.setSongCollections).toHaveBeenCalledWith('living-hope', [
        'Youth',
        'Sunday Worship'
      ])
    );

    fireEvent.contextMenu(screen.getByTestId('library-song-amazing-grace'));
    const menu_two = await screen.findByRole('menu');
    within(menu_two)
      .getByRole('menuitem', { name: /Collections/ })
      .focus();
    await user.keyboard('{ArrowRight}');
    await user.click(await screen.findByRole('menuitem', { name: 'New Collection…' }));
    const dialog = await screen.findByRole('dialog', { name: 'New Collection' });
    await user.type(within(dialog).getByRole('textbox'), 'Christmas');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() =>
      expect(mocks.setSongCollections).toHaveBeenCalledWith('amazing-grace', [
        'Sunday Worship',
        'Christmas'
      ])
    );
  });

  it('control_root_reloads_the_library_when_main_reports_external_song_edits', async () => {
    render(<ControlRoot />);
    await waitFor(() => expect(mocks.listSongs).toHaveBeenCalledTimes(1));

    await act(async () => {
      mocks.emitLibraryChanged({ kinds: ['songs'], paths: ['songs/living-hope/lyrics.txt'] });
    });
    await waitFor(() => expect(mocks.listSongs).toHaveBeenCalledTimes(2));
  });
});
