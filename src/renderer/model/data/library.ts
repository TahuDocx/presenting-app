/**
 * renderer/model/data/library -- Typed IPC wrappers for advisory library.lock status/override, folder picker, and library relocation.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Never mutates stores; normalizes missing preload bridges into safe defaults or typed IpcResult errors.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  IpcResult,
  LibraryLockStatus,
  RelocateLibraryResult
} from '../../../shared/types';

export const DEFAULT_LOCK_STATUS: LibraryLockStatus = {
  state: 'acquired',
  readOnly: false,
  stale: false
};

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function toInternalError(err: unknown, fallback_message: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback_message
  };
}

function unavailableResult<T>(message: string): IpcResult<T> {
  return {
    ok: false,
    error: { code: 'INTERNAL', message }
  };
}

/**
 * Read current advisory `library.lock` status from the main process.
 */
export async function fetchLibraryLockStatus(): Promise<IpcResult<LibraryLockStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.getLibraryLockStatus) {
    return { ok: true, data: { ...DEFAULT_LOCK_STATUS } };
  }
  try {
    return await bridge.getLibraryLockStatus();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to read library lock status') };
  }
}

/**
 * Force-override an existing/stale `library.lock` and switch the library to writable mode.
 */
export async function overrideLibraryLockViaIpc(): Promise<IpcResult<LibraryLockStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.overrideLibraryLock) {
    return { ok: true, data: { state: 'overridden', readOnly: false, stale: true } };
  }
  try {
    return await bridge.overrideLibraryLock();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to override library lock') };
  }
}

/**
 * Open a native OS directory picker dialog via Electron Main.
 */
export async function pickFolderViaIpc(
  title?: string,
  default_path?: string
): Promise<IpcResult<string | null>> {
  const bridge = getPresenterBridge();
  if (!bridge?.pickFolder) {
    return unavailableResult('Folder picker is not available.');
  }
  try {
    return await bridge.pickFolder(title, default_path);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to pick folder') };
  }
}

/**
 * Relocate `libraryFolder` to a new path (or `null` for default appDataDir) and reload lock + library settings.
 */
export async function relocateLibraryFolderViaIpc(
  library_folder: string | null
): Promise<IpcResult<RelocateLibraryResult>> {
  const bridge = getPresenterBridge();
  if (!bridge?.relocateLibraryFolder) {
    return unavailableResult('Library relocation bridge is not available.');
  }
  try {
    return await bridge.relocateLibraryFolder(library_folder);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to relocate library folder') };
  }
}

/**
 * Subscribe to main-process `library:lockChanged` push events. Returns an unsubscribe callback.
 */
export function subscribeLibraryLockChanged(
  listener: (status: LibraryLockStatus) => void
): () => void {
  const bridge = getPresenterBridge();
  if (!bridge?.onLibraryLockChanged) {
    return () => {};
  }
  return bridge.onLibraryLockChanged(listener);
}
