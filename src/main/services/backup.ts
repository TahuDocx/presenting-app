/**
 * main/services/backup -- Canonical text/JSON rotating close-backup & manual Backup/Restore service (M33).
 * Layer: main/services  Rank: 3  (imports shared/types, infra/{paths,zip,json,error}, node:fs, node:path; zero electron/state)
 * Invariant: Auto close-backups pack canonical text/JSON only (never media/, bibles/, library.sqlite, library.lock, or settings.machine.json); restore never overwrites settings.machine.json.
 */
import * as fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  BackupArchiveInfo,
  CreateBackupOptions,
  RestoreBackupResult
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { markSelfWrite } from '../infra/json';
import type { DataPaths } from '../infra/paths';
import { createZipBuffer, extractZipEntries, sanitizeZipEntryName, type ZipEntryInput } from '../infra/zip';

const CANONICAL_SUBDIRS = [
  'songs',
  'presentations',
  'playlists',
  'templates',
  'stagelayouts',
  'confidencelayouts'
] as const;

const CANONICAL_ROOT_FILES = [
  'settings.library.json',
  'sectiontypes.json',
  'shortcuts.json',
  'media.json'
] as const;

const RESTORE_BLOCKED_FILES = new Set([
  'settings.machine.json',
  'library.lock',
  'library.sqlite',
  'session.recovery.json'
]);

const AUTO_BACKUP_PREFIX = 'backup-';

function formatBackupTimestamp(date: Date): string {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}-${hh}${mi}${ss}`;
}

function collectDirectorySync(
  root_dir: string,
  archive_prefix: string,
  entries: ZipEntryInput[]
): void {
  if (!fsSync.existsSync(root_dir)) {
    return;
  }
  const dirents = fsSync.readdirSync(root_dir, { withFileTypes: true });
  for (const dirent of dirents) {
    if (dirent.name.includes('.tmp.')) {
      continue;
    }
    const abs_path = path.join(root_dir, dirent.name);
    const rel_name = `${archive_prefix}/${dirent.name}`;
    if (dirent.isDirectory()) {
      collectDirectorySync(abs_path, rel_name, entries);
    } else if (dirent.isFile()) {
      entries.push({
        name: sanitizeZipEntryName(rel_name),
        data: fsSync.readFileSync(abs_path)
      });
    }
  }
}

function collectLibraryEntriesSync(paths: DataPaths, include_media: boolean): ZipEntryInput[] {
  const entries: ZipEntryInput[] = [];

  for (const file_name of CANONICAL_ROOT_FILES) {
    const abs_path = path.join(paths.libraryDir, file_name);
    if (fsSync.existsSync(abs_path) && fsSync.statSync(abs_path).isFile()) {
      entries.push({
        name: file_name,
        data: fsSync.readFileSync(abs_path)
      });
    }
  }

  for (const subdir of CANONICAL_SUBDIRS) {
    collectDirectorySync(path.join(paths.libraryDir, subdir), subdir, entries);
  }

  if (include_media) {
    collectDirectorySync(paths.mediaDir, 'media', entries);
  }

  entries.sort((a, b) => a.name.localeCompare(b.name));
  return entries;
}

/**
 * Prune oldest automatic `backup-*.zip` files in `paths.backupsDir`, keeping the newest `keep_n`.
 */
export function pruneOldBackupsSync(paths: DataPaths, keep_n: number): void {
  const safe_keep = Math.max(1, Math.min(100, Math.round(keep_n)));
  if (!fsSync.existsSync(paths.backupsDir)) {
    return;
  }
  const auto_files = fsSync
    .readdirSync(paths.backupsDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.startsWith(AUTO_BACKUP_PREFIX) &&
        entry.name.toLowerCase().endsWith('.zip')
    )
    .map((entry) => {
      const full_path = path.join(paths.backupsDir, entry.name);
      const stat = fsSync.statSync(full_path);
      return { name: entry.name, fullPath: full_path, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.name.localeCompare(a.name) || b.mtimeMs - a.mtimeMs);

  for (const stale of auto_files.slice(safe_keep)) {
    try {
      fsSync.unlinkSync(stale.fullPath);
    } catch {
      // Best-effort cleanup of stale auto-backups.
    }
  }
}

function writeZipFileAtomicSync(dest_path: string, zip_buf: Buffer): void {
  const dir = path.dirname(dest_path);
  fsSync.mkdirSync(dir, { recursive: true });
  const temp_path = `${dest_path}.tmp.${process.pid}.${Date.now()}`;
  try {
    fsSync.writeFileSync(temp_path, zip_buf);
    fsSync.renameSync(temp_path, dest_path);
  } catch (err) {
    try {
      fsSync.unlinkSync(temp_path);
    } catch {
      // Ignore cleanup errors.
    }
    throw err;
  }
}

/**
 * Synchronously create a rotating canonical text/JSON close-backup inside `paths.backupsDir` (safe for Electron `will-quit`).
 */
export function createAutoCloseBackupSync(
  paths: DataPaths,
  keep_n: number,
  now: Date = new Date()
): BackupArchiveInfo {
  const entries = collectLibraryEntriesSync(paths, false);
  const zip_buf = createZipBuffer(entries, now);
  const file_name = `${AUTO_BACKUP_PREFIX}${formatBackupTimestamp(now)}.zip`;
  const dest_path = path.join(paths.backupsDir, file_name);

  writeZipFileAtomicSync(dest_path, zip_buf);
  pruneOldBackupsSync(paths, keep_n);

  return {
    fileName: file_name,
    filePath: dest_path,
    sizeBytes: zip_buf.length,
    createdAt: now.toISOString(),
    includeMedia: false,
    entryCount: entries.length
  };
}

/**
 * Create a manual library backup `.zip` (optional `includeMedia` and custom `destinationPath`).
 */
export async function createLibraryBackup(
  paths: DataPaths,
  options: CreateBackupOptions = {},
  keep_n = 10,
  now: Date = new Date()
): Promise<BackupArchiveInfo> {
  const include_media = Boolean(options.includeMedia);
  const entries = collectLibraryEntriesSync(paths, include_media);
  const zip_buf = createZipBuffer(entries, now);

  const default_name = include_media
    ? `manual-backup-with-media-${formatBackupTimestamp(now)}.zip`
    : `${AUTO_BACKUP_PREFIX}${formatBackupTimestamp(now)}.zip`;
  const dest_path = options.destinationPath?.trim()
    ? path.resolve(options.destinationPath.trim())
    : path.join(paths.backupsDir, default_name);

  writeZipFileAtomicSync(dest_path, zip_buf);

  if (!options.destinationPath && !include_media) {
    pruneOldBackupsSync(paths, keep_n);
  }

  return {
    fileName: path.basename(dest_path),
    filePath: dest_path,
    sizeBytes: zip_buf.length,
    createdAt: now.toISOString(),
    includeMedia: include_media,
    entryCount: entries.length
  };
}

/**
 * List backup `.zip` archives stored inside `paths.backupsDir`, newest first.
 */
export async function listLibraryBackups(paths: DataPaths): Promise<BackupArchiveInfo[]> {
  try {
    await fs.mkdir(paths.backupsDir, { recursive: true });
    const dirents = await fs.readdir(paths.backupsDir, { withFileTypes: true });
    const archives: BackupArchiveInfo[] = [];

    for (const dirent of dirents) {
      if (!dirent.isFile() || !dirent.name.toLowerCase().endsWith('.zip')) {
        continue;
      }
      const file_path = path.join(paths.backupsDir, dirent.name);
      try {
        const stat = await fs.stat(file_path);
        const buf = await fs.readFile(file_path);
        const entries = extractZipEntries(buf);
        const include_media = entries.some((entry) => entry.name.startsWith('media/'));
        archives.push({
          fileName: dirent.name,
          filePath: file_path,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
          includeMedia: include_media,
          entryCount: entries.length
        });
      } catch {
        // Skip unreadable or partially written archives cleanly.
      }
    }

    archives.sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.fileName.localeCompare(a.fileName)
    );
    return archives;
  } catch (err) {
    throw new AppFailure(
      createAppError(
        'IO_ERROR',
        'Failed to list library backups.',
        err instanceof Error ? err.message : String(err)
      )
    );
  }
}

function isAllowedRestoreEntry(entry_name: string): boolean {
  const lower = entry_name.toLowerCase();
  if (RESTORE_BLOCKED_FILES.has(lower)) {
    return false;
  }
  if (lower.startsWith('bibles/')) {
    return false;
  }
  if ((CANONICAL_ROOT_FILES as readonly string[]).includes(lower)) {
    return true;
  }
  const top_dir = lower.split('/')[0];
  return (CANONICAL_SUBDIRS as readonly string[]).includes(top_dir) || top_dir === 'media';
}

/**
 * Validate and extract a backup `.zip` into `paths.libraryDir` without ever touching `settings.machine.json` or `library.lock`.
 */
export async function restoreLibraryBackup(
  paths: DataPaths,
  zip_path: string
): Promise<RestoreBackupResult> {
  const resolved_zip = path.resolve(zip_path);
  let zip_buf: Buffer;
  try {
    zip_buf = await fs.readFile(resolved_zip);
  } catch (err) {
    throw new AppFailure(
      createAppError(
        'NOT_FOUND',
        `Backup file not found: "${resolved_zip}"`,
        err instanceof Error ? err.message : String(err)
      )
    );
  }

  const entries = extractZipEntries(zip_buf);
  const allowed_entries = entries.filter((entry) => isAllowedRestoreEntry(entry.name));
  if (allowed_entries.length === 0) {
    throw new AppFailure(
      createAppError(
        'CORRUPT_DATA',
        'Selected ZIP archive does not contain any recognizable presenting-app library files.'
      )
    );
  }

  const resolved_root = path.resolve(paths.libraryDir);
  let restored_count = 0;
  let restored_media = false;

  for (const entry of allowed_entries) {
    const safe_rel = sanitizeZipEntryName(entry.name);
    const target_path = path.resolve(resolved_root, safe_rel);
    // Double-check containment after OS path resolution.
    const rel_check = path.relative(resolved_root, target_path);
    if (rel_check.startsWith('..') || path.isAbsolute(rel_check)) {
      throw new AppFailure(
        createAppError('INVALID_INPUT', `Blocked backup restore path outside library: "${entry.name}"`)
      );
    }

    await fs.mkdir(path.dirname(target_path), { recursive: true });
    markSelfWrite(target_path, 4000);
    const temp_path = `${target_path}.tmp.${process.pid}.${Date.now()}.${restored_count}`;
    try {
      await fs.writeFile(temp_path, entry.data);
      await fs.rename(temp_path, target_path);
    } catch (err) {
      await fs.unlink(temp_path).catch(() => {});
      throw err;
    }

    restored_count += 1;
    if (safe_rel.startsWith('media/')) {
      restored_media = true;
    }
  }

  return {
    restoredFiles: restored_count,
    sourcePath: resolved_zip,
    includeMedia: restored_media
  };
}
