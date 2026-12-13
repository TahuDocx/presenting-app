/**
 * tests/main/infra/lock -- Unit tests for advisory library.lock acquire, stale detection, override, heartbeat, and owner-safe release.
 * Layer: tests/main  Rank: test  (verifies main/infra/lock Rank 2)
 * Invariant: Another process's active lock opens read-only; stale locks are flagged; release never deletes another owner's lock.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  acquireLibraryLock,
  inspectLibraryLock,
  isLockStale,
  refreshLibraryLock,
  releaseLibraryLock,
  releaseLibraryLockSync
} from '../../../src/main/infra/lock';
import type { LibraryLockInfo } from '../../../src/shared/types';

describe('main/infra/lock', () => {
  let temp_dir: string;
  let lock_path: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-lock-'));
    lock_path = path.join(temp_dir, 'library.lock');
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('acquires_fresh_lock_refreshes_heartbeat_and_releases_only_for_owner', async () => {
    const start_time = new Date('2026-12-13T10:00:00.000Z');
    const acquired = await acquireLibraryLock(lock_path, {
      pid: 1001,
      host: 'booth-pc',
      user: 'operator',
      now: start_time
    });

    expect(acquired.state).toBe('acquired');
    expect(acquired.readOnly).toBe(false);
    expect(acquired.stale).toBe(false);
    expect(acquired.holder).toMatchObject({
      pid: 1001,
      host: 'booth-pc',
      user: 'operator',
      startedAt: start_time.toISOString(),
      heartbeatAt: start_time.toISOString()
    });

    const later = new Date('2026-12-13T10:00:20.000Z');
    const refreshed = await refreshLibraryLock(lock_path, 1001, 'booth-pc', later);
    expect(refreshed).toBe(true);

    const disk = JSON.parse(await fs.readFile(lock_path, 'utf8')) as LibraryLockInfo;
    expect(disk.heartbeatAt).toBe(later.toISOString());

    // Non-owner cannot release another instance's lock.
    await releaseLibraryLock(lock_path, 9999, 'other-pc');
    await expect(fs.stat(lock_path)).resolves.toBeDefined();

    // Owner release removes the lockfile cleanly.
    await releaseLibraryLock(lock_path, 1001, 'booth-pc');
    await expect(fs.stat(lock_path)).rejects.toThrow();

    // Synchronous exit release also respects ownership and removes immediately.
    await acquireLibraryLock(lock_path, { pid: 1001, host: 'booth-pc', user: 'operator' });
    releaseLibraryLockSync(lock_path, 9999, 'other-pc');
    await expect(fs.stat(lock_path)).resolves.toBeDefined();
    releaseLibraryLockSync(lock_path, 1001, 'booth-pc');
    await expect(fs.stat(lock_path)).rejects.toThrow();
  });

  it('returns_locked_readOnly_when_active_holder_exists_and_flags_stale_on_timeout_or_dead_pid', async () => {
    const t0 = new Date('2026-12-13T10:00:00.000Z');
    await acquireLibraryLock(lock_path, {
      pid: 2002,
      host: 'other-pc',
      user: 'alice',
      now: t0
    });

    // Fresh remote lock -> active read-only (not stale).
    const active = await acquireLibraryLock(lock_path, {
      pid: 3003,
      host: 'booth-pc',
      user: 'bob',
      now: new Date('2026-12-13T10:00:15.000Z'),
      staleMs: 60_000
    });
    expect(active).toMatchObject({
      state: 'locked',
      readOnly: true,
      stale: false
    });
    expect(active.holder?.host).toBe('other-pc');

    // Heartbeat older than staleMs -> flagged stale while still read-only until overridden.
    const expired = await acquireLibraryLock(lock_path, {
      pid: 3003,
      host: 'booth-pc',
      user: 'bob',
      now: new Date('2026-12-13T10:02:00.000Z'),
      staleMs: 60_000
    });
    expect(expired).toMatchObject({
      state: 'locked',
      readOnly: true,
      stale: true
    });

    // Same host + dead PID -> stale even within heartbeat window.
    const same_host_info: LibraryLockInfo = {
      pid: 4444,
      host: 'booth-pc',
      user: 'bob',
      startedAt: t0.toISOString(),
      heartbeatAt: t0.toISOString()
    };
    expect(
      isLockStale(same_host_info, t0.getTime() + 5_000, 60_000, () => false, 'booth-pc')
    ).toBe(true);
    expect(
      isLockStale(same_host_info, t0.getTime() + 5_000, 60_000, () => true, 'booth-pc')
    ).toBe(false);
  });

  it('overrides_locked_or_corrupt_lockfile_when_forceOverride_is_true', async () => {
    await fs.writeFile(lock_path, '{broken-lock', 'utf8');

    const inspected = await inspectLibraryLock(lock_path, {
      pid: 5005,
      host: 'booth-pc',
      now: new Date('2026-12-13T10:00:00.000Z')
    });
    expect(inspected.state).toBe('locked');
    expect(inspected.readOnly).toBe(true);
    expect(inspected.stale).toBe(true);

    const overridden = await acquireLibraryLock(lock_path, {
      pid: 5005,
      host: 'booth-pc',
      user: 'operator',
      now: new Date('2026-12-13T10:00:05.000Z'),
      forceOverride: true
    });
    expect(overridden.state).toBe('overridden');
    expect(overridden.readOnly).toBe(false);
    expect(overridden.holder?.pid).toBe(5005);

    const disk = JSON.parse(await fs.readFile(lock_path, 'utf8')) as LibraryLockInfo;
    expect(disk.pid).toBe(5005);
  });
});
