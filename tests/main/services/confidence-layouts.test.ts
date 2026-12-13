/**
 * tests/main/services/confidence-layouts -- Main service tests for confidencelayouts/*.json seeding, migration, and fallback.
 * Layer: tests/main  Rank: test  (verifies main/services/confidence-layouts Rank 4)
 * Invariant: Missing confidencelayouts/default.json seeds atomically when writable; corrupt JSON falls back safely without crashing.
 */
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import type { DataPaths } from '../../../src/main/infra/paths';
import {
  getDefaultConfidenceLayout,
  saveConfidenceLayout
} from '../../../src/main/services/confidence-layouts';
import { DEFAULT_CONFIDENCE_LAYOUT } from '../../../src/shared/types';

describe('main/services/confidence-layouts', () => {
  let tmp_dir = '';
  let data_paths: DataPaths;

  beforeEach(async () => {
    tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-app-m8-1-'));
    data_paths = resolveDataPaths(tmp_dir, null);
  });

  afterEach(async () => {
    if (tmp_dir) {
      await fs.rm(tmp_dir, { recursive: true, force: true });
      tmp_dir = '';
    }
  });

  it('seeds_default_json_on_first_load_and_skips_write_when_readOnly', async () => {
    const ro_layout = await getDefaultConfidenceLayout(data_paths, { readOnly: true });
    expect(ro_layout).toEqual(DEFAULT_CONFIDENCE_LAYOUT);

    const default_path = path.join(data_paths.confidenceLayoutsDir, 'default.json');
    await expect(fs.access(default_path)).rejects.toThrow();

    const seeded = await getDefaultConfidenceLayout(data_paths);
    expect(seeded).toEqual(DEFAULT_CONFIDENCE_LAYOUT);
    const on_disk = JSON.parse(await fs.readFile(default_path, 'utf8')) as { id: string; schemaVersion: number };
    expect(on_disk.id).toBe('default');
    expect(on_disk.schemaVersion).toBe(1);
  });

  it('migrates_v0_layout_and_falls_back_cleanly_on_corrupt_json', async () => {
    await fs.mkdir(data_paths.confidenceLayoutsDir, { recursive: true });
    const default_path = path.join(data_paths.confidenceLayoutsDir, 'default.json');

    await fs.writeFile(
      default_path,
      JSON.stringify({ schemaVersion: 0, id: 'default', name: 'Stage Musicians', currentFontSize: 108 }),
      'utf8'
    );
    const migrated = await getDefaultConfidenceLayout(data_paths);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.name).toBe('Stage Musicians');
    expect(migrated.currentFontSize).toBe(108);
    expect(migrated.showNext).toBe(true);

    await fs.writeFile(default_path, '{not-valid-json', 'utf8');
    const fallback = await getDefaultConfidenceLayout(data_paths);
    expect(fallback).toEqual(DEFAULT_CONFIDENCE_LAYOUT);
  });

  it('saves_valid_layout_and_rejects_traversal_ids', async () => {
    const saved = await saveConfidenceLayout(data_paths, {
      ...DEFAULT_CONFIDENCE_LAYOUT,
      id: 'default',
      name: 'Band Monitor',
      currentFontSize: 112
    });
    expect(saved.name).toBe('Band Monitor');

    const reloaded = await getDefaultConfidenceLayout(data_paths);
    expect(reloaded.name).toBe('Band Monitor');
    expect(reloaded.currentFontSize).toBe(112);

    await expect(
      saveConfidenceLayout(data_paths, { ...DEFAULT_CONFIDENCE_LAYOUT, id: '../evil' })
    ).rejects.toThrow();
  });
});
