/**
 * main/services/media -- Referenced media library index (`media.json`), out-of-folder detection, copy-in, and transcode service.
 * Layer: main/services  Rank: 3  (imports shared/types, infra/{paths,json,ffmpeg,error}, node:fs, node:path, node:crypto; zero electron/state)
 * Invariant: Files are imported by reference without moving; removing from library never deletes files on disk.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ImportMediaResult,
  MediaItem,
  MediaLibraryFile,
  MediaLibrarySnapshot,
  MediaRecord,
  MediaTranscodeProgress
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { probeMediaFile, transcodeMediaToMp4 } from '../infra/ffmpeg';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';
import type { MigrationStep } from '../../shared/migrate';

const CURRENT_MEDIA_SCHEMA_VERSION = 1;
const DEFAULT_MEDIA_COLLECTIONS = ['Backgrounds', 'Foregrounds', 'Stills'];

const MEDIA_FILE_MIGRATORS: Record<number, MigrationStep> = {
  0: (raw) => ({
    schemaVersion: 1,
    collections: Array.isArray(raw.collections) ? raw.collections : [...DEFAULT_MEDIA_COLLECTIONS],
    items: Array.isArray(raw.items) ? raw.items : []
  })
};

export interface TranscodeMediaOptions {
  keepOriginal?: boolean;
  signal?: AbortSignal;
}

/**
 * Resolve the effective portable media root folder from `settings.library.mediaFolder` or `<library>/media`.
 */
export function resolveEffectiveMediaFolder(
  paths: DataPaths,
  media_folder_setting: string | null | undefined
): string {
  const trimmed = media_folder_setting?.trim();
  return trimmed ? path.resolve(trimmed) : path.resolve(paths.mediaDir);
}

/**
 * Convert an absolute local file path into a safe `media://local/...` URL.
 */
export function pathToMediaUrl(abs_path: string): string {
  const normalized = path.resolve(abs_path).replace(/\\/g, '/');
  const trimmed = normalized.startsWith('/') ? normalized.slice(1) : normalized;
  const encoded_segments = trimmed
    .split('/')
    .map((segment, index) => {
      if (index === 0 && /^[A-Za-z]:$/.test(segment)) {
        return segment;
      }
      return encodeURIComponent(segment);
    })
    .join('/');
  return `media://local/${encoded_segments}`;
}

/**
 * Determine whether `candidate_path` resides inside `folder_path` (case-insensitive on Windows).
 */
export function isPathInsideDir(candidate_path: string, folder_path: string): boolean {
  const resolved_candidate = path.resolve(candidate_path);
  const resolved_dir = path.resolve(folder_path);
  const compare_candidate =
    process.platform === 'win32' ? resolved_candidate.toLowerCase() : resolved_candidate;
  const compare_dir = process.platform === 'win32' ? resolved_dir.toLowerCase() : resolved_dir;
  const rel = path.relative(compare_dir, compare_candidate);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

async function fileExistsOnDisk(file_path: string): Promise<boolean> {
  try {
    const stats = await fs.stat(file_path);
    return stats.isFile();
  } catch {
    return false;
  }
}

async function loadMediaFile(paths: DataPaths): Promise<MediaLibraryFile> {
  try {
    const { data, migrated } = await readJsonFile<MediaLibraryFile>(
      paths.mediaFile,
      CURRENT_MEDIA_SCHEMA_VERSION,
      MEDIA_FILE_MIGRATORS
    );
    const normalized: MediaLibraryFile = {
      schemaVersion: CURRENT_MEDIA_SCHEMA_VERSION,
      collections:
        Array.isArray(data.collections) && data.collections.length > 0
          ? Array.from(new Set(data.collections.filter((c) => typeof c === 'string' && c.trim().length > 0)))
          : [...DEFAULT_MEDIA_COLLECTIONS],
      items: Array.isArray(data.items) ? data.items : []
    };
    if (migrated) {
      await writeJsonAtomic(paths.mediaFile, normalized);
    }
    return normalized;
  } catch (err) {
    if (err instanceof AppFailure && err.appError.code === 'NOT_FOUND') {
      const initial: MediaLibraryFile = {
        schemaVersion: CURRENT_MEDIA_SCHEMA_VERSION,
        collections: [...DEFAULT_MEDIA_COLLECTIONS],
        items: []
      };
      await writeJsonAtomic(paths.mediaFile, initial);
      return initial;
    }
    throw err;
  }
}

async function buildMediaSnapshot(
  library: MediaLibraryFile,
  media_folder: string
): Promise<MediaLibrarySnapshot> {
  const items: MediaItem[] = await Promise.all(
    library.items.map(async (record) => {
      const resolved_file = path.resolve(record.filePath);
      const exists = await fileExistsOnDisk(resolved_file);
      return {
        ...record,
        filePath: resolved_file,
        mediaUrl: pathToMediaUrl(resolved_file),
        isOutsideMediaFolder: !isPathInsideDir(resolved_file, media_folder),
        missingOnDisk: !exists
      };
    })
  );

  return {
    collections: [...library.collections],
    items,
    mediaFolder: media_folder
  };
}

async function resolveUniqueDestinationPath(
  target_dir: string,
  base_name: string,
  ext_name: string
): Promise<string> {
  await fs.mkdir(target_dir, { recursive: true });
  const sanitized_base = base_name.trim() || 'media';
  let candidate = path.join(target_dir, `${sanitized_base}${ext_name}`);
  let suffix = 1;
  while (await fileExistsOnDisk(candidate)) {
    candidate = path.join(target_dir, `${sanitized_base}-${suffix}${ext_name}`);
    suffix += 1;
  }
  return candidate;
}

function compareNormalizedPath(a: string, b: string): boolean {
  const left = path.resolve(a);
  const right = path.resolve(b);
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right;
}

/**
 * List all referenced media items, collections, and out-of-folder status flags.
 * Side effect: creates `media.json` with default collections if missing.
 */
export async function listMedia(
  paths: DataPaths,
  media_folder_setting: string | null | undefined
): Promise<MediaLibrarySnapshot> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  return buildMediaSnapshot(library, media_folder);
}

/**
 * Return all currently referenced file paths in `media.json` (used on Main startup for `media://` allow-listing).
 */
export async function getRegisteredMediaFilePaths(paths: DataPaths): Promise<string[]> {
  try {
    const library = await loadMediaFile(paths);
    return library.items.map((item) => path.resolve(item.filePath));
  } catch {
    return [];
  }
}

/**
 * Probe and register local OS media files into `media.json` by reference (never moving original files).
 * Side effect: runs `ffprobe` on each file and atomically updates `media.json`.
 */
export async function importMediaFiles(
  paths: DataPaths,
  file_paths: string[],
  media_folder_setting: string | null | undefined,
  collection?: string
): Promise<ImportMediaResult> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  const trimmed_collection = collection?.trim();
  if (trimmed_collection && trimmed_collection !== 'All Media' && trimmed_collection !== 'Outside') {
    if (!library.collections.includes(trimmed_collection)) {
      library.collections.push(trimmed_collection);
    }
  }

  const imported_ids: string[] = [];

  for (const raw_path of file_paths) {
    const trimmed_path = raw_path.trim();
    if (!trimmed_path) {
      continue;
    }
    const resolved_path = path.resolve(trimmed_path);
    const existing = library.items.find((item) => compareNormalizedPath(item.filePath, resolved_path));
    if (existing) {
      if (
        trimmed_collection &&
        trimmed_collection !== 'All Media' &&
        trimmed_collection !== 'Outside' &&
        !existing.collections.includes(trimmed_collection)
      ) {
        existing.collections = [...existing.collections, trimmed_collection];
      }
      imported_ids.push(existing.id);
      continue;
    }

    const probe = await probeMediaFile(resolved_path);
    const default_collection =
      trimmed_collection && trimmed_collection !== 'All Media' && trimmed_collection !== 'Outside'
        ? [trimmed_collection]
        : probe.kind === 'image'
          ? ['Stills']
          : [];

    const record: MediaRecord = {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: path.basename(resolved_path),
      filePath: resolved_path,
      kind: probe.kind,
      collections: default_collection,
      sizeBytes: probe.sizeBytes,
      durationSec: probe.durationSec,
      width: probe.width,
      height: probe.height,
      videoCodec: probe.videoCodec,
      audioCodec: probe.audioCodec,
      container: probe.container,
      codecStatus: probe.codecStatus,
      codecWarning: probe.codecWarning,
      addedAt: new Date().toISOString()
    };

    library.items.push(record);
    imported_ids.push(record.id);
  }

  await writeJsonAtomic(paths.mediaFile, library);
  const snapshot = await buildMediaSnapshot(library, media_folder);
  const imported = snapshot.items.filter((item) => imported_ids.includes(item.id));
  return { snapshot, imported };
}

/**
 * Copy an outside-referenced media file into the configured portable Media Folder and update its reference.
 * Side effect: copies bytes into `media_folder` without deleting the original file and updates `media.json`.
 */
export async function copyMediaIntoFolder(
  paths: DataPaths,
  media_id: string,
  media_folder_setting: string | null | undefined
): Promise<MediaLibrarySnapshot> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  const target = library.items.find((item) => item.id === media_id);
  if (!target) {
    throw new AppFailure(createAppError('NOT_FOUND', `Media item not found: "${media_id}"`));
  }

  if (isPathInsideDir(target.filePath, media_folder)) {
    return buildMediaSnapshot(library, media_folder);
  }

  if (!(await fileExistsOnDisk(target.filePath))) {
    throw new AppFailure(
      createAppError('NOT_FOUND', `Source media file is missing on disk: "${target.filePath}"`)
    );
  }

  const parsed = path.parse(target.filePath);
  const dest_path = await resolveUniqueDestinationPath(media_folder, parsed.name, parsed.ext);
  await fs.copyFile(target.filePath, dest_path);

  target.filePath = path.resolve(dest_path);
  target.name = path.basename(dest_path);
  await writeJsonAtomic(paths.mediaFile, library);

  return buildMediaSnapshot(library, media_folder);
}

/**
 * Transcode a media item to Chromium-native H.264/AAC MP4 inside the portable Media Folder.
 * Side effect: runs bundled FFmpeg, writes a new MP4 file, emits progress callbacks, and updates `media.json`.
 */
export async function transcodeMediaItem(
  paths: DataPaths,
  media_id: string,
  media_folder_setting: string | null | undefined,
  options: TranscodeMediaOptions = {},
  on_progress?: (progress: MediaTranscodeProgress) => void
): Promise<MediaLibrarySnapshot> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  const target_index = library.items.findIndex((item) => item.id === media_id);
  if (target_index === -1) {
    throw new AppFailure(createAppError('NOT_FOUND', `Media item not found: "${media_id}"`));
  }

  const source = library.items[target_index];
  if (!(await fileExistsOnDisk(source.filePath))) {
    throw new AppFailure(
      createAppError('NOT_FOUND', `Source media file is missing on disk: "${source.filePath}"`)
    );
  }

  const parsed = path.parse(source.filePath);
  const output_path = await resolveUniqueDestinationPath(media_folder, parsed.name, '.mp4');

  on_progress?.({ mediaId: media_id, status: 'running', percent: 0 });

  try {
    await transcodeMediaToMp4(source.filePath, output_path, {
      durationSec: source.durationSec,
      signal: options.signal,
      onProgress: (percent) => {
        on_progress?.({
          mediaId: media_id,
          status: percent >= 100 ? 'completed' : 'running',
          percent,
          outputPath: percent >= 100 ? output_path : undefined
        });
      }
    });
  } catch (err) {
    const is_cancelled = Boolean(options.signal?.aborted);
    on_progress?.({
      mediaId: media_id,
      status: is_cancelled ? 'cancelled' : 'error',
      percent: 0,
      message: err instanceof Error ? err.message : String(err)
    });
    throw err;
  }

  const probed = await probeMediaFile(output_path);
  const next_record: MediaRecord = {
    id: options.keepOriginal ? `media-${crypto.randomUUID().slice(0, 8)}` : source.id,
    name: path.basename(output_path),
    filePath: path.resolve(output_path),
    kind: probed.kind,
    collections: [...source.collections],
    sizeBytes: probed.sizeBytes,
    durationSec: probed.durationSec,
    width: probed.width,
    height: probed.height,
    videoCodec: probed.videoCodec,
    audioCodec: probed.audioCodec,
    container: probed.container,
    codecStatus: probed.codecStatus,
    codecWarning: probed.codecWarning,
    ...(source.loop !== undefined ? { loop: source.loop } : {}),
    addedAt: new Date().toISOString()
  };

  if (options.keepOriginal) {
    library.items.splice(target_index + 1, 0, next_record);
  } else {
    library.items[target_index] = next_record;
  }

  await writeJsonAtomic(paths.mediaFile, library);
  return buildMediaSnapshot(library, media_folder);
}

/**
 * Create a new Media Playlist / collection tag in `media.json`.
 * Side effect: atomically persists `media.json`.
 */
export async function createMediaCollection(
  paths: DataPaths,
  name: string,
  media_folder_setting: string | null | undefined
): Promise<MediaLibrarySnapshot> {
  const trimmed = name.trim();
  if (!trimmed || trimmed === 'All Media' || trimmed === 'Outside') {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Media collection name is invalid or reserved.'));
  }

  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  if (!library.collections.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
    library.collections.push(trimmed);
    await writeJsonAtomic(paths.mediaFile, library);
  }
  return buildMediaSnapshot(library, media_folder);
}

/**
 * Assign collections to a referenced media item and ensure any new collection names are registered.
 * Side effect: atomically persists `media.json`.
 */
export async function setMediaItemCollections(
  paths: DataPaths,
  media_id: string,
  collections: string[],
  media_folder_setting: string | null | undefined
): Promise<MediaLibrarySnapshot> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  const target = library.items.find((item) => item.id === media_id);
  if (!target) {
    throw new AppFailure(createAppError('NOT_FOUND', `Media item not found: "${media_id}"`));
  }

  const cleaned = Array.from(
    new Set(
      collections
        .map((c) => c.trim())
        .filter((c) => c.length > 0 && c !== 'All Media' && c !== 'Outside')
    )
  );
  for (const col of cleaned) {
    if (!library.collections.includes(col)) {
      library.collections.push(col);
    }
  }
  target.collections = cleaned;
  await writeJsonAtomic(paths.mediaFile, library);
  return buildMediaSnapshot(library, media_folder);
}

/**
 * Persist a media item's playback loop preference (`true` / `false`) in `media.json`.
 * Side effect: atomically persists `media.json`.
 */
export async function setMediaItemLoop(
  paths: DataPaths,
  media_id: string,
  loop: boolean,
  media_folder_setting: string | null | undefined
): Promise<MediaLibrarySnapshot> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  const target = library.items.find((item) => item.id === media_id);
  if (!target) {
    throw new AppFailure(createAppError('NOT_FOUND', `Media item not found: "${media_id}"`));
  }
  target.loop = Boolean(loop);
  await writeJsonAtomic(paths.mediaFile, library);
  return buildMediaSnapshot(library, media_folder);
}

/**
 * Find the resolved file path for a media item ID (used for OS reveal without touching state in services).
 */
export async function getMediaItemFilePath(paths: DataPaths, media_id: string): Promise<string> {
  const library = await loadMediaFile(paths);
  const target = library.items.find((item) => item.id === media_id);
  if (!target) {
    throw new AppFailure(createAppError('NOT_FOUND', `Media item not found: "${media_id}"`));
  }
  return path.resolve(target.filePath);
}

/**
 * Remove a media reference from `media.json` without deleting the underlying file on disk.
 * Side effect: atomically persists `media.json`.
 */
export async function removeMediaItem(
  paths: DataPaths,
  media_id: string,
  media_folder_setting: string | null | undefined
): Promise<MediaLibrarySnapshot> {
  const media_folder = resolveEffectiveMediaFolder(paths, media_folder_setting);
  const library = await loadMediaFile(paths);
  const prev_count = library.items.length;
  library.items = library.items.filter((item) => item.id !== media_id);
  if (library.items.length === prev_count) {
    throw new AppFailure(createAppError('NOT_FOUND', `Media item not found: "${media_id}"`));
  }
  await writeJsonAtomic(paths.mediaFile, library);
  return buildMediaSnapshot(library, media_folder);
}
