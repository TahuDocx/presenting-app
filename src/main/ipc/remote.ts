/**
 * main/ipc/remote -- Electron IPC handlers for the LAN wireless remote server status, PIN, sessions, and interface choice.
 * Layer: main/ipc  Rank: 6  (imports electron, shared/ipc, shared/types, infra/error, infra/state, services/settings, server/index)
 * Invariant: Remote toggle persists to settings.machine.json and immediately starts or stops the LAN server.
 */
import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { AppError, RemoteServerStatus, RemoteServiceSnapshot } from '../../shared/types';
import { handleIpc } from '../infra/error';
import type { AppState } from '../infra/state';
import type { RemoteServerController } from '../server/index';
import { updateMachineSettings } from '../services/settings';

/**
 * Register IPC handlers for controlling and inspecting the LAN wireless remote server.
 * Side effect: binds `remote:*` handlers on `ipcMain`.
 */
export function registerRemoteIpc(
  app_state: AppState,
  remote_server: RemoteServerController,
  on_error?: (err: AppError) => void
): void {
  ipcMain.handle(IPC_CHANNELS.REMOTE_GET_STATUS, () =>
    handleIpc<RemoteServerStatus>(() => remote_server.getStatus(), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.REMOTE_SET_ENABLED, (_event, enabled: boolean) =>
    handleIpc<RemoteServerStatus>(async () => {
      const next_enabled = Boolean(enabled);
      const updated = await updateMachineSettings(
        app_state.paths.appDataDir,
        app_state.settings.machine,
        {
          remote: {
            ...app_state.settings.machine.remote,
            enabled: next_enabled
          }
        }
      );
      app_state.settings.machine = updated.machine;
      app_state.paths = updated.paths;
      return remote_server.syncConfig(
        updated.machine.remote.enabled,
        updated.machine.remote.port,
        updated.machine.pinLength
      );
    }, on_error)
  );

  ipcMain.handle(IPC_CHANNELS.REMOTE_REGENERATE_PIN, () =>
    handleIpc<RemoteServerStatus>(() => remote_server.regeneratePin(), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.REMOTE_REVOKE_ALL, () =>
    handleIpc<RemoteServerStatus>(() => remote_server.revokeAllSessions(), on_error)
  );

  ipcMain.handle(IPC_CHANNELS.REMOTE_SELECT_INTERFACE, (_event, address: string) =>
    handleIpc<RemoteServerStatus>(() => remote_server.selectInterface(String(address)), on_error)
  );

  // M19: Control pushes its service plan snapshot; the server caches it and fans it out to phones.
  ipcMain.handle(IPC_CHANNELS.REMOTE_PUBLISH_SERVICE, (_event, snapshot: RemoteServiceSnapshot) =>
    handleIpc<void>(() => {
      remote_server.setServiceSnapshot(snapshot);
    }, on_error)
  );
}
