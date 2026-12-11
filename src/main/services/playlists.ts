/**
 * main/services/playlists -- File-backed service playlist CRUD (`playlists/<id>.json`) with atomic writes and corrupt resilience.
 * Layer: main/services  Rank: 3  (imports shared/types, infra/{paths,json,error}, node:fs, node:path, node:crypto; zero electron/state)
 * Invariant: Playlist files are validated with schemaVersion and safe IDs; corrupt JSON files never block sibling playlists.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { MigrationStep } from '../../shared/migrate';
import type {
  PlaylistListResult,
  ServiceItem,
  ServicePlaylist,
  ServicePlaylistSummary
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';

const CURRENT_PLAYLIST_SCHEMA_VERSION = 1;
const SAFE_PLAYLIST_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/i;

const PLAYLIST_MIGRATORS: Record<number, MigrationStep> = {
  0: (raw) => ({
    schemaVersion: 1,
    id: typeof raw.id === 'string' ? raw.id : 'playlist',
    name: typeof raw.name === 'string' ? raw.name : 'Service Plan',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    items: Array.isArray(raw.items) ? raw.items : []
  })
};

function sanitizePlaylistSlug(raw_name: string): string {
  const base = raw_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const short_id = crypto.randomUUID().slice(0, 6);
  return base ? `${base}-${short_id}` : `service-${short_id}`;
}

function getPlaylistFilePath(paths: DataPaths, playlist_id: string): string {
  if (!SAFE_PLAYLIST_ID_PATTERN.test(playlist_id)) {
    throw new AppFailure(createAppError('INVALID_INPUT', `Invalid playlist id: "${playlist_id}"`));
  }
  return path.join(paths.playlistsDir, `${playlist_id}.json`);
}

function cloneServiceItem(item: ServiceItem): ServiceItem {
  return {
    ...item,
    bibleRef: item.bibleRef
      ? {
          ...item.bibleRef,
          verses: item.bibleRef.verses.map((v) => ({ ...v }))
        }
      : undefined
  };
}

function normalizePlaylist(raw: ServicePlaylist, fallback_id: string): ServicePlaylist {
  return {
    schemaVersion: CURRENT_PLAYLIST_SCHEMA_VERSION,
    id: typeof raw.id === 'string' && SAFE_PLAYLIST_ID_PATTERN.test(raw.id) ? raw.id : fallback_id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Untitled Service',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    items: Array.isArray(raw.items) ? raw.items.map(cloneServiceItem) : []
  };
}

/**
 * List all saved service playlists under `<library>/playlists/*.json`, flagging corrupt entries cleanly.
 * Side effect: ensures `playlistsDir` exists and reads directory entries.
 */
export async function listPlaylists(paths: DataPaths): Promise<PlaylistListResult> {
  await fs.mkdir(paths.playlistsDir, { recursive: true });
  const entries = await fs.readdir(paths.playlistsDir, { withFileTypes: true });
  const summaries: ServicePlaylistSummary[] = [];
  let corrupt_count = 0;

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.json')) {
      continue;
    }
    const id = entry.name.replace(/\.json$/i, '');
    const file_path = path.join(paths.playlistsDir, entry.name);
    try {
      const { data } = await readJsonFile<ServicePlaylist>(
        file_path,
        CURRENT_PLAYLIST_SCHEMA_VERSION,
        PLAYLIST_MIGRATORS
      );
      const normalized = normalizePlaylist(data, id);
      summaries.push({
        id: normalized.id,
        name: normalized.name,
        itemCount: normalized.items.length,
        updatedAt: normalized.updatedAt
      });
    } catch (err) {
      corrupt_count += 1;
      summaries.push({
        id,
        name: id,
        itemCount: 0,
        updatedAt: '',
        corrupt: true,
        errorMessage: err instanceof Error ? err.message : String(err)
      });
    }
  }

  summaries.sort((a, b) => {
    if (Boolean(a.corrupt) !== Boolean(b.corrupt)) {
      return a.corrupt ? 1 : -1;
    }
    return b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name);
  });

  return {
    playlists: summaries,
    corruptCount: corrupt_count
  };
}

/**
 * Read a single service playlist JSON file by ID.
 * Side effect: persists schema migration if loaded from an older schema version.
 */
export async function readPlaylist(paths: DataPaths, playlist_id: string): Promise<ServicePlaylist> {
  const file_path = getPlaylistFilePath(paths, playlist_id);
  const { data, migrated } = await readJsonFile<ServicePlaylist>(
    file_path,
    CURRENT_PLAYLIST_SCHEMA_VERSION,
    PLAYLIST_MIGRATORS
  );
  const normalized = normalizePlaylist(data, playlist_id);
  if (migrated) {
    await writeJsonAtomic(file_path, normalized);
  }
  return normalized;
}

/**
 * Create a new service playlist file on disk with optional initial items.
 * Side effect: atomically writes `<playlistsDir>/<id>.json`.
 */
export async function createPlaylist(
  paths: DataPaths,
  name: string,
  items: ServiceItem[] = []
): Promise<ServicePlaylist> {
  const trimmed_name = name.trim() || 'Sunday Service';
  await fs.mkdir(paths.playlistsDir, { recursive: true });
  const id = sanitizePlaylistSlug(trimmed_name);
  const now = new Date().toISOString();
  const playlist: ServicePlaylist = {
    schemaVersion: CURRENT_PLAYLIST_SCHEMA_VERSION,
    id,
    name: trimmed_name,
    createdAt: now,
    updatedAt: now,
    items: items.map(cloneServiceItem)
  };
  await writeJsonAtomic(getPlaylistFilePath(paths, id), playlist);
  return playlist;
}

/**
 * Atomically persist an updated service playlist (`name`, `items`, ordering, notes).
 * Side effect: writes `<playlistsDir>/<id>.json` and bumps `updatedAt`.
 */
export async function savePlaylist(
  paths: DataPaths,
  playlist: ServicePlaylist
): Promise<ServicePlaylist> {
  const file_path = getPlaylistFilePath(paths, playlist.id);
  const updated: ServicePlaylist = {
    schemaVersion: CURRENT_PLAYLIST_SCHEMA_VERSION,
    id: playlist.id,
    name: playlist.name.trim() || 'Untitled Service',
    createdAt: playlist.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: playlist.items.map(cloneServiceItem)
  };
  await writeJsonAtomic(file_path, updated);
  return updated;
}

/**
 * Delete a saved service playlist JSON file by ID.
 * Side effect: removes `<playlistsDir>/<id>.json`.
 */
export async function deletePlaylist(paths: DataPaths, playlist_id: string): Promise<void> {
  const file_path = getPlaylistFilePath(paths, playlist_id);
  try {
    await fs.unlink(file_path);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      throw new AppFailure(createAppError('NOT_FOUND', `Playlist not found: "${playlist_id}"`));
    }
    throw new AppFailure(
      createAppError(
        'IO_ERROR',
        `Failed to delete playlist "${playlist_id}".`,
        err instanceof Error ? err.message : String(err)
      )
    );
  }
}
