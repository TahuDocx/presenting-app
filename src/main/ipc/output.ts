/**
 * main/ipc/output -- Electron IPC handlers for querying and broadcasting the OutputState mirror.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/state, infra/error)
 * Invariant: Output IPC returns structured IpcResult envelopes and delegates state mutations to infra/state.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, OutputState } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { broadcastOutputState, getOutputState } from '../infra/state';
import type { AppState } from '../infra/state';

/**
 * Register IPC handlers for reading and broadcasting the main-process OutputState mirror.
 * Side effect: binds `output:get` and `output:broadcast` handlers on `ipcMain`.
 */
export function registerOutputIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.OUTPUT_GET, () =>
    handleIpc(() => getOutputState(app_state), on_error)
  );
  ipcMain.handle(IPC_CHANNELS.OUTPUT_BROADCAST, (_event, next_state: OutputState) =>
    handleIpc(() => broadcastOutputState(app_state, next_state), on_error)
  );
}
