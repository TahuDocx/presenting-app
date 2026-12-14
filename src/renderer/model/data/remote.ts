/**
 * renderer/model/data/remote -- Typed IPC callers and event subscriptions for the M18 LAN wireless remote server.
 * Layer: renderer/model/data  Rank: 2  (imports shared/ipc, shared/types only; never imports stores)
 * Invariant: Safe no-op/fallback when window.presenter remote bridge is absent in minimal test harnesses.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type { IpcResult, RemoteCommand, RemoteServerStatus } from '../../../shared/types';

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function unavailableResult<T>(): IpcResult<T> {
  return {
    ok: false,
    error: {
      code: 'INTERNAL',
      message: 'Remote server bridge is unavailable in this environment.'
    }
  };
}

/**
 * Convert an inline SVG string into a safe UTF-8 data URI for `<img src>` without innerHTML injection.
 */
export function qrSvgToDataUrl(svg: string | null): string | null {
  if (!svg) {
    return null;
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Fetch current LAN wireless remote server status, PIN, interfaces, QR SVG, and connected clients.
 */
export async function fetchRemoteStatus(): Promise<IpcResult<RemoteServerStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.getRemoteStatus) {
    return unavailableResult();
  }
  return bridge.getRemoteStatus();
}

/**
 * Persist and immediately toggle the LAN wireless remote server on or off.
 */
export async function setRemoteEnabledViaIpc(
  enabled: boolean
): Promise<IpcResult<RemoteServerStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setRemoteEnabled) {
    return unavailableResult();
  }
  return bridge.setRemoteEnabled(enabled);
}

/**
 * Rotate the active numeric access PIN for new phone connections.
 */
export async function regenerateRemotePinViaIpc(): Promise<IpcResult<RemoteServerStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.regenerateRemotePin) {
    return unavailableResult();
  }
  return bridge.regenerateRemotePin();
}

/**
 * Invalidate all remote session tokens and immediately disconnect active phone sockets.
 */
export async function revokeRemoteSessionsViaIpc(): Promise<IpcResult<RemoteServerStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.revokeRemoteSessions) {
    return unavailableResult();
  }
  return bridge.revokeRemoteSessions();
}

/**
 * Select which LAN IPv4 interface address is shown in the pairing URL and QR code.
 */
export async function selectRemoteInterfaceViaIpc(
  address: string
): Promise<IpcResult<RemoteServerStatus>> {
  const bridge = getPresenterBridge();
  if (!bridge?.selectRemoteInterface) {
    return unavailableResult();
  }
  return bridge.selectRemoteInterface(address);
}

/**
 * Subscribe to live remote server status pushes (connected phones, PIN/URL updates, start/stop).
 */
export function subscribeRemoteStatus(
  listener: (status: RemoteServerStatus) => void
): () => void {
  const bridge = getPresenterBridge();
  if (!bridge?.onRemoteStatus) {
    return () => {};
  }
  return bridge.onRemoteStatus(listener);
}

/**
 * Subscribe to authenticated remote commands arriving from LAN phone clients.
 */
export function subscribeRemoteCommand(listener: (command: RemoteCommand) => void): () => void {
  const bridge = getPresenterBridge();
  if (!bridge?.onRemoteCommand) {
    return () => {};
  }
  return bridge.onRemoteCommand(listener);
}
