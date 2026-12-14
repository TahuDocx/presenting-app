/**
 * tests/renderer/views/slide-editor -- Component tests for M23 Rich Slide Editor (`SlideEditor.tsx`), per-slide overrides, live-edit safety, Undo/Redo, and Song conversion guard.
 * Layer: tests/renderer  Rank: test  (renders ControlRoot + SlideEditor with jsdom + RTL)
 * Invariant: Slide edits save to presentations:save without mutating live OutputState until re-select; Songs offer Convert to Presentation instead of per-slide overrides.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  IpcResult,
  Presentation,
  PresentationListResult,
  SavePresentationInput,
  Song,
  SongListResult
} from '../../../src/shared/types';
import { DEFAULT_TEMPLATE } from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import { useSettingsStore } from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';

function makeSeedPresentation(): Presentation {
  return {
    schemaVersion: 1,
    slug: 'sunday-sermon',
    title: 'Sunday Sermon',
    tags: ['Sermon'],
    collections: ['Teaching'],
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
    sections: [
      {
        id: 'sec-1',
        label: 'Slide 1',
        type: 'intro',
        slides: [
          { id: 'sermon-1', lines: ['Grace Alone', 'Ephesians 2:8'] },
          { id: 'sermon-2', lines: ['Faith Alone'] }
        ]
      }
    ]
  };
}

function makeSeedSong(): Song {
  return {
    schemaVersion: 1,
    slug: 'amazing-grace',
    title: 'Amazing Grace',
    author: 'John Newton',
    tags: ['Hymn'],
    collections: [],
    lyricsRaw: '[Verse 1]\nAmazing grace how sweet the sound',
    sections: [
      {
        id: 'sec-v1',
        label: 'Verse 1',
        type: 'verse',
        slides: [{ id: 'song-1', lines: ['Amazing grace how sweet the sound'] }]
      }
    ]
  };
}

function installSlideEditorMocks() {
  const presentations_map = new Map<string, Presentation>([['sunday-sermon', makeSeedPresentation()]]);
  const seed_song = makeSeedSong();

  const listPresentations = vi.fn(async (): Promise<IpcResult<PresentationListResult>> => ({
    ok: true,
    data: {
      presentations: Array.from(presentations_map.values()).map((deck) => ({
        slug: deck.slug,
        title: deck.title,
        tags: deck.tags,
        collections: deck.collections,
        slideCount: deck.sections.reduce((acc, s) => acc + s.slides.length, 0),
        updatedAt: deck.updatedAt
      })),
      corruptCount: 0
    }
  }));

  const readPresentation = vi.fn(async (slug: string): Promise<IpcResult<Presentation>> => {
    const found = presentations_map.get(slug);
    if (!found) {
      return { ok: false, error: { code: 'NOT_FOUND', message: `Not found: ${slug}` } };
    }
    return { ok: true, data: structuredClone(found) };
  });

  const savePresentation = vi.fn(
    async (input: SavePresentationInput): Promise<IpcResult<Presentation>> => {
      const existing = presentations_map.get(input.slug);
      const next: Presentation = {
        schemaVersion: 1,
        slug: input.slug,
        title: input.title,
        tags: [...input.tags],
        collections: [...input.collections],
        ...(input.defaultTemplate ? { defaultTemplate: input.defaultTemplate } : {}),
        sections: structuredClone(input.sections),
        createdAt: existing?.createdAt ?? '2026-12-14T00:00:00.000Z',
        updatedAt: '2026-12-14T01:00:00.000Z'
      };
      presentations_map.set(input.slug, next);
      return { ok: true, data: structuredClone(next) };
    }
  );

  const convertSongToPresentation = vi.fn(async (): Promise<IpcResult<Presentation>> => {
    const converted: Presentation = {
      schemaVersion: 1,
      slug: 'amazing-grace',
      title: 'Amazing Grace',
      tags: ['Hymn'],
      collections: [],
      createdAt: '2026-12-14T00:00:00.000Z',
      updatedAt: '2026-12-14T00:00:00.000Z',
      sections: structuredClone(seed_song.sections)
    };
    presentations_map.set(converted.slug, converted);
    return { ok: true, data: structuredClone(converted) };
  });

  const listSongs = vi.fn(async (): Promise<IpcResult<SongListResult>> => ({
    ok: true,
    data: {
      songs: [
        {
          slug: seed_song.slug,
          title: seed_song.title,
          author: seed_song.author,
          tags: seed_song.tags,
          collections: seed_song.collections,
          slideCount: 1
        }
      ],
      corruptCount: 0
    }
  }));

  const readSong = vi.fn(async (): Promise<IpcResult<Song>> => ({
    ok: true,
    data: structuredClone(seed_song)
  }));

  const bridge: Partial<PresenterBridge> = {
    listPresentations,
    readPresentation,
    savePresentation,
    convertSongToPresentation,
    listSongs,
    readSong,
    listTemplates: vi.fn(async () => ({
      ok: true as const,
      data: { templates: [DEFAULT_TEMPLATE], corrupt: [] }
    })),
    broadcastOutput: vi.fn(async (state) => ({ ok: true as const, data: state })),
    listMedia: vi.fn(async () => ({
      ok: true as const,
      data: {
        collections: ['Backgrounds'],
        mediaFolder: 'C:/media',
        items: [
          {
            id: 'img-1',
            name: 'Cross Art.png',
            filePath: 'C:/media/cross.png',
            mediaUrl: 'media:///cross.png',
            kind: 'image' as const,
            collections: ['Backgrounds'],
            sizeBytes: 1024,
            codecStatus: 'native' as const,
            addedAt: '2026-12-14T00:00:00.000Z',
            isOutsideMediaFolder: false,
            missingOnDisk: false
          }
        ]
      }
    }))
  };

  Object.defineProperty(window, 'presenter', {
    configurable: true,
    writable: true,
    value: bridge
  });

  return { savePresentation, convertSongToPresentation, presentations_map };
}

describe('SlideEditor (M23)', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useHistoryStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('edits_per_slide_elements_persists_without_changing_live_output_until_reselect_and_supports_undo_and_reset', async () => {
    const user = userEvent.setup();
    const { savePresentation } = installSlideEditorMocks();

    await useControlStore.getState().loadPresentations();
    await useControlStore.getState().loadMedia();
    await useControlStore.getState().selectPresentation('sunday-sermon', { presentFirst: true });

    // Confirm live Output initially has no custom slide element override.
    expect(useOutputStore.getState().outputState.content.id).toBe('sermon-1');
    expect(useOutputStore.getState().outputState.content.elements).toBeUndefined();

    render(<ControlRoot />);

    // Open Rich Slide Editor via SlidesPanel header button.
    await user.click(screen.getByTestId('slides-edit-slide-btn'));
    expect(screen.getByTestId('slide-editor-root')).toBeInTheDocument();
    expect(screen.getByTestId('edit-live-banner')).toHaveTextContent(
      'Applies to output on re-select'
    );
    expect(screen.getByTestId('slide-editor-counter')).toHaveTextContent(
      'Slide 1 / 2 · 1920×1080'
    );

    // Add a Shape, a Text Box, and an Image (auto-wired to the seeded Media Bin image).
    await user.click(screen.getByTestId('slide-add-shape'));
    await user.click(screen.getByTestId('slide-add-text'));
    await user.click(screen.getByTestId('slide-add-image'));

    const layers_panel = screen.getByTestId('slide-editor-layers');
    expect(within(layers_panel).getByText('Backdrop Shape')).toBeInTheDocument();
    expect(within(layers_panel).getByText('Heading Text')).toBeInTheDocument();
    expect(within(layers_panel).getByText('Image')).toBeInTheDocument();

    // Undo removes the newly added Image layer; Redo brings it back.
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(within(layers_panel).queryByText('Image')).toBeNull());
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    await waitFor(() => expect(within(layers_panel).getByText('Image')).toBeInTheDocument());

    // Lock the Image layer and verify its canvas box marks data-locked="true" with no resize handles.
    const image_layer = within(layers_panel)
      .getByText('Image')
      .closest('[data-testid^="slide-layer-"]') as HTMLElement;
    const image_el_id = image_layer.dataset.testid!.replace('slide-layer-', '');
    await user.click(screen.getByTestId(`slide-layer-lock-${image_el_id}`));
    expect(screen.getByTestId(`slide-box-${image_el_id}`)).toHaveAttribute('data-locked', 'true');
    expect(screen.queryByTestId('slide-handle-se')).toBeNull();

    // Save Slide Override -> persists to presentation.json, but live Output stays unchanged until re-select!
    await user.click(screen.getByTestId('slide-editor-save'));
    await waitFor(() => expect(savePresentation).toHaveBeenCalledTimes(1));
    expect(useOutputStore.getState().outputState.content.elements).toBeUndefined();

    // Re-selecting the slide pushes the saved per-slide elements onto live OutputState.
    useControlStore.getState().presentSlideAt(0);
    expect(useOutputStore.getState().outputState.content.elements?.length).toBe(4);

    // Reset Slide to Template prompts for danger confirmation, then clears slide.elements and persists cleanly.
    await user.click(screen.getByTestId('slide-editor-reset'));
    await user.click(await screen.findByTestId('confirm-danger-accept'));
    await waitFor(() => expect(savePresentation).toHaveBeenCalledTimes(2));
    const last_call = savePresentation.mock.calls[1][0];
    expect(last_call.sections[0].slides[0].elements).toBeUndefined();
  });

  it('guards_songs_as_template_driven_and_converts_song_to_presentation_to_unlock_slide_editor', async () => {
    const user = userEvent.setup();
    const { convertSongToPresentation } = installSlideEditorMocks();

    await useControlStore.getState().loadSongs();
    await useControlStore.getState().selectSong('amazing-grace');
    useControlStore.getState().setMode('edit');
    useControlStore.getState().setEditModeTarget('slide');

    render(<ControlRoot />);
    expect(screen.getByTestId('slide-editor-guard')).toBeInTheDocument();
    expect(screen.getByTestId('slide-editor-guard')).toHaveTextContent(
      '"Amazing Grace" is template-driven'
    );

    await user.click(screen.getByTestId('slide-editor-convert-song'));
    await waitFor(() => expect(convertSongToPresentation).toHaveBeenCalledWith('amazing-grace'));
    await waitFor(() => expect(screen.getByTestId('slide-editor-layers')).toBeInTheDocument());
    expect(screen.getByTestId('slide-editor-counter')).toHaveTextContent(
      'Slide 1 / 1 · 1920×1080'
    );
  });
});
