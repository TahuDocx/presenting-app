/**
 * renderer/model/data/windows -- Typed preload callers for secondary windows (Audience Output, Stage, Confidence) and displays.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: IPC calls never throw; a missing bridge resolves to `unavailable` so tests and the dev harness keep working.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  DisplayInfo,
  IpcResult,
  MachineSettings,
  WindowsOpenState
} from '../../../shared/types';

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

/** True when the main process can create real secondary windows (Electron bridge present). */
export function hasWindowsBridge(): boolean {
  return typeof getPresenterBridge()?.toggleWindow === 'function';
}

/**
 * Ask the main process to open/close a secondary window; resolves the new open flags it reports.
 * Side effect: invokes `window.presenter.toggleWindow()` over Electron IPC (creates/closes a BrowserWindow).
 */
export async function toggleWindowViaIpc(
  kind: keyof WindowsOpenState
): Promise<IpcResult<Partial<WindowsOpenState>>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.toggleWindow !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Windows bridge is not available.' } };
  }
  try {
    return await bridge.toggleWindow(kind);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to toggle window') };
  }
}

/**
 * List connected displays from the main process (empty list without a bridge).
 * Side effect: invokes `window.presenter.listDisplays()` over Electron IPC.
 */
export async function fetchDisplays(): Promise<IpcResult<DisplayInfo[]>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.listDisplays !== 'function') {
    return { ok: true, data: [] };
  }
  try {
    return await bridge.listDisplays();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list displays') };
  }
}

/**
 * Persist the Audience Output display (`null` = Automatic) and re-place an open Output window.
 * Side effect: invokes `window.presenter.setOutputDisplay()` over Electron IPC.
 */
export async function setOutputDisplayViaIpc(
  display_id: string | null
): Promise<IpcResult<MachineSettings>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.setOutputDisplay !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Windows bridge is not available.' } };
  }
  try {
    return await bridge.setOutputDisplay(display_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to set output display') };
  }
}

/**
 * Persist the Stage Display target (`null` = Automatic) and re-place an open Stage window.
 * Side effect: invokes `window.presenter.setStageDisplay()` over Electron IPC.
 */
export async function setStageDisplayViaIpc(
  display_id: string | null
): Promise<IpcResult<MachineSettings>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.setStageDisplay !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Windows bridge is not available.' } };
  }
  try {
    return await bridge.setStageDisplay(display_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to set stage display') };
  }
}

/**
 * Persist the Confidence Display target (`null` = Automatic) and re-place an open Confidence window.
 * Side effect: invokes `window.presenter.setConfidenceDisplay()` over Electron IPC.
 */
export async function setConfidenceDisplayViaIpc(
  display_id: string | null
): Promise<IpcResult<MachineSettings>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.setConfidenceDisplay !== 'function') {
    return { ok: false, error: { code: 'INTERNAL', message: 'Windows bridge is not available.' } };
  }
  try {
    return await bridge.setConfidenceDisplay(display_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to set confidence display') };
  }
}

/**
 * Subscribe to `windows:state` pushes (e.g. an Output/Stage/Confidence window closed by the OS). Returns an unsubscribe.
 */
export function subscribeWindowsState(
  listener: (state: Partial<WindowsOpenState>) => void
): () => void {
  const bridge = getPresenterBridge();
  if (typeof bridge?.onWindowsState !== 'function') {
    return () => {};
  }
  return bridge.onWindowsState(listener);
}

/**
 * Subscribe to main-process `window:close-requested` events triggered when the operator attempts to close Control.
 */
export function subscribeWindowCloseRequested(listener: () => void): () => void {
  const bridge = getPresenterBridge();
  if (typeof bridge?.onWindowCloseRequested !== 'function') {
    return () => {};
  }
  return bridge.onWindowCloseRequested(listener);
}

/**
 * Tell the main process that the operator explicitly confirmed closing the app (marks exit as expected).
 */
export async function confirmWindowCloseViaIpc(): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.confirmWindowClose !== 'function') {
    return { ok: true, data: undefined };
  }
  try {
    return await bridge.confirmWindowClose();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to confirm window close') };
  }
}
