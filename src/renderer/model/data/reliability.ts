/**
 * renderer/model/data/reliability -- IPC data callers for M33 Backup/Restore and Crash Recovery.
 * Layer: renderer/model/data  Rank: 2  (imports shared/types and shared/ipc only; NEVER imports stores or views)
 * Invariant: Wraps window.presenter backup/recovery methods with graceful fallback when running outside Electron.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  BackupArchiveInfo,
  CreateBackupOptions,
  IpcResult,
  OutputState,
  RecoverySessionSnapshot,
  RestoreBackupResult
} from '../../../shared/types';

function getBridge(): Partial<PresenterBridge> | undefined {
  return (window as unknown as { presenter?: Partial<PresenterBridge> }).presenter;
}

function unavailable<T>(message: string): IpcResult<T> {
  return {
    ok: false,
    error: { code: 'INTERNAL', message }
  };
}

/**
 * Build a serializable `RecoverySessionSnapshot` from current live studio state.
 */
export function buildRecoverySnapshot(input: {
  activePlaylistId: string | null;
  activeServiceItemId: string | null;
  activeDeckKind: 'song' | 'presentation' | 'bible' | null;
  activeDeckSlug: string | null;
  activeSlideIndex: number | null;
  outputState: OutputState;
  savedAt?: string;
}): RecoverySessionSnapshot {
  return {
    schemaVersion: 1,
    savedAt: input.savedAt ?? new Date().toISOString(),
    activePlaylistId: input.activePlaylistId,
    activeServiceItemId: input.activeServiceItemId,
    activeDeckKind: input.activeDeckKind,
    activeDeckSlug: input.activeDeckSlug,
    activeSlideIndex: input.activeSlideIndex,
    outputState: input.outputState
  };
}

export async function fetchBackups(): Promise<IpcResult<BackupArchiveInfo[]>> {
  const bridge = getBridge();
  if (!bridge?.listBackups) {
    return { ok: true, data: [] };
  }
  return bridge.listBackups();
}

export async function createBackupViaIpc(
  options?: CreateBackupOptions
): Promise<IpcResult<BackupArchiveInfo>> {
  const bridge = getBridge();
  if (!bridge?.createBackup) {
    return unavailable('Backup service is unavailable in this environment.');
  }
  return bridge.createBackup(options);
}

export async function pickBackupSavePathViaIpc(): Promise<IpcResult<string | null>> {
  const bridge = getBridge();
  if (!bridge?.pickBackupSavePath) {
    return { ok: true, data: null };
  }
  return bridge.pickBackupSavePath();
}

export async function pickBackupRestoreFileViaIpc(): Promise<IpcResult<string | null>> {
  const bridge = getBridge();
  if (!bridge?.pickBackupRestoreFile) {
    return { ok: true, data: null };
  }
  return bridge.pickBackupRestoreFile();
}

export async function restoreBackupViaIpc(
  zip_path: string
): Promise<IpcResult<RestoreBackupResult>> {
  const bridge = getBridge();
  if (!bridge?.restoreBackup) {
    return unavailable('Restore service is unavailable in this environment.');
  }
  return bridge.restoreBackup(zip_path);
}

export async function fetchRecoverySession(): Promise<IpcResult<RecoverySessionSnapshot | null>> {
  const bridge = getBridge();
  if (!bridge?.getRecoverySession) {
    return { ok: true, data: null };
  }
  return bridge.getRecoverySession();
}

export async function saveRecoverySessionViaIpc(
  snapshot: RecoverySessionSnapshot
): Promise<IpcResult<void>> {
  const bridge = getBridge();
  if (!bridge?.saveRecoverySession) {
    return { ok: true, data: undefined };
  }
  return bridge.saveRecoverySession(snapshot);
}

export async function clearRecoverySessionViaIpc(): Promise<IpcResult<void>> {
  const bridge = getBridge();
  if (!bridge?.clearRecoverySession) {
    return { ok: true, data: undefined };
  }
  return bridge.clearRecoverySession();
}
