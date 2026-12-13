/**
 * main/ipc/windows -- Electron IPC for secondary windows: toggle the Audience Output, list displays, choose its display.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/output-window, services/settings)
 * Invariant: Only the main process creates windows; Control learns the real open state from the returned value and
 * from `windows:state` pushes (OS close included).
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, DisplayInfo, MachineSettings, WindowsOpenState } from '../../shared/types';
import { handleIpc } from '../infra/error';
import type { OutputWindowManager } from '../infra/output-window';
import type { AppState } from '../infra/state';
import { updateMachineSettings } from '../services/settings';

/**
 * Register `windows:*` IPC handlers bound to the Audience Output window manager.
 * Side effect: `windows:toggle` opens/closes BrowserWindows; `windows:setOutputDisplay` persists
 * `settings.machine.outputMonitor` and re-places an open Output window.
 */
export function registerWindowsIpc(
  app_state: AppState,
  output_windows: OutputWindowManager,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.WINDOWS_TOGGLE, (_event, kind: keyof WindowsOpenState) =>
    handleIpc<Partial<WindowsOpenState>>(() => {
      if (kind === 'output') {
        return { output: output_windows.toggle('output') };
      }
      if (kind === 'stage') {
        return { stage: output_windows.toggle('stage') };
      }
      if (kind === 'confidence') {
        return { confidence: output_windows.toggle('confidence') };
      }
      return {};
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.WINDOWS_LIST_DISPLAYS, () =>
    handleIpc<DisplayInfo[]>(() => output_windows.listDisplays(), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.WINDOWS_SET_OUTPUT_DISPLAY, (_event, display_id: string | null) =>
    handleIpc<MachineSettings>(async () => {
      const result = await updateMachineSettings(
        app_state.paths.appDataDir,
        app_state.settings.machine,
        { outputMonitor: typeof display_id === 'string' && display_id ? display_id : null }
      );
      app_state.settings.machine = result.machine;
      app_state.paths = result.paths;
      output_windows.reposition('output');
      return result.machine;
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.WINDOWS_SET_STAGE_DISPLAY, (_event, display_id: string | null) =>
    handleIpc<MachineSettings>(async () => {
      const result = await updateMachineSettings(
        app_state.paths.appDataDir,
        app_state.settings.machine,
        { stageMonitor: typeof display_id === 'string' && display_id ? display_id : null }
      );
      app_state.settings.machine = result.machine;
      app_state.paths = result.paths;
      output_windows.reposition('stage');
      return result.machine;
    }, on_error)
  );

  ipcMain.handle(
    IPC_CHANNELS.WINDOWS_SET_CONFIDENCE_DISPLAY,
    (_event, display_id: string | null) =>
      handleIpc<MachineSettings>(async () => {
        const result = await updateMachineSettings(
          app_state.paths.appDataDir,
          app_state.settings.machine,
          { confidenceMonitor: typeof display_id === 'string' && display_id ? display_id : null }
        );
        app_state.settings.machine = result.machine;
        app_state.paths = result.paths;
        output_windows.reposition('confidence');
        return result.machine;
      }, on_error)
  );
}
