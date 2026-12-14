/**
 * renderer/model/data/remote -- Typed IPC callers and event subscriptions for the M18 LAN wireless remote server.
 * Layer: renderer/model/data  Rank: 2  (imports shared/ipc, shared/types only; never imports stores)
 * Invariant: Safe no-op/fallback when window.presenter remote bridge is absent in minimal test harnesses.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  IpcResult,
  RemoteCommand,
  RemoteServerStatus,
  RemoteServiceSnapshot,
  ServiceItem,
  ServicePlaylist
} from '../../../shared/types';

/**
 * Return the playlist index a phone add lands at: right after the live item, else the end. Pure.
 */
export function resolveRemoteInsertIndex(
  items: readonly ServiceItem[],
  active_item_id: string | null
): number {
  const active_index = active_item_id ? items.findIndex((item) => item.id === active_item_id) : -1;
  return active_index >= 0 ? active_index + 1 : items.length;
}

/**
 * Build the service plan snapshot sent to phone remotes (display fields only; no notes, verses, or media paths). Pure.
 */
export function buildRemoteServiceSnapshot(
  playlist: ServicePlaylist | null,
  active_item_id: string | null
): RemoteServiceSnapshot {
  if (!playlist) {
    return { playlistName: null, items: [], activeItemId: null, insertIndex: 0 };
  }
  const known_active =
    active_item_id && playlist.items.some((item) => item.id === active_item_id)
      ? active_item_id
      : null;
  return {
    playlistName: playlist.name,
    items: playlist.items.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      ...(item.subtitle ? { subtitle: item.subtitle } : {})
    })),
    activeItemId: known_active,
    insertIndex: resolveRemoteInsertIndex(playlist.items, known_active)
  };
}

/**
 * Push the Control service plan snapshot to the LAN remote server (cached and fanned out to phones).
 * Side effect: one IPC invoke; resolves to an error result when the bridge is absent.
 */
export async function publishRemoteServiceViaIpc(
  snapshot: RemoteServiceSnapshot
): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.publishRemoteService) {
    return unavailableResult();
  }
  return bridge.publishRemoteService(snapshot);
}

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
