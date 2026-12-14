/**
 * tests/renderer/views/song-properties -- Component & store tests for M3.1 unified NewSongModal, SongPropertiesModal, immutable slug rename, File > New Song, Ctrl+N, and confirmOnDelete.
 * Layer: tests/renderer  Rank: test  (TDD suite for unified NewSongModal + SongPropertiesModal)
 * Invariant: Verifies single SongsTab add button, single-window song creation (lyrics + details without chaining SongPropertiesModal), immutable slug rename, and confirmOnDelete guard.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { allocateUniqueSlug, parseLyricsText } from '../../../src/shared/lyrics';
import type {
  AppInfo,
  CreateSongInput,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  Song,
  SongListResult,
  SongSummary,
  UpdateSongPropertiesInput
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';
import { InspectorPanel } from '../../../src/renderer/views/control/InspectorPanel';
import { SongsTab, SongsTabHeaderActions } from '../../../src/renderer/views/control/SongsTab';
import { TitleBar } from '../../../src/renderer/views/control/TitleBar';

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

interface MockM31Env {
  songs_map: Map<string, Song>;
  createSong: ReturnType<typeof vi.fn<(input: CreateSongInput) => Promise<IpcResult<Song>>>>;
  updateSongProperties: ReturnType<
    typeof vi.fn<(input: UpdateSongPropertiesInput) => Promise<IpcResult<Song>>>
  >;
  deleteSong: ReturnType<typeof vi.fn<(slug: string) => Promise<IpcResult<void>>>>;
}

function makeStoredSong(
  slug: string,
  title: string,
  lyrics_raw: string,
  overrides: Partial<Song> = {}
): Song {
  const max_lines = overrides.maxLinesPerSlide ?? 2;
  const parsed = parseLyricsText(lyrics_raw, {
    maxLinesPerSlide: max_lines,
    sectionTypes: overrides.sectionTypes,
    titleFallback: title
  });
  return {
    schemaVersion: 1,
    slug,
    title,
    author: overrides.author,
    key: overrides.key,
    ccli: overrides.ccli,
    copyright: overrides.copyright,
    tags: overrides.tags ?? [],
    collections: overrides.collections ?? [],
    maxLinesPerSlide: max_lines,
    sectionTypes: overrides.sectionTypes,
    lyricsRaw: lyrics_raw,
    sections: parsed.sections
  };
}

function installM31Mocks(initial_songs: Song[]): MockM31Env {
  const songs_map = new Map<string, Song>(initial_songs.map((song) => [song.slug, song]));

  const listSongs = vi.fn(async (): Promise<IpcResult<SongListResult>> => {
    const summaries: SongSummary[] = Array.from(songs_map.values())
      .map((song) => ({
        slug: song.slug,
        title: song.title,
        author: song.author,
        key: song.key,
        ccli: song.ccli,
        tags: [...song.tags],
        collections: [...song.collections],
        slideCount: song.sections.reduce((acc, sec) => acc + sec.slides.length, 0),
        corrupt: false
      }))
      .sort((a, b) => a.title.localeCompare(b.title));
    return { ok: true, data: { songs: summaries, corruptCount: 0 } };
  });

  const readSong = vi.fn(async (slug: string): Promise<IpcResult<Song>> => {
    const found = songs_map.get(slug);
    if (!found) {
      return { ok: false, error: { code: 'NOT_FOUND', message: `Missing ${slug}` } };
    }
    return { ok: true, data: found };
  });

  const createSong = vi.fn(async (input: CreateSongInput): Promise<IpcResult<Song>> => {
    const max_lines = input.maxLinesPerSlide ?? 2;
    const explicit_title = input.title?.trim() ?? '';
    const lyrics_raw = input.lyricsText?.trim()
      ? input.lyricsText
      : `Title: ${explicit_title}\n\n[Verse 1]\n`;
    const parsed = parseLyricsText(lyrics_raw, {
      maxLinesPerSlide: max_lines,
      titleFallback: explicit_title || undefined
    });
    const resolved_title = explicit_title || parsed.title;
    const slug = allocateUniqueSlug(resolved_title, new Set(songs_map.keys()));
    const created = makeStoredSong(slug, resolved_title, lyrics_raw, {
      maxLinesPerSlide: max_lines,
      author: input.author?.trim() || parsed.author,
      key: input.key?.trim() || parsed.key,
      ccli: input.ccli?.trim() || parsed.ccli,
      copyright: input.copyright?.trim() || parsed.copyright,
      tags: input.tags ? [...input.tags] : []
    });
    songs_map.set(slug, created);
    return { ok: true, data: created };
  });

  const updateSongProperties = vi.fn(
    async (input: UpdateSongPropertiesInput): Promise<IpcResult<Song>> => {
      const existing = songs_map.get(input.slug);
      if (!existing) {
        return { ok: false, error: { code: 'NOT_FOUND', message: `Missing ${input.slug}` } };
      }
      const next_max = input.maxLinesPerSlide ?? existing.maxLinesPerSlide ?? 2;
      const parsed = parseLyricsText(existing.lyricsRaw, {
        maxLinesPerSlide: next_max,
        sectionTypes: existing.sectionTypes,
        titleFallback: input.title.trim()
      });
      const updated: Song = {
        ...existing,
        title: input.title.trim(),
        author: input.author?.trim() || undefined,
        key: input.key?.trim() || undefined,
        ccli: input.ccli?.trim() || undefined,
        copyright: input.copyright?.trim() || undefined,
        tags: [...input.tags],
        maxLinesPerSlide: next_max,
        sections: parsed.sections
      };
      songs_map.set(existing.slug, updated);
      return { ok: true, data: updated };
    }
  );

  const deleteSong = vi.fn(async (slug: string): Promise<IpcResult<void>> => {
    songs_map.delete(slug);
    return { ok: true, data: undefined };
  });

  const bridge: Partial<PresenterBridge> = {
    getAppInfo: vi.fn(async (): Promise<IpcResult<AppInfo>> => ({
      ok: true,
      data: {
        name: 'presenting-app',
        version: '0.1.0',
        platform: 'win32',
        appDataDir: '/tmp/app',
        libraryDir: '/tmp/lib'
      }
    })),
    listSongs,
    readSong,
    createSong,
    updateSongProperties,
    deleteSong,
    broadcastOutput: vi.fn(async (state: OutputState) => ({ ok: true as const, data: state })),
    getSettings: vi.fn(async () => ({
      ok: true as const,
      data: {
        machine: {
          ...DEFAULT_MACHINE_FALLBACK,
          workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
        } as MachineSettings,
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

  return { songs_map, createSong, updateSongProperties, deleteSong };
}

describe('M3.1 New Song & Song Properties Modal', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('renders_single_add_button_and_creates_song_with_lyrics_and_details_in_one_modal', async () => {
    const user = userEvent.setup();
    const env = installM31Mocks([]);

    render(
      <>
        <TitleBar />
        <SongsTabHeaderActions />
        <SongsTab />
        <InspectorPanel />
      </>
    );

    // FigCraft parity: SongsTab header & empty state have a single add-song button (no separate Import Song button)
    expect(screen.queryByRole('button', { name: /Import Song/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^New Song$/ }));
    const new_dialog = await screen.findByRole('dialog');
    expect(within(new_dialog).getByText('New Song')).toBeInTheDocument();
    expect(within(new_dialog).getByLabelText('Max lines per slide')).toHaveValue(2);

    await user.type(within(new_dialog).getByLabelText('Title'), 'Great Are You Lord');
    fireEvent.change(within(new_dialog).getByLabelText('Max lines per slide'), {
      target: { value: '3' }
    });
    fireEvent.change(within(new_dialog).getByLabelText('Lyrics'), {
      target: { value: '[Verse 1]\nYou give life\nYou are love\nYou bring light to the darkness' }
    });
    expect(within(new_dialog).getByText('1 sections · 1 slides')).toBeInTheDocument();

    await user.type(within(new_dialog).getByLabelText('Author'), 'All Sons & Daughters');
    await user.type(within(new_dialog).getByLabelText('Key'), 'G');
    await user.type(within(new_dialog).getByLabelText('CCLI'), '6460220');
    await user.type(within(new_dialog).getByLabelText('Copyright'), '2012 Open Hands Music');
    const tag_input = within(new_dialog).getByLabelText('Add tag');
    await user.type(tag_input, 'worship{Enter}');
    await user.type(tag_input, 'opener');

    await user.click(within(new_dialog).getByRole('button', { name: 'Create Song' }));

    await waitFor(() => {
      expect(env.createSong).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Great Are You Lord',
          maxLinesPerSlide: 3,
          author: 'All Sons & Daughters',
          key: 'G',
          ccli: '6460220',
          copyright: '2012 Open Hands Music',
          tags: ['worship', 'opener']
        })
      );
    });

    // Single modal closes cleanly — no second SongPropertiesModal prompt opens
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(useControlStore.getState().songPropertiesTarget).toBeNull();

    const row = await screen.findByTestId('library-song-great-are-you-lord');
    expect(within(row).getByText('Great Are You Lord')).toBeInTheDocument();
    expect(within(row).getByText('G')).toBeInTheDocument();
  });

  it('supports_File_New_Song_menu_and_Ctrl_N_shortcut', async () => {
    const user = userEvent.setup();
    installM31Mocks([]);

    render(<ControlRoot />);

    await user.click(screen.getByRole('menuitem', { name: 'File' }));
    const new_song_item = await screen.findByRole('menuitem', { name: /New Song/i });
    expect(new_song_item).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(new_song_item);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: 'n', ctrlKey: true });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('edits_properties_renames_title_keeping_slug_immutable_and_updates_library_and_inspector', async () => {
    const user = userEvent.setup();
    const initial_song = makeStoredSong(
      'great-are-you-lord',
      'Great Are You Lord',
      'Title: Great Are You Lord\n\n[Verse 1]\nLine 1\nLine 2\nLine 3'
    );
    const env = installM31Mocks([initial_song]);

    render(
      <>
        <SongsTab />
        <InspectorPanel />
      </>
    );
    await useControlStore.getState().loadSongs();
    await useControlStore.getState().selectSong('great-are-you-lord');

    fireEvent.contextMenu(await screen.findByTestId('library-song-great-are-you-lord'));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Edit Properties…' })
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('great-are-you-lord')).toBeInTheDocument();

    const title_input = within(dialog).getByLabelText('Title');
    await user.clear(title_input);
    await user.type(title_input, 'Great Are You Lord (Acoustic)');
    await user.type(within(dialog).getByLabelText('Author'), 'All Sons & Daughters');
    await user.type(within(dialog).getByLabelText('Key'), 'A');
    await user.type(within(dialog).getByLabelText('CCLI'), '6460220');
    await user.type(within(dialog).getByLabelText('Copyright'), '2012 Open Hands Music');

    const tag_input = within(dialog).getByLabelText('Add tag');
    await user.type(tag_input, 'worship{Enter}');
    await user.type(tag_input, 'temp-tag{Enter}');
    await user.click(within(dialog).getByRole('button', { name: 'Remove tag temp-tag' }));
    await user.type(tag_input, 'opener');

    await user.click(within(dialog).getByRole('button', { name: 'Save Properties' }));

    await waitFor(() => {
      expect(env.updateSongProperties).toHaveBeenCalledWith(
        expect.objectContaining({
          slug: 'great-are-you-lord',
          title: 'Great Are You Lord (Acoustic)',
          author: 'All Sons & Daughters',
          key: 'A',
          ccli: '6460220',
          copyright: '2012 Open Hands Music',
          tags: ['worship', 'opener']
        })
      );
    });

    const row = await screen.findByTestId('library-song-great-are-you-lord');
    expect(within(row).getByText('Great Are You Lord (Acoustic)')).toBeInTheDocument();
    expect(within(row).getByText('A')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Metadata' }));
    const meta_panel = screen.getByTestId('inspector-panel-metadata');
    expect(within(meta_panel).getByText('Great Are You Lord (Acoustic)')).toBeInTheDocument();
    expect(within(meta_panel).getByText('All Sons & Daughters')).toBeInTheDocument();
    expect(within(meta_panel).getByText('worship')).toBeInTheDocument();
    expect(within(meta_panel).getByText('opener')).toBeInTheDocument();

    // Preserves confirmOnDelete guard
    fireEvent.contextMenu(row);
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Delete…' }));
    const delete_dialog = await screen.findByRole('dialog');
    expect(within(delete_dialog).getByText('Delete Song')).toBeInTheDocument();
    await user.click(within(delete_dialog).getByRole('button', { name: 'Delete' }));
    expect(env.deleteSong).toHaveBeenCalledWith('great-are-you-lord');
  });
});
