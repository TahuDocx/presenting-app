/**
 * main/services/recovery -- Lightweight session crash-recovery persistence (`session.recovery.json`) (M33).
 * Layer: main/services  Rank: 3  (imports shared/types, shared/migrate, infra/{paths,json}, node:fs, node:fs/promises; zero electron/state)
 * Invariant: Writes atomically during live transitions; clears synchronously on clean exit so presence on boot indicates unclean exit.
 */
import * as fsSync from 'node:fs';
import fs from 'node:fs/promises';
import type { MigrationStep } from '../../shared/migrate';
import type { RecoverySessionSnapshot } from '../../shared/types';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';

const CURRENT_RECOVERY_SCHEMA_VERSION = 1;

const RECOVERY_MIGRATORS: Record<number, MigrationStep> = {
  0: (raw) => ({
    ...raw,
    schemaVersion: 1
  })
};

function isValidRecoverySnapshot(raw: unknown): raw is RecoverySessionSnapshot {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const obj = raw as Partial<RecoverySessionSnapshot>;
  return (
    typeof obj.savedAt === 'string' &&
    typeof obj.outputState === 'object' &&
    obj.outputState !== null &&
    typeof obj.outputState.rev === 'number'
  );
}

/**
 * Read `<appData>/session.recovery.json` on startup, returning `null` if missing or corrupt (never blocks boot).
 */
export async function readRecoverySession(
  paths: DataPaths
): Promise<RecoverySessionSnapshot | null> {
  try {
    const { data } = await readJsonFile<RecoverySessionSnapshot>(
      paths.recoveryFile,
      CURRENT_RECOVERY_SCHEMA_VERSION,
      RECOVERY_MIGRATORS
    );
    return isValidRecoverySnapshot(data) ? data : null;
  } catch {
    return null;
  }
}

/**
 * Atomically persist the current live session snapshot into `<appData>/session.recovery.json`.
 */
export async function writeRecoverySession(
  paths: DataPaths,
  snapshot: RecoverySessionSnapshot
): Promise<void> {
  const payload: RecoverySessionSnapshot = {
    ...snapshot,
    schemaVersion: CURRENT_RECOVERY_SCHEMA_VERSION,
    savedAt: snapshot.savedAt || new Date().toISOString()
  };
  await writeJsonAtomic(paths.recoveryFile, payload);
}

/**
 * Delete `<appData>/session.recovery.json` asynchronously (used when user dismisses or resumes recovery).
 */
export async function clearRecoverySession(paths: DataPaths): Promise<void> {
  try {
    await fs.unlink(paths.recoveryFile);
  } catch {
    // Already removed.
  }
}

/**
 * Synchronously delete `<appData>/session.recovery.json` inside Electron `will-quit` / Node `exit` hooks.
 */
export function clearRecoverySessionSync(paths: DataPaths): void {
  try {
    if (fsSync.existsSync(paths.recoveryFile)) {
      fsSync.unlinkSync(paths.recoveryFile);
    }
  } catch {
    // Best-effort clean exit unlink.
  }
}
