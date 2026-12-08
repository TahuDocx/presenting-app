/**
 * tests/main/infra/paths -- Unit tests for two-phase DataPaths resolution and AppFailure errors.
 * Layer: tests/main  Rank: test  (verifies main/infra/paths & main/infra/error)
 * Invariant: Machine files stay under appDataDir while portable content moves with libraryFolder.
 */
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AppFailure, createAppError, handleIpc } from '../../../src/main/infra/error';
import { getAppDataDir, resolveDataPaths } from '../../../src/main/infra/paths';

describe('main/infra/paths', () => {
  it('normalizes_base_directory_in_get_app_data_dir', () => {
    const raw_dir = path.join('tmp', 'presenting', '..', 'presenting-app');
    expect(getAppDataDir(raw_dir)).toBe(path.normalize(raw_dir));
  });

  it('throws_invalid_input_when_app_data_dir_is_empty', () => {
    expect(() => getAppDataDir('   ')).toThrow(AppFailure);
    try {
      getAppDataDir('');
    } catch (err) {
      expect(err).toBeInstanceOf(AppFailure);
      expect((err as AppFailure).appError.code).toBe('INVALID_INPUT');
    }
  });

  it('defaults_library_dir_to_app_data_dir_when_library_folder_is_null_or_empty', () => {
    const base_dir = path.join('C:', 'Users', 'operator', 'AppData', 'presenting-app');
    const paths_null = resolveDataPaths(base_dir, null);
    const paths_empty = resolveDataPaths(base_dir, '   ');

    expect(paths_null.appDataDir).toBe(path.normalize(base_dir));
    expect(paths_null.libraryDir).toBe(path.normalize(base_dir));
    expect(paths_empty.libraryDir).toBe(path.normalize(base_dir));

    expect(paths_null.settingsMachine).toBe(path.join(base_dir, 'settings.machine.json'));
    expect(paths_null.settingsLibrary).toBe(path.join(base_dir, 'settings.library.json'));
    expect(paths_null.logsDir).toBe(path.join(base_dir, 'logs'));
    expect(paths_null.backupsDir).toBe(path.join(base_dir, 'backups'));
    expect(paths_null.recoveryFile).toBe(path.join(base_dir, 'session.recovery.json'));
    expect(paths_null.songsDir).toBe(path.join(base_dir, 'songs'));
    expect(paths_null.presentationsDir).toBe(path.join(base_dir, 'presentations'));
    expect(paths_null.biblesDir).toBe(path.join(base_dir, 'bibles'));
    expect(paths_null.templatesDir).toBe(path.join(base_dir, 'templates'));
    expect(paths_null.playlistsDir).toBe(path.join(base_dir, 'playlists'));
    expect(paths_null.mediaDir).toBe(path.join(base_dir, 'media'));
    expect(paths_null.stageLayoutsDir).toBe(path.join(base_dir, 'stagelayouts'));
    expect(paths_null.confidenceLayoutsDir).toBe(path.join(base_dir, 'confidencelayouts'));
    expect(paths_null.libraryDb).toBe(path.join(base_dir, 'library.sqlite'));
    expect(paths_null.libraryLock).toBe(path.join(base_dir, 'library.lock'));
    expect(paths_null.sectionTypesFile).toBe(path.join(base_dir, 'sectiontypes.json'));
  });

  it('keeps_machine_paths_under_app_data_and_relocates_portable_paths_to_library_folder', () => {
    const app_data = path.join('C:', 'AppData', 'presenting-app');
    const custom_library = path.join('D:', 'ChurchDropbox', 'WorshipLibrary');

    const resolved = resolveDataPaths(app_data, custom_library);

    expect(resolved.appDataDir).toBe(path.normalize(app_data));
    expect(resolved.libraryDir).toBe(path.resolve(custom_library));

    // Machine-specific files stay under appDataDir
    expect(resolved.settingsMachine).toBe(path.join(app_data, 'settings.machine.json'));
    expect(resolved.logsDir).toBe(path.join(app_data, 'logs'));
    expect(resolved.backupsDir).toBe(path.join(app_data, 'backups'));
    expect(resolved.recoveryFile).toBe(path.join(app_data, 'session.recovery.json'));

    // Portable content & index live under libraryDir
    expect(resolved.settingsLibrary).toBe(path.join(resolved.libraryDir, 'settings.library.json'));
    expect(resolved.songsDir).toBe(path.join(resolved.libraryDir, 'songs'));
    expect(resolved.presentationsDir).toBe(path.join(resolved.libraryDir, 'presentations'));
    expect(resolved.biblesDir).toBe(path.join(resolved.libraryDir, 'bibles'));
    expect(resolved.templatesDir).toBe(path.join(resolved.libraryDir, 'templates'));
    expect(resolved.playlistsDir).toBe(path.join(resolved.libraryDir, 'playlists'));
    expect(resolved.mediaDir).toBe(path.join(resolved.libraryDir, 'media'));
    expect(resolved.stageLayoutsDir).toBe(path.join(resolved.libraryDir, 'stagelayouts'));
    expect(resolved.confidenceLayoutsDir).toBe(path.join(resolved.libraryDir, 'confidencelayouts'));
    expect(resolved.libraryDb).toBe(path.join(resolved.libraryDir, 'library.sqlite'));
    expect(resolved.libraryLock).toBe(path.join(resolved.libraryDir, 'library.lock'));
    expect(resolved.sectionTypesFile).toBe(path.join(resolved.libraryDir, 'sectiontypes.json'));
  });
});

describe('main/infra/error', () => {
  it('wraps_sync_and_async_handlers_into_typed_ipc_results', async () => {
    const ok_res = await handleIpc(async () => ({ count: 42 }));
    expect(ok_res).toEqual({ ok: true, data: { count: 42 } });

    const onError = vi.fn();
    const app_fail_res = await handleIpc(() => {
      throw new AppFailure(createAppError('NOT_FOUND', 'Missing song', 'amazing-grace'));
    }, onError);

    expect(app_fail_res).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'Missing song', detail: 'amazing-grace' }
    });
    expect(onError).toHaveBeenCalledWith({
      code: 'NOT_FOUND',
      message: 'Missing song',
      detail: 'amazing-grace'
    });

    const unexpected_res = await handleIpc(() => {
      throw new Error('Disk exploded');
    }, onError);

    expect(unexpected_res.ok).toBe(false);
    if (!unexpected_res.ok) {
      expect(unexpected_res.error.code).toBe('INTERNAL');
      expect(unexpected_res.error.message).toBe('Disk exploded');
    }
  });
});
