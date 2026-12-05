/**
 * main/infra/json -- Atomic JSON file persistence, schema-migrating reads, and watcher self-write tracking.
 * Layer: main/infra  Rank: 2  (imports error, shared/migrate, shared/types, node:fs/promises, node:path)
 * Invariant: Writes always stage to <file>.tmp.<pid>.<ts> and rename atomically; self-writes expire via TTL.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { runMigrations } from '../../shared/migrate';
import type { MigrationStep } from '../../shared/migrate';
import type { SchemaVersioned } from '../../shared/types';
import { AppFailure, createAppError } from './error';

const DEFAULT_SELF_WRITE_TTL_MS = 2000;
const self_write_expirations = new Map<string, number>();

/**
 * Record `file_path` as recently written by this process so external file watchers can ignore the echo.
 */
export function markSelfWrite(file_path: string, ttl_ms: number = DEFAULT_SELF_WRITE_TTL_MS): void {
  const normalized = path.resolve(file_path);
  self_write_expirations.set(normalized, Date.now() + ttl_ms);
}

/**
 * Check whether `file_path` has an active self-write suppression entry.
 */
export function isSelfWrite(file_path: string): boolean {
  const normalized = path.resolve(file_path);
  const expires_at = self_write_expirations.get(normalized);
  if (expires_at === undefined) {
    return false;
  }
  if (Date.now() >= expires_at) {
    self_write_expirations.delete(normalized);
    return false;
  }
  return true;
}

/**
 * Clear all tracked self-write entries (primarily for test isolation).
 */
export function clearSelfWrites(): void {
  self_write_expirations.clear();
}

/**
 * Serialize `value` to formatted JSON and write it atomically via a temporary file rename.
 * Side effect: creates parent directories, writes/renames on disk, and records a self-write TTL entry.
 */
export async function writeJsonAtomic(
  file_path: string,
  value: unknown,
  self_write_ttl_ms: number = DEFAULT_SELF_WRITE_TTL_MS
): Promise<void> {
  const parent_dir = path.dirname(file_path);
  const temp_path = `${file_path}.tmp.${process.pid}.${Date.now()}`;
  const serialized = `${JSON.stringify(value, null, 2)}\n`;

  try {
    await fs.mkdir(parent_dir, { recursive: true });
    await fs.writeFile(temp_path, serialized, 'utf8');
    // Record self-write right before rename so an immediate fs-watcher event is suppressed.
    markSelfWrite(file_path, self_write_ttl_ms);
    await fs.rename(temp_path, file_path);
  } catch (err) {
    self_write_expirations.delete(path.resolve(file_path));
    await fs.rm(temp_path, { force: true }).catch(() => undefined);
    if (err instanceof AppFailure) {
      throw err;
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to write JSON file: ${file_path}`, detail),
      err
    );
  }
}

/**
 * Read a JSON file, parse it, and migrate its payload up to `current_version`.
 * Side effect: reads from disk; throws `AppFailure` (`NOT_FOUND`, `IO_ERROR`, `CORRUPT_DATA`, or `SCHEMA_TOO_NEW`).
 */
export async function readJsonFile<T extends SchemaVersioned>(
  file_path: string,
  current_version: number,
  migrators: Record<number, MigrationStep>
): Promise<{ data: T; migrated: boolean }> {
  let raw_text: string;
  try {
    raw_text = await fs.readFile(file_path, 'utf8');
  } catch (err) {
    const node_err = err as NodeJS.ErrnoException;
    if (node_err.code === 'ENOENT') {
      throw new AppFailure(
        createAppError('NOT_FOUND', `JSON file not found: ${file_path}`, node_err.message),
        err
      );
    }
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to read JSON file: ${file_path}`, node_err.message),
      err
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw_text);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('CORRUPT_DATA', `Invalid JSON in file: ${file_path}`, detail),
      err
    );
  }

  const migrated_result = runMigrations<T>(parsed, current_version, migrators);
  if (!migrated_result.ok) {
    throw new AppFailure(createAppError(migrated_result.code, migrated_result.message, file_path));
  }

  return { data: migrated_result.data, migrated: migrated_result.migrated };
}
