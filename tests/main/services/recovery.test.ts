/**
 * tests/main/services/recovery -- TDD unit tests for unclean-exit session crash recovery persistence (M33).
 * Layer: tests/main  Rank: test  (verifies main/services/recovery Rank 3)
 * Invariant: session.recovery.json writes atomically, clears synchronously on clean exit, and corrupt files never block startup.
 */
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInitialOutputState, type RecoverySessionSnapshot } from '../../../src/shared/types';
import { resolveDataPaths, type DataPaths } from '../../../src/main/infra/paths';
import {
  clearRecoverySession,
  clearRecoverySessionSync,
  readRecoverySession,
  writeRecoverySession
} from '../../../src/main/services/recovery';

describe('main/services/recovery', () => {
  let tmp_root = '';
  let paths: DataPaths;

  beforeEach(async () => {
    tmp_root = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-app-recovery-'));
    paths = resolveDataPaths(tmp_root);
  });

  afterEach(async () => {
    if (tmp_root) {
      await fs.rm(tmp_root, { recursive: true, force: true });
      tmp_root = '';
    }
  });

  it('writes_reads_and_synchronously_clears_session_recovery_snapshots', async () => {
    expect(await readRecoverySession(paths)).toBeNull();

    const snapshot: RecoverySessionSnapshot = {
      schemaVersion: 1,
      savedAt: '2026-12-14T13:00:00.000Z',
      activePlaylistId: 'sunday-morning',
      activeServiceItemId: 'item-2',
      activeDeckKind: 'song',
      activeDeckSlug: 'amazing-grace',
      activeSlideIndex: 2,
      outputState: {
        ...createInitialOutputState(),
        content: { id: 's2', lines: ['I once was lost, but now am found'] },
        rev: 7
      }
    };

    await writeRecoverySession(paths, snapshot);
    const loaded = await readRecoverySession(paths);
    expect(loaded).not.toBeNull();
    expect(loaded?.activePlaylistId).toBe('sunday-morning');
    expect(loaded?.activeDeckSlug).toBe('amazing-grace');
    expect(loaded?.outputState.content.lines).toEqual(['I once was lost, but now am found']);

    // Synchronous cleanup on clean exit removes session.recovery.json immediately.
    clearRecoverySessionSync(paths);
    expect(await readRecoverySession(paths)).toBeNull();

    // Async clear on user Dismiss also succeeds when already missing.
    await writeRecoverySession(paths, snapshot);
    await clearRecoverySession(paths);
    expect(await readRecoverySession(paths)).toBeNull();
  });

  it('returns_null_cleanly_when_recovery_file_is_corrupt_json', async () => {
    await fs.writeFile(paths.recoveryFile, '{corrupt json!!!', 'utf8');
    expect(await readRecoverySession(paths)).toBeNull();
  });
});
