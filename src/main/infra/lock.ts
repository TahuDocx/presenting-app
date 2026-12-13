/**
 * main/infra/lock -- Advisory library.lock state machine (acquire, heartbeat refresh, stale detection, override, owner-safe release).
 * Layer: main/infra  Rank: 2  (imports shared/types, infra/error, node:fs/promises, node:os, node:path)
 * Invariant: Another process's active lock opens the library read-only; release never removes a lock owned by a different process/host.
 */
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { LibraryLockInfo, LibraryLockStatus } from '../../shared/types';
import { AppFailure, createAppError } from './error';

export const DEFAULT_LOCK_STALE_MS = 60_000;
export const LOCK_HEARTBEAT_INTERVAL_MS = 20_000;

export interface AcquireLockOptions {
  pid?: number;
  host?: string;
  user?: string;
  now?: Date;
  staleMs?: number;
  forceOverride?: boolean;
  isPidAlive?: (pid: number) => boolean;
}

export interface InspectLockOptions {
  pid?: number;
  host?: string;
  now?: Date;
  staleMs?: number;
  isPidAlive?: (pid: number) => boolean;
}

function getDefaultUserName(): string {
  try {
    return os.userInfo().username || 'unknown';
  } catch {
    return process.env.USERNAME || process.env.USER || 'unknown';
  }
}

function defaultIsPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // EPERM means the process exists but belongs to another user.
    return code === 'EPERM';
  }
}

function parseLockInfo(raw_text: string): LibraryLockInfo | null {
  try {
    const parsed = JSON.parse(raw_text) as Partial<LibraryLockInfo>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.pid !== 'number' ||
      !Number.isInteger(parsed.pid) ||
      typeof parsed.host !== 'string' ||
      typeof parsed.startedAt !== 'string' ||
      typeof parsed.heartbeatAt !== 'string'
    ) {
      return null;
    }
    return {
      pid: parsed.pid,
      host: parsed.host,
      user: typeof parsed.user === 'string' ? parsed.user : 'unknown',
      startedAt: parsed.startedAt,
      heartbeatAt: parsed.heartbeatAt
    };
  } catch {
    return null;
  }
}

async function writeLockAtomic(lock_path: string, info: LibraryLockInfo): Promise<void> {
  const dir = path.dirname(lock_path);
  await fs.mkdir(dir, { recursive: true });
  const temp_path = `${lock_path}.${process.pid}.${Date.now()}.tmp`;
  const body = `${JSON.stringify(info, null, 2)}\n`;
  try {
    await fs.writeFile(temp_path, body, 'utf8');
    await fs.rename(temp_path, lock_path);
  } catch (err) {
    try {
      await fs.unlink(temp_path);
    } catch {
      // Ignore temp cleanup failure.
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to write library lock: ${lock_path}`, detail),
      err
    );
  }
}

/**
 * Determine whether an existing `library.lock` holder is stale (heartbeat expired or same-host PID no longer running).
 */
export function isLockStale(
  info: LibraryLockInfo,
  now_ms: number = Date.now(),
  stale_ms: number = DEFAULT_LOCK_STALE_MS,
  is_pid_alive: (pid: number) => boolean = defaultIsPidAlive,
  current_host: string = os.hostname()
): boolean {
  const heartbeat_ms = Date.parse(info.heartbeatAt);
  if (!Number.isFinite(heartbeat_ms) || now_ms - heartbeat_ms > stale_ms) {
    return true;
  }
  if (info.host === current_host && !is_pid_alive(info.pid)) {
    return true;
  }
  return false;
}

/**
 * Inspect an existing `library.lock` without modifying disk.
 */
export async function inspectLibraryLock(
  lock_path: string,
  options: InspectLockOptions = {}
): Promise<LibraryLockStatus> {
  const pid = options.pid ?? process.pid;
  const host = options.host ?? os.hostname();
  const now_ms = (options.now ?? new Date()).getTime();
  const stale_ms = options.staleMs ?? DEFAULT_LOCK_STALE_MS;
  const checkPid = options.isPidAlive ?? defaultIsPidAlive;

  try {
    const raw = await fs.readFile(lock_path, 'utf8');
    const holder = parseLockInfo(raw);
    if (!holder) {
      return { state: 'locked', readOnly: true, stale: true };
    }
    if (holder.pid === pid && holder.host === host) {
      return { state: 'acquired', readOnly: false, stale: false, holder };
    }
    return {
      state: 'locked',
      readOnly: true,
      stale: isLockStale(holder, now_ms, stale_ms, checkPid, host),
      holder
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return { state: 'acquired', readOnly: false, stale: false };
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to read library lock: ${lock_path}`, detail),
      err
    );
  }
}

/**
 * Attempt to acquire advisory ownership of `lock_path`; returns read-only status if another instance holds it
 * unless `forceOverride` is explicitly set.
 * Side effect: creates or atomically replaces `library.lock` on disk when acquired/overridden.
 */
export async function acquireLibraryLock(
  lock_path: string,
  options: AcquireLockOptions = {}
): Promise<LibraryLockStatus> {
  const pid = options.pid ?? process.pid;
  const host = options.host ?? os.hostname();
  const user = options.user ?? getDefaultUserName();
  const now = options.now ?? new Date();
  const now_iso = now.toISOString();
  const stale_ms = options.staleMs ?? DEFAULT_LOCK_STALE_MS;
  const checkPid = options.isPidAlive ?? defaultIsPidAlive;

  const next_info: LibraryLockInfo = {
    pid,
    host,
    user,
    startedAt: now_iso,
    heartbeatAt: now_iso
  };

  await fs.mkdir(path.dirname(lock_path), { recursive: true });

  // Fast path: exclusive create succeeds only when no lockfile exists.
  try {
    await fs.writeFile(lock_path, `${JSON.stringify(next_info, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx'
    });
    return {
      state: 'acquired',
      readOnly: false,
      stale: false,
      holder: next_info
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') {
      const detail = err instanceof Error ? err.message : String(err);
      throw new AppFailure(
        createAppError('IO_ERROR', `Failed to acquire library lock: ${lock_path}`, detail),
        err
      );
    }
  }

  let existing: LibraryLockInfo | null = null;
  try {
    const raw = await fs.readFile(lock_path, 'utf8');
    existing = parseLockInfo(raw);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      await writeLockAtomic(lock_path, next_info);
      return { state: 'acquired', readOnly: false, stale: false, holder: next_info };
    }
  }

  if (existing && existing.pid === pid && existing.host === host) {
    const refreshed: LibraryLockInfo = { ...existing, heartbeatAt: now_iso };
    await writeLockAtomic(lock_path, refreshed);
    return { state: 'acquired', readOnly: false, stale: false, holder: refreshed };
  }

  const was_stale = existing
    ? isLockStale(existing, now.getTime(), stale_ms, checkPid, host)
    : true;

  if (options.forceOverride) {
    await writeLockAtomic(lock_path, next_info);
    return {
      state: 'overridden',
      readOnly: false,
      stale: was_stale,
      holder: next_info
    };
  }

  return {
    state: 'locked',
    readOnly: true,
    stale: was_stale,
    ...(existing ? { holder: existing } : {})
  };
}

/**
 * Update `heartbeatAt` on `lock_path` only if this `(owner_pid, owner_host)` still owns the lock.
 */
export async function refreshLibraryLock(
  lock_path: string,
  owner_pid: number = process.pid,
  owner_host: string = os.hostname(),
  now: Date = new Date()
): Promise<boolean> {
  try {
    const raw = await fs.readFile(lock_path, 'utf8');
    const existing = parseLockInfo(raw);
    if (!existing || existing.pid !== owner_pid || existing.host !== owner_host) {
      return false;
    }
    await writeLockAtomic(lock_path, { ...existing, heartbeatAt: now.toISOString() });
    return true;
  } catch {
    return false;
  }
}

/**
 * Release `lock_path` only when owned by `(owner_pid, owner_host)` so we never remove another instance's lock.
 */
export async function releaseLibraryLock(
  lock_path: string,
  owner_pid: number = process.pid,
  owner_host: string = os.hostname()
): Promise<void> {
  try {
    const raw = await fs.readFile(lock_path, 'utf8');
    const existing = parseLockInfo(raw);
    if (!existing || existing.pid !== owner_pid || existing.host !== owner_host) {
      return;
    }
    await fs.unlink(lock_path);
  } catch {
    // Ignore missing/already-removed lockfiles on exit.
  }
}

/**
 * Synchronously release `lock_path` when owned by `(owner_pid, owner_host)` for Electron `will-quit` / Node `exit` hooks.
 */
export function releaseLibraryLockSync(
  lock_path: string,
  owner_pid: number = process.pid,
  owner_host: string = os.hostname()
): void {
  try {
    const raw = fsSync.readFileSync(lock_path, 'utf8');
    const existing = parseLockInfo(raw);
    if (!existing || existing.pid !== owner_pid || existing.host !== owner_host) {
      return;
    }
    fsSync.unlinkSync(lock_path);
  } catch {
    // Ignore missing/already-removed lockfiles on exit.
  }
}
