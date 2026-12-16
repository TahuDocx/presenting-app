/**
 * main/index -- Electron main-process composition root, single-instance lock, CSP, and IPC registration.
 * Layer: main  Rank: 7  (composition root; imports shared/* and main/infra/*)
 * Invariant: Two-phase startup resolves appDataDir -> machine settings -> DataPaths -> library settings before opening Control.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { app, BrowserWindow, ipcMain, powerMonitor, protocol, session } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { AppError, AppInfo, WindowsOpenState } from '../shared/types';
import { createCloseGuard } from './infra/close-guard';
import { loadLibrarySettings, loadMachineSettings } from './infra/config';
import { AppFailure, createAppError, handleIpc } from './infra/error';
import {
  LOCK_HEARTBEAT_INTERVAL_MS,
  acquireLibraryLock,
  refreshLibraryLock,
  releaseLibraryLock,
  releaseLibraryLockSync
} from './infra/lock';
import { createLogger } from './infra/logging';
import { getAppDataDir, resolveDataPaths } from './infra/paths';
import { createAppState, setRegisteredMediaPaths } from './infra/state';
import { createControlWindow, registerMediaProtocol, setupApplicationMenu } from './infra/windows';
import { registerBackupIpc } from './ipc/backup';
import { registerBibleIpc } from './ipc/bible';
import { registerConfidenceLayoutsIpc } from './ipc/confidence-layouts';
import { registerFontsIpc } from './ipc/fonts';
import { registerLibraryIpc } from './ipc/library';
import { registerMediaIpc } from './ipc/media';
import { registerOutputIpc } from './ipc/output';
import { registerPlaylistsIpc } from './ipc/playlists';
import { registerPresentationsIpc } from './ipc/presentations';
import { registerSearchIpc } from './ipc/search';
import { registerRecoveryIpc } from './ipc/recovery';
import { registerRemoteIpc } from './ipc/remote';
import { registerSectionTypesIpc } from './ipc/section-types';
import { registerSettingsIpc } from './ipc/settings';
import { registerShortcutsIpc } from './ipc/shortcuts';
import { watchLibraryFolder } from './infra/watcher';
import { createOutputWindowManager } from './infra/output-window';
import { registerWindowsIpc } from './ipc/windows';
import { registerSongsIpc } from './ipc/songs';
import { registerStageLayoutsIpc } from './ipc/stage-layouts';
import { registerTemplatesIpc } from './ipc/templates';
import { createRemoteServer } from './server/index';
import type { RemoteServerController } from './server/index';
import { searchRemoteSongs, syncSearchIndex } from './services/search';
import { createAutoCloseBackupSync } from './services/backup';
import {
  ensureBundledBibles,
  listBibleTranslations,
  lookupBibleReference
} from './services/bible';
import { listSongs } from './services/storage';
import { getRegisteredMediaFilePaths } from './services/media';
import { clearRecoverySessionSync, readRecoverySession } from './services/recovery';
import { updateMachineSettings } from './services/settings';

function resolveBundledBiblesDir(): string {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'resources', 'bibles')]
    : [
        path.join(app.getAppPath(), 'resources', 'bibles'),
        path.resolve(__dirname, '../../resources/bibles'),
        path.join(process.cwd(), 'resources', 'bibles')
      ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0];
}

function resolveRemoteStaticDir(): string {
  const candidates = [
    path.resolve(__dirname, '../remote'),
    path.join(app.getAppPath(), 'out', 'remote'),
    path.join(process.cwd(), 'out', 'remote')
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0];
}

const custom_user_data = process.env.PRESENTING_APP_USER_DATA?.trim();
if (custom_user_data) {
  app.setPath('userData', path.resolve(custom_user_data));
}

// Prefer the discrete GPU on hybrid laptops so Output video and fades render there (must run before ready).
app.commandLine.appendSwitch('force_high_performance_gpu');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: false,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true
    }
  }
]);

const has_single_instance_lock = app.requestSingleInstanceLock();

if (!has_single_instance_lock) {
  app.quit();
} else {
  let control_window: BrowserWindow | null = null;

  app.on('second-instance', () => {
    if (control_window && !control_window.isDestroyed()) {
      if (control_window.isMinimized()) {
        control_window.restore();
      }
      if (!control_window.isVisible()) {
        control_window.show();
      }
      control_window.focus();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  void app.whenReady().then(async () => {
    const close_guard = createCloseGuard();
    setupApplicationMenu(() => {
      if (control_window && !control_window.isDestroyed()) {
        control_window.close();
      } else {
        app.quit();
      }
    });

    const renderer_dev_url = process.env['ELECTRON_RENDERER_URL']?.trim();
    const is_dev = Boolean(renderer_dev_url);
    const csp_policy = is_dev
      ? "default-src 'self' 'unsafe-inline' http: ws:; script-src 'self' 'unsafe-inline' 'unsafe-eval' http:; style-src 'self' 'unsafe-inline'; img-src 'self' data: media: http:; media-src 'self' media: http:; font-src 'self' data:; connect-src 'self' http: ws:"
      : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: media:; media-src 'self' media:; font-src 'self' data:";

    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      if (details.url.startsWith('media:')) {
        callback({ responseHeaders: details.responseHeaders });
        return;
      }
      const response_headers = { ...details.responseHeaders };
      response_headers['Content-Security-Policy'] = [csp_policy];
      callback({ responseHeaders: response_headers });
    });

    const app_data_dir = getAppDataDir(app.getPath('userData'));
    const machine_settings = await loadMachineSettings(app_data_dir);
    const data_paths = resolveDataPaths(app_data_dir, machine_settings.libraryFolder);
    const initial_lock = await acquireLibraryLock(data_paths.libraryLock);
    const library_settings = await loadLibrarySettings(data_paths, {
      readOnly: initial_lock.readOnly
    });
    const app_state = createAppState(
      data_paths,
      {
        machine: machine_settings,
        library: library_settings
      },
      initial_lock
    );
    const logger = createLogger(data_paths.logsDir);
    if (initial_lock.readOnly) {
      logger.warn('Opened library in read-only mode due to existing library.lock', {
        lockPath: data_paths.libraryLock,
        stale: initial_lock.stale,
        holder: initial_lock.holder
      });
    }

    const bundled_bibles_dir = resolveBundledBiblesDir();
    if (!initial_lock.readOnly) {
      try {
        const copied_bibles = await ensureBundledBibles(data_paths, bundled_bibles_dir);
        if (copied_bibles.length > 0) {
          logger.info('Provisioned bundled Bible databases', { files: copied_bibles });
        }
      } catch (err) {
        logger.warn('Failed to provision bundled Bible databases on startup', {
          detail: err instanceof Error ? err.message : String(err)
        });
      }
    }

    const registered_media_paths = await getRegisteredMediaFilePaths(data_paths);
    setRegisteredMediaPaths(app_state, registered_media_paths);

    registerMediaProtocol(
      () => [
        app_state.paths.libraryDir,
        ...(app_state.settings.library.mediaFolder ? [app_state.settings.library.mediaFolder] : [])
      ],
      () => app_state.registeredMediaPaths
    );

    logger.info('Application started', {
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
      appDataDir: data_paths.appDataDir,
      libraryDir: data_paths.libraryDir
    });

    const onIpcError = (err: AppError): void => {
      logger.error(`IPC error [${err.code}]: ${err.message}`, err.detail);
    };

    let remote_server: RemoteServerController | null = null;

    registerOutputIpc(app_state, onIpcError);
    registerSettingsIpc(app_state, onIpcError, async (next_machine) => {
      await remote_server?.syncConfig(
        next_machine.remote.enabled,
        next_machine.remote.port,
        next_machine.pinLength
      );
    });
    registerSectionTypesIpc(app_state, onIpcError);
    registerShortcutsIpc(app_state, onIpcError);
    registerSongsIpc(app_state, onIpcError);
    registerPresentationsIpc(app_state, onIpcError);
    registerSearchIpc(app_state, onIpcError);
    void syncSearchIndex(app_state.paths).catch((err) => {
      onIpcError(
        createAppError(
          'INTERNAL',
          'Background search index sync failed.',
          err instanceof Error ? err.message : String(err)
        )
      );
    });
    registerBibleIpc(app_state, onIpcError);
    registerMediaIpc(app_state, onIpcError);
    registerPlaylistsIpc(app_state, onIpcError);
    registerTemplatesIpc(app_state, onIpcError);
    registerStageLayoutsIpc(app_state, onIpcError);
    registerConfidenceLayoutsIpc(app_state, onIpcError);
    // Latch any previous-session recovery snapshot BEFORE opening Control so StrictMode/HMR never self-recovers this session.
    const boot_recovery_snapshot = await readRecoverySession(app_state.paths);
    registerBackupIpc(app_state, onIpcError);
    registerRecoveryIpc(app_state, onIpcError, {
      initialSnapshot: boot_recovery_snapshot,
      shouldIgnoreSave: () => close_guard.shouldIgnoreRecoverySave()
    });
    registerFontsIpc(onIpcError);

    let stopLibraryWatch: (() => void) | null = null;
    const startLibraryWatch = (dir: string): void => {
      stopLibraryWatch?.();
      stopLibraryWatch = watchLibraryFolder(dir, (change) => {
        if (control_window && !control_window.isDestroyed()) {
          control_window.webContents.send(IPC_CHANNELS.LIBRARY_CHANGED, change);
        }
      });
    };

    registerLibraryIpc(
      app_state,
      {
        onLockStatusChange: (status) => {
          if (control_window && !control_window.isDestroyed()) {
            control_window.webContents.send(IPC_CHANNELS.LIBRARY_LOCK_CHANGED, status);
          }
        },
        onRelocateLibrary: async (next_library_folder) => {
          const prev_lock_path = app_state.paths.libraryLock;
          const prev_read_only = app_state.lockStatus.readOnly;
          const patch_result = await updateMachineSettings(
            app_state.paths.appDataDir,
            app_state.settings.machine,
            { libraryFolder: next_library_folder }
          );
          if (!prev_read_only && prev_lock_path !== patch_result.paths.libraryLock) {
            await releaseLibraryLock(prev_lock_path);
          }
          app_state.settings.machine = patch_result.machine;
          app_state.paths = patch_result.paths;

          const next_lock = await acquireLibraryLock(patch_result.paths.libraryLock);
          app_state.lockStatus = next_lock;
          void syncSearchIndex(app_state.paths).catch((err) => {
            onIpcError(
              createAppError(
                'INTERNAL',
                'Search index sync after relocate failed.',
                err instanceof Error ? err.message : String(err)
              )
            );
          });

          if (!next_lock.readOnly) {
            try {
              await ensureBundledBibles(patch_result.paths, bundled_bibles_dir);
            } catch (err) {
              logger.warn('Failed to provision bundled Bibles in relocated library', {
                detail: err instanceof Error ? err.message : String(err)
              });
            }
          }

          const next_library = await loadLibrarySettings(patch_result.paths, {
            readOnly: next_lock.readOnly
          });
          app_state.settings.library = next_library;

          const next_media_paths = await getRegisteredMediaFilePaths(patch_result.paths);
          setRegisteredMediaPaths(app_state, next_media_paths);
          startLibraryWatch(patch_result.paths.libraryDir);

          if (control_window && !control_window.isDestroyed()) {
            control_window.webContents.send(IPC_CHANNELS.LIBRARY_LOCK_CHANGED, next_lock);
          }

          return {
            machine: patch_result.machine,
            library: next_library,
            lockStatus: next_lock,
            libraryDir: patch_result.paths.libraryDir
          };
        }
      },
      onIpcError
    );

    ipcMain.handle(IPC_CHANNELS.APP_INFO, () =>
      handleIpc<AppInfo>(
        () => ({
          name: app.getName(),
          version: app.getVersion(),
          platform: process.platform,
          appDataDir: app_state.paths.appDataDir,
          libraryDir: app_state.paths.libraryDir
        }),
        onIpcError
      )
    );

    ipcMain.handle(IPC_CHANNELS.APP_LOG_ERROR, (_event, message: string, detail?: string) =>
      handleIpc<void>(() => {
        logger.error(String(message), detail);
      }, onIpcError)
    );

    ipcMain.handle(IPC_CHANNELS.APP_FORCE_ERROR_TEST, () =>
      handleIpc<void>(() => {
        throw new AppFailure(
          createAppError(
            'INTERNAL',
            'Intentional IPC error test',
            'Triggered via Studio menu/shortcut to verify non-blocking error toast and logging.'
          )
        );
      }, onIpcError)
    );

    ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, (event) =>
      handleIpc<void>(() => {
        const target_win = BrowserWindow.fromWebContents(event.sender) ?? control_window;
        target_win?.minimize();
      }, onIpcError)
    );

    ipcMain.handle(IPC_CHANNELS.WINDOW_MAXIMIZE, (event) =>
      handleIpc<void>(() => {
        const target_win = BrowserWindow.fromWebContents(event.sender) ?? control_window;
        if (!target_win) {
          return;
        }
        if (target_win.isMaximized()) {
          target_win.unmaximize();
        } else {
          target_win.maximize();
        }
      }, onIpcError)
    );

    ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, (event) =>
      handleIpc<void>(() => {
        const target_win = BrowserWindow.fromWebContents(event.sender) ?? control_window;
        target_win?.close();
      }, onIpcError)
    );

    ipcMain.handle(IPC_CHANNELS.WINDOW_CONFIRM_CLOSE, () =>
      handleIpc<void>(() => {
        close_guard.confirmExpectedClose();
        if (control_window && !control_window.isDestroyed()) {
          control_window.close();
        }
        app.quit();
      }, onIpcError)
    );

    const preload_path = path.join(__dirname, '../preload/index.js');
    const html_path = path.join(__dirname, '../renderer/index.html');

    const openControlWindow = (): BrowserWindow => {
      const win = createControlWindow(preload_path, {
        devUrl: renderer_dev_url,
        htmlPath: html_path
      });
      win.on('close', (event) => {
        const renderer_alive = !win.webContents.isDestroyed() && !win.webContents.isCrashed();
        if (close_guard.handleWindowClose(renderer_alive) === 'prompt') {
          event.preventDefault();
          win.webContents.send(IPC_CHANNELS.WINDOW_CLOSE_REQUESTED);
        }
      });
      win.on('session-end', () => {
        close_guard.markUnexpectedExit();
      });
      win.webContents.on('render-process-gone', () => {
        close_guard.markUnexpectedExit();
      });
      win.on('closed', () => {
        if (control_window === win) {
          control_window = null;
        }
      });
      return win;
    };

    control_window = openControlWindow();

    // Audience Output (M7) & Stage Display (M8) windows: Control toggles via IPC; OS close pushes `windows:state`.
    let latest_windows_open: Partial<WindowsOpenState> = {
      output: false,
      stage: false,
      confidence: false
    };
    const output_windows = createOutputWindowManager(app_state, {
      preloadPath: preload_path,
      devUrl: renderer_dev_url,
      htmlPath: html_path,
      onOpenChange: (window_state) => {
        latest_windows_open = { ...latest_windows_open, ...window_state };
        if (control_window && !control_window.isDestroyed()) {
          control_window.webContents.send(IPC_CHANNELS.WINDOWS_STATE, window_state);
        }
        remote_server?.notifyOutputsOpenChanged();
      }
    });
    registerWindowsIpc(app_state, output_windows, onIpcError);

    // LAN Wireless Remote server (M18): off by default, PIN-gated, mirrors OutputState one-way.
    remote_server = createRemoteServer(app_state, {
      staticDir: resolveRemoteStaticDir(),
      getOutputsOpen: () => latest_windows_open,
      // M19 read-only phone queries; paths are read per call so a library relocate is honoured.
      queries: {
        searchSongs: async (text) =>
          searchRemoteSongs(app_state.paths, (await listSongs(app_state.paths)).songs, text),
        listTranslations: () => listBibleTranslations(app_state.paths),
        lookupPassage: async (translation_id, reference) =>
          lookupBibleReference(app_state.paths, translation_id, reference)
      },
      onCommand: (command) => {
        if (control_window && !control_window.isDestroyed()) {
          control_window.webContents.send(IPC_CHANNELS.REMOTE_COMMAND, command);
        }
      },
      onStatusChange: (status) => {
        if (control_window && !control_window.isDestroyed()) {
          control_window.webContents.send(IPC_CHANNELS.REMOTE_STATUS, status);
        }
      },
      onError: onIpcError
    });
    registerRemoteIpc(app_state, remote_server, onIpcError);
    if (app_state.settings.machine.remote.enabled) {
      void remote_server.syncConfig(
        true,
        app_state.settings.machine.remote.port,
        app_state.settings.machine.pinLength
      );
    }
    // Closing Control quits the app; take the Output down with it so no orphan fullscreen window remains.
    control_window.on('closed', () => {
      output_windows.dispose();
    });

    // External edits to the library folder (songs edited in a text editor, synced folders) reload the studio.
    startLibraryWatch(app_state.paths.libraryDir);

    const lock_heartbeat_timer = setInterval(() => {
      if (!app_state.lockStatus.readOnly) {
        void refreshLibraryLock(app_state.paths.libraryLock);
      }
    }, LOCK_HEARTBEAT_INTERVAL_MS);

    let did_clean_exit = false;
    const cleanupOnExit = (): void => {
      if (did_clean_exit) {
        return;
      }
      did_clean_exit = true;
      clearInterval(lock_heartbeat_timer);
      stopLibraryWatch?.();
      remote_server?.dispose();
      // Only a user-confirmed close clears session.recovery.json; crashes/signals keep it for Crash Recovery.
      if (close_guard.shouldClearRecoveryOnExit()) {
        clearRecoverySessionSync(app_state.paths);
      }
      if (!app_state.lockStatus.readOnly) {
        if (close_guard.shouldRunAutoBackupOnExit()) {
          try {
            createAutoCloseBackupSync(app_state.paths, app_state.settings.library.backupKeepN);
          } catch (err) {
            logger.warn('Auto close-backup failed on exit', {
              detail: err instanceof Error ? err.message : String(err)
            });
          }
        }
        releaseLibraryLockSync(app_state.paths.libraryLock);
      }
    };

    app.on('before-quit', () => {
      close_guard.markProgrammaticQuit();
    });
    powerMonitor.on('shutdown', () => {
      close_guard.markUnexpectedExit();
    });
    app.on('will-quit', cleanupOnExit);
    process.on('exit', cleanupOnExit);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        control_window = openControlWindow();
      }
    });
  });
}
