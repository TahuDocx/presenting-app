/**
 * main/infra/config -- Default machine & portable library settings loaders and savers.
 * Layer: main/infra  Rank: 3  (imports paths, json, error, shared/migrate, shared/types)
 * Invariant: Missing settings files materialize defaults atomically; corrupt or future schemas fail explicitly.
 */
import type { MigrationStep } from '../../shared/migrate';
import {
  DEFAULT_TEMPLATES_MAP,
  DEFAULT_WORKSPACE_LAYOUT,
  type LibrarySettings,
  type MachineSettings
} from '../../shared/types';
import { AppFailure } from './error';
import { readJsonFile, writeJsonAtomic } from './json';
import type { DataPaths } from './paths';
import { resolveDataPaths } from './paths';

const CURRENT_MACHINE_SETTINGS_VERSION = 1;
const CURRENT_LIBRARY_SETTINGS_VERSION = 1;

export const DEFAULT_MACHINE_SETTINGS: MachineSettings = {
  schemaVersion: CURRENT_MACHINE_SETTINGS_VERSION,
  libraryFolder: null,
  lastPlaylistId: null,
  outputMonitor: null,
  stageMonitor: null,
  confidenceMonitor: null,
  remote: {
    enabled: false,
    port: 7777
  },
  pinLength: 4,
  safeAreaPct: 5,
  workspaceLayout: { ...DEFAULT_WORKSPACE_LAYOUT }
};

export const DEFAULT_LIBRARY_SETTINGS: LibrarySettings = {
  schemaVersion: CURRENT_LIBRARY_SETTINGS_VERSION,
  theme: 'dark',
  accent: '#EC9C14',
  mediaFolder: null,
  logoMedia: null,
  defaultTemplates: { ...DEFAULT_TEMPLATES_MAP },
  maxLinesPerSlide: 2,
  defaultSongEmptySlide: 'start',
  endOfDeckAction: 'stop',
  initialOutput: 'black',
  crossItemNext: 'nextItem',
  versesPerSlide: 1,
  showVerseNumbers: true,
  autosaveIntervalMs: 1500,
  backupKeepN: 10,
  confirmOnDelete: true,
  reopenLastOnStartup: true,
  autoShrinkMinPt: 16,
  mediaClickBehavior: 'singlePreviewDoubleShow',
  backgroundPriority: 'slide',
  emptyBackground: { mode: 'black' },
  clickerRejection: { enabled: false, keys: [] }
};

const MACHINE_SETTINGS_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    ...DEFAULT_MACHINE_SETTINGS,
    ...data,
    remote: {
      ...DEFAULT_MACHINE_SETTINGS.remote,
      ...(typeof data.remote === 'object' && data.remote !== null
        ? (data.remote as Partial<MachineSettings['remote']>)
        : {})
    },
    workspaceLayout: {
      ...DEFAULT_WORKSPACE_LAYOUT,
      ...(typeof data.workspaceLayout === 'object' && data.workspaceLayout !== null
        ? (data.workspaceLayout as Partial<MachineSettings['workspaceLayout']>)
        : {})
    },
    schemaVersion: 1
  })
};

const LIBRARY_SETTINGS_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    ...DEFAULT_LIBRARY_SETTINGS,
    ...data,
    schemaVersion: 1
  })
};

/**
 * Return a deep clone of `DEFAULT_MACHINE_SETTINGS` so callers never mutate the shared constant.
 */
function cloneDefaultMachineSettings(): MachineSettings {
  return {
    ...DEFAULT_MACHINE_SETTINGS,
    remote: { ...DEFAULT_MACHINE_SETTINGS.remote },
    workspaceLayout: { ...DEFAULT_MACHINE_SETTINGS.workspaceLayout }
  };
}

function cloneEmptyBackground(spec: LibrarySettings['emptyBackground']): LibrarySettings['emptyBackground'] {
  if (spec.mode === 'media') {
    return { mode: 'media', media: { ...spec.media } };
  }
  return { mode: spec.mode };
}

/**
 * Return a fresh clone of `DEFAULT_LIBRARY_SETTINGS`.
 */
function cloneDefaultLibrarySettings(): LibrarySettings {
  return {
    ...DEFAULT_LIBRARY_SETTINGS,
    defaultTemplates: { ...DEFAULT_LIBRARY_SETTINGS.defaultTemplates },
    emptyBackground: cloneEmptyBackground(DEFAULT_LIBRARY_SETTINGS.emptyBackground),
    clickerRejection: {
      enabled: DEFAULT_LIBRARY_SETTINGS.clickerRejection.enabled,
      keys: [...DEFAULT_LIBRARY_SETTINGS.clickerRejection.keys]
    }
  };
}

/**
 * Merge loaded machine settings with current defaults so newly added fields are always populated.
 */
function mergeMachineSettings(loaded: MachineSettings): MachineSettings {
  return {
    ...DEFAULT_MACHINE_SETTINGS,
    ...loaded,
    remote: {
      ...DEFAULT_MACHINE_SETTINGS.remote,
      ...loaded.remote
    },
    workspaceLayout: {
      ...DEFAULT_MACHINE_SETTINGS.workspaceLayout,
      ...loaded.workspaceLayout
    }
  };
}

/**
 * Load `settings.machine.json` from `app_data_dir`, creating defaults if missing or persisting migrations.
 * Side effect: reads/writes `settings.machine.json` on disk.
 */
export async function loadMachineSettings(app_data_dir: string): Promise<MachineSettings> {
  const { settingsMachine: settings_path } = resolveDataPaths(app_data_dir);

  try {
    const { data, migrated } = await readJsonFile<MachineSettings>(
      settings_path,
      CURRENT_MACHINE_SETTINGS_VERSION,
      MACHINE_SETTINGS_MIGRATORS
    );
    const merged = mergeMachineSettings(data);
    if (migrated) {
      await writeJsonAtomic(settings_path, merged);
    }
    return merged;
  } catch (err) {
    if (err instanceof AppFailure && err.appError.code === 'NOT_FOUND') {
      const defaults = cloneDefaultMachineSettings();
      await writeJsonAtomic(settings_path, defaults);
      return defaults;
    }
    throw err;
  }
}

/**
 * Persist machine-local settings atomically to `settings.machine.json` under `app_data_dir`.
 * Side effect: writes `settings.machine.json` on disk.
 */
export async function saveMachineSettings(
  app_data_dir: string,
  settings: MachineSettings
): Promise<void> {
  const { settingsMachine: settings_path } = resolveDataPaths(app_data_dir);
  await writeJsonAtomic(settings_path, settings);
}

/**
 * Load `settings.library.json` from `data_paths.settingsLibrary`, creating defaults if missing or persisting migrations.
 * Side effect: reads/writes `settings.library.json` on disk.
 */
export async function loadLibrarySettings(
  data_paths: DataPaths,
  options: { readOnly?: boolean } = {}
): Promise<LibrarySettings> {
  try {
    const { data, migrated } = await readJsonFile<LibrarySettings>(
      data_paths.settingsLibrary,
      CURRENT_LIBRARY_SETTINGS_VERSION,
      LIBRARY_SETTINGS_MIGRATORS
    );
    const merged: LibrarySettings = {
      ...cloneDefaultLibrarySettings(),
      ...data,
      defaultTemplates: {
        ...DEFAULT_TEMPLATES_MAP,
        ...(data.defaultTemplates ?? {})
      },
      emptyBackground: data.emptyBackground
        ? cloneEmptyBackground(data.emptyBackground)
        : cloneEmptyBackground(DEFAULT_LIBRARY_SETTINGS.emptyBackground),
      clickerRejection: {
        enabled: Boolean(data.clickerRejection?.enabled),
        keys: Array.isArray(data.clickerRejection?.keys)
          ? data.clickerRejection.keys.filter((item): item is string => typeof item === 'string')
          : []
      }
    };
    if (migrated && !options.readOnly) {
      await writeJsonAtomic(data_paths.settingsLibrary, merged);
    }
    return merged;
  } catch (err) {
    if (err instanceof AppFailure && err.appError.code === 'NOT_FOUND') {
      const defaults = cloneDefaultLibrarySettings();
      if (!options.readOnly) {
        await writeJsonAtomic(data_paths.settingsLibrary, defaults);
      }
      return defaults;
    }
    throw err;
  }
}

/**
 * Persist portable library settings atomically to `data_paths.settingsLibrary`.
 * Side effect: writes `settings.library.json` on disk.
 */
export async function saveLibrarySettings(
  data_paths: DataPaths,
  settings: LibrarySettings
): Promise<void> {
  await writeJsonAtomic(data_paths.settingsLibrary, settings);
}
