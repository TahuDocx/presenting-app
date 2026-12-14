/**
 * renderer/model/data/media -- Pure media IPC callers, dropped-file path extraction, and duration/resolution formatters.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: All file paths from dropped OS files resolve via preload webUtils.getPathForFile; missing bridges return safe envelopes.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type {
  AppError,
  ImportMediaResult,
  IpcResult,
  MediaLibrarySnapshot,
  MediaTranscodeProgress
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

function unavailableResult<T>(message: string): IpcResult<T> {
  return {
    ok: false,
    error: { code: 'INTERNAL', message }
  };
}

/**
 * Fetch the full referenced media snapshot (`collections`, `items`, `mediaFolder`) via preload IPC.
 */
export async function fetchMediaLibrary(): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.listMedia) {
    return {
      ok: true,
      data: {
        collections: ['Backgrounds', 'Foregrounds', 'Stills'],
        items: [],
        mediaFolder: ''
      }
    };
  }
  try {
    return await bridge.listMedia();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list media library') };
  }
}

/**
 * Extract native OS file paths for dropped DOM `File` objects using Electron's `webUtils.getPathForFile`.
 */
export function getDroppedFilePaths(files: File[]): string[] {
  const bridge = getPresenterBridge();
  const paths: string[] = [];
  for (const file of files) {
    try {
      const from_bridge = bridge?.getPathForFile?.(file)?.trim();
      if (from_bridge) {
        paths.push(from_bridge);
        continue;
      }
    } catch {
      // Ignore files without a native filesystem path (e.g. non-file drops).
    }
    const legacy_path = (file as File & { path?: string }).path?.trim();
    if (legacy_path) {
      paths.push(legacy_path);
    }
  }
  return Array.from(new Set(paths));
}

/**
 * Open the native OS file picker for media files via preload IPC.
 */
export async function pickMediaFilesViaIpc(): Promise<IpcResult<string[]>> {
  const bridge = getPresenterBridge();
  if (!bridge?.pickMediaFiles) {
    return { ok: true, data: [] };
  }
  try {
    return await bridge.pickMediaFiles();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to open media picker') };
  }
}

/**
 * Probe and register local file paths into `media.json` by reference.
 */
export async function importMediaFilesViaIpc(
  file_paths: string[],
  collection?: string
): Promise<IpcResult<ImportMediaResult>> {
  const bridge = getPresenterBridge();
  if (!bridge?.importMediaFiles) {
    return unavailableResult('Media import bridge is not available.');
  }
  try {
    return await bridge.importMediaFiles(file_paths, collection);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to import media files') };
  }
}

/**
 * Copy an outside-referenced media file into the portable media folder.
 */
export async function copyMediaToFolderViaIpc(
  media_id: string
): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.copyMediaToFolder) {
    return unavailableResult('Media copy bridge is not available.');
  }
  try {
    return await bridge.copyMediaToFolder(media_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to copy media into folder') };
  }
}

/**
 * Transcode a media item into a native H.264/AAC MP4 inside the portable media folder.
 */
export async function transcodeMediaViaIpc(
  media_id: string,
  keep_original = false
): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.transcodeMedia) {
    return unavailableResult('Media transcode bridge is not available.');
  }
  try {
    return await bridge.transcodeMedia(media_id, keep_original);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to transcode media') };
  }
}

/**
 * Cancel an active FFmpeg transcode job by `media_id`.
 */
export async function cancelMediaTranscodeViaIpc(media_id: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.cancelMediaTranscode) {
    return { ok: true, data: undefined };
  }
  try {
    return await bridge.cancelMediaTranscode(media_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to cancel transcode') };
  }
}

/**
 * Create a new named Media Playlist collection.
 */
export async function createMediaCollectionViaIpc(
  name: string
): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.createMediaCollection) {
    return unavailableResult('Media collection bridge is not available.');
  }
  try {
    return await bridge.createMediaCollection(name);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to create collection') };
  }
}

/**
 * Assign collections to a media item.
 */
export async function setMediaCollectionsViaIpc(
  media_id: string,
  collections: string[]
): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setMediaCollections) {
    return unavailableResult('Media collection bridge is not available.');
  }
  try {
    return await bridge.setMediaCollections(media_id, collections);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to update media collections') };
  }
}

/**
 * Persist whether a video or audio media item loops during playback.
 */
export async function setMediaLoopViaIpc(
  media_id: string,
  loop: boolean
): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.setMediaLoop) {
    return unavailableResult('Media loop bridge is not available.');
  }
  try {
    return await bridge.setMediaLoop(media_id, loop);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to update media loop setting') };
  }
}

/**
 * Reveal a referenced media file in the host file manager.
 */
export async function revealMediaInFolder(media_id: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.revealMedia) {
    return unavailableResult('Reveal media bridge is not available.');
  }
  try {
    return await bridge.revealMedia(media_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to reveal media file') };
  }
}

/**
 * Remove a media reference from the library (`media.json`) without deleting the file on disk.
 */
export async function removeMediaViaIpc(media_id: string): Promise<IpcResult<MediaLibrarySnapshot>> {
  const bridge = getPresenterBridge();
  if (!bridge?.removeMedia) {
    return unavailableResult('Remove media bridge is not available.');
  }
  try {
    return await bridge.removeMedia(media_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to remove media') };
  }
}

/**
 * Subscribe to main-process FFmpeg transcode progress push events.
 */
export function subscribeMediaTranscodeProgress(
  listener: (progress: MediaTranscodeProgress) => void
): () => void {
  const bridge = getPresenterBridge();
  if (!bridge?.onMediaTranscodeProgress) {
    return () => {};
  }
  return bridge.onMediaTranscodeProgress(listener);
}

/**
 * Format duration in seconds into `m:ss` (e.g. `0:30`, `2:05`).
 */
export function formatMediaDuration(duration_sec?: number): string {
  if (duration_sec === undefined || !Number.isFinite(duration_sec) || duration_sec < 0) {
    return '--:--';
  }
  const rounded = Math.round(duration_sec);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Format image/video height into compact studio badge label (e.g. `1080p`, `720p`, `4K`).
 */
export function formatMediaResolution(width?: number, height?: number): string {
  if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height)) {
    return '';
  }
  if (height >= 2160) {
    return '4K';
  }
  return `${height}p`;
}
