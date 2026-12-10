/**
 * tests/main/infra/config -- Unit tests for machine & library settings persistence and defaults.
 * Layer: tests/main  Rank: test  (verifies main/infra/config)
 * Invariant: Machine settings and library settings load defaults on first run and persist changes.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LIBRARY_SETTINGS,
  DEFAULT_MACHINE_SETTINGS,
  loadLibrarySettings,
  loadMachineSettings,
  saveLibrarySettings,
  saveMachineSettings
} from '../../../src/main/infra/config';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import type { LibrarySettings, MachineSettings } from '../../../src/shared/types';

describe('main/infra/config', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-config-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('creates_and_returns_default_machine_settings_when_missing', async () => {
    const loaded = await loadMachineSettings(temp_dir);
    expect(loaded).toEqual(DEFAULT_MACHINE_SETTINGS);

    const file_raw = await fs.readFile(path.join(temp_dir, 'settings.machine.json'), 'utf8');
    expect(JSON.parse(file_raw)).toEqual(DEFAULT_MACHINE_SETTINGS);
  });

  it('saves_and_reloads_machine_settings', async () => {
    const custom: MachineSettings = {
      ...DEFAULT_MACHINE_SETTINGS,
      libraryFolder: path.join(temp_dir, 'portable-library'),
      outputMonitor: 'display-2',
      remote: { enabled: true, port: 8080 },
      pinLength: 6,
      safeAreaPct: 5,
      windowBounds: { x: 100, y: 100, width: 1440, height: 900, isMaximized: false }
    };

    await saveMachineSettings(temp_dir, custom);
    const reloaded = await loadMachineSettings(temp_dir);
    expect(reloaded).toEqual(custom);
  });

  it('creates_and_returns_default_library_settings_when_missing', async () => {
    const custom_lib = path.join(temp_dir, 'church-library');
    const data_paths = resolveDataPaths(temp_dir, custom_lib);

    const loaded = await loadLibrarySettings(data_paths);
    expect(loaded).toEqual(DEFAULT_LIBRARY_SETTINGS);
    expect(loaded.maxLinesPerSlide).toBe(2);
    expect(loaded.defaultSongEmptySlide).toBe('start');

    const file_raw = await fs.readFile(data_paths.settingsLibrary, 'utf8');
    expect(JSON.parse(file_raw)).toEqual(DEFAULT_LIBRARY_SETTINGS);
  });

  it('saves_and_reloads_library_settings_and_handles_v0_migration', async () => {
    const data_paths = resolveDataPaths(temp_dir, path.join(temp_dir, 'lib'));
    const updated: LibrarySettings = {
      ...DEFAULT_LIBRARY_SETTINGS,
      theme: 'light',
      maxLinesPerSlide: 3,
      defaultSongEmptySlide: 'both',
      endOfDeckAction: 'advance',
      initialOutput: 'logo',
      versesPerSlide: 2,
      showVerseNumbers: false,
      backgroundPriority: 'media',
      emptyBackground: {
        mode: 'media',
        media: { kind: 'image', src: 'media://backgrounds/default-worship.jpg', fit: 'cover' }
      }
    };

    await saveLibrarySettings(data_paths, updated);
    expect(await loadLibrarySettings(data_paths)).toEqual(updated);

    // Simulate older schemaVersion 0 file -> migrates to 1 and persists
    await fs.writeFile(
      data_paths.settingsLibrary,
      JSON.stringify({ schemaVersion: 0, theme: 'light' }),
      'utf8'
    );
    const migrated = await loadLibrarySettings(data_paths);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.theme).toBe('light');
    expect(migrated.accent).toBe('#EC9C14');
    expect(migrated.emptyBackground).toEqual({ mode: 'black' });

    const persisted_raw = JSON.parse(await fs.readFile(data_paths.settingsLibrary, 'utf8'));
    expect(persisted_raw.schemaVersion).toBe(1);
  });

  it('migrates_v0_machine_settings_and_rejects_corrupt_or_future_settings', async () => {
    const machine_path = path.join(temp_dir, 'settings.machine.json');
    await fs.writeFile(
      machine_path,
      JSON.stringify({ schemaVersion: 0, remote: { enabled: true } }),
      'utf8'
    );

    const migrated = await loadMachineSettings(temp_dir);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.remote).toEqual({ enabled: true, port: 7777 });

    await fs.writeFile(machine_path, JSON.stringify({ schemaVersion: 99 }), 'utf8');
    await expect(loadMachineSettings(temp_dir)).rejects.toMatchObject({
      appError: { code: 'SCHEMA_TOO_NEW' }
    });

    await fs.writeFile(machine_path, '{broken', 'utf8');
    await expect(loadMachineSettings(temp_dir)).rejects.toMatchObject({
      appError: { code: 'CORRUPT_DATA' }
    });
  });
});
