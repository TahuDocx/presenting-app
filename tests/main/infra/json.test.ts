/**
 * tests/main/infra/json -- Unit tests for atomic JSON I/O, self-write TTL map, and schema migrations.
 * Layer: tests/main  Rank: test  (verifies main/infra/json & shared/migrate)
 * Invariant: Writes atomically via temp rename and never returns unmigrated or corrupt payloads.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppFailure } from '../../../src/main/infra/error';
import {
  clearSelfWrites,
  isSelfWrite,
  markSelfWrite,
  readJsonFile,
  writeJsonAtomic
} from '../../../src/main/infra/json';
import { runMigrations } from '../../../src/shared/migrate';
import type { MigrationStep } from '../../../src/shared/migrate';
import type { SchemaVersioned } from '../../../src/shared/types';

interface TestDoc extends SchemaVersioned {
  title: string;
  count: number;
}

describe('shared/migrate', () => {
  it('returns_unmigrated_when_version_matches_current', () => {
    const raw = { schemaVersion: 2, title: 'Grace', count: 3 };
    const result = runMigrations<TestDoc>(raw, 2, {});
    expect(result).toEqual({ ok: true, data: raw, migrated: false });
  });

  it('upgrades_step_by_step_from_older_schema_version', () => {
    const migrators: Record<number, MigrationStep> = {
      1: (data) => ({ ...data, schemaVersion: 2, count: 1 }),
      2: (data) => ({
        ...data,
        schemaVersion: 3,
        title: String(data.name ?? 'Untitled')
      })
    };

    const result = runMigrations<TestDoc>({ schemaVersion: 1, name: 'Amazing' }, 3, migrators);
    expect(result).toEqual({
      ok: true,
      data: { schemaVersion: 3, name: 'Amazing', count: 1, title: 'Amazing' },
      migrated: true
    });
  });

  it('returns_schema_too_new_when_version_exceeds_current', () => {
    const result = runMigrations<TestDoc>({ schemaVersion: 99, title: 'Future' }, 2, {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('SCHEMA_TOO_NEW');
    }
  });

  it('returns_corrupt_data_for_non_object_or_missing_schema_version', () => {
    expect(runMigrations(null, 1, {})).toMatchObject({ ok: false, code: 'CORRUPT_DATA' });
    expect(runMigrations([], 1, {})).toMatchObject({ ok: false, code: 'CORRUPT_DATA' });
    expect(runMigrations('hello', 1, {})).toMatchObject({ ok: false, code: 'CORRUPT_DATA' });
    expect(runMigrations({ title: 'No version' }, 1, {})).toMatchObject({
      ok: false,
      code: 'CORRUPT_DATA'
    });
    expect(runMigrations({ schemaVersion: '1' }, 1, {})).toMatchObject({
      ok: false,
      code: 'CORRUPT_DATA'
    });
  });
});

describe('main/infra/json', () => {
  let temp_dir: string;

  beforeEach(async () => {
    clearSelfWrites();
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-json-'));
  });

  afterEach(async () => {
    vi.useRealTimers();
    clearSelfWrites();
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('writes_atomically_without_leaving_temp_files_and_marks_self_write', async () => {
    const target_path = path.join(temp_dir, 'nested', 'doc.json');
    const payload: TestDoc = { schemaVersion: 1, title: 'Song', count: 5 };

    await writeJsonAtomic(target_path, payload, 2000);

    expect(isSelfWrite(target_path)).toBe(true);

    const entries = await fs.readdir(path.dirname(target_path));
    expect(entries).toEqual(['doc.json']);

    const read_res = await readJsonFile<TestDoc>(target_path, 1, {});
    expect(read_res).toEqual({ data: payload, migrated: false });
  });

  it('expires_self_write_entries_after_ttl', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);

    const file_path = path.join(temp_dir, 'song.json');
    markSelfWrite(file_path, 2000);
    expect(isSelfWrite(file_path)).toBe(true);

    vi.advanceTimersByTime(1999);
    expect(isSelfWrite(file_path)).toBe(true);

    vi.advanceTimersByTime(1);
    expect(isSelfWrite(file_path)).toBe(false);

    markSelfWrite(file_path, 5000);
    clearSelfWrites();
    expect(isSelfWrite(file_path)).toBe(false);
  });

  it('migrates_older_json_files_on_read', async () => {
    const file_path = path.join(temp_dir, 'legacy.json');
    await fs.writeFile(file_path, JSON.stringify({ schemaVersion: 1, title: 'Old' }), 'utf8');

    const migrators: Record<number, MigrationStep> = {
      1: (data) => ({ ...data, schemaVersion: 2, count: 10 })
    };

    const res = await readJsonFile<TestDoc>(file_path, 2, migrators);
    expect(res).toEqual({
      data: { schemaVersion: 2, title: 'Old', count: 10 },
      migrated: true
    });
  });

  it('throws_app_failure_for_missing_corrupt_and_future_schema_files', async () => {
    const missing_path = path.join(temp_dir, 'missing.json');
    await expect(readJsonFile<TestDoc>(missing_path, 1, {})).rejects.toMatchObject({
      appError: { code: 'NOT_FOUND' }
    });

    const corrupt_path = path.join(temp_dir, 'corrupt.json');
    await fs.writeFile(corrupt_path, '{ not valid json', 'utf8');
    await expect(readJsonFile<TestDoc>(corrupt_path, 1, {})).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'CORRUPT_DATA'
    );

    const future_path = path.join(temp_dir, 'future.json');
    await fs.writeFile(
      future_path,
      JSON.stringify({ schemaVersion: 5, title: 'New', count: 1 }),
      'utf8'
    );
    await expect(readJsonFile<TestDoc>(future_path, 1, {})).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'SCHEMA_TOO_NEW'
    );
  });

  it('serializes_concurrent_atomic_writes_to_same_path_without_temp_collision', async () => {
    const file_path = path.join(temp_dir, 'concurrent.json');
    const payloads: TestDoc[] = [1, 2, 3, 4, 5].map((n) => ({
      schemaVersion: 1,
      title: `Write ${n}`,
      count: n
    }));

    const now_spy = vi.spyOn(Date, 'now').mockReturnValue(1796502928139);
    try {
      await Promise.all(payloads.map((payload) => writeJsonAtomic(file_path, payload)));
    } finally {
      now_spy.mockRestore();
    }

    const loaded = await readJsonFile<TestDoc>(file_path, 1, {});
    expect(loaded.data).toEqual(payloads[payloads.length - 1]);
  });
});
