/**
 * renderer/model/data/playlists -- Pure Service Playlist IPC wrappers and immutable item reorder/advance helpers.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Helpers preserve operator notes and skip non-presentable operator-only notes when advancing decks.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  BibleVerse,
  IpcResult,
  PlaylistListResult,
  ServiceItem,
  ServicePlaylist
} from '../../../shared/types';

export const SERVICE_DRAG_MIME = 'application/x-presenting-service-drag';

export type ServiceDragPayload =
  | { source: 'service-item'; index: number; itemId: string }
  | { source: 'song'; slug: string }
  | { source: 'presentation'; slug: string }
  | { source: 'media'; mediaId: string }
  | {
      source: 'bible';
      translationId: string;
      translationAbbreviation: string;
      verses: BibleVerse[];
    };

let active_drag_payload: ServiceDragPayload | null = null;

/**
 * Serialize a drag payload into DataTransfer (and active fallback) so Chromium/Electron and jsdom dragover/drop work consistently.
 */
export function writeServiceDragPayload(
  data_transfer: DataTransfer | null | undefined,
  payload: ServiceDragPayload
): void {
  active_drag_payload = payload;
  if (!data_transfer) {
    return;
  }
  const encoded = JSON.stringify(payload);
  try {
    data_transfer.effectAllowed = payload.source === 'service-item' ? 'move' : 'copy';
  } catch {
    // Some test shims expose read-only effectAllowed.
  }
  try {
    data_transfer.setData(SERVICE_DRAG_MIME, encoded);
    data_transfer.setData('text/plain', encoded);
  } catch {
    // Ignore restricted synthetic DataTransfer implementations.
  }
}

/**
 * Inspect whether an incoming drag event carries a Service Plan drag payload.
 */
export function hasServiceDragPayload(data_transfer?: DataTransfer | null): boolean {
  if (active_drag_payload !== null) {
    return true;
  }
  const types = Array.from(data_transfer?.types ?? []);
  return types.includes(SERVICE_DRAG_MIME);
}

/**
 * Parse a Service Plan drag payload from DataTransfer or the active drag state.
 */
export function readServiceDragPayload(
  data_transfer?: DataTransfer | null
): ServiceDragPayload | null {
  if (data_transfer) {
    for (const mime of [SERVICE_DRAG_MIME, 'text/plain']) {
      try {
        const raw = data_transfer.getData(mime);
        if (raw) {
          const parsed = JSON.parse(raw) as ServiceDragPayload;
          if (parsed && typeof parsed === 'object' && 'source' in parsed) {
            return parsed;
          }
        }
      } catch {
        // Ignore malformed or unreadable DataTransfer entries.
      }
    }
  }
  return active_drag_payload;
}

/**
 * Clear the active drag-and-drop payload when drag ends or completes.
 */
export function clearServiceDragPayload(): void {
  active_drag_payload = null;
}

/**
 * Immutably insert a ServiceItem at `insert_index` (or append to end when omitted/out of range).
 */
export function insertServiceItemAt(
  items: readonly ServiceItem[],
  item: ServiceItem,
  insert_index?: number
): ServiceItem[] {
  if (
    insert_index === undefined ||
    !Number.isInteger(insert_index) ||
    insert_index < 0 ||
    insert_index >= items.length
  ) {
    return [...items, item];
  }
  return [...items.slice(0, insert_index), item, ...items.slice(insert_index)];
}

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
 * Generate a collision-resistant client ID for newly added service items.
 */
export function createServiceItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `svc-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Immutably reorder an array by moving the item at `from_index` to `to_index`.
 */
export function reorderList<T>(items: readonly T[], from_index: number, to_index: number): T[] {
  if (
    from_index < 0 ||
    from_index >= items.length ||
    to_index < 0 ||
    to_index >= items.length ||
    from_index === to_index
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(from_index, 1);
  copy.splice(to_index, 0, moved);
  return copy;
}

/**
 * Immutably move an identified ServiceItem one position up or down.
 */
export function moveServiceItemInList(
  items: readonly ServiceItem[],
  item_id: string,
  direction: 'up' | 'down'
): ServiceItem[] {
  const index = items.findIndex((item) => item.id === item_id);
  if (index === -1) {
    return [...items];
  }
  const target_index = direction === 'up' ? index - 1 : index + 1;
  return reorderList(items, index, target_index);
}

/**
 * Find the next presentable item after `current_item_id`, skipping operator-only `note` items.
 */
export function findNextPresentableServiceItem(
  items: readonly ServiceItem[],
  current_item_id: string | null
): ServiceItem | null {
  if (items.length === 0) {
    return null;
  }
  const start_index = current_item_id
    ? items.findIndex((item) => item.id === current_item_id) + 1
    : 0;
  for (let idx = Math.max(0, start_index); idx < items.length; idx += 1) {
    const candidate = items[idx];
    if (candidate.kind !== 'note') {
      return candidate;
    }
  }
  return null;
}

/**
 * List all saved service playlists via preload IPC.
 */
export async function fetchPlaylists(): Promise<IpcResult<PlaylistListResult>> {
  const bridge = getPresenterBridge();
  if (!bridge?.listPlaylists) {
    return { ok: true, data: { playlists: [], corruptCount: 0 } };
  }
  try {
    return await bridge.listPlaylists();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list playlists') };
  }
}

/**
 * Read a single saved service playlist by `id`.
 */
export async function readPlaylistViaIpc(id: string): Promise<IpcResult<ServicePlaylist>> {
  const bridge = getPresenterBridge();
  if (!bridge?.readPlaylist) {
    return unavailableResult('Playlists bridge is not available.');
  }
  try {
    return await bridge.readPlaylist(id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to open playlist') };
  }
}

/**
 * Create a new service playlist on disk via preload IPC.
 */
export async function createPlaylistViaIpc(
  name: string,
  items: ServiceItem[] = []
): Promise<IpcResult<ServicePlaylist>> {
  const bridge = getPresenterBridge();
  if (!bridge?.createPlaylist) {
    return unavailableResult('Playlists create bridge is not available.');
  }
  try {
    return await bridge.createPlaylist(name, items);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to create playlist') };
  }
}

/**
 * Persist changes to an existing service playlist atomically via preload IPC.
 */
export async function savePlaylistViaIpc(
  playlist: ServicePlaylist
): Promise<IpcResult<ServicePlaylist>> {
  const bridge = getPresenterBridge();
  if (!bridge?.savePlaylist) {
    return unavailableResult('Playlists save bridge is not available.');
  }
  try {
    return await bridge.savePlaylist(playlist);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save playlist') };
  }
}

/**
 * Delete a service playlist file by `id` via preload IPC.
 */
export async function deletePlaylistViaIpc(id: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.deletePlaylist) {
    return unavailableResult('Playlists delete bridge is not available.');
  }
  try {
    return await bridge.deletePlaylist(id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to delete playlist') };
  }
}
