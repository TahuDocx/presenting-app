/**
 * main/services/confidence-layouts -- Seeding, migration, and persistence for confidencelayouts/*.json.
 * Layer: main/services  Rank: 4  (imports shared/types, shared/migrate, infra/json, infra/paths, infra/error)
 * Invariant: Missing default.json materializes atomically when writable; corrupt files fall back safely without blocking playback.
 */
import path from 'node:path';
import type { MigrationStep } from '../../shared/migrate';
import { DEFAULT_CONFIDENCE_LAYOUT } from '../../shared/types';
import type { ConfidenceLayout } from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';

const CURRENT_CONFIDENCE_LAYOUT_VERSION = 1;
const VALID_LAYOUT_ID = /^[a-z0-9][a-z0-9-_]{0,63}$/i;

const CONFIDENCE_LAYOUT_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    ...DEFAULT_CONFIDENCE_LAYOUT,
    ...data,
    schemaVersion: CURRENT_CONFIDENCE_LAYOUT_VERSION
  })
};

function normalizeConfidenceLayout(raw: Partial<ConfidenceLayout>, fallback_id: string): ConfidenceLayout {
  return {
    schemaVersion: CURRENT_CONFIDENCE_LAYOUT_VERSION,
    id: typeof raw.id === 'string' && VALID_LAYOUT_ID.test(raw.id) ? raw.id : fallback_id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : DEFAULT_CONFIDENCE_LAYOUT.name,
    backgroundColor:
      typeof raw.backgroundColor === 'string' && raw.backgroundColor.trim()
        ? raw.backgroundColor.trim()
        : DEFAULT_CONFIDENCE_LAYOUT.backgroundColor,
    showHeader: typeof raw.showHeader === 'boolean' ? raw.showHeader : DEFAULT_CONFIDENCE_LAYOUT.showHeader,
    showSongMeta:
      typeof raw.showSongMeta === 'boolean' ? raw.showSongMeta : DEFAULT_CONFIDENCE_LAYOUT.showSongMeta,
    showSlideCounter:
      typeof raw.showSlideCounter === 'boolean'
        ? raw.showSlideCounter
        : DEFAULT_CONFIDENCE_LAYOUT.showSlideCounter,
    showTimer: typeof raw.showTimer === 'boolean' ? raw.showTimer : DEFAULT_CONFIDENCE_LAYOUT.showTimer,
    showNext: typeof raw.showNext === 'boolean' ? raw.showNext : DEFAULT_CONFIDENCE_LAYOUT.showNext,
    currentFontSize:
      typeof raw.currentFontSize === 'number' && Number.isFinite(raw.currentFontSize)
        ? Math.min(180, Math.max(24, raw.currentFontSize))
        : DEFAULT_CONFIDENCE_LAYOUT.currentFontSize,
    nextFontSize:
      typeof raw.nextFontSize === 'number' && Number.isFinite(raw.nextFontSize)
        ? Math.min(120, Math.max(18, raw.nextFontSize))
        : DEFAULT_CONFIDENCE_LAYOUT.nextFontSize,
    showChords:
      typeof raw.showChords === 'boolean' ? raw.showChords : DEFAULT_CONFIDENCE_LAYOUT.showChords
  };
}

function resolveConfidenceLayoutPath(data_paths: DataPaths, id: string): string {
  if (!VALID_LAYOUT_ID.test(id)) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', `Invalid confidence layout id "${id}".`)
    );
  }
  const resolved = path.resolve(data_paths.confidenceLayoutsDir, `${id}.json`);
  const base_dir = path.resolve(data_paths.confidenceLayoutsDir);
  if (!resolved.startsWith(`${base_dir}${path.sep}`)) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Confidence layout path escapes root.'));
  }
  return resolved;
}

/**
 * Load `confidencelayouts/default.json`, seeding it atomically on first run (unless `readOnly: true`).
 * Side effect: creates `confidencelayouts/default.json` on first writable load; falls back to in-memory default on corrupt JSON.
 */
export async function getDefaultConfidenceLayout(
  data_paths: DataPaths,
  options?: { readOnly?: boolean }
): Promise<ConfidenceLayout> {
  const default_path = resolveConfidenceLayoutPath(data_paths, 'default');
  try {
    const loaded = await readJsonFile<ConfidenceLayout>(
      default_path,
      CURRENT_CONFIDENCE_LAYOUT_VERSION,
      CONFIDENCE_LAYOUT_MIGRATORS
    );
    const normalized = normalizeConfidenceLayout(loaded.data, 'default');
    if (loaded.migrated && !options?.readOnly) {
      await writeJsonAtomic(default_path, normalized);
    }
    return normalized;
  } catch (err) {
    if (err instanceof AppFailure && err.appError.code === 'NOT_FOUND') {
      const seeded: ConfidenceLayout = { ...DEFAULT_CONFIDENCE_LAYOUT };
      if (!options?.readOnly) {
        await writeJsonAtomic(default_path, seeded);
      }
      return seeded;
    }
    return { ...DEFAULT_CONFIDENCE_LAYOUT };
  }
}

/**
 * Validate and atomically save a Confidence Display layout under `confidencelayouts/<id>.json`.
 * Side effect: writes `<confidenceLayoutsDir>/<id>.json` atomically; throws `INVALID_INPUT` on unsafe IDs.
 */
export async function saveConfidenceLayout(
  data_paths: DataPaths,
  layout: ConfidenceLayout
): Promise<ConfidenceLayout> {
  const target_path = resolveConfidenceLayoutPath(data_paths, layout.id);
  const normalized = normalizeConfidenceLayout(layout, layout.id);
  await writeJsonAtomic(target_path, normalized);
  return normalized;
}
