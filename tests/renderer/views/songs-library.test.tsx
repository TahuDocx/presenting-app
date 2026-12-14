/**
 * tests/renderer/views/songs-library -- Component & store integration tests for M3 SongsTab, ImportSongModal, .txt drop, ContextMenu, and persisted section recoloring.
 * Layer: tests/renderer  Rank: test  (TDD suite written before Wave 2 UI implementation)
 * Invariant: Exercises zero raw HTML controls inside SongsTab/ImportSongModal, confirmOnDelete guard, corrupt song skip toast, and IPC round-trips.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { parseLyricsText } from '../../../src/shared/lyrics';
import type {
  CreateSongInput,
  IpcResult,
  LibrarySettings,
  OutputState,
  Song,
  SongListResult,
  SongSummary
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { InspectorPanel } from '../../../src/renderer/views/control/InspectorPanel';
import { SongsTab, SongsTabHeaderActions } from '../../../src/renderer/views/control/SongsTab';
import { SlidesPanel } from '../../../src/renderer/views/control/SlidesPanel';
import { ToastHost } from '../../../src/renderer/views/ui';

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
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
});

interface MockSongsEnv {
  songs_map: Map<string, Song>;
  corrupt_entries: SongSummary[];
  createSong: ReturnType<typeof vi.fn<(input: CreateSongInput) => Promise<IpcResult<Song>>>>;
  duplicateSong: ReturnType<typeof vi.fn<(slug: string) => Promise<IpcResult<Song>>>>;
  deleteSong: ReturnType<typeof vi.fn<(slug: string) => Promise<IpcResult<void>>>>;
  revealSong: ReturnType<typeof vi.fn<(slug: string) => Promise<IpcResult<void>>>>;
  setSongSectionType: ReturnType<
    typeof vi.fn<(slug: string, section_label: string, type_id: string) => Promise<IpcResult<Song>>>
  >;
}

function makeStoredSong(slug: string, lyrics_raw: string, section_types?: Record<string, string>, max_lines = 2): Song {
  const parsed = parseLyricsText(lyrics_raw, {
    maxLinesPerSlide: max_lines,
    sectionTypes: section_types
  });
  return {
    schemaVersion: 1,
    slug,
    title: parsed.title,
    author: parsed.author,
    key: parsed.key,
    ccli: parsed.ccli,
    copyright: parsed.copyright,
    tags: [],
    collections: [],
    maxLinesPerSlide: max_lines,
    sectionTypes: section_types,
    lyricsRaw: lyrics_raw,
    sections: parsed.sections
  };
}

function installM3Mocks(initial_songs: Song[], corrupt_entries: SongSummary[] = []): MockSongsEnv {
  const songs_map = new Map<string, Song>(initial_songs.map((song) => [song.slug, song]));

  const listSongs = vi.fn(async (): Promise<IpcResult<SongListResult>> => {
    const valid_summaries: SongSummary[] = Array.from(songs_map.values()).map((song) => ({
      slug: song.slug,
      title: song.title,
      author: song.author,
      key: song.key,
      ccli: song.ccli,
      tags: [...song.tags],
      collections: [...song.collections],
      slideCount: song.sections.reduce((acc, sec) => acc + sec.slides.length, 0),
      corrupt: false
    }));
    const summaries = [...valid_summaries, ...corrupt_entries].sort((a, b) =>
      a.title.localeCompare(b.title)
    );
    return {
      ok: true,
      data: { songs: summaries, corruptCount: corrupt_entries.length }
    };
  });

  const readSong = vi.fn(async (slug: string): Promise<IpcResult<Song>> => {
    const found = songs_map.get(slug);
    if (!found) {
      return { ok: false, error: { code: 'NOT_FOUND', message: `Missing song ${slug}` } };
    }
    return { ok: true, data: found };
  });

  const createSong = vi.fn(async (input: CreateSongInput): Promise<IpcResult<Song>> => {
    const explicit_title = input.title?.trim() ?? '';
    const lyrics_raw = input.lyricsText?.trim()
      ? input.lyricsText
      : `Title: ${explicit_title}\n\n[Verse 1]\n`;
    const parsed = parseLyricsText(lyrics_raw, {
      maxLinesPerSlide: input.maxLinesPerSlide ?? 2,
      titleFallback: explicit_title || undefined
    });
    const resolved_title = explicit_title || parsed.title;
    const base_slug =
      resolved_title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
      'untitled-song';
    let slug = base_slug;
    let suffix = 2;
    while (songs_map.has(slug)) {
      slug = `${base_slug}-${suffix}`;
      suffix += 1;
    }
    const created: Song = {
      schemaVersion: 1,
      slug,
      title: resolved_title,
      author: input.author?.trim() || parsed.author,
      key: input.key?.trim() || parsed.key,
      ccli: input.ccli?.trim() || parsed.ccli,
      copyright: input.copyright?.trim() || parsed.copyright,
      tags: input.tags ? [...input.tags] : [],
      collections: [],
      maxLinesPerSlide: input.maxLinesPerSlide ?? 2,
      lyricsRaw: lyrics_raw,
      sections: parsed.sections
    };
    songs_map.set(slug, created);
    return { ok: true, data: created };
  });

  const duplicateSong = vi.fn(async (slug: string): Promise<IpcResult<Song>> => {
    const source = songs_map.get(slug);
    if (!source) {
      return { ok: false, error: { code: 'NOT_FOUND', message: `Missing ${slug}` } };
    }
    const copy_slug = `${slug}-2`;
    const copy: Song = { ...source, slug: copy_slug };
    songs_map.set(copy_slug, copy);
    return { ok: true, data: copy };
  });

  const deleteSong = vi.fn(async (slug: string): Promise<IpcResult<void>> => {
    songs_map.delete(slug);
    return { ok: true, data: undefined };
  });

  const revealSong = vi.fn(async (): Promise<IpcResult<void>> => ({ ok: true, data: undefined }));

  const setSongSectionType = vi.fn(
    async (slug: string, section_label: string, type_id: string): Promise<IpcResult<Song>> => {
      const existing = songs_map.get(slug);
      if (!existing) {
        return { ok: false, error: { code: 'NOT_FOUND', message: `Missing ${slug}` } };
      }
      const next_section_types = { ...(existing.sectionTypes ?? {}), [section_label]: type_id };
      const parsed = parseLyricsText(existing.lyricsRaw, {
        maxLinesPerSlide: existing.maxLinesPerSlide,
        sectionTypes: next_section_types,
        titleFallback: existing.title
      });
      const updated: Song = {
        ...existing,
        sectionTypes: next_section_types,
        sections: parsed.sections
      };
      songs_map.set(slug, updated);
      return { ok: true, data: updated };
    }
  );

  const bridge: Partial<PresenterBridge> = {
    listSongs,
    readSong,
    createSong,
    duplicateSong,
    deleteSong,
    revealSong,
    setSongSectionType,
    broadcastOutput: vi.fn(async (state: OutputState) => ({ ok: true as const, data: state })),
    getSettings: vi.fn(async () => ({
      ok: true as const,
      data: {
        machine: {
          ...DEFAULT_MACHINE_FALLBACK,
          workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
        },
        library: { ...DEFAULT_LIBRARY_FALLBACK }
      }
    })),
    saveLibrarySettings: vi.fn(async (patch: Partial<LibrarySettings>) => ({
      ok: true as const,
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return {
    songs_map,
    corrupt_entries,
    createSong,
    duplicateSong,
    deleteSong,
    revealSong,
    setSongSectionType
  };
}

describe('M3 Songs Library, Parser Import, ContextMenu & Section Persistence', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('loads_filters_presents_and_flags_corrupt_songs_in_SongsTab', async () => {
    const user = userEvent.setup();
    const song_1 = makeStoredSong(
      'kasih-bapa',
      'Title: Kasih Bapa\nAuthor: Sidney\nKey: G\n\n[Bait 1]\n[G]Line 1\nLine 2'
    );
    const corrupt_summary: SongSummary = {
      slug: 'bad-song',
      title: 'bad-song',
      tags: [],
      collections: [],
      slideCount: 0,
      corrupt: true,
      errorMessage: 'CORRUPT_DATA'
    };
    installM3Mocks([song_1], [corrupt_summary]);

    render(
      <>
        <SongsTabHeaderActions />
        <SongsTab />
        <SlidesPanel />
      </>
    );

    await useControlStore.getState().loadSongs();

    const song_row = await screen.findByTestId('library-song-kasih-bapa');
    expect(within(song_row).getByText('Kasih Bapa')).toBeInTheDocument();
    expect(within(song_row).getByText('G')).toBeInTheDocument();
    expect(useToastsStore.getState().toasts[0]?.tone).toBe('warning');

    // Click row -> loads into SlidesPanel with default start Blank slide (index 0) and stripped lyric slide (index 1)
    await user.click(within(song_row).getByRole('button', { name: 'Kasih Bapa' }));
    await waitFor(() => {
      expect(useControlStore.getState().activeSongSlug).toBe('kasih-bapa');
    });
    expect(screen.getByTestId('slide-card-0')).toHaveAttribute('data-section-type', 'other');
    expect(useControlStore.getState().activeDeck?.sections[0].label).toBe('Blank');
    expect(useControlStore.getState().activeDeck?.sections[0].slides[0].lines).toEqual([]);
    expect(screen.getByTestId('slide-card-1')).toHaveAttribute('data-section-type', 'verse');
    expect(useControlStore.getState().activeDeck?.sections[1].slides[0].lines).toEqual([
      'Line 1',
      'Line 2'
    ]);

    // Filter search narrows results, Clear Search restores them
    const search_input = screen.getByTestId('library-search-input');
    await user.type(search_input, 'zzzzzz');
    expect(screen.queryByTestId('library-song-kasih-bapa')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(screen.getByTestId('library-song-kasih-bapa')).toBeInTheDocument();
  });

  it('imports_pasted_and_dropped_txt_lyrics_with_maxLinesPerSlide_prompt', async () => {
    const user = userEvent.setup();
    const env = installM3Mocks([]);

    render(
      <>
        <SongsTabHeaderActions />
        <SongsTab />
        <SlidesPanel />
      </>
    );

    // Paste lyrics via single '+' button -> unified NewSongModal (defaults maxLinesPerSlide to 2)
    await user.click(screen.getByRole('button', { name: 'New Song' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Max lines per slide')).toHaveValue(2);
    fireEvent.change(within(dialog).getByLabelText('Lyrics'), {
      target: {
        value: 'Title: Holy Forever\nAuthor: Chris Tomlin\n\n[Verse 1]\nLine 1\nLine 2\nLine 3\nLine 4'
      }
    });
    await user.click(within(dialog).getByRole('button', { name: 'Create Song' }));

    await waitFor(() => {
      expect(env.createSong).toHaveBeenCalledWith(
        expect.objectContaining({
          maxLinesPerSlide: 2
        })
      );
    });
    expect(await screen.findByTestId('library-song-holy-forever')).toBeInTheDocument();
    expect(screen.getByTestId('slide-card-1')).toBeInTheDocument();

    // Drag-and-drop .txt file opens unified NewSongModal prefilled with filename fallback
    const drop_zone = screen.getByTestId('bottom-panel-songs');
    const txt_file = new File(['[Reff]\nDropped line 1\nDropped line 2'], 'Dropped Grace.txt', {
      type: 'text/plain'
    });
    Object.defineProperty(txt_file, 'text', {
      value: async () => '[Reff]\nDropped line 1\nDropped line 2'
    });

    fireEvent.drop(drop_zone, {
      dataTransfer: {
        files: [txt_file]
      }
    });

    const drop_dialog = await screen.findByRole('dialog');
    expect(within(drop_dialog).getByLabelText('Title')).toHaveValue('Dropped Grace');
    expect(within(drop_dialog).getByLabelText('Lyrics')).toHaveValue(
      '[Reff]\nDropped line 1\nDropped line 2'
    );
  });

  it('supports_Song_ContextMenu_actions_confirmOnDelete_and_persisted_section_type', async () => {
    const user = userEvent.setup();
    const song = makeStoredSong(
      'amazing-grace',
      'Title: Amazing Grace\n\n[Bait 1]\nLine 1\nLine 2'
    );
    const env = installM3Mocks([song]);

    function ToastWrapper() {
      const toasts = useToastsStore((s) => s.toasts);
      const dismiss = useToastsStore((s) => s.dismissToast);
      return <ToastHost toasts={toasts} onDismiss={dismiss} />;
    }

    render(
      <>
        <SongsTab />
        <SlidesPanel />
        <InspectorPanel />
        <ToastWrapper />
      </>
    );
    await useControlStore.getState().loadSongs();

    const row = await screen.findByTestId('library-song-amazing-grace');
    fireEvent.contextMenu(row);

    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Present' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Duplicate' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Reveal in File Manager' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Delete…' })).toBeInTheDocument();

    // Present via ContextMenu loads and goes live on slide 0
    await user.click(within(menu).getByRole('menuitem', { name: 'Present' }));
    await waitFor(() => {
      expect(useControlStore.getState().activeSlideIndex).toBe(0);
    });

    // Inspector Groups recolor persists to song.json via setSongSectionType IPC
    const groups_panel = screen.getByTestId('inspector-panel-groups');
    await user.click(within(groups_panel).getByRole('combobox', { name: /Bait 1/i }));
    await user.click(await screen.findByRole('option', { name: 'Chorus' }));
    expect(env.setSongSectionType).toHaveBeenCalledWith('amazing-grace', 'Bait 1', 'chorus');

    // Inspector Metadata Empty Slide setting toggles active song empty slide live
    await user.click(screen.getByRole('tab', { name: 'Metadata' }));
    const meta_panel = screen.getByTestId('inspector-panel-metadata');
    await user.click(within(meta_panel).getByRole('combobox', { name: /Empty Slide/i }));
    await user.click(await screen.findByRole('option', { name: 'None' }));
    expect(useSettingsStore.getState().library.defaultSongEmptySlide).toBe('none');
    expect(useControlStore.getState().activeDeck?.sections[0].label).toBe('Bait 1');

    // Reveal in File Manager
    fireEvent.contextMenu(screen.getByTestId('library-song-amazing-grace'));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Reveal in File Manager' }));
    expect(env.revealSong).toHaveBeenCalledWith('amazing-grace');

    // Duplicate -> Delete with confirmOnDelete modal
    fireEvent.contextMenu(screen.getByTestId('library-song-amazing-grace'));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Duplicate' }));
    const copy_row = await screen.findByTestId('library-song-amazing-grace-2');

    fireEvent.contextMenu(copy_row);
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Delete…' }));
    const confirm_dialog = await screen.findByRole('dialog');
    expect(within(confirm_dialog).getByText(/Delete Song/i)).toBeInTheDocument();
    await user.click(within(confirm_dialog).getByRole('button', { name: 'Delete' }));
    expect(env.deleteSong).toHaveBeenCalledWith('amazing-grace-2');
    expect(screen.queryByTestId('library-song-amazing-grace-2')).not.toBeInTheDocument();
  });
});
