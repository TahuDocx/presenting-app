/**
 * shared/migrate -- Pure ordered JSON schemaVersion migrators.
 * Layer: shared  Rank: 1  (imports shared/types only)
 * Invariant: Files newer than current_version fail with SCHEMA_TOO_NEW; invalid payloads fail with CORRUPT_DATA.
 */
import type { SchemaVersioned } from './types';

export type MigrationStep<T = Record<string, unknown>> = (data: T) => Record<string, unknown>;

export type MigrationResult<T extends SchemaVersioned> =
  | { ok: true; data: T; migrated: boolean }
  | { ok: false; code: 'CORRUPT_DATA' | 'SCHEMA_TOO_NEW'; message: string };

/**
 * Determine whether an unknown value is a plain non-array JSON object.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Upgrade a parsed JSON value step-by-step from its `schemaVersion` up to `current_version`.
 * `migrators` maps source version `v` to the step upgrading `v` -> `v + 1`.
 */
export function runMigrations<T extends SchemaVersioned>(
  raw: unknown,
  current_version: number,
  migrators: Record<number, MigrationStep>
): MigrationResult<T> {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      code: 'CORRUPT_DATA',
      message: 'Expected a JSON object with a numeric schemaVersion.'
    };
  }

  const raw_version = raw.schemaVersion;
  if (typeof raw_version !== 'number' || !Number.isInteger(raw_version) || raw_version < 0) {
    return {
      ok: false,
      code: 'CORRUPT_DATA',
      message: 'Missing or invalid numeric schemaVersion.'
    };
  }

  if (raw_version > current_version) {
    return {
      ok: false,
      code: 'SCHEMA_TOO_NEW',
      message: `Schema version ${raw_version} is newer than supported version ${current_version}.`
    };
  }

  if (raw_version === current_version) {
    return { ok: true, data: raw as T, migrated: false };
  }

  let version = raw_version;
  let current: Record<string, unknown> = { ...raw };

  while (version < current_version) {
    const step = migrators[version];
    if (!step) {
      return {
        ok: false,
        code: 'CORRUPT_DATA',
        message: `Missing migration step for schema version ${version}.`
      };
    }

    try {
      const next_data = step(current);
      if (!isPlainObject(next_data)) {
        return {
          ok: false,
          code: 'CORRUPT_DATA',
          message: `Migration step for schema version ${version} returned a non-object.`
        };
      }
      version += 1;
      current = { ...next_data, schemaVersion: version };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        code: 'CORRUPT_DATA',
        message: `Migration from schema version ${version} failed: ${detail}`
      };
    }
  }

  return { ok: true, data: current as T, migrated: true };
}
