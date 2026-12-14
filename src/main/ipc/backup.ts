/**
 * main/ipc/backup -- IPC handlers for listing, creating, picking, and restoring library backups (M33).
 * Layer: main/ipc  Rank: 6  (imports shared/ipc, shared/types, infra/{error,state,lock}, services/backup, electron)
 * Invariant: Restore checks library write lock (`assertLibraryWritable`) and refreshes loaded library settings on disk.
 */
import path from 'node:path';
import { dialog, ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type {
  AppError,
  BackupArchiveInfo,
  CreateBackupOptions,
  RestoreBackupResult
} from '../../shared/types';
import { loadLibrarySettings } from '../infra/config';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable, type AppState } from '../infra/state';
import {
  createLibraryBackup,
  listLibraryBackups,
  restoreLibraryBackup
} from '../services/backup';

/**
 * Register `backup:*` IPC handlers against live `app_state`.
 */
export function registerBackupIpc(
  app_state: AppState,
  on_error?: (error: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.BACKUP_LIST, () =>
    handleIpc<BackupArchiveInfo[]>(() => listLibraryBackups(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_CREATE, (_event, options?: CreateBackupOptions) =>
    handleIpc<BackupArchiveInfo>(
      () =>
        createLibraryBackup(
          app_state.paths,
          options ?? {},
          app_state.settings.library.backupKeepN
        ),
      on_error
    )
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_PICK_SAVE_PATH, () =>
    handleIpc<string | null>(async () => {
      const result = await dialog.showSaveDialog({
        title: 'Save Library Backup',
        defaultPath: path.join(app_state.paths.backupsDir, 'presenting-app-backup.zip'),
        filters: [{ name: 'ZIP Archives', extensions: ['zip'] }]
      });
      return result.canceled || !result.filePath ? null : result.filePath;
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_PICK_RESTORE_FILE, () =>
    handleIpc<string | null>(async () => {
      const result = await dialog.showOpenDialog({
        title: 'Select Library Backup Archive',
        defaultPath: app_state.paths.backupsDir,
        properties: ['openFile'],
        filters: [{ name: 'ZIP Archives', extensions: ['zip'] }]
      });
      return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_RESTORE, (_event, zip_path: string) =>
    handleIpc<RestoreBackupResult>(async () => {
      assertLibraryWritable(app_state);
      const restored = await restoreLibraryBackup(app_state.paths, zip_path);
      // Reload in-memory portable settings after restore so main mirrors restored values.
      app_state.settings.library = await loadLibrarySettings(app_state.paths, {
        readOnly: app_state.lockStatus.readOnly
      });
      return restored;
    }, on_error)
  );
}
