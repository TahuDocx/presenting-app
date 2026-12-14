/**
 * main/ipc/recovery -- IPC handlers for reading, saving, and clearing `session.recovery.json` (M33).
 * Layer: main/ipc  Rank: 6  (imports shared/ipc, shared/types, infra/{error,state}, services/recovery, electron)
 * Invariant: Non-blocking session crash recovery persisted in machine-local appDataDir.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, RecoverySessionSnapshot } from '../../shared/types';
import { handleIpc } from '../infra/error';
import type { AppState } from '../infra/state';
import {
  clearRecoverySession,
  readRecoverySession,
  writeRecoverySession
} from '../services/recovery';

/**
 * Register `recovery:*` IPC handlers against live `app_state`.
 */
export function registerRecoveryIpc(
  app_state: AppState,
  on_error?: (error: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.RECOVERY_GET, () =>
    handleIpc<RecoverySessionSnapshot | null>(() => readRecoverySession(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.RECOVERY_SAVE, (_event, snapshot: RecoverySessionSnapshot) =>
    handleIpc<void>(() => writeRecoverySession(app_state.paths, snapshot), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.RECOVERY_CLEAR, () =>
    handleIpc<void>(() => clearRecoverySession(app_state.paths), on_error)
  );
}
