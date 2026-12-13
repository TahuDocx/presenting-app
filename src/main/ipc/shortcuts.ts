/**
 * main/ipc/shortcuts -- Electron IPC handlers for loading, saving, and resetting the rebindable keymap.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/shortcuts)
 * Invariant: All IPC calls return structured IpcResult envelopes and delegate validation/persistence to services/shortcuts.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, ShortcutArrowPreset, ShortcutsConfig } from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable } from '../infra/state';
import type { AppState } from '../infra/state';
import { loadShortcuts, resetShortcuts, saveShortcuts } from '../services/shortcuts';

/**
 * Register IPC handlers for `shortcuts:get`, `shortcuts:save`, and `shortcuts:reset`.
 * Side effect: binds three handlers on `ipcMain`.
 */
export function registerShortcutsIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.SHORTCUTS_GET, () =>
    handleIpc<ShortcutsConfig>(() => loadShortcuts(app_state.paths), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SHORTCUTS_SAVE, (_event, config: ShortcutsConfig) =>
    handleIpc<ShortcutsConfig>(() => {
      assertLibraryWritable(app_state);
      return saveShortcuts(app_state.paths, config);
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.SHORTCUTS_RESET, (_event, preset?: ShortcutArrowPreset) =>
    handleIpc<ShortcutsConfig>(() => {
      assertLibraryWritable(app_state);
      return resetShortcuts(app_state.paths, preset);
    }, on_error)
  );
}
