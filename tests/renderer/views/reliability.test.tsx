/**
 * tests/renderer/views/reliability -- Component tests for M33 Service Plan Undo/Redo, debounced autosave, BackupRestoreModal, and Crash Recovery banner.
 * Layer: tests/renderer  Rank: test  (renders ControlRoot with mocked PresenterBridge in jsdom + RTL)
 * Invariant: All Service Plan mutations push history-store commands, Restore gates behind ConfirmDangerModal, and unclean-exit recovery auto-opens the playlist and resumes Output on click.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { createInitialOutputState } from '../../../src/shared/types';
import type {
  BackupArchiveInfo,
  CreateBackupOptions,
  IpcResult,
  LibrarySettings,
  MachineSettings,
  OutputState,
  RecoverySessionSnapshot,
  RestoreBackupResult,
  ServicePlaylist,
  Settings
} from '../../../src/shared/types';
import { useControlStore } from '../../../src/renderer/model/stores/control-store';
import { useHistoryStore } from '../../../src/renderer/model/stores/history-store';
import { useOutputStore } from '../../../src/renderer/model/stores/output-store';
import {
  DEFAULT_LIBRARY_FALLBACK,
  DEFAULT_MACHINE_FALLBACK,
  useSettingsStore
} from '../../../src/renderer/model/stores/settings-store';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';
import { ControlRoot } from '../../../src/renderer/views/control/ControlRoot';

function makeSeedPlaylist(): ServicePlaylist {
  return {
    schemaVersion: 1,
    id: 'pl-sunday',
    name: 'Sunday Service',
    createdAt: '2026-12-14T08:00:00.000Z',
    updatedAt: '2026-12-14T08:00:00.000Z',
    items: [
      { id: 'item-1', kind: 'note', title: 'Welcome', subtitle: 'Op only' },
      { id: 'item-2', kind: 'note', title: 'Announcements', subtitle: 'Op only' }
    ]
  };
}

function installReliabilityMocks(options?: {
  recovery?: RecoverySessionSnapshot | null;
  backups?: BackupArchiveInfo[];
}) {
  let stored_playlist = makeSeedPlaylist();
  let stored_backups: BackupArchiveInfo[] = options?.backups ? [...options.backups] : [];
  let recovery_state: RecoverySessionSnapshot | null = options?.recovery ?? null;
  let library_state: LibrarySettings = {
    ...DEFAULT_LIBRARY_FALLBACK,
    autosaveIntervalMs: 1500,
    confirmOnDelete: false // Verify Restore still prompts via alwaysPrompt: true
  };
  let machine_state: MachineSettings = {
    ...DEFAULT_MACHINE_FALLBACK,
    lastPlaylistId: stored_playlist.id,
    remote: { ...DEFAULT_MACHINE_FALLBACK.remote },
    workspaceLayout: { ...DEFAULT_MACHINE_FALLBACK.workspaceLayout }
  };

  const savePlaylist = vi.fn(
    async (playlist: ServicePlaylist): Promise<IpcResult<ServicePlaylist>> => {
      stored_playlist = { ...playlist, items: playlist.items.map((i) => ({ ...i })) };
      return { ok: true, data: stored_playlist };
    }
  );
  const createBackup = vi.fn(
    async (opts?: CreateBackupOptions): Promise<IpcResult<BackupArchiveInfo>> => {
      const created: BackupArchiveInfo = {
        fileName: opts?.includeMedia ? 'manual-backup-with-media.zip' : 'backup-20261214.zip',
        filePath: opts?.destinationPath ?? 'C:/backups/backup-20261214.zip',
        sizeBytes: 4096,
        createdAt: '2026-12-14T13:00:00.000Z',
        includeMedia: Boolean(opts?.includeMedia),
        entryCount: 12
      };
      stored_backups = [created, ...stored_backups];
      return { ok: true, data: created };
    }
  );
  const restoreBackup = vi.fn(
    async (zip_path: string): Promise<IpcResult<RestoreBackupResult>> => ({
      ok: true,
      data: { restoredFiles: 12, sourcePath: zip_path, includeMedia: false }
    })
  );
  const clearRecoverySession = vi.fn(async (): Promise<IpcResult<void>> => {
    recovery_state = null;
    return { ok: true, data: undefined };
  });
  const saveRecoverySession = vi.fn(
    async (snapshot: RecoverySessionSnapshot): Promise<IpcResult<void>> => {
      recovery_state = snapshot;
      return { ok: true, data: undefined };
    }
  );

  let closeRequestedListener: (() => void) | null = null;
  const confirmWindowClose = vi.fn(async (): Promise<IpcResult<void>> => ({
    ok: true,
    data: undefined
  }));
  const onWindowCloseRequested = vi.fn((listener: () => void) => {
    closeRequestedListener = listener;
    return () => {
      if (closeRequestedListener === listener) {
        closeRequestedListener = null;
      }
    };
  });

  const bridge: Partial<PresenterBridge> = {
    confirmWindowClose,
    onWindowCloseRequested,
    getSettings: vi.fn(
      async (): Promise<IpcResult<Settings>> => ({
        ok: true,
        data: { machine: machine_state, library: library_state }
      })
    ),
    saveLibrarySettings: vi.fn(async (patch: Partial<LibrarySettings>) => {
      library_state = { ...library_state, ...patch };
      return { ok: true as const, data: library_state };
    }),
    saveMachineSettings: vi.fn(async (patch: Partial<MachineSettings>) => {
      machine_state = { ...machine_state, ...patch };
      return { ok: true as const, data: machine_state };
    }),
    listPlaylists: vi.fn(async () => ({
      ok: true as const,
      data: {
        playlists: [
          {
            id: stored_playlist.id,
            name: stored_playlist.name,
            itemCount: stored_playlist.items.length,
            updatedAt: stored_playlist.updatedAt
          }
        ],
        corruptCount: 0
      }
    })),
    readPlaylist: vi.fn(async () => ({ ok: true as const, data: stored_playlist })),
    savePlaylist,
    listBackups: vi.fn(async () => ({ ok: true as const, data: stored_backups })),
    createBackup,
    restoreBackup,
    getRecoverySession: vi.fn(async () => ({ ok: true as const, data: recovery_state })),
    saveRecoverySession,
    clearRecoverySession,
    broadcastOutput: vi.fn(
      async (state: OutputState): Promise<IpcResult<OutputState>> => ({ ok: true, data: state })
    ),
    logError: vi.fn(async () => ({ ok: true as const, data: undefined }))
  };

  Object.defineProperty(window, 'presenter', {
    value: bridge,
    configurable: true,
    writable: true
  });

  return {
    savePlaylist,
    createBackup,
    restoreBackup,
    clearRecoverySession,
    saveRecoverySession,
    confirmWindowClose,
    triggerCloseRequested: () => closeRequestedListener?.()
  };
}

describe('M33 Reliability (Service Plan Undo/Redo, Backup/Restore, Crash Recovery)', () => {
  beforeEach(() => {
    useControlStore.getState().reset();
    useOutputStore.getState().resetOutput();
    useSettingsStore.getState().reset();
    useToastsStore.getState().reset();
    useHistoryStore.getState().reset();
  });

  it('undoes_and_redoes_service_plan_mutations_and_coalesces_rapid_autosaves', async () => {
    const mocks = installReliabilityMocks();
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(useControlStore.getState().activePlaylist?.id).toBe('pl-sunday');
    });

    // 1) Rename playlist via UI modal.
    await user.click(screen.getByTestId('service-rename-btn'));
    const rename_input = await screen.findByLabelText('Rename Service Name');
    await user.clear(rename_input);
    await user.type(rename_input, 'Easter Service');
    await user.click(screen.getByTestId('service-rename-submit'));
    expect(useControlStore.getState().activePlaylist?.name).toBe('Easter Service');

    // 2) Add note, move item, edit note, duplicate, and remove via store actions (burst within autosaveIntervalMs).
    await useControlStore.getState().addNoteToService('Call to Worship', 'Dim lights');
    await useControlStore.getState().moveServiceItem('item-2', 'up');
    await useControlStore.getState().updateServiceItemNote('item-1', 'Pastor Mike opens');
    await useControlStore.getState().duplicateServiceItem('item-1');
    await useControlStore.getState().removeServiceItem('item-2');

    // Leading write happened on first mutation; rapid follow-ups coalesced until flush!
    expect(mocks.savePlaylist).toHaveBeenCalledTimes(1);
    await useControlStore.getState().flushPendingAutosave();
    expect(mocks.savePlaylist).toHaveBeenCalledTimes(2);

    // 3) Undo all 6 mutations via Ctrl+Z one by one -> restores original name and 2 items in original order.
    for (let step = 0; step < 6; step += 1) {
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => {
        expect(useHistoryStore.getState().isApplying).toBe(false);
      });
    }
    expect(useControlStore.getState().activePlaylist?.name).toBe('Sunday Service');
    expect(useControlStore.getState().activePlaylist?.items.map((i) => i.id)).toEqual([
      'item-1',
      'item-2'
    ]);

    // 4) Redo 1 step via Ctrl+Shift+Z -> restores rename to "Easter Service".
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(useControlStore.getState().activePlaylist?.name).toBe('Easter Service');
    });
  });

  it('creates_backups_and_guards_restore_behind_alwaysPrompt_danger_confirmation', async () => {
    const mocks = installReliabilityMocks({
      backups: [
        {
          fileName: 'backup-20261214-090000.zip',
          filePath: 'C:/backups/backup-20261214-090000.zip',
          sizeBytes: 2048,
          createdAt: '2026-12-14T09:00:00.000Z',
          includeMedia: false,
          entryCount: 9
        }
      ]
    });
    const user = userEvent.setup();
    render(<ControlRoot />);

    await waitFor(() => {
      expect(useControlStore.getState().activePlaylist?.id).toBe('pl-sunday');
    });

    // Open Backup modal, check Include media, click Backup Now.
    useControlStore.getState().openBackupModal('backup');
    await screen.findByTestId('backup-restore-modal');
    await user.click(screen.getByLabelText(/Include media files/i));
    await user.click(screen.getByTestId('backup-create-now-btn'));
    await waitFor(() => {
      expect(mocks.createBackup).toHaveBeenCalledWith({ includeMedia: true });
    });

    // Switch to Restore tab -> clicking Restore opens ConfirmDangerModal even with confirmOnDelete: false.
    await user.click(screen.getByRole('tab', { name: 'Restore Backup' }));
    await user.click(await screen.findByTestId('backup-restore-backup-20261214-090000.zip'));
    await screen.findByTestId('confirm-danger-modal');
    await user.click(screen.getByTestId('confirm-danger-accept'));

    await waitFor(() => {
      expect(mocks.restoreBackup).toHaveBeenCalledWith('C:/backups/backup-20261214-090000.zip');
    });
  });

  it('shows_crash_recovery_banner_on_unclean_restart_and_resumes_last_output_on_click', async () => {
    const recovery_snapshot: RecoverySessionSnapshot = {
      schemaVersion: 1,
      savedAt: '2026-12-14T12:45:00.000Z',
      activePlaylistId: 'pl-sunday',
      activeServiceItemId: 'item-1',
      activeDeckKind: null,
      activeDeckSlug: null,
      activeSlideIndex: 0,
      outputState: {
        ...createInitialOutputState(),
        content: {
          id: 'recovered-s1',
          title: 'Amazing Grace',
          lines: ['Grace Recovered Live']
        },
        rev: 4
      }
    };
    const mocks = installReliabilityMocks({ recovery: recovery_snapshot });
    const user = userEvent.setup();
    render(<ControlRoot />);

    // Banner appears and playlist is auto-opened.
    const banner = await screen.findByTestId('crash-recovery-banner');
    expect(banner).toHaveTextContent('Previous session ended unexpectedly');
    expect(banner).toHaveTextContent('Amazing Grace');
    expect(useControlStore.getState().activePlaylist?.id).toBe('pl-sunday');

    // One-click Resume restores OutputState and clears session.recovery.json.
    await user.click(screen.getByTestId('recovery-resume-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('crash-recovery-banner')).not.toBeInTheDocument();
    });
    expect(useOutputStore.getState().outputState.content.lines).toEqual(['Grace Recovered Live']);
    expect(mocks.clearRecoverySession).toHaveBeenCalledTimes(1);
  });

  it('prompts_on_close_request_warns_when_live_and_calls_confirmWindowClose_only_after_confirm', async () => {
    const mocks = installReliabilityMocks();
    const user = userEvent.setup();
    render(<ControlRoot />);

    await screen.findByText('Sunday Service');
    useSettingsStore.setState((s) => ({
      library: { ...s.library, confirmOnDelete: false }
    }));
    useControlStore.setState((s) => ({
      outputsOpen: { ...s.outputsOpen, output: true }
    }));

    // Main sends window:close-requested -> always prompts even when confirmOnDelete is false.
    mocks.triggerCloseRequested();
    const modal = await screen.findByTestId('confirm-danger-modal');
    expect(modal).toBeVisible();
    expect(screen.getByText('Close Presenting App?')).toBeVisible();
    expect(screen.getByText(/Audience Output/)).toBeVisible();

    // Cancel keeps the app open without confirming close.
    await user.click(screen.getByTestId('confirm-danger-cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('confirm-danger-modal')).not.toBeInTheDocument();
    });
    expect(mocks.confirmWindowClose).not.toHaveBeenCalled();

    // Re-request close and confirm -> flushes autosave and invokes confirmWindowClose.
    mocks.triggerCloseRequested();
    await screen.findByTestId('confirm-danger-modal');
    await user.click(screen.getByTestId('confirm-danger-accept'));
    await waitFor(() => {
      expect(mocks.confirmWindowClose).toHaveBeenCalledTimes(1);
    });
  });

  it('does_not_write_or_self_recover_session_recovery_before_startup_recovery_check_completes', async () => {
    let persisted_recovery: RecoverySessionSnapshot | null = null;
    const mocks = installReliabilityMocks();
    const presenter = (window as unknown as { presenter: Partial<PresenterBridge> }).presenter;
    presenter.saveRecoverySession = vi.fn(async (snap: RecoverySessionSnapshot) => {
      persisted_recovery = snap;
      return { ok: true as const, data: undefined };
    });
    // Simulate real slow boot (>350ms before getRecoverySession runs) reading live disk file.
    presenter.getRecoverySession = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 450));
      return { ok: true as const, data: persisted_recovery };
    });

    render(<ControlRoot />);

    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(screen.queryByTestId('crash-recovery-banner')).not.toBeInTheDocument();
    expect(useControlStore.getState().recoverySnapshot).toBeNull();
    expect(mocks.confirmWindowClose).not.toHaveBeenCalled();
  });
});
