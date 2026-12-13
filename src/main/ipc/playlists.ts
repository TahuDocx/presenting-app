/**
 * main/ipc/playlists -- Electron IPC handlers for Service Playlist CRUD under `<library>/playlists/*.json`.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/{error,state}, services/playlists)
 * Invariant: Delegates all disk persistence to services/playlists and returns typed IpcResult envelopes.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  PlaylistListResult,
  ServiceItem,
  ServicePlaylist
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  createPlaylist,
  deletePlaylist,
  listPlaylists,
  readPlaylist,
  savePlaylist
} from '../services/playlists';

/**
 * Register all `playlists:*` Electron IPC handlers against `ipcMain`.
 */
export function registerPlaylistsIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.PLAYLISTS_LIST, () =>
    handleIpc<PlaylistListResult>(() => listPlaylists(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PLAYLISTS_READ, (_event, id: string) =>
    handleIpc<ServicePlaylist>(() => readPlaylist(app_state.paths, id), on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.PLAYLISTS_CREATE,
    (_event, name: string, items?: ServiceItem[]) =>
      handleIpc<ServicePlaylist>(() => {
        assertLibraryWritable(app_state);
        return createPlaylist(app_state.paths, name, Array.isArray(items) ? items : []);
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PLAYLISTS_SAVE, (_event, playlist: ServicePlaylist) =>
    handleIpc<ServicePlaylist>(() => {
      assertLibraryWritable(app_state);
      return savePlaylist(app_state.paths, playlist);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.PLAYLISTS_DELETE, (_event, id: string) =>
    handleIpc<void>(() => {
      assertLibraryWritable(app_state);
      return deletePlaylist(app_state.paths, id);
    }, on_error)
  );
}
