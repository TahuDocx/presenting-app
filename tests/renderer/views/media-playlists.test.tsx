/**
 * tests/renderer/views/media-playlists -- Component & store tests for M5 MediaTab, ServicePanel, ContextMenu, and cross-item advance.
 * Layer: tests/renderer  Rank: test  (TDD suite written before MediaTab & ServicePanel implementation)
 * Invariant: Verifies singlePreviewDoubleShow vs singleClickShow, OS file drop, media ContextMenu, Service Plan CRUD/reorder/notes, and endOfDeckAction: advance.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  BibleBook,
  BibleTranslationInfo,
  BibleVerse,
  ImportMediaResult,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  MediaItem,
  MediaLibrarySnapshot,
  OutputState,
  PlaylistListResult,
  ServiceItem,
  ServicePlaylist,
  Song,
  SongListResult
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { BibleTab } from '../../../src/renderer/views/control/BibleTab';
import { SongsTab } from '../../../src/renderer/views/control/SongsTab';
import { MediaTab, MediaTabHeaderActions } from '../../../src/renderer/views/control/MediaTab';
import { BottomBin } from '../../../src/renderer/views/control/BottomBin';
import { createPanelRegistry } from '../../../src/renderer/views/control/panel-registry';
import { PreviewPanel } from '../../../src/renderer/views/control/PreviewPanel';
import { ServicePanel } from '../../../src/renderer/views/control/ServicePanel';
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

const INITIAL_MEDIA_ITEMS: MediaItem[] = [
  {
    id: 'med-video-1',
    name: 'DuskWorship.mp4',
    filePath: 'C:/Library/media/DuskWorship.mp4',
    mediaUrl: 'media://local/C:/Library/media/DuskWorship.mp4',
    kind: 'video',
    collections: ['Backgrounds'],
    sizeBytes: 4_000_000,
    durationSec: 30,
    width: 1920,
    height: 1080,
    videoCodec: 'h264',
    audioCodec: 'aac',
    codecStatus: 'native',
    isOutsideMediaFolder: false,
    missingOnDisk: false,
    addedAt: '2026-12-11T00:00:00.000Z'
  },
  {
    id: 'med-mkv-outside',
    name: 'Intro_Reel.mkv',
    filePath: 'C:/Desktop/Intro_Reel.mkv',
    mediaUrl: 'media://local/C:/Desktop/Intro_Reel.mkv',
    kind: 'video',
    collections: ['Foregrounds'],
    sizeBytes: 9_000_000,
    durationSec: 18,
    width: 1920,
    height: 1080,
    videoCodec: 'mpeg4',
    codecStatus: 'needs-transcode',
    codecWarning: '.MKV (mpeg4) container may require transcoding to H.264 MP4',
    isOutsideMediaFolder: true,
    missingOnDisk: false,
    addedAt: '2026-12-11T00:01:00.000Z'
  },
  {
    id: 'med-audio-1',
    name: 'AltarPad.mp3',
    filePath: 'C:/Library/media/AltarPad.mp3',
    mediaUrl: 'media://local/C:/Library/media/AltarPad.mp3',
    kind: 'audio',
    collections: ['Backgrounds'],
    sizeBytes: 2_000_000,
    durationSec: 120,
    audioCodec: 'mp3',
    codecStatus: 'native',
    isOutsideMediaFolder: false,
    missingOnDisk: false,
    addedAt: '2026-12-11T00:02:00.000Z'
  }
];

const MOCK_SONG_1: Song = {
  schemaVersion: 1,
  slug: 'amazing-grace',
  title: 'Amazing Grace',
  author: 'John Newton',
  key: 'G',
  tags: ['hymn'],
  collections: [],
  lyricsRaw: '[Verse 1]\nAmazing grace how sweet the sound',
  sections: [
    {
      id: 'sec-v1',
      label: 'Verse 1',
      type: 'verse',
      slides: [{ id: 's1', lines: ['Amazing grace how sweet the sound'] }]
    }
  ]
};

const MOCK_SONG_2: Song = {
  schemaVersion: 1,
  slug: 'how-great',
  title: 'How Great Thou Art',
  author: 'Stuart Hine',
  key: 'Bb',
  tags: ['hymn'],
  collections: [],
  lyricsRaw: '[Verse 1]\nO Lord my God when I in awesome wonder',
  sections: [
    {
      id: 'sec-v2',
      label: 'Verse 1',
      type: 'verse',
      slides: [{ id: 's2', lines: ['O Lord my God when I in awesome wonder'] }]
    }
  ]
};

const MOCK_TRANSLATIONS: BibleTranslationInfo[] = [
  { id: 'kjv', name: 'King James Version', abbreviation: 'KJV', language: 'en', bookCount: 1 }
];
const MOCK_BOOKS: BibleBook[] = [
  { id: 43, name: 'John', shortName: 'John', aliases: ['john'], chapterCount: 3 }
];
const MOCK_VERSES: BibleVerse[] = [
  {
    bookId: 43,
    bookName: 'John',
    chapter: 3,
    verse: 16,
    text: 'For God so loved the world, that he gave his only begotten Son.'
  }
];

function installM5Mocks(options?: { initialPlaylists?: ServicePlaylist[]; machinePatch?: Partial<MachineSettings> }) {
  let media_snapshot: MediaLibrarySnapshot = {
    collections: ['Backgrounds', 'Foregrounds', 'Stills'],
    items: INITIAL_MEDIA_ITEMS.map((item) => ({ ...item })),
    mediaFolder: 'C:/Library/media'
  };

  const playlist_map = new Map<string, ServicePlaylist>();
  for (const pl of options?.initialPlaylists ?? []) {
    playlist_map.set(pl.id, { ...pl, items: pl.items.map((i) => ({ ...i })) });
  }

  let machine_state: MachineSettings = {
    ...DEFAULT_MACHINE_FALLBACK,
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout },
    ...options?.machinePatch
  };
  let library_state: LibrarySettings = { ...DEFAULT_LIBRARY_FALLBACK };

  const saveLibrarySettings = vi.fn(async (patch: Partial<LibrarySettings>) => {
    library_state = { ...library_state, ...patch };
    return { ok: true as const, data: library_state };
  });
  const saveMachineSettings = vi.fn(async (patch: Partial<MachineSettings>) => {
    machine_state = { ...machine_state, ...patch };
    return { ok: true as const, data: machine_state };
  });
  const importMediaFiles = vi.fn(
    async (file_paths: string[], collection?: string): Promise<IpcResult<ImportMediaResult>> => {
      const added: MediaItem[] = file_paths.map((fp, idx) => ({
        id: `imported-${idx}`,
        name: fp.split(/[\\/]/).pop() ?? 'clip.png',
        filePath: fp,
        mediaUrl: `media://local/${fp}`,
        kind: 'image',
        collections: collection && collection !== 'All Media' && collection !== 'Outside' ? [collection] : ['Stills'],
        sizeBytes: 1234,
        codecStatus: 'native',
        isOutsideMediaFolder: !fp.startsWith('C:/Library/media'),
        missingOnDisk: false,
        addedAt: '2026-12-11T00:05:00.000Z'
      }));
      media_snapshot = {
        ...media_snapshot,
        items: [...media_snapshot.items, ...added]
      };
      return { ok: true, data: { snapshot: media_snapshot, imported: added } };
    }
  );
  const copyMediaToFolder = vi.fn(async (media_id: string): Promise<IpcResult<MediaLibrarySnapshot>> => {
    media_snapshot = {
      ...media_snapshot,
      items: media_snapshot.items.map((item) =>
        item.id === media_id
          ? {
              ...item,
              filePath: `C:/Library/media/${item.name}`,
              mediaUrl: `media://local/C:/Library/media/${item.name}`,
              isOutsideMediaFolder: false
            }
          : item
      )
    };
    return { ok: true, data: media_snapshot };
  });
  const transcodeMedia = vi.fn(async (media_id: string): Promise<IpcResult<MediaLibrarySnapshot>> => {
    media_snapshot = {
      ...media_snapshot,
      items: media_snapshot.items.map((item) =>
        item.id === media_id
          ? {
              ...item,
              name: item.name.replace(/\.[^.]+$/, '.mp4'),
              filePath: `C:/Library/media/${item.name.replace(/\.[^.]+$/, '.mp4')}`,
              mediaUrl: `media://local/C:/Library/media/${item.name.replace(/\.[^.]+$/, '.mp4')}`,
              videoCodec: 'h264',
              codecStatus: 'native',
              codecWarning: undefined,
              isOutsideMediaFolder: false
            }
          : item
      )
    };
    return { ok: true, data: media_snapshot };
  });
  const removeMedia = vi.fn(async (media_id: string): Promise<IpcResult<MediaLibrarySnapshot>> => {
    media_snapshot = {
      ...media_snapshot,
      items: media_snapshot.items.filter((item) => item.id !== media_id)
    };
    return { ok: true, data: media_snapshot };
  });
  const setMediaLoop = vi.fn(
    async (media_id: string, loop: boolean): Promise<IpcResult<MediaLibrarySnapshot>> => {
      media_snapshot = {
        ...media_snapshot,
        items: media_snapshot.items.map((item) =>
          item.id === media_id ? { ...item, loop } : item
        )
      };
      return { ok: true, data: media_snapshot };
    }
  );
  const revealMedia = vi.fn(async () => ({ ok: true as const, data: undefined }));

  const createPlaylist = vi.fn(
    async (name: string, items: ServiceItem[] = []): Promise<IpcResult<ServicePlaylist>> => {
      const id = `pl-${playlist_map.size + 1}`;
      const created: ServicePlaylist = {
        schemaVersion: 1,
        id,
        name,
        createdAt: '2026-12-11T00:00:00.000Z',
        updatedAt: '2026-12-11T00:00:00.000Z',
        items
      };
      playlist_map.set(id, created);
      return { ok: true, data: created };
    }
  );
  const savePlaylist = vi.fn(async (pl: ServicePlaylist): Promise<IpcResult<ServicePlaylist>> => {
    const saved = { ...pl, items: pl.items.map((i) => ({ ...i })), updatedAt: new Date().toISOString() };
    playlist_map.set(pl.id, saved);
    return { ok: true, data: saved };
  });
  const readPlaylist = vi.fn(async (id: string): Promise<IpcResult<ServicePlaylist>> => {
    const found = playlist_map.get(id);
    if (!found) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'Missing playlist' } };
    }
    return { ok: true, data: found };
  });
  const listPlaylists = vi.fn(
    async (): Promise<IpcResult<PlaylistListResult>> => ({
      ok: true,
      data: {
        playlists: Array.from(playlist_map.values()).map((pl) => ({
          id: pl.id,
          name: pl.name,
          itemCount: pl.items.length,
          updatedAt: pl.updatedAt
        })),
        corruptCount: 0
      }
    })
  );
  const deletePlaylist = vi.fn(async (id: string) => {
    playlist_map.delete(id);
    return { ok: true as const, data: undefined };
  });

  const song_lookup = new Map<string, Song>([
    [MOCK_SONG_1.slug, MOCK_SONG_1],
    [MOCK_SONG_2.slug, MOCK_SONG_2]
  ]);

  const bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(async () => ({ ok: true as const, data: { machine: machine_state, library: library_state } })),
    saveLibrarySettings,
    saveMachineSettings,
    getSectionTypes: vi.fn(async () => ({ ok: true as const, data: [] })),
    listSongs: vi.fn(
      async (): Promise<IpcResult<SongListResult>> => ({
        ok: true,
        data: {
          corruptCount: 0,
          songs: [
            {
              slug: MOCK_SONG_1.slug,
              title: MOCK_SONG_1.title,
              author: MOCK_SONG_1.author,
              key: MOCK_SONG_1.key,
              tags: MOCK_SONG_1.tags,
              collections: [],
              slideCount: 1
            },
            {
              slug: MOCK_SONG_2.slug,
              title: MOCK_SONG_2.title,
              author: MOCK_SONG_2.author,
              key: MOCK_SONG_2.key,
              tags: MOCK_SONG_2.tags,
              collections: [],
              slideCount: 1
            }
          ]
        }
      })
    ),
    readSong: vi.fn(async (slug: string) => {
      const found = song_lookup.get(slug);
      return found
        ? { ok: true as const, data: found }
        : { ok: false as const, error: { code: 'NOT_FOUND' as const, message: 'Missing song' } };
    }),
    listBibleTranslations: vi.fn(async () => ({ ok: true as const, data: MOCK_TRANSLATIONS })),
    getBibleBooks: vi.fn(async () => ({ ok: true as const, data: MOCK_BOOKS })),
    getBibleChapter: vi.fn(async () => ({ ok: true as const, data: MOCK_VERSES })),
    listMedia: vi.fn(async () => ({ ok: true as const, data: media_snapshot })),
    importMediaFiles,
    pickMediaFiles: vi.fn(async () => ({ ok: true as const, data: ['C:/Picked/sky.jpg'] })),
    copyMediaToFolder,
    transcodeMedia,
    cancelMediaTranscode: vi.fn(async () => ({ ok: true as const, data: undefined })),
    createMediaCollection: vi.fn(async (name: string) => {
      media_snapshot = { ...media_snapshot, collections: [...media_snapshot.collections, name] };
      return { ok: true as const, data: media_snapshot };
    }),
    setMediaCollections: vi.fn(async () => ({ ok: true as const, data: media_snapshot })),
    setMediaLoop,
    revealMedia,
    removeMedia,
    getPathForFile: vi.fn((file: File) => `C:/Dropped/${file.name}`),
    listPlaylists,
    readPlaylist,
    createPlaylist,
    savePlaylist,
    deletePlaylist,
    broadcastOutput: vi.fn(async (state: OutputState) => ({ ok: true as const, data: state }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return {
    saveLibrarySettings,
    saveMachineSettings,
    importMediaFiles,
    copyMediaToFolder,
    transcodeMedia,
    removeMedia,
    setMediaLoop,
    revealMedia,
    createPlaylist,
    savePlaylist,
    deletePlaylist
  };
}

describe('M5 MediaTab & ServicePanel', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('renders_playlists_sidebar_badges_handles_singlePreviewDoubleShow_vs_singleClickShow_drop_and_ContextMenu', async () => {
    const user = userEvent.setup();
    const mocks = installM5Mocks();

    render(
      <>
        <PreviewPanel />
        <MediaTabHeaderActions />
        <MediaTab />
      </>
    );

    await useControlStore.getState().initializeStudio();

    expect(await screen.findByTestId('media-card-med-video-1')).toBeInTheDocument();
    expect(screen.getByTestId('media-sidebar')).toHaveTextContent('Outside');
    expect(screen.getByTestId('media-outside-count')).toHaveTextContent('1');
    expect(screen.getByTestId('media-card-med-mkv-outside')).toHaveTextContent('! outside');

    // The type marker stays top-left in the mono font; "! outside" takes the top-right slot, which
    // LIVE, PREVIEW and a transcode percentage override.
    const outside_card = screen.getByTestId('media-card-med-mkv-outside');
    expect(outside_card.querySelector('.studio-media-type-badge')).toHaveTextContent('MKV');
    expect(outside_card.querySelector('.studio-media-badges-right')).toHaveTextContent('! outside');
    // The outside warning follows the Rust look: outlined badge, no warning-triangle icon.
    expect(outside_card.querySelector('.studio-media-outside-badge')).not.toBeNull();
    expect(outside_card.querySelector('.studio-media-badges-right svg')).toBeNull();
    const plain_card = screen.getByTestId('media-card-med-video-1');
    expect(plain_card.querySelector('.studio-media-type-badge')).not.toBeNull();
    expect(plain_card.querySelector('.studio-media-badges-right')).not.toHaveTextContent(
      '! outside'
    );

    // Preview pane always exists on mount with empty placeholder before any click
    const initial_aside = screen.getByTestId('media-preview-pane');
    expect(initial_aside).toBeInTheDocument();
    expect(screen.getByTestId('media-preview-empty')).toBeInTheDocument();

    // Even when Clear is held, single-click only previews and double-click shows on output + lights Bg layer tile
    useOutputStore.getState().setOutput({ showState: 'clear' });

    // Default singlePreviewDoubleShow: single click populates the existing PREVIEW pane without changing live output background
    await user.click(screen.getByTestId('media-card-med-video-1'));
    expect(screen.getByTestId('media-preview-pane')).toBe(initial_aside);
    expect(screen.getByTestId('media-preview-pane')).toHaveTextContent('DuskWorship.mp4');
    expect(screen.queryByTestId('media-preview-empty')).not.toBeInTheDocument();
    expect(useOutputStore.getState().outputState.background).toBeNull();
    expect(useOutputStore.getState().outputState.showState).toBe('clear');

    // Preview pane bottom buttons follow the Rust look: a primary "Set Background" and a "+ Service" button.
    const preview_pane = screen.getByTestId('media-preview-pane');
    expect(within(preview_pane).getByRole('button', { name: 'Set Background' })).toBeInTheDocument();
    const original_add_media_to_service = useControlStore.getState().addMediaToService;
    const add_to_service = vi.fn().mockResolvedValue(undefined);
    useControlStore.setState({ addMediaToService: add_to_service });
    await user.click(within(preview_pane).getByRole('button', { name: '+ Service' }));
    expect(add_to_service).toHaveBeenCalledWith(expect.objectContaining({ id: 'med-video-1' }));
    // Restore the real action: later steps of this test add media to the service through it.
    useControlStore.setState({ addMediaToService: original_add_media_to_service });

    // Double click pushes background live while keeping Clear mode active (only lyrics stay hidden)
    await user.dblClick(screen.getByTestId('media-card-med-video-1'));
    await waitFor(() => {
      expect(useOutputStore.getState().outputState.background?.src).toBe(
        'media://local/C:/Library/media/DuskWorship.mp4'
      );
      expect(useOutputStore.getState().outputState.showState).toBe('clear');
      expect(useOutputStore.getState().outputState.clearHeld).toBe(true);
    });
    expect(screen.getByTestId('media-card-med-video-1')).toHaveTextContent('LIVE');
    expect(
      within(screen.getByTestId('preview-layer-clear-row')).getByRole('button', { name: 'Bg' })
    ).toHaveAttribute('data-active', 'true');

    // Switch click mode toggle to singleClickShow -> single click now pushes live immediately
    await user.click(screen.getByTestId('media-click-mode-toggle'));
    expect(mocks.saveLibrarySettings).toHaveBeenCalledWith({ mediaClickBehavior: 'singleClickShow' });
    await user.click(screen.getByTestId('media-card-med-mkv-outside'));
    await waitFor(() => {
      expect(useOutputStore.getState().outputState.background?.src).toBe(
        'media://local/C:/Desktop/Intro_Reel.mkv'
      );
    });
    expect(screen.getByTestId('media-preview-pane')).toHaveTextContent('Intro_Reel.mkv');
    // Live outside clip: LIVE takes the top-right slot and the "! outside" badge is gone.
    await waitFor(() => {
      expect(
        screen.getByTestId('media-card-med-mkv-outside').querySelector('.studio-media-badges-right')
      ).toHaveTextContent('LIVE');
    });
    expect(screen.getByTestId('media-card-med-mkv-outside')).not.toHaveTextContent('! outside');

    // OS file drop calls getPathForFile + importMediaFiles
    const drop_file = new File(['png'], 'cross-banner.png', { type: 'image/png' });
    fireEvent.drop(screen.getByTestId('bottom-panel-media'), {
      dataTransfer: { files: [drop_file] }
    });
    await waitFor(() => {
      expect(mocks.importMediaFiles).toHaveBeenCalledWith(
        ['C:/Dropped/cross-banner.png'],
        undefined
      );
    });

    // ContextMenu on outside MKV triggers Copy into Media Folder and Transcode to MP4
    fireEvent.contextMenu(screen.getByTestId('media-card-med-mkv-outside'));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Set as Background' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Copy into Media Folder' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Transcode to MP4…' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Reveal in File Manager' })).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitem', { name: 'Copy into Media Folder' }));
    await waitFor(() => {
      expect(mocks.copyMediaToFolder).toHaveBeenCalledWith('med-mkv-outside');
    });

    fireEvent.contextMenu(screen.getByTestId('media-card-med-mkv-outside'));
    const menu_after_copy = await screen.findByRole('menu');
    await user.click(within(menu_after_copy).getByRole('menuitem', { name: 'Transcode to MP4…' }));
    await waitFor(() => {
      expect(mocks.transcodeMedia).toHaveBeenCalledWith('med-mkv-outside', false);
    });
  });

  it('builds_reorders_annotates_saves_and_advances_mixed_service_playlists_and_reopens_last', async () => {
    const user = userEvent.setup();
    const initial_playlist: ServicePlaylist = {
      schemaVersion: 1,
      id: 'pl-sunday',
      name: 'Sunday Morning',
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z',
      items: []
    };
    const mocks = installM5Mocks({
      initialPlaylists: [initial_playlist],
      machinePatch: { lastPlaylistId: 'pl-sunday' }
    });

    function ToastWrapper() {
      const toasts = useToastsStore((s) => s.toasts);
      const dismiss = useToastsStore((s) => s.dismissToast);
      return <ToastHost toasts={toasts} onDismiss={dismiss} />;
    }

    render(
      <>
        <SongsTab />
        <ServicePanel />
        <SlidesPanel />
        <PreviewPanel />
        <MediaTab />
        <BibleTab />
        <ToastWrapper />
      </>
    );

    await useControlStore.getState().initializeStudio();

    await waitFor(() => {
      expect(screen.getByTestId('panel-service')).toHaveTextContent('Sunday Morning');
    });

    // Add Song 1 + Song 2 from SongsTab ContextMenu
    const song1_row = await screen.findByTestId('library-song-amazing-grace');
    fireEvent.contextMenu(song1_row);
    await user.click(await screen.findByRole('menuitem', { name: 'Add to Service' }));

    const song2_row = screen.getByTestId('library-song-how-great');
    fireEvent.contextMenu(song2_row);
    await user.click(await screen.findByRole('menuitem', { name: 'Add to Service' }));

    // Add Media item via MediaTab ContextMenu
    const media_card = await screen.findByTestId('media-card-med-video-1');
    fireEvent.contextMenu(media_card);
    await user.click(await screen.findByRole('menuitem', { name: 'Add to Service' }));

    // Add Bible verse via BibleTab ContextMenu
    await waitFor(() => {
      expect(screen.getByTestId('bible-verses-list')).toHaveTextContent('v. 16');
    });
    fireEvent.contextMenu(within(screen.getByTestId('bible-verses-list')).getByRole('button', { name: /v\. 16/i }));
    await user.click(await screen.findByRole('menuitem', { name: 'Add to Service' }));

    await waitFor(() => {
      expect(screen.getByTestId('service-item-count')).toHaveTextContent('4 items');
    });

    // Edit note on Song 1 via ServicePanel ContextMenu
    const service_list = screen.getByTestId('service-items-list');
    const first_item = within(service_list).getAllByTestId(/^service-item-/)[0];
    fireEvent.contextMenu(first_item);
    await user.click(await screen.findByRole('menuitem', { name: 'Edit Note…' }));
    const note_box = await screen.findByLabelText('Operator Note');
    await user.type(note_box, 'Pad in G');
    await user.click(screen.getByRole('button', { name: 'Save Note' }));
    await waitFor(() => {
      expect(screen.getByTestId('service-items-list')).toHaveTextContent('Pad in G');
    });

    // Reorder second item up
    const items_before_move = within(service_list).getAllByTestId(/^service-item-/);
    fireEvent.contextMenu(items_before_move[1]);
    await user.click(await screen.findByRole('menuitem', { name: 'Move Up' }));
    await waitFor(() => {
      const titles = within(service_list)
        .getAllByTestId(/^service-item-/)
        .map((el) => el.textContent ?? '');
      expect(titles[0]).toContain('How Great Thou Art');
      expect(titles[1]).toContain('Amazing Grace');
    });

    // Enable endOfDeckAction: 'advance', present item 0, then step next -> advances to item 1!
    await useSettingsStore.getState().updateLibrarySettings({ endOfDeckAction: 'advance' });
    await user.dblClick(within(service_list).getAllByTestId(/^service-item-/)[0]);
    await waitFor(() => {
      expect(useControlStore.getState().activeDeck?.title).toBe('How Great Thou Art');
      expect(useControlStore.getState().activeSlideIndex).toBe(0);
    });

    // DefaultsongEmptySlide='start' gives How Great Thou Art 2 slides: [Empty], [Verse 1]
    useControlStore.getState().stepSlide('next');
    expect(useControlStore.getState().activeSlideIndex).toBe(1);

    // Stepping past last slide of item 0 advances directly to item 1 (Amazing Grace)
    useControlStore.getState().stepSlide('next');
    await waitFor(() => {
      expect(useControlStore.getState().activeDeck?.title).toBe('Amazing Grace');
      expect(useControlStore.getState().activeSlideIndex).toBe(0);
    });

    expect(mocks.savePlaylist).toHaveBeenCalled();
  });

  it('drags_songs_media_and_bible_into_service_and_reorders_service_items_by_drag_and_drop', async () => {
    const mocks = installM5Mocks();

    const makeMockDataTransfer = () => {
      const store = new Map<string, string>();
      return {
        dropEffect: 'none',
        effectAllowed: 'all',
        files: [] as File[],
        types: [] as string[],
        setData(type: string, value: string) {
          store.set(type, value);
          if (!this.types.includes(type)) {
            this.types.push(type);
          }
        },
        getData(type: string) {
          return store.get(type) ?? '';
        },
        clearData() {
          store.clear();
          this.types = [];
        }
      };
    };

    render(
      <>
        <SongsTab />
        <ServicePanel />
        <MediaTab />
        <BibleTab />
      </>
    );

    await useControlStore.getState().initializeStudio();

    const song_row = await screen.findByTestId('library-song-amazing-grace');
    const media_card = await screen.findByTestId('media-card-med-video-1');
    await waitFor(() => {
      expect(screen.getByTestId('bible-verses-list')).toHaveTextContent('v. 16');
    });
    const verse_btn = within(screen.getByTestId('bible-verses-list')).getByRole('button', {
      name: /v\. 16/i
    });
    const service_panel = screen.getByTestId('panel-service');

    expect(song_row).toHaveAttribute('draggable', 'true');
    expect(media_card).toHaveAttribute('draggable', 'true');
    expect(verse_btn).toHaveAttribute('draggable', 'true');

    // 1) Drag Song onto ServicePanel
    const dt_song = makeMockDataTransfer();
    fireEvent.dragStart(song_row, { dataTransfer: dt_song });
    fireEvent.dragOver(service_panel, { dataTransfer: dt_song });
    fireEvent.drop(service_panel, { dataTransfer: dt_song });
    fireEvent.dragEnd(song_row);

    await waitFor(() => {
      expect(screen.getByTestId('service-item-count')).toHaveTextContent('1 item');
    });

    // 2) Drag Media card onto ServicePanel
    const dt_media = makeMockDataTransfer();
    fireEvent.dragStart(media_card, { dataTransfer: dt_media });
    fireEvent.dragOver(service_panel, { dataTransfer: dt_media });
    fireEvent.drop(service_panel, { dataTransfer: dt_media });
    fireEvent.dragEnd(media_card);

    await waitFor(() => {
      expect(screen.getByTestId('service-item-count')).toHaveTextContent('2 items');
    });

    // 3) Drag Bible verse onto ServicePanel
    const dt_bible = makeMockDataTransfer();
    fireEvent.dragStart(verse_btn, { dataTransfer: dt_bible });
    fireEvent.dragOver(service_panel, { dataTransfer: dt_bible });
    fireEvent.drop(service_panel, { dataTransfer: dt_bible });
    fireEvent.dragEnd(verse_btn);

    await waitFor(() => {
      expect(screen.getByTestId('service-item-count')).toHaveTextContent('3 items');
    });

    // 4) Drag service item index 2 (John 3:16) onto top of item index 0 (Amazing Grace)
    const service_list = screen.getByTestId('service-items-list');
    const rows_before = within(service_list).getAllByTestId(/^service-item-/);
    expect(rows_before).toHaveLength(3);

    const dt_reorder = makeMockDataTransfer();
    fireEvent.dragStart(rows_before[2], { dataTransfer: dt_reorder });
    fireEvent.dragOver(rows_before[0], { dataTransfer: dt_reorder, clientY: 0 });
    fireEvent.drop(rows_before[0], { dataTransfer: dt_reorder, clientY: 0 });
    fireEvent.dragEnd(rows_before[2]);

    await waitFor(() => {
      const titles = within(service_list)
        .getAllByTestId(/^service-item-/)
        .map((el) => el.textContent ?? '');
      expect(titles[0]).toContain('John 3:16');
      expect(titles[1]).toContain('Amazing Grace');
      expect(titles[2]).toContain('DuskWorship.mp4');
    });

    expect(mocks.savePlaylist).toHaveBeenCalled();
  });

  it('obeys_mediaClickBehavior_when_clicking_or_double_clicking_media_and_audio_in_ServicePanel', async () => {
    const user = userEvent.setup();
    const initial_playlist: ServicePlaylist = {
      schemaVersion: 1,
      id: 'pl-media',
      name: 'Media Flow',
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z',
      items: [
        {
          id: 'svc-vid-1',
          kind: 'media',
          title: 'DuskWorship.mp4',
          subtitle: 'Video',
          mediaId: 'med-video-1',
          mediaKind: 'video',
          mediaSrc: 'media://local/C:/Library/media/DuskWorship.mp4',
          mediaName: 'DuskWorship.mp4'
        },
        {
          id: 'svc-aud-1',
          kind: 'audio',
          title: 'AltarPad.mp3',
          subtitle: 'Audio',
          mediaId: 'med-audio-1',
          mediaKind: 'audio',
          mediaSrc: 'media://local/C:/Library/media/AltarPad.mp3',
          mediaName: 'AltarPad.mp3'
        }
      ]
    };

    installM5Mocks({
      initialPlaylists: [initial_playlist],
      machinePatch: {
        lastPlaylistId: 'pl-media',
        workspaceLayout: {
          ...DEFAULT_MACHINE_FALLBACK.workspaceLayout,
          activeBottomTab: 'bible',
          bottomBinCollapsed: true
        }
      }
    });

    render(
      <>
        <ServicePanel />
        <MediaTab />
      </>
    );

    await useControlStore.getState().initializeStudio();

    const vid_row = await screen.findByTestId('service-item-svc-vid-1');
    const aud_row = await screen.findByTestId('service-item-svc-aud-1');

    // Default singlePreviewDoubleShow: single-clicking ServicePanel video previews in MediaTab without showing live
    await user.click(vid_row);
    await waitFor(() => {
      expect(useControlStore.getState().previewMediaId).toBe('med-video-1');
    });
    expect(useOutputStore.getState().outputState.background).toBeNull();
    expect(useSettingsStore.getState().machine.workspaceLayout.activeBottomTab).toBe('media');
    expect(useSettingsStore.getState().machine.workspaceLayout.bottomBinCollapsed).toBe(false);

    // Double-clicking ServicePanel video pushes it to live output
    await user.dblClick(vid_row);
    await waitFor(() => {
      expect(useOutputStore.getState().outputState.background?.src).toBe(
        'media://local/C:/Library/media/DuskWorship.mp4'
      );
    });

    // Single-clicking ServicePanel audio previews it without playing live; double-click plays live
    await user.click(aud_row);
    await waitFor(() => {
      expect(useControlStore.getState().previewMediaId).toBe('med-audio-1');
    });
    expect(useOutputStore.getState().outputState.audio.status).toBe('idle');

    await user.dblClick(aud_row);
    await waitFor(() => {
      expect(useOutputStore.getState().outputState.audio.status).toBe('playing');
      expect(useOutputStore.getState().outputState.audio.src).toBe(
        'media://local/C:/Library/media/AltarPad.mp3'
      );
    });

    // Switching setting to singleClickShow causes single-clicking ServicePanel video to show live immediately
    useOutputStore.getState().clearLayer('bg');
    await useControlStore.getState().setMediaClickBehavior('singleClickShow');
    await user.click(vid_row);
    await waitFor(() => {
      expect(useOutputStore.getState().outputState.background?.src).toBe(
        'media://local/C:/Library/media/DuskWorship.mp4'
      );
    });
  });

  it('places_media_actions_in_bottom_bin_bar_with_full_height_sidebar_and_resizable_preview', async () => {
    installM5Mocks();
    await useSettingsStore.getState().loadSettings();

    const registry = createPanelRegistry([
      {
        id: 'media',
        title: 'Media',
        defaultZone: 'bottom-bin',
        render: () => <MediaTab />,
        renderHeaderActions: () => <MediaTabHeaderActions />
      }
    ]);

    render(<BottomBin panelRegistry={registry} activeTab="media" />);

    const root = screen.getByTestId('bottom-panel-media');
    const sidebar = screen.getByTestId('media-sidebar');
    const preview_pane = screen.getByTestId('media-preview-pane');
    const splitter = screen.getByRole('separator', { name: 'Resize Media Preview' });

    // Playlists sidebar, media grid, and Preview pane all sit flush at top; actions live in BinTabBar.
    expect(sidebar.parentElement).toBe(root);
    expect(preview_pane.parentElement).toBe(root);
    expect(splitter.parentElement).toBe(root);
    expect(
      screen.getByTestId('media-import-button').closest('[data-testid="bottom-bin-actions"]')
    ).toBeInTheDocument();

    const initial_width = useSettingsStore.getState().machine.workspaceLayout.mediaPreviewWidthPx ?? 220;
    fireEvent.keyDown(splitter, { key: 'ArrowLeft' });
    await waitFor(() => {
      expect(useSettingsStore.getState().machine.workspaceLayout.mediaPreviewWidthPx).toBe(
        initial_width + 16
      );
    });
  });

  it('toggles_loop_playback_from_media_right_click_menu_and_updates_live_video_and_audio', async () => {
    const mocks = installM5Mocks();
    const user = userEvent.setup();
    await useControlStore.getState().loadMedia();
    render(<MediaTab />);

    // Present video live (defaults to loop: true), then right-click -> toggle Loop Playback off.
    const video_card = screen.getByTestId('media-card-med-video-1');
    await user.dblClick(video_card);
    expect(useOutputStore.getState().outputState.background?.loop).toBe(true);

    fireEvent.contextMenu(video_card);
    const video_loop_item = await screen.findByRole('menuitemcheckbox', { name: 'Loop Playback' });
    expect(video_loop_item).toHaveAttribute('aria-checked', 'true');
    await user.click(video_loop_item);

    await waitFor(() => {
      expect(mocks.setMediaLoop).toHaveBeenCalledWith('med-video-1', false);
      expect(useOutputStore.getState().outputState.background?.loop).toBe(false);
    });

    // Audio defaults to loop: false; right-click -> toggle Loop Playback on updates live audio.
    const audio_card = screen.getByTestId('media-card-med-audio-1');
    await user.dblClick(audio_card);
    expect(useOutputStore.getState().outputState.audio.loop).toBe(false);

    fireEvent.contextMenu(audio_card);
    const audio_loop_item = await screen.findByRole('menuitemcheckbox', { name: 'Loop Playback' });
    expect(audio_loop_item).toHaveAttribute('aria-checked', 'false');
    await user.click(audio_loop_item);

    await waitFor(() => {
      expect(mocks.setMediaLoop).toHaveBeenCalledWith('med-audio-1', true);
      expect(useOutputStore.getState().outputState.audio.loop).toBe(true);
    });

    // Images are static stills -> no Loop Playback entry in right-click menu.
    await useControlStore.getState().importMediaPaths(['C:/Library/media/still.png']);
    const img_card = await screen.findByTestId('media-card-imported-0');
    fireEvent.contextMenu(img_card);
    await screen.findByRole('menuitem', { name: 'Set as Background' });
    expect(screen.queryByRole('menuitemcheckbox', { name: 'Loop Playback' })).toBeNull();
  });
});
