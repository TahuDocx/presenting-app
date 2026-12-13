/**
 * main/ipc/section-types -- Electron IPC handlers for loading and saving library section type definitions.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/section-types)
 * Invariant: All IPC calls return structured IpcResult envelopes and delegate validation/persistence to services/section-types.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, SectionTypeDef } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import { loadSectionTypes, saveSectionTypes } from '../services/section-types';

/**
 * Register IPC handlers for reading and persisting section type definitions (`sectiontypes.json`).
 * Side effect: binds `sectionTypes:get` and `sectionTypes:save` handlers on `ipcMain`.
 */
export function registerSectionTypesIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.SECTION_TYPES_GET, () =>
    handleIpc<SectionTypeDef[]>(() => loadSectionTypes(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SECTION_TYPES_SAVE, (_event, types: SectionTypeDef[]) =>
    handleIpc<SectionTypeDef[]>(() => {
      assertLibraryWritable(app_state);
      return saveSectionTypes(app_state.paths, types);
    }, on_error)
  );
}
