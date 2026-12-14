/**
 * main/ipc/settings -- Electron IPC handlers for reading and saving machine and library settings.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/settings)
 * Invariant: Settings IPC validates via services/settings, updates AppState, and propagates output-relevant defaults.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import { resolveEmptyBackground } from '../../shared/types';
import type {
  AppError,
  BackgroundSpec,
  LibrarySettings,
  MachineSettings,
  Settings
} from '../../shared/types';
import { handleIpc } from '../infra/error';
import { assertLibraryWritable, broadcastOutputState } from '../infra/state';
import type { AppState } from '../infra/state';
import { updateLibrarySettings, updateMachineSettings } from '../services/settings';

/**
 * Compare two resolved empty-background specs by value so redundant broadcasts are skipped.
 */
function isSameBackgroundSpec(a: BackgroundSpec | null, b: BackgroundSpec | null): boolean {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return (
    a.kind === b.kind &&
    a.src === b.src &&
    a.fit === b.fit &&
    a.muted === b.muted &&
    a.loop === b.loop
  );
}

/**
 * Register IPC handlers for reading and persisting machine and portable library settings.
 * Side effect: binds `settings:get`, `settings:saveMachine`, and `settings:saveLibrary` on `ipcMain`.
 */
export function registerSettingsIpc(
  app_state: AppState,
  on_error?: (err: AppError) => void,
  on_machine_saved?: (machine: MachineSettings) => Promise<void> | void
): void {
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () =>
    handleIpc<Settings>(
      () => ({
        machine: app_state.settings.machine,
        library: app_state.settings.library
      }),
      on_error
    )
  );

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_SAVE_MACHINE,
    (_event, patch: Partial<MachineSettings>) =>
      handleIpc<MachineSettings>(async () => {
        const result = await updateMachineSettings(
          app_state.paths.appDataDir,
          app_state.settings.machine,
          patch
        );
        app_state.settings.machine = result.machine;
        app_state.paths = result.paths;
        await on_machine_saved?.(result.machine);
        return result.machine;
      }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_SAVE_LIBRARY,
    (_event, patch: Partial<LibrarySettings>) =>
      handleIpc<LibrarySettings>(async () => {
        assertLibraryWritable(app_state);
        const next_library = await updateLibrarySettings(
          app_state.paths,
          app_state.settings.library,
          patch
        );
        app_state.settings.library = next_library;

        const empty_background = resolveEmptyBackground(
          next_library.emptyBackground,
          next_library.logoMedia
        );
        const empty_bg_changed = !isSameBackgroundSpec(
          app_state.outputState.emptyBackground,
          empty_background
        );
        const priority_changed =
          app_state.outputState.backgroundPriority !== next_library.backgroundPriority;

        if (empty_bg_changed || priority_changed) {
          broadcastOutputState(app_state, {
            ...app_state.outputState,
            emptyBackground: empty_background,
            backgroundPriority: next_library.backgroundPriority,
            rev: app_state.outputState.rev + 1
          });
        }

        return next_library;
      }, on_error)
  );
}
