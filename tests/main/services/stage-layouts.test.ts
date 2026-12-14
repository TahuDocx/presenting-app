/**
 * tests/main/services/stage-layouts -- TDD tests for M10 stagelayouts/*.json seeding, migration, corrupt skip, and CRUD.
 * Layer: tests/main/services  Rank: test  (runs under ELECTRON_RUN_AS_NODE via scripts/test-main.mjs)
 * Invariant: Seeds default-stage.json on first run (unless readOnly), rejects path traversal and deleting last layout.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import type { DataPaths } from '../../../src/main/infra/paths';
import {
  deleteStageLayout,
  duplicateStageLayout,
  listStageLayouts,
  saveStageLayout
} from '../../../src/main/services/stage-layouts';
import { DEFAULT_STAGE_LAYOUT } from '../../../src/shared/types';
import type { StageLayout } from '../../../src/shared/types';

describe('main/services/stage-layouts (M10)', () => {
  let tmp_dir = '';
  let paths: DataPaths;

  beforeEach(async () => {
    tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-app-stage-layouts-'));
    paths = resolveDataPaths(tmp_dir, null);
  });

  afterEach(async () => {
    if (tmp_dir) {
      await fs.rm(tmp_dir, { recursive: true, force: true });
      tmp_dir = '';
    }
  });

  it('seeds_default_stage_layout_on_first_run_and_respects_readOnly_mode', async () => {
    const read_only_res = await listStageLayouts(paths, true);
    expect(read_only_res.layouts).toHaveLength(1);
    expect(read_only_res.layouts[0].id).toBe(DEFAULT_STAGE_LAYOUT.id);
    await expect(fs.access(path.join(paths.stageLayoutsDir, 'default-stage.json'))).rejects.toThrow();

    const seeded = await listStageLayouts(paths, false);
    expect(seeded.layouts).toHaveLength(1);
    expect(seeded.corrupt).toHaveLength(0);
    await expect(
      fs.access(path.join(paths.stageLayoutsDir, 'default-stage.json'))
    ).resolves.toBeUndefined();
  });

  it('migrates_v0_stage_layout_and_flags_corrupt_files_without_blocking', async () => {
    await fs.mkdir(paths.stageLayoutsDir, { recursive: true });
    await fs.writeFile(
      path.join(paths.stageLayoutsDir, 'legacy.json'),
      JSON.stringify({
        schemaVersion: 0,
        id: 'legacy',
        name: 'Legacy Stage',
        items: DEFAULT_STAGE_LAYOUT.items
      }),
      'utf8'
    );
    await fs.writeFile(path.join(paths.stageLayoutsDir, 'broken.json'), '{not valid json', 'utf8');

    const result = await listStageLayouts(paths);
    expect(result.layouts.some((l) => l.id === 'legacy' && l.schemaVersion === 1)).toBe(true);
    expect(result.corrupt).toHaveLength(1);
    expect(result.corrupt[0].fileName).toBe('broken.json');
  });

  it('saves_duplicates_deletes_and_enforces_traversal_and_last_layout_guards', async () => {
    await listStageLayouts(paths);

    const custom: StageLayout = {
      schemaVersion: 1,
      id: 'pastor-stage',
      name: 'Pastor Stage',
      items: DEFAULT_STAGE_LAYOUT.items.slice(0, 3)
    };
    const saved = await saveStageLayout(paths, custom);
    expect(saved.id).toBe('pastor-stage');

    const copy = await duplicateStageLayout(paths, 'pastor-stage');
    expect(copy.id).not.toBe('pastor-stage');
    expect(copy.name).toContain('Copy');

    await deleteStageLayout(paths, copy.id);
    await deleteStageLayout(paths, 'pastor-stage');

    // Deleting the last remaining layout is rejected
    await expect(deleteStageLayout(paths, DEFAULT_STAGE_LAYOUT.id)).rejects.toThrow();

    // Path traversal rejected
    await expect(
      saveStageLayout(paths, { ...custom, id: '../escape' })
    ).rejects.toThrow();
  });
});
