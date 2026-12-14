/**
 * tests/renderer/views/danger-confirm -- Tests for studio-wide danger confirmation modal across Service Plan, Media, Slides, SlideEditor, and confirmOnDelete setting.
 * Layer: tests/renderer  Rank: test  (renders ControlRoot with jsdom + RTL)
 * Invariant: Destructive actions prompt via ConfirmDangerModal when confirmOnDelete=true, abort cleanly on Cancel, execute on Accept, and bypass when confirmOnDelete=false.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type {
  IpcResult,
  MediaLibrarySnapshot,
  ServicePlaylist
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import { useSettingsStore } from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';

function installDangerConfirmMocks() {
  let active_playlist: ServicePlaylist | null = {
    schemaVersion: 1,
    id: 'sunday-service',
    name: 'Sunday Service',
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
    items: [
      {
        id: 'svc-1',
        kind: 'note',
        title: 'Opening Prayer',
        note: 'Pastoral welcome'
      }
    ]
  };

  let media_snapshot: MediaLibrarySnapshot = {
    collections: ['Backgrounds'],
    mediaFolder: 'C:/media',
    items: [
      {
        id: 'media-1',
        name: 'Sunrise.jpg',
        filePath: 'C:/media/Sunrise.jpg',
        mediaUrl: 'media:///Sunrise.jpg',
        kind: 'image',
        collections: ['Backgrounds'],
        sizeBytes: 2048,
        codecStatus: 'native',
        addedAt: '2026-12-14T00:00:00.000Z',
        isOutsideMediaFolder: false,
        missingOnDisk: false
      }
    ]
  };

  const deletePlaylist = vi.fn(async (): Promise<IpcResult<void>> => {
    active_playlist = null;
    return { ok: true, data: undefined };
  });

  const savePlaylist = vi.fn(
    async (playlist: ServicePlaylist): Promise<IpcResult<ServicePlaylist>> => {
      active_playlist = playlist;
      return { ok: true, data: playlist };
    }
  );

  const removeMedia = vi.fn(async (id: string): Promise<IpcResult<MediaLibrarySnapshot>> => {
    media_snapshot = {
      ...media_snapshot,
      items: media_snapshot.items.filter((item) => item.id !== id)
    };
    return { ok: true, data: media_snapshot };
  });

  const bridge: Partial<PresenterBridge> = {
    listPlaylists: vi.fn(async () => ({
      ok: true as const,
      data: {
        playlists: active_playlist
          ? [
              {
                id: active_playlist.id,
                name: active_playlist.name,
                itemCount: active_playlist.items.length,
                updatedAt: active_playlist.updatedAt
              }
            ]
          : [],
        corruptCount: 0
      }
    })),
    readPlaylist: vi.fn(async () =>
      active_playlist
        ? { ok: true as const, data: active_playlist }
        : { ok: false as const, error: { code: 'NOT_FOUND' as const, message: 'Not found' } }
    ),
    savePlaylist,
    deletePlaylist,
    listMedia: vi.fn(async () => ({ ok: true as const, data: media_snapshot })),
    removeMedia,
    broadcastOutput: vi.fn(async (state) => ({ ok: true as const, data: state }))
  };

  Object.defineProperty(window, 'presenter', {
    configurable: true,
    writable: true,
    value: bridge
  });

  return { deletePlaylist, savePlaylist, removeMedia };
}

describe('ConfirmDangerModal studio-wide destructive guards', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useHistoryStore.getState().reset();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useOutputStore.getState().resetOutput();
  });

  it('prompts_before_deleting_service_plan_or_removing_media_and_aborts_on_cancel', async () => {
    const user = userEvent.setup();
    const { deletePlaylist, removeMedia } = installDangerConfirmMocks();

    await useControlStore.getState().loadPlaylists();
    await useControlStore.getState().openPlaylist('sunday-service');
    await useControlStore.getState().loadMedia();

    render(<ControlRoot />);

    // 1) Delete Service Plan: Cancel aborts deletion; Accept deletes.
    await user.click(screen.getByRole('button', { name: 'Delete Service Plan' }));
    expect(screen.getByTestId('confirm-danger-modal')).toBeInTheDocument();
    expect(screen.getByText(/permanently delete "Sunday Service"/i)).toBeInTheDocument();

    await user.click(screen.getByTestId('confirm-danger-cancel'));
    expect(screen.queryByTestId('confirm-danger-modal')).toBeNull();
    expect(deletePlaylist).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Delete Service Plan' }));
    await user.click(screen.getByTestId('confirm-danger-accept'));
    await waitFor(() => expect(deletePlaylist).toHaveBeenCalledWith('sunday-service'));

    // 2) Media Bin Remove: prompts and executes only after Accept.
    await user.click(within(screen.getByTestId('bottom-bin')).getByRole('tab', { name: 'Media' }));
    const media_card = await screen.findByTestId('media-card-media-1');
    fireEvent.contextMenu(media_card);
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: 'Remove' }));

    expect(screen.getByTestId('confirm-danger-modal')).toBeInTheDocument();
    expect(removeMedia).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('confirm-danger-accept'));
    await waitFor(() => expect(removeMedia).toHaveBeenCalledWith('media-1'));
  });

  it('bypasses_prompt_when_confirmOnDelete_is_disabled_unless_alwaysPrompt_is_set', async () => {
    const onDelete = vi.fn();
    const onForced = vi.fn();

    useSettingsStore.setState((state) => ({
      library: { ...state.library, confirmOnDelete: false }
    }));

    useControlStore.getState().requestDangerConfirm({
      title: 'Delete Slide',
      description: 'Delete?',
      confirmLabel: 'Delete Slide',
      onConfirm: onDelete
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(useControlStore.getState().pendingConfirm).toBeNull();

    useControlStore.getState().requestDangerConfirm({
      title: 'Override Lock',
      description: 'Force override?',
      confirmLabel: 'Override Lock',
      alwaysPrompt: true,
      onConfirm: onForced
    });
    expect(onForced).not.toHaveBeenCalled();
    expect(useControlStore.getState().pendingConfirm?.title).toBe('Override Lock');
  });
});
