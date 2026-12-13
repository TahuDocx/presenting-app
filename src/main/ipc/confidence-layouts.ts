/**
 * main/ipc/confidence-layouts -- Electron IPC handler for loading the active Confidence Display layout.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/confidence-layouts)
 * Invariant: Read-only sessions receive the default layout without writing to disk.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, ConfidenceLayout } from '../../shared/types';
import { handleIpc } from '../infra/error';
import type { AppState } from '../infra/state';
import { getDefaultConfidenceLayout } from '../services/confidence-layouts';

/**
 * Register `confidenceLayouts:*` IPC handlers bound to `app_state`.
 */
export function registerConfidenceLayoutsIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.CONFIDENCE_LAYOUTS_GET_DEFAULT, () =>
    handleIpc<ConfidenceLayout>(
      () =>
        getDefaultConfidenceLayout(app_state.paths, {
          readOnly: app_state.lockStatus.readOnly
        }),
      on_error
    )
  );
}
