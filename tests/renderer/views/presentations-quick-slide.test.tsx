/**
 * tests/renderer/views/presentations-quick-slide -- Component tests for PresentationsTab, NewPresentationModal, QuickSlideBar, and Song Convert.
 * Layer: tests/renderer  Rank: test  (verifies M23.2 Bottom Bin PresentationsTab & QuickSlideBar views)
 * Invariant: Presentations create/filter/present/add-to-service cleanly; Quick Slide fires live in one action and can save as a Presentation.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import {
  DEFAULT_TEMPLATE,
  type CreatePresentationInput,
  type Presentation,
  type ServicePlaylist
} from '../../../src/shared/types';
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

function makePresentation(overrides?: Partial<Presentation>): Presentation {
  return {
    schemaVersion: 1,
    slug: 'sunday-sermon',
    title: 'Sunday Sermon',
    tags: ['Sermon'],
    collections: ['Sermons'],
    createdAt: '2026-12-13T08:00:00.000Z',
    updatedAt: '2026-12-13T08:00:00.000Z',
    sections: [
      {
        id: 'sec-1',
        label: 'Slide 1',
        type: 'intro',
        slides: [{ id: 'p-s1', lines: ['For God So Loved', 'John 3:16'] }]
      }
    ],
    ...overrides
  };
}

function installM232Mocks() {
  const decks = new Map<string, Presentation>([['sunday-sermon', makePresentation()]]);
  let active_playlist: ServicePlaylist = {
    schemaVersion: 1,
    id: 'sunday-am',
    name: 'Sunday AM',
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
    items: []
  };

  const toSummary = (deck: Presentation) => ({
    slug: deck.slug,
    title: deck.title,
    tags: deck.tags,
    collections: deck.collections,
    slideCount: deck.sections.reduce((acc, sec) => acc + sec.slides.length, 0),
    updatedAt: deck.updatedAt
  });

  const createPresentation = vi.fn(async (input: CreatePresentationInput) => {
    const slug = input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'untitled-presentation';
    const created: Presentation = {
      schemaVersion: 1,
      slug,
      title: input.title,
      tags: input.tags ?? [],
      collections: input.collections ?? [],
      defaultTemplate: input.defaultTemplate,
      createdAt: '2026-12-13T09:00:00.000Z',
      updatedAt: '2026-12-13T09:00:00.000Z',
      sections:
        input.slides && input.slides.length > 0
          ? input.slides.map((s, idx) => ({
              id: `sec-${idx + 1}`,
              label: s.sectionLabel || `Slide ${idx + 1}`,
              type: 'other',
              slides: [
                {
                  id: `slide-${idx + 1}`,
                  lines: [s.title, ...(s.body ? s.body.split('\n') : [])]
                    .map((l) => (l ?? '').trim())
                    .filter(Boolean)
                }
              ]
            }))
          : [{ id: 'sec-1', label: 'Slide 1', type: 'other', slides: [{ id: 'slide-1', lines: [input.title] }] }]
    };
    decks.set(slug, created);
    return { ok: true as const, data: created };
  });

  const savePlaylist = vi.fn(async (playlist: ServicePlaylist) => {
    active_playlist = playlist;
    return { ok: true as const, data: playlist };
  });

  const bridge: Partial<PresenterBridge> = {
    getSettings: vi.fn(async () => ({
      ok: true as const,
      data: {
        machine: {
          ...DEFAULT_MACHINE_FALLBACK,
          workspaceLayout: {
            ...DEFAULT_MACHINE_FALLBACK.workspaceLayout,
            activeBottomTab: 'presentations' as const
          }
        },
        library: { ...DEFAULT_LIBRARY_FALLBACK }
      }
    })),
    saveMachineSettings: vi.fn(async (patch) => ({
      ok: true as const,
      data: {
        ...DEFAULT_MACHINE_FALLBACK,
        ...patch,
        workspaceLayout: {
          ...DEFAULT_MACHINE_FALLBACK.workspaceLayout,
          ...(patch.workspaceLayout ?? {})
        }
      }
    })),
    saveLibrarySettings: vi.fn(async (patch) => ({
      ok: true as const,
      data: { ...DEFAULT_LIBRARY_FALLBACK, ...patch }
    })),
    listSongs: vi.fn(async () => ({ ok: true as const, data: { songs: [], corruptCount: 0 } })),
    listPresentations: vi.fn(async () => ({
      ok: true as const,
      data: { presentations: Array.from(decks.values()).map(toSummary), corruptCount: 0 }
    })),
    readPresentation: vi.fn(async (slug: string) => {
      const found = decks.get(slug);
      return found
        ? { ok: true as const, data: found }
        : { ok: false as const, error: { code: 'NOT_FOUND' as const, message: 'Not found' } };
    }),
    createPresentation,
    listMedia: vi.fn(async () => ({
      ok: true as const,
      data: { collections: ['Backgrounds'], items: [], mediaFolder: 'C:/media' }
    })),
    listPlaylists: vi.fn(async () => ({
      ok: true as const,
      data: {
        playlists: [
          { id: active_playlist.id, name: active_playlist.name, itemCount: 0, updatedAt: active_playlist.updatedAt }
        ],
        corruptCount: 0
      }
    })),
    readPlaylist: vi.fn(async () => ({ ok: true as const, data: active_playlist })),
    savePlaylist,
    listTemplates: vi.fn(async () => ({
      ok: true as const,
      data: { templates: [DEFAULT_TEMPLATE], corrupt: [] }
    })),
    listDisplays: vi.fn(async () => ({ ok: true as const, data: [] })),
    getLibraryLockStatus: vi.fn(async () => ({
      ok: true as const,
      data: { state: 'acquired' as const, readOnly: false, stale: false }
    })),
    onLibraryLockChanged: vi.fn(() => () => {}),
    onLibraryChanged: vi.fn(() => () => {}),
    onWindowsState: vi.fn(() => () => {}),
    onMediaTranscodeProgress: vi.fn(() => () => {}),
    broadcastOutput: vi.fn(async (state) => ({ ok: true as const, data: state }))
  };

  Object.assign(window, { presenter: bridge });
  return { createPresentation, savePlaylist };
}

describe('M23.2 PresentationsTab & QuickSlideBar', () => {
  beforeEach(() => {
    useSettingsStore.getState().reset();
    useOutputStore.getState().resetOutput();
    useToastsStore.getState().reset();
    useHistoryStore.getState().reset();
    useControlStore.getState().reset();
  });

  it('lists_creates_presents_and_adds_presentations_to_service_plan', async () => {
    const mocks = installM232Mocks();
    const user = userEvent.setup();

    render(<ControlRoot />);

    await waitFor(() => {
      expect(screen.getByTestId('presentation-card-sunday-sermon')).toBeInTheDocument();
    });

    // Tab actions (+ Quick Slide, + New Presentation) live in BottomBin's BinTabBar right slot.
    expect(
      screen.getByTestId('presentations-new-btn').closest('[data-testid="bottom-bin-actions"]')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('presentations-quick-slide-btn').closest('[data-testid="bottom-bin-actions"]')
    ).toBeInTheDocument();

    // Clicking a deck loads its slides into SlidesPanel; + Service adds it to Service Plan.
    await user.click(screen.getByTestId('presentation-card-sunday-sermon'));
    await waitFor(() => {
      expect(screen.getByTestId('panel-slides')).toHaveTextContent('For God So Loved');
    });

    // Switch to List View -> renders SongsTab-matching 6-column table, then back to Grid.
    const pres_panel = screen.getByTestId('bottom-panel-presentations');
    await user.click(within(pres_panel).getByRole('tab', { name: 'List' }));
    const list_headers = within(pres_panel)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(list_headers).toEqual(['TITLE', 'COLLECTION', 'TAGS', 'SLIDES', 'UPDATED', 'ACTION']);
    await user.click(within(pres_panel).getByRole('tab', { name: 'Grid' }));

    await user.click(
      within(screen.getByTestId('presentation-card-sunday-sermon')).getByRole('button', {
        name: /add sunday sermon to service/i
      })
    );
    await waitFor(() => {
      expect(screen.getByTestId('panel-service')).toHaveTextContent('Sunday Sermon');
    });

    // + New Presentation modal creates a new deck and opens it.
    await user.click(screen.getByTestId('presentations-new-btn'));
    const title_input = await screen.findByLabelText('Presentation Title');
    await user.type(title_input, 'Welcome Announcements');
    await user.click(screen.getByTestId('new-presentation-submit'));

    await waitFor(() => {
      expect(mocks.createPresentation).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Welcome Announcements' })
      );
    });
    expect(await screen.findByTestId('presentation-card-welcome-announcements')).toBeInTheDocument();
  });

  it('opens_quick_slide_via_Ctrl_Shift_T_presents_live_and_saves_as_presentation', async () => {
    const mocks = installM232Mocks();
    const user = userEvent.setup();

    render(<ControlRoot />);
    await waitFor(() => {
      expect(screen.getByTestId('bottom-panel-presentations')).toBeInTheDocument();
    });

    // Ctrl+Shift+T opens Quick Slide modal.
    fireEvent.keyDown(window, { key: 'T', ctrlKey: true, shiftKey: true });
    const body_input = await screen.findByTestId('quick-slide-body');
    await user.type(screen.getByTestId('quick-slide-title'), 'Nursery Notice');
    await user.type(body_input, 'Parent of #104 please visit Room B');
    await user.click(screen.getByTestId('quick-slide-present'));

    expect(useOutputStore.getState().outputState.content.lines).toEqual([
      'Nursery Notice',
      'Parent of #104 please visit Room B'
    ]);

    // Reopen and Save as Presentation persists it to the Presentations library.
    fireEvent.keyDown(window, { key: 'T', ctrlKey: true, shiftKey: true });
    await screen.findByTestId('quick-slide-body');
    await user.type(screen.getByTestId('quick-slide-title'), 'Saved Quick Notice');
    await user.type(screen.getByTestId('quick-slide-body'), 'Fellowship at 11:30 AM');
    await user.click(screen.getByTestId('quick-slide-save-presentation'));

    await waitFor(() => {
      expect(mocks.createPresentation).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Saved Quick Notice' })
      );
    });
  });
});
