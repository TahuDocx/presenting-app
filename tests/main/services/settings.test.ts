/**
 * tests/main/services/settings -- Unit tests for main-process settings service validation and persistence.
 * Layer: tests/main  Rank: test  (verifies main/services/settings)
 * Invariant: Machine and library setting patches validate inputs, deep-merge nested objects, and persist atomically.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LIBRARY_SETTINGS,
  DEFAULT_MACHINE_SETTINGS,
  loadLibrarySettings,
  loadMachineSettings
} from '../../../src/main/infra/config';
import { AppFailure } from '../../../src/main/infra/error';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  updateLibrarySettings,
  updateMachineSettings
} from '../../../src/main/services/settings';
import type { LibrarySettings, MachineSettings } from '../../../src/shared/types';

describe('main/services/settings', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-settings-svc-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('deep_merges_and_persists_machine_workspace_layout_and_remote_settings', async () => {
    const initial = await loadMachineSettings(temp_dir);

    const first_result = await updateMachineSettings(temp_dir, initial, {
      remote: { enabled: true } as MachineSettings['remote'],
      workspaceLayout: {
        bottomBinCollapsed: true,
        activeBottomTab: 'bible'
      } as MachineSettings['workspaceLayout']
    });

    expect(first_result.machine.schemaVersion).toBe(DEFAULT_MACHINE_SETTINGS.schemaVersion);
    expect(first_result.machine.remote).toEqual({ enabled: true, port: 7777 });
    expect(first_result.machine.workspaceLayout).toEqual({
      ...DEFAULT_MACHINE_SETTINGS.workspaceLayout,
      bottomBinCollapsed: true,
      activeBottomTab: 'bible'
    });

    const persisted_raw = JSON.parse(
      await fs.readFile(path.join(temp_dir, 'settings.machine.json'), 'utf8')
    ) as MachineSettings;
    expect(persisted_raw).toEqual(first_result.machine);

    const second_result = await updateMachineSettings(temp_dir, first_result.machine, {
      remote: { port: 8080 } as MachineSettings['remote']
    });
    expect(second_result.machine.remote).toEqual({ enabled: true, port: 8080 });
  });

  it('updates_resolved_paths_library_dir_when_library_folder_changes', async () => {
    const initial = await loadMachineSettings(temp_dir);
    const custom_library = path.join(temp_dir, 'custom-church-library');

    const result = await updateMachineSettings(temp_dir, initial, {
      libraryFolder: custom_library
    });

    expect(result.machine.libraryFolder).toBe(custom_library);
    expect(result.paths.appDataDir).toBe(path.normalize(temp_dir));
    expect(result.paths.libraryDir).toBe(path.resolve(custom_library));
    expect(result.paths.settingsLibrary).toBe(
      path.join(path.resolve(custom_library), 'settings.library.json')
    );

    const reloaded = await loadMachineSettings(temp_dir);
    expect(reloaded.libraryFolder).toBe(custom_library);

    const reset_result = await updateMachineSettings(temp_dir, result.machine, {
      libraryFolder: null
    });
    expect(reset_result.paths.libraryDir).toBe(path.normalize(temp_dir));
  });

  it('rejects_invalid_remote_port_pin_length_and_safe_area_pct_with_invalid_input', async () => {
    const initial = await loadMachineSettings(temp_dir);

    for (const invalid_port of [0, -1, 65536, 8080.5, Number.NaN]) {
      await expect(
        updateMachineSettings(temp_dir, initial, {
          remote: { enabled: true, port: invalid_port }
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    for (const invalid_pin of [3, 9, 4.5, Number.NaN]) {
      await expect(
        updateMachineSettings(temp_dir, initial, {
          pinLength: invalid_pin
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    for (const invalid_safe_area of [-0.1, 15.1, Number.POSITIVE_INFINITY, Number.NaN]) {
      await expect(
        updateMachineSettings(temp_dir, initial, {
          safeAreaPct: invalid_safe_area
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    // Valid boundary values succeed
    const boundary = await updateMachineSettings(temp_dir, initial, {
      remote: { enabled: true, port: 65535 },
      pinLength: 8,
      safeAreaPct: 15
    });
    expect(boundary.machine.remote.port).toBe(65535);
    expect(boundary.machine.pinLength).toBe(8);
    expect(boundary.machine.safeAreaPct).toBe(15);
  });

  it('updates_and_persists_library_settings_theme_empty_background_and_priority', async () => {
    const data_paths = resolveDataPaths(temp_dir, path.join(temp_dir, 'lib'));
    const initial = await loadLibrarySettings(data_paths);

    const updated = await updateLibrarySettings(data_paths, initial, {
      theme: 'light',
      backgroundPriority: 'media',
      emptyBackground: {
        mode: 'media',
        media: { kind: 'image', src: 'media://backgrounds/sanctuary.jpg', fit: 'cover' }
      }
    });

    expect(updated.schemaVersion).toBe(DEFAULT_LIBRARY_SETTINGS.schemaVersion);
    expect(updated.theme).toBe('light');
    expect(updated.backgroundPriority).toBe('media');
    expect(updated.emptyBackground).toEqual({
      mode: 'media',
      media: { kind: 'image', src: 'media://backgrounds/sanctuary.jpg', fit: 'cover' }
    });

    const reloaded = await loadLibrarySettings(data_paths);
    expect(reloaded).toEqual(updated);
  });

  it('rejects_invalid_library_numeric_settings_with_invalid_input', async () => {
    const data_paths = resolveDataPaths(temp_dir, path.join(temp_dir, 'lib'));
    const initial = await loadLibrarySettings(data_paths);

    for (const invalid_lines of [0, 17, 2.5, Number.NaN]) {
      await expect(
        updateLibrarySettings(data_paths, initial, {
          maxLinesPerSlide: invalid_lines
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    for (const invalid_verses of [0, 11, 1.5, Number.NaN]) {
      await expect(
        updateLibrarySettings(data_paths, initial, {
          versesPerSlide: invalid_verses
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    for (const invalid_min_pt of [7.9, 72.1, Number.POSITIVE_INFINITY, Number.NaN]) {
      await expect(
        updateLibrarySettings(data_paths, initial, {
          autoShrinkMinPt: invalid_min_pt
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    for (const invalid_autosave of [249, 60001, 1500.5, Number.NaN]) {
      await expect(
        updateLibrarySettings(data_paths, initial, {
          autosaveIntervalMs: invalid_autosave
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }

    const boundary: LibrarySettings = await updateLibrarySettings(data_paths, initial, {
      maxLinesPerSlide: 16,
      versesPerSlide: 10,
      autoShrinkMinPt: 72,
      autosaveIntervalMs: 60000,
      defaultSongEmptySlide: 'both',
      mediaClickBehavior: 'singleClickShow'
    });
    expect(boundary.maxLinesPerSlide).toBe(16);
    expect(boundary.versesPerSlide).toBe(10);
    expect(boundary.autoShrinkMinPt).toBe(72);
    expect(boundary.autosaveIntervalMs).toBe(60000);
    expect(boundary.defaultSongEmptySlide).toBe('both');
    expect(boundary.mediaClickBehavior).toBe('singleClickShow');

    await expect(
      updateLibrarySettings(data_paths, initial, {
        defaultSongEmptySlide: 'invalid-mode' as LibrarySettings['defaultSongEmptySlide']
      })
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    await expect(
      updateLibrarySettings(data_paths, initial, {
        mediaClickBehavior: 'invalid-click' as LibrarySettings['mediaClickBehavior']
      })
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );
  });

  it('validates_and_persists_clickerRejection_and_backupKeepN_in_library_settings', async () => {
    const data_paths = resolveDataPaths(temp_dir, path.join(temp_dir, 'lib'));
    const initial = await loadLibrarySettings(data_paths);
    expect(initial.clickerRejection).toEqual({ enabled: false, keys: [] });

    const updated = await updateLibrarySettings(data_paths, initial, {
      clickerRejection: { enabled: true, keys: ['pagedown', 'PageDown', 'f5'] },
      backupKeepN: 15
    });
    expect(updated.clickerRejection).toEqual({ enabled: true, keys: ['PageDown', 'F5'] });
    expect(updated.backupKeepN).toBe(15);

    const reloaded = await loadLibrarySettings(data_paths);
    expect(reloaded.clickerRejection).toEqual({ enabled: true, keys: ['PageDown', 'F5'] });

    await expect(
      updateLibrarySettings(data_paths, initial, { backupKeepN: 0 })
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );
  });

  it('rejects_a_timer_name_that_is_blank_or_over_40_characters', async () => {
    const data_paths = resolveDataPaths(temp_dir, path.join(temp_dir, 'lib'));
    const initial = await loadLibrarySettings(data_paths);

    for (const invalid_name of ['', '   ', 'x'.repeat(41)]) {
      await expect(
        updateLibrarySettings(data_paths, initial, {
          timerNames: { 'timer-elapsed': invalid_name }
        })
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
      );
    }
    const saved = await updateLibrarySettings(data_paths, initial, {
      timerNames: { 'timer-elapsed': 'Message' }
    });
    expect(saved.timerNames).toEqual({ 'timer-elapsed': 'Message' });
    expect((await loadLibrarySettings(data_paths)).timerNames).toEqual({
      'timer-elapsed': 'Message'
    });
  });
});
