/**
 * main/ipc/stage-layouts -- Electron IPC handlers for Stage Display layout CRUD (`stageLayouts:*`).
 * Layer: main/ipc  Rank: 6  (imports electron, shared/*, infra/{error,state}, services/stage-layouts)
 * Invariant: Handlers delegate all disk IO to services/stage-layouts and enforce assertLibraryWritable on mutations.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, StageLayout, StageLayoutListResult } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  deleteStageLayout,
  duplicateStageLayout,
  listStageLayouts,
  saveStageLayout
} from '../services/stage-layouts';

/**
 * Register `stageLayouts:*` IPC handlers bound to `app_state`.
 */
export function registerStageLayoutsIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.STAGE_LAYOUTS_LIST, () =>
    handleIpc<StageLayoutListResult>(
      () => listStageLayouts(app_state.paths, app_state.lockStatus.readOnly),
      on_error
    )
  );

  ipcMain.handle(IPC_CHANNELS.STAGE_LAYOUTS_SAVE, (_event, layout: StageLayout) =>
    handleIpc<StageLayout>(() => {
      assertLibraryWritable(app_state);
      return saveStageLayout(app_state.paths, layout);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.STAGE_LAYOUTS_DUPLICATE, (_event, layout_id: string) =>
    handleIpc<StageLayout>(() => {
      assertLibraryWritable(app_state);
      return duplicateStageLayout(app_state.paths, layout_id);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.STAGE_LAYOUTS_DELETE, (_event, layout_id: string) =>
    handleIpc<void>(() => {
      assertLibraryWritable(app_state);
      return deleteStageLayout(app_state.paths, layout_id);
    }, on_error)
  );
}
