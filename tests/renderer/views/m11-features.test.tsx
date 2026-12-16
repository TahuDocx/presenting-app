/**
 * tests/renderer/views/m11-features -- Component & integration tests for M11 Quick-Edit, Arrangement Editor, FontPicker, SettingsModal, Library Lock banner, Clicker Rejection, and Slide Backgrounds.
 * Layer: tests/renderer  Rank: test  (verifies M11 renderer views and store integration)
 * Invariant: All M11 interactive flows use views/ui primitives, preserve live-edit safety, and honor read-only lock and clicker rejection.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { parseLyricsText } from '../../../src/shared/lyrics';
import { createDefaultShortcutsConfig } from '../../../src/shared/shortcuts';
import type {
  BackgroundSpec,
  LibraryLockStatus,
  LibrarySettings,
  MachineSettings,
  MediaItem,
  SaveSongInput,
  Song
} from '../../../src/shared/types';
import { DEFAULT_TEMPLATE } from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';
import { FontPicker } from '../../../src/renderer/views/control/FontPicker';

function makeSong(overrides: Partial<Song> = {}): Song {
  const lyrics_raw =
    overrides.lyricsRaw ??
    [
      'Title: Amazing Grace',
      'Author: John Newton',
      'CCLI: 22025',
      'Copyright: Public Domain',
      '',
      '[Verse 1]',
      'Amazing grace how sweet the sound',
      'That saved a wretch like me',
      '',
      '[Chorus]',
      'My chains are gone',
      'I have been set free'
    ].join('\n');
  const parsed = parseLyricsText(lyrics_raw, { maxLinesPerSlide: 2 });
  return {
    schemaVersion: 1,
    slug: 'amazing-grace',
    title: parsed.title,
    author: parsed.author,
    ccli: parsed.ccli,
    copyright: parsed.copyright,
    tags: ['hymn'],
    collections: ['Sunday'],
    maxLinesPerSlide: 2,
    lyricsRaw: lyrics_raw,
    sections: parsed.sections,
    ...overrides
  };
}

function makeMediaItem(): MediaItem {
  return {
    id: 'media-sunset',
    name: 'sunset.png',
    filePath: 'C:/media/sunset.png',
    kind: 'image',
    collections: ['Backgrounds'],
    sizeBytes: 1234,
    codecStatus: 'native',
    addedAt: '2026-12-13T00:00:00.000Z',
    mediaUrl: 'media://sunset.png',
    isOutsideMediaFolder: false,
    missingOnDisk: false
  };
}

function installM11MockBridge(options?: { lockStatus?: LibraryLockStatus }) {
  let stored_song = makeSong();
  let machine: MachineSettings = {
    ...DEFAULT_MACHINE_FALLBACK,
    remote: { ...DEFAULT_MACHINE_FALLBACK.remote },
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
  };
  let library: LibrarySettings = {
    ...DEFAULT_LIBRARY_FALLBACK,
    defaultTemplates: { ...DEFAULT_LIBRARY_FALLBACK.defaultTemplates },
    clickerRejection: { enabled: false, keys: [] }
  };
  let lock_status: LibraryLockStatus = options?.lockStatus ?? {
    state: 'acquired',
    readOnly: false,
    stale: false
  };

  const saveMachineSettings = vi.fn(async (patch: Partial<MachineSettings>) => {
    machine = {
      ...machine,
      ...patch,
      remote: { ...machine.remote, ...(patch.remote ?? {}) },
      workspaceLayout: { ...machine.workspaceLayout, ...(patch.workspaceLayout ?? {}) }
    };
    return { ok: true as const, data: machine };
  });

  const saveLibrarySettings = vi.fn(async (patch: Partial<LibrarySettings>) => {
    library = {
      ...library,
      ...patch,
      defaultTemplates: { ...library.defaultTemplates, ...(patch.defaultTemplates ?? {}) },
      clickerRejection: patch.clickerRejection
        ? { enabled: patch.clickerRejection.enabled, keys: [...patch.clickerRejection.keys] }
        : library.clickerRejection
    };
    return { ok: true as const, data: library };
  });

  const saveSong = vi.fn(async (input: SaveSongInput) => {
    const parsed = parseLyricsText(input.lyricsRaw, {
      maxLinesPerSlide: input.meta.maxLinesPerSlide,
      sectionTypes: input.meta.sectionTypes,
      titleFallback: input.meta.title
    });
    stored_song = {
      ...stored_song,
      ...input.meta,
      slug: input.slug,
      lyricsRaw: input.lyricsRaw,
      sections: parsed.sections
    };
    return { ok: true as const, data: stored_song };
  });

  const setSongArrangement = vi.fn(async (_slug: string, arrangement: string[] | null) => {
    stored_song = {
      ...stored_song,
      arrangement: arrangement && arrangement.length > 0 ? [...arrangement] : undefined
    };
    return { ok: true as const, data: stored_song };
  });

  const setSongSlideBackground = vi.fn(
    async (_slug: string, slide_key: string, background: BackgroundSpec | null) => {
      const next_map = { ...(stored_song.slideBackgrounds ?? {}) };
      if (background === null) {
        delete next_map[slide_key];
      } else {
        next_map[slide_key] = background;
      }
      stored_song = {
        ...stored_song,
        slideBackgrounds: Object.keys(next_map).length > 0 ? next_map : undefined
      };
      return { ok: true as const, data: stored_song };
    }
  );

  const overrideLibraryLock = vi.fn(async () => {
    lock_status = { state: 'overridden', readOnly: false, stale: true };
    return { ok: true as const, data: lock_status };
  });

  const bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(async () => ({ ok: true as const, data: { machine, library } })),
    saveMachineSettings,
    saveLibrarySettings,
    getSectionTypes: vi.fn(async () => ({ ok: true as const, data: [] })),
    getShortcuts: vi.fn(async () => ({
      ok: true as const,
      data: createDefaultShortcutsConfig('leftRight')
    })),
    saveShortcuts: vi.fn(async (cfg) => ({ ok: true as const, data: cfg })),
    resetShortcuts: vi.fn(async (preset) => ({
      ok: true as const,
      data: createDefaultShortcutsConfig(preset ?? 'leftRight')
    })),
    listSongs: vi.fn(async () => ({
      ok: true as const,
      data: {
        songs: [
          {
            slug: stored_song.slug,
            title: stored_song.title,
            author: stored_song.author,
            tags: stored_song.tags,
            collections: stored_song.collections,
            slideCount: stored_song.sections.reduce((acc, s) => acc + s.slides.length, 0)
          }
        ],
        corruptCount: 0
      }
    })),
    readSong: vi.fn(async () => ({ ok: true as const, data: stored_song })),
    saveSong,
    setSongArrangement,
    setSongSlideBackground,
    listMedia: vi.fn(async () => ({
      ok: true as const,
      data: { collections: ['Backgrounds'], items: [makeMediaItem()], mediaFolder: 'C:/media' }
    })),
    listPlaylists: vi.fn(async () => ({
      ok: true as const,
      data: { playlists: [], corruptCount: 0 }
    })),
    listTemplates: vi.fn(async () => ({
      ok: true as const,
      data: { templates: [DEFAULT_TEMPLATE], corrupt: [] }
    })),
    listDisplays: vi.fn(async () => ({
      ok: true as const,
      data: [
        {
          id: 'disp-1',
          label: 'Display 1 (Primary)',
          bounds: { x: 0, y: 0, width: 1920, height: 1080 },
          workArea: { x: 0, y: 0, width: 1920, height: 1040 },
          isPrimary: true
        }
      ]
    })),
    listFonts: vi.fn(async () => ({
      ok: true as const,
      data: { bundled: ['Inter', 'Lora'], system: ['Georgia', 'Segoe UI'] }
    })),
    getLibraryLockStatus: vi.fn(async () => ({ ok: true as const, data: lock_status })),
    overrideLibraryLock,
    onLibraryLockChanged: vi.fn(() => () => {}),
    onLibraryChanged: vi.fn(() => () => {}),
    onWindowsState: vi.fn(() => () => {}),
    onMediaTranscodeProgress: vi.fn(() => () => {}),
    broadcastOutput: vi.fn(async (state) => ({ ok: true as const, data: state }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return {
    saveMachineSettings,
    saveLibrarySettings,
    saveSong,
    setSongArrangement,
    setSongSlideBackground,
    overrideLibraryLock
  };
}

beforeAll(() => {
  if (typeof Element !== 'undefined') {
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
  }
});

describe('M11 features (QuickEdit, Arrangements, FontPicker, SettingsModal, Lock, Clicker, Slide BG)', () => {
  beforeEach(() => {
    useSettingsStore.getState().reset();
    useOutputStore.getState().resetOutput();
    useToastsStore.getState().reset();
    useHistoryStore.getState().reset();
    useControlStore.getState().reset();
  });

  it('quick_edits_lyrics_arranges_repeated_sections_and_assigns_slide_background_by_drop', async () => {
    const mocks = installM11MockBridge();
    const user = userEvent.setup();

    render(<ControlRoot />);

    await waitFor(() => {
      expect(screen.getByTestId('library-song-amazing-grace')).toBeInTheDocument();
    });

    // Select the song to load it into SlidesPanel & Inspector.
    await user.click(within(screen.getByTestId('library-song-amazing-grace')).getByRole('button', { name: 'Amazing Grace' }));
    await waitFor(() => {
      expect(screen.getByTestId('slides-quick-edit-btn')).toBeInTheDocument();
    });

    // 1) Quick Edit Lyrics modal updates lyrics.txt cleanly.
    await user.click(screen.getByTestId('slides-quick-edit-btn'));
    const textarea = await screen.findByTestId('quick-edit-textarea');
    fireEvent.change(textarea, {
      target: {
        value: 'Title: Amazing Grace\n\n[Verse 1]\nEdited lyric line one\n\n[Chorus]\nMy chains are gone'
      }
    });
    await user.click(screen.getByTestId('quick-edit-save'));

    await waitFor(() => {
      expect(mocks.saveSong).toHaveBeenCalledTimes(1);
    });
    expect(useControlStore.getState().activeSong?.sections[0].slides[0].lines).toEqual([
      'Edited lyric line one'
    ]);

    // 2) Arrangement Editor lives in its own Arrangement tab (separate from Groups marking).
    expect(screen.queryByTestId('arrangement-add-Chorus')).not.toBeInTheDocument();
    await user.click(
      within(screen.getByTestId('panel-inspector')).getByRole('tab', { name: 'Arrangement' })
    );
    await user.click(screen.getByTestId('arrangement-add-Chorus'));
    await waitFor(() => {
      expect(mocks.setSongArrangement).toHaveBeenCalledWith('amazing-grace', [
        'Verse 1',
        'Chorus',
        'Chorus'
      ]);
    });
    expect(screen.getByTestId('arrangement-reset')).toBeInTheDocument();
    // Up/down reorder controls match the vertical chip list.
    expect(within(screen.getByTestId('arrangement-chip-1')).getByRole('button', { name: 'Move Chorus up' })).toBeEnabled();
    expect(within(screen.getByTestId('arrangement-chip-0')).getByRole('button', { name: 'Move Verse 1 down' })).toBeEnabled();

    // 3) Drag a Media card onto slide card 1 (Verse 1#1) assigns slideBackgrounds['Verse 1#1'].
    const slide_card = screen.getByTestId('slide-card-1');
    const drag_payload = JSON.stringify({ source: 'media', mediaId: 'media-sunset' });
    const data_transfer = {
      types: ['application/x-presenting-service-drag'],
      getData: () => drag_payload
    };
    fireEvent.dragOver(slide_card, { dataTransfer: data_transfer });
    fireEvent.drop(slide_card, { dataTransfer: data_transfer });

    await waitFor(() => {
      expect(mocks.setSongSlideBackground).toHaveBeenCalledWith(
        'amazing-grace',
        'Verse 1#1',
        expect.objectContaining({ kind: 'image', src: 'media://sunset.png' })
      );
    });
  });

  it('opens_tabbed_SettingsModal_detects_clicker_keys_warns_on_conflict_and_ignores_keys_with_indicator', async () => {
    const mocks = installM11MockBridge();
    const user = userEvent.setup();

    render(<ControlRoot />);
    await waitFor(() => {
      expect(screen.getByTestId('studio-titlebar')).toBeInTheDocument();
    });

    // Open Settings via Ctrl+,
    fireEvent.keyDown(window, { key: ',', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByTestId('settings-modal-body')).toBeInTheDocument();
    });

    // Switch to Presenter Clicker tab.
    await user.click(screen.getByTestId('settings-tab-clicker'));
    expect(screen.getByTestId('settings-panel-clicker')).toBeInTheDocument();

    // Enable clicker rejection and detect ArrowRight (conflicts with Next Slide) + PageDown.
    await user.click(screen.getByRole('switch', { name: 'Ignore Presenter Clicker Keys' }));
    await user.click(screen.getByTestId('clicker-detect-btn'));
    fireEvent.keyDown(window, { key: 'ArrowRight', code: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'PageDown', code: 'PageDown' });
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    // Conflict warning flags ArrowRight overlapping Next Slide.
    expect(screen.getByTestId('clicker-conflict-warning')).toHaveTextContent('Next Slide');

    // Apply saves without closing the modal and disables Apply once clean.
    const apply_btn = screen.getByTestId('settings-apply');
    expect(apply_btn).toBeEnabled();
    await user.click(apply_btn);
    await waitFor(() => {
      expect(mocks.saveLibrarySettings).toHaveBeenCalledWith(
        expect.objectContaining({
          clickerRejection: { enabled: true, keys: ['ArrowRight', 'PageDown'] }
        })
      );
    });
    expect(screen.getByTestId('settings-modal-body')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('settings-apply')).toBeDisabled();
    });

    // Unsaved toggle discarded by Cancel; OK closes cleanly.
    await user.click(screen.getByRole('switch', { name: 'Ignore Presenter Clicker Keys' }));
    expect(screen.getByTestId('settings-apply')).toBeEnabled();
    await user.click(screen.getByTestId('settings-cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('settings-modal-body')).not.toBeInTheDocument();
    });
    expect(useSettingsStore.getState().library.clickerRejection.enabled).toBe(true);

    // Present slide 0, then press ArrowRight: rejected by clicker filter, slide stays on 0, TitleBar flashes "Clicker ignored".
    useControlStore.getState().presentSlideAt(0);
    expect(useControlStore.getState().activeSlideIndex).toBe(0);

    fireEvent.keyDown(window, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(useControlStore.getState().activeSlideIndex).toBe(0);
    expect(screen.getByTestId('clicker-indicator')).toHaveTextContent('Clicker ignored');
  });

  it('shows_readOnly_library_lock_banner_and_overrides_lock_on_click', async () => {
    const mocks = installM11MockBridge({
      lockStatus: {
        state: 'locked',
        readOnly: true,
        stale: true,
        holder: {
          pid: 9876,
          host: 'sound-booth',
          user: 'alice',
          startedAt: '2026-12-13T08:00:00.000Z',
          heartbeatAt: '2026-12-13T08:00:00.000Z'
        }
      }
    });
    const user = userEvent.setup();

    render(<ControlRoot />);
    const banner = await screen.findByTestId('library-lock-banner');
    expect(banner).toHaveTextContent('stale library.lock');
    expect(banner).toHaveTextContent('alice@sound-booth');

    await user.click(screen.getByTestId('library-lock-override-btn'));
    await waitFor(() => {
      expect(mocks.overrideLibraryLock).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.queryByTestId('library-lock-banner')).not.toBeInTheDocument();
    });
  });

  it('renders_bundled_and_system_fonts_in_FontPicker_preserving_non_bundled_system_font', () => {
    useControlStore.setState({
      fontCatalog: { bundled: ['Inter', 'Lora'], system: ['Georgia', 'Segoe UI'] }
    });
    const onChange = vi.fn();
    render(<FontPicker value='"Segoe UI", sans-serif' onChange={onChange} />);
    expect(screen.getByRole('combobox', { name: 'Font Family' })).toHaveTextContent('Segoe UI');
  });

  it('pins_bundled_fonts_on_top_and_also_includes_them_in_the_full_alphabetical_list', async () => {
    useControlStore.setState({
      fontCatalog: { bundled: ['Playfair Display', 'Inter'], system: ['Arial', 'Segoe UI'] }
    });
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<FontPicker value="Inter, sans-serif" onChange={onChange} />);

    await user.click(screen.getByRole('combobox', { name: 'Font Family' }));
    const items = screen.getAllByRole('option');
    const labels = items.map((item) => item.textContent);

    // Pinned built-in fonts appear first, followed by full alphabetical list (including built-ins)
    expect(labels).toEqual([
      'Playfair Display (Bundled)',
      'Inter (Bundled)',
      'Arial',
      'Inter',
      'Playfair Display',
      'Segoe UI'
    ]);

    await user.click(items[0]);
    expect(onChange).toHaveBeenCalledWith('"Playfair Display", sans-serif');
  });
});
