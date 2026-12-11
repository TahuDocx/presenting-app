/**
 * main/infra/paths -- Two-phase filesystem path resolution for machine vs portable library roots.
 * Layer: main/infra  Rank: 1  (imports error, shared/types, node:path)
 * Invariant: Machine files (settings.machine.json, logs, backups, recovery) stay in appDataDir; library content follows libraryDir.
 */
import path from 'node:path';
import { AppFailure, createAppError } from './error';

export interface DataPaths {
  appDataDir: string;
  libraryDir: string;
  settingsMachine: string;
  settingsLibrary: string;
  logsDir: string;
  backupsDir: string;
  songsDir: string;
  presentationsDir: string;
  biblesDir: string;
  templatesDir: string;
  playlistsDir: string;
  mediaDir: string;
  mediaFile: string;
  stageLayoutsDir: string;
  confidenceLayoutsDir: string;
  libraryDb: string;
  libraryLock: string;
  sectionTypesFile: string;
  shortcutsFile: string;
  recoveryFile: string;
}

/**
 * Normalize and validate the OS application data root directory.
 * Side effect: throws `AppFailure('INVALID_INPUT')` if `base_dir` is empty.
 */
export function getAppDataDir(base_dir: string): string {
  if (!base_dir || !base_dir.trim()) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'App data directory cannot be empty.'));
  }
  return path.normalize(base_dir);
}

/**
 * Resolve all machine-local and portable library paths from `app_data_dir` and optional `library_folder`.
 * Side effect: throws `AppFailure('INVALID_INPUT')` if `app_data_dir` is empty.
 */
export function resolveDataPaths(app_data_dir: string, library_folder?: string | null): DataPaths {
  const normalized_app_data = getAppDataDir(app_data_dir);
  const trimmed_library = library_folder?.trim();
  const library_dir = trimmed_library ? path.resolve(trimmed_library) : normalized_app_data;

  return {
    appDataDir: normalized_app_data,
    libraryDir: library_dir,
    settingsMachine: path.join(normalized_app_data, 'settings.machine.json'),
    settingsLibrary: path.join(library_dir, 'settings.library.json'),
    logsDir: path.join(normalized_app_data, 'logs'),
    backupsDir: path.join(normalized_app_data, 'backups'),
    songsDir: path.join(library_dir, 'songs'),
    presentationsDir: path.join(library_dir, 'presentations'),
    biblesDir: path.join(library_dir, 'bibles'),
    templatesDir: path.join(library_dir, 'templates'),
    playlistsDir: path.join(library_dir, 'playlists'),
    mediaDir: path.join(library_dir, 'media'),
    mediaFile: path.join(library_dir, 'media.json'),
    stageLayoutsDir: path.join(library_dir, 'stagelayouts'),
    confidenceLayoutsDir: path.join(library_dir, 'confidencelayouts'),
    libraryDb: path.join(library_dir, 'library.sqlite'),
    libraryLock: path.join(library_dir, 'library.lock'),
    sectionTypesFile: path.join(library_dir, 'sectiontypes.json'),
    shortcutsFile: path.join(library_dir, 'shortcuts.json'),
    recoveryFile: path.join(normalized_app_data, 'session.recovery.json')
  };
}
