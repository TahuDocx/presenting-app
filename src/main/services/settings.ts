/**
 * main/services/settings -- Machine and portable library settings validation, merging, and persistence.
 * Layer: main/services  Rank: 4  (imports shared/types, infra/config, infra/paths, infra/error)
 * Invariant: Invalid setting patches fail with AppFailure('INVALID_INPUT') before any disk write occurs.
 */
import { normalizeClickerKeys } from '../../shared/shortcuts';
import { TIMER_NAME_MAX_LENGTH, normalizeTimerName } from '../../shared/timer-names';
import type {
  BackgroundPriority,
  EndOfDeckAction,
  InitialOutputMode,
  LibrarySettings,
  MachineSettings,
  MediaClickBehavior,
  SongEmptySlideMode
} from '../../shared/types';
import { saveLibrarySettings, saveMachineSettings } from '../infra/config';
import { AppFailure, createAppError } from '../infra/error';
import { resolveDataPaths } from '../infra/paths';
import type { DataPaths } from '../infra/paths';

export interface MachinePatchResult {
  machine: MachineSettings;
  paths: DataPaths;
}

/**
 * Assert that `value` is an integer within `[min, max]`.
 * Side effect: throws `AppFailure('INVALID_INPUT')` if validation fails.
 */
function assertIntegerRange(value: number, min: number, max: number, message: string): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new AppFailure(createAppError('INVALID_INPUT', message));
  }
}

/**
 * Assert that `value` is a finite number within `[min, max]`.
 * Side effect: throws `AppFailure('INVALID_INPUT')` if validation fails.
 */
function assertFiniteRange(value: number, min: number, max: number, message: string): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new AppFailure(createAppError('INVALID_INPUT', message));
  }
}

/**
 * Validate, deep-merge, and persist a partial machine settings update, returning updated settings and paths.
 * Side effect: writes `settings.machine.json` on disk and throws `AppFailure('INVALID_INPUT')` on invalid values.
 */
export async function updateMachineSettings(
  app_data_dir: string,
  current_machine: MachineSettings,
  patch: Partial<MachineSettings>
): Promise<MachinePatchResult> {
  if (patch.remote?.port !== undefined) {
    assertIntegerRange(patch.remote.port, 1, 65535, 'Remote port must be between 1 and 65535.');
  }
  if (patch.pinLength !== undefined) {
    assertIntegerRange(patch.pinLength, 4, 8, 'PIN length must be between 4 and 8.');
  }
  if (patch.safeAreaPct !== undefined) {
    assertFiniteRange(patch.safeAreaPct, 0, 15, 'Safe area must be between 0% and 15%.');
  }

  const next_machine: MachineSettings = {
    ...current_machine,
    ...patch,
    remote: {
      ...current_machine.remote,
      ...patch.remote
    },
    workspaceLayout: {
      ...current_machine.workspaceLayout,
      ...patch.workspaceLayout
    },
    schemaVersion: current_machine.schemaVersion
  };

  const next_paths = resolveDataPaths(app_data_dir, next_machine.libraryFolder);
  await saveMachineSettings(app_data_dir, next_machine);

  return {
    machine: next_machine,
    paths: next_paths
  };
}

/**
 * Validate, merge, and persist a partial portable library settings update.
 * Side effect: writes `settings.library.json` on disk and throws `AppFailure('INVALID_INPUT')` on invalid values.
 */
export async function updateLibrarySettings(
  data_paths: DataPaths,
  current_library: LibrarySettings,
  patch: Partial<LibrarySettings>
): Promise<LibrarySettings> {
  if (patch.maxLinesPerSlide !== undefined) {
    assertIntegerRange(
      patch.maxLinesPerSlide,
      1,
      16,
      'Max lines per slide must be between 1 and 16.'
    );
  }
  if (patch.versesPerSlide !== undefined) {
    assertIntegerRange(patch.versesPerSlide, 1, 10, 'Verses per slide must be between 1 and 10.');
  }
  if (patch.autoShrinkMinPt !== undefined) {
    assertFiniteRange(
      patch.autoShrinkMinPt,
      8,
      72,
      'Auto-shrink minimum size must be between 8 and 72 pt.'
    );
  }
  if (patch.autosaveIntervalMs !== undefined) {
    assertIntegerRange(
      patch.autosaveIntervalMs,
      250,
      60000,
      'Autosave interval must be between 250 ms and 60000 ms.'
    );
  }
  if (patch.backupKeepN !== undefined) {
    assertIntegerRange(patch.backupKeepN, 1, 100, 'Backup retention count must be between 1 and 100.');
  }
  if (patch.backgroundPriority !== undefined) {
    const valid_priorities = new Set<BackgroundPriority>(['slide', 'media']);
    if (!valid_priorities.has(patch.backgroundPriority)) {
      throw new AppFailure(
        createAppError('INVALID_INPUT', 'Background priority must be slide or media.')
      );
    }
  }
  if (patch.initialOutput !== undefined) {
    const valid_initial = new Set<InitialOutputMode>(['black', 'logo']);
    if (!valid_initial.has(patch.initialOutput)) {
      throw new AppFailure(
        createAppError('INVALID_INPUT', 'Initial output mode must be black or logo.')
      );
    }
  }
  if (patch.endOfDeckAction !== undefined) {
    const valid_end = new Set<EndOfDeckAction>(['clear', 'advance', 'stop']);
    if (!valid_end.has(patch.endOfDeckAction)) {
      throw new AppFailure(
        createAppError('INVALID_INPUT', 'End of deck action must be clear, advance, or stop.')
      );
    }
  }
  if (patch.crossItemNext !== undefined) {
    if (patch.crossItemNext !== 'nextItem' && patch.crossItemNext !== 'blank') {
      throw new AppFailure(
        createAppError('INVALID_INPUT', 'Cross-item next preview must be nextItem or blank.')
      );
    }
  }
  if (patch.defaultSongEmptySlide !== undefined) {
    const valid_modes = new Set<SongEmptySlideMode>(['none', 'start', 'end', 'both']);
    if (!valid_modes.has(patch.defaultSongEmptySlide)) {
      throw new AppFailure(
        createAppError(
          'INVALID_INPUT',
          'Default song empty slide must be none, start, end, or both.'
        )
      );
    }
  }
  if (patch.mediaClickBehavior !== undefined) {
    const valid_behaviors = new Set<MediaClickBehavior>([
      'singlePreviewDoubleShow',
      'singleClickShow'
    ]);
    if (!valid_behaviors.has(patch.mediaClickBehavior)) {
      throw new AppFailure(
        createAppError(
          'INVALID_INPUT',
          'Media click behavior must be singlePreviewDoubleShow or singleClickShow.'
        )
      );
    }
  }

  if (patch.defaultTemplates !== undefined) {
    for (const [key, template_id] of Object.entries(patch.defaultTemplates)) {
      if (typeof template_id !== 'string' || template_id.trim().length === 0) {
        throw new AppFailure(
          createAppError('INVALID_INPUT', `Default template for ${key} must be a non-empty id.`)
        );
      }
    }
  }

  if (patch.timerNames !== undefined) {
    for (const [timer_id, name] of Object.entries(patch.timerNames)) {
      if (typeof name !== 'string' || !name || normalizeTimerName(name) !== name) {
        throw new AppFailure(
          createAppError(
            'INVALID_INPUT',
            `Name for ${timer_id} must be 1 to ${TIMER_NAME_MAX_LENGTH} characters.`
          )
        );
      }
    }
  }

  const next_clicker =
    patch.clickerRejection !== undefined
      ? {
          enabled: Boolean(patch.clickerRejection.enabled),
          keys: normalizeClickerKeys(
            Array.isArray(patch.clickerRejection.keys)
              ? patch.clickerRejection.keys
              : current_library.clickerRejection.keys
          )
        }
      : {
          enabled: current_library.clickerRejection.enabled,
          keys: [...current_library.clickerRejection.keys]
        };

  const next_library: LibrarySettings = {
    ...current_library,
    ...patch,
    defaultTemplates: {
      ...current_library.defaultTemplates,
      ...(patch.defaultTemplates ?? {})
    },
    clickerRejection: next_clicker,
    schemaVersion: current_library.schemaVersion
  };

  await saveLibrarySettings(data_paths, next_library);
  return next_library;
}
