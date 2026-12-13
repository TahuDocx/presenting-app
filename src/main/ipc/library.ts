/**
 * main/ipc/library -- Electron IPC handlers for advisory library.lock status/override, folder picker, and library relocation.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/*, infra/{error,lock,state}, services/settings)
 * Invariant: Relocating libraryFolder releases the previous lock, acquires the new lock, reloads portable library settings, and restarts the watcher.
 */
import { BrowserWindow, dialog, ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  LibraryLockStatus,
  RelocateLibraryResult
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import { acquireLibraryLock } from '../infra/lock';
import type { AppState } from '../infra/state';

export interface LibraryIpcCallbacks {
  onLockStatusChange?: (status: LibraryLockStatus) => void;
  onRelocateLibrary: (library_folder: string | null) => Promise<RelocateLibraryResult>;
}

/**
 * Register `library:*` IPC handlers (`getLockStatus`, `overrideLock`, `pickFolder`, `relocate`).
 * Side effect: interacts with `library.lock` on disk and opens native directory picker dialogs.
 */
export function registerLibraryIpc(
  app_state: AppState,
  callbacks: LibraryIpcCallbacks,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.LIBRARY_GET_LOCK_STATUS, () =>
    handleIpc<LibraryLockStatus>(() => app_state.lockStatus, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.LIBRARY_OVERRIDE_LOCK, () =>
    handleIpc<LibraryLockStatus>(async () => {
      const next_status = await acquireLibraryLock(app_state.paths.libraryLock, {
        forceOverride: true
      });
      app_state.lockStatus = next_status;
      callbacks.onLockStatusChange?.(next_status);
      return next_status;
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.LIBRARY_PICK_FOLDER,
    (event, title?: string, default_path?: string) =>
      handleIpc<string | null>(async () => {
        const owner = BrowserWindow.fromWebContents(event.sender) ?? undefined;
        const options: Electron.OpenDialogOptions = {
          title: title?.trim() || 'Select Folder',
          defaultPath: default_path?.trim() || undefined,
          properties: ['openDirectory', 'createDirectory']
        };
        const result = owner
          ? await dialog.showOpenDialog(owner, options)
          : await dialog.showOpenDialog(options);
        if (result.canceled || result.filePaths.length === 0) {
          return null;
        }
        return result.filePaths[0];
      }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.LIBRARY_RELOCATE, (_event, library_folder: string | null) =>
    handleIpc<RelocateLibraryResult>(() => callbacks.onRelocateLibrary(library_folder), on_error)
  );
}
