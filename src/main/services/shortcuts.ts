/**
 * main/services/shortcuts -- shortcuts.json persistence, validation, schema migration, and reset.
 * Layer: main/services  Rank: 3  (imports shared/*, infra/paths, infra/json, infra/error)
 * Invariant: Missing shortcuts.json materializes defaults; invalid payloads fail before any disk write.
 */
import type { MigrationStep } from '../../shared/migrate';
import {
  CURRENT_SHORTCUTS_VERSION,
  SHORTCUT_ACTION_IDS,
  createDefaultShortcutsConfig,
  normalizeShortcutBinding
} from '../../shared/shortcuts';
import type {
  AppErrorCode,
  ShortcutActionId,
  ShortcutArrowPreset,
  ShortcutsConfig
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';

type ValidationCode = Extract<AppErrorCode, 'INVALID_INPUT' | 'CORRUPT_DATA'>;

const SHORTCUTS_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({ ...data, arrowPreset: data.arrowPreset ?? 'leftRight' })
};

function isArrowPreset(value: unknown): value is ShortcutArrowPreset {
  return value === 'leftRight' || value === 'upDown';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validate and normalize a raw keymap, backfilling any missing action from the preset defaults.
 * Side effect: throws `AppFailure(error_code)` when the payload is malformed.
 */
function normalizeShortcutsConfig(raw: unknown, error_code: ValidationCode): ShortcutsConfig {
  if (!isPlainObject(raw)) {
    throw new AppFailure(createAppError(error_code, 'Shortcuts config must be an object.'));
  }
  if (!isArrowPreset(raw.arrowPreset)) {
    throw new AppFailure(
      createAppError(error_code, 'Shortcuts arrowPreset must be "leftRight" or "upDown".')
    );
  }
  if (!isPlainObject(raw.bindings)) {
    throw new AppFailure(createAppError(error_code, 'Shortcuts bindings must be an object.'));
  }

  const defaults = createDefaultShortcutsConfig(raw.arrowPreset);
  const bindings = { ...defaults.bindings } as Record<ShortcutActionId, string[]>;
  const raw_bindings = raw.bindings;

  for (const action_id of SHORTCUT_ACTION_IDS) {
    const entry = raw_bindings[action_id];
    if (entry === undefined) {
      continue;
    }
    if (!Array.isArray(entry)) {
      throw new AppFailure(
        createAppError(error_code, `Shortcut bindings for "${action_id}" must be an array.`)
      );
    }
    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const item of entry) {
      const binding = normalizeShortcutBinding(item);
      if (!binding) {
        throw new AppFailure(
          createAppError(
            error_code,
            `Invalid shortcut "${String(item)}" for action "${action_id}".`
          )
        );
      }
      if (!seen.has(binding)) {
        seen.add(binding);
        normalized.push(binding);
      }
    }
    bindings[action_id] = normalized;
  }

  return {
    schemaVersion: CURRENT_SHORTCUTS_VERSION,
    arrowPreset: raw.arrowPreset,
    bindings
  };
}

/**
 * Load the keymap from `data_paths.shortcutsFile`, materializing defaults on first run and persisting migrations.
 * Side effect: reads/writes `shortcuts.json` on disk.
 */
export async function loadShortcuts(data_paths: DataPaths): Promise<ShortcutsConfig> {
  try {
    const { data, migrated } = await readJsonFile<ShortcutsConfig>(
      data_paths.shortcutsFile,
      CURRENT_SHORTCUTS_VERSION,
      SHORTCUTS_MIGRATORS
    );
    const normalized = normalizeShortcutsConfig(data, 'CORRUPT_DATA');
    if (migrated) {
      await writeJsonAtomic(data_paths.shortcutsFile, normalized);
    }
    return normalized;
  } catch (err) {
    if (err instanceof AppFailure && err.appError.code === 'NOT_FOUND') {
      const defaults = createDefaultShortcutsConfig('leftRight');
      await writeJsonAtomic(data_paths.shortcutsFile, defaults);
      return defaults;
    }
    throw err;
  }
}

/**
 * Validate, normalize, and atomically persist a keymap.
 * Side effect: writes `shortcuts.json`; throws `AppFailure('INVALID_INPUT')` before writing if invalid.
 */
export async function saveShortcuts(
  data_paths: DataPaths,
  config: ShortcutsConfig
): Promise<ShortcutsConfig> {
  const normalized = normalizeShortcutsConfig(config, 'INVALID_INPUT');
  await writeJsonAtomic(data_paths.shortcutsFile, normalized);
  return normalized;
}

/**
 * Restore the default keymap for `preset` and persist it.
 * Side effect: writes `shortcuts.json`.
 */
export async function resetShortcuts(
  data_paths: DataPaths,
  preset: ShortcutArrowPreset = 'leftRight'
): Promise<ShortcutsConfig> {
  const defaults = createDefaultShortcutsConfig(preset);
  await writeJsonAtomic(data_paths.shortcutsFile, defaults);
  return defaults;
}
