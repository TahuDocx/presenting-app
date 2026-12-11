/**
 * tests/main/services/shortcuts -- Unit tests for shortcuts.json persistence, validation, migration, and reset.
 * Layer: tests/main  Rank: test  (verifies main/services/shortcuts)
 * Invariant: First load materializes defaults; invalid saves fail with INVALID_INPUT before any disk write.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppFailure } from '../../../src/main/infra/error';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  loadShortcuts,
  resetShortcuts,
  saveShortcuts
} from '../../../src/main/services/shortcuts';
import { createDefaultShortcutsConfig } from '../../../src/shared/shortcuts';
import type { ShortcutsConfig } from '../../../src/shared/types';

function isFailure(code: string) {
  return (err: unknown) => err instanceof AppFailure && err.appError.code === code;
}

describe('main/services/shortcuts', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-shortcuts-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('materializes_default_shortcuts_json_on_first_load', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const loaded = await loadShortcuts(data_paths);

    expect(loaded).toEqual(createDefaultShortcutsConfig('leftRight'));
    const raw = JSON.parse(await fs.readFile(data_paths.shortcutsFile, 'utf8')) as ShortcutsConfig;
    expect(raw.schemaVersion).toBe(1);
    expect(raw.arrowPreset).toBe('leftRight');
    expect(raw.bindings.nextSlide).toEqual(['Space', 'ArrowRight']);
  });

  it('saves_multi_binding_actions_normalized_deduplicated_and_round_trips', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const base = createDefaultShortcutsConfig('upDown');
    const saved = await saveShortcuts(data_paths, {
      ...base,
      bindings: {
        ...base.bindings,
        nextSlide: ['space', 'ArrowDown', 'pagedown', 'Space'],
        toggleBlack: ['ctrl+b', 'alt+b']
      }
    });

    expect(saved.arrowPreset).toBe('upDown');
    expect(saved.bindings.nextSlide).toEqual(['Space', 'ArrowDown', 'PageDown']);
    expect(saved.bindings.toggleBlack).toEqual(['Mod+B', 'Alt+B']);

    const reloaded = await loadShortcuts(data_paths);
    expect(reloaded).toEqual(saved);
  });

  it('backfills_missing_actions_and_migrates_schema_version_zero', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await fs.writeFile(
      data_paths.shortcutsFile,
      JSON.stringify({ schemaVersion: 0, arrowPreset: 'leftRight', bindings: { toggleBlack: ['Alt+B'] } }),
      'utf8'
    );

    const loaded = await loadShortcuts(data_paths);
    expect(loaded.schemaVersion).toBe(1);
    expect(loaded.bindings.toggleBlack).toEqual(['Alt+B']);
    expect(loaded.bindings.nextSlide).toEqual(['Space', 'ArrowRight']);
    expect(loaded.bindings.jumpSection9).toEqual(['9']);

    const on_disk = JSON.parse(await fs.readFile(data_paths.shortcutsFile, 'utf8')) as ShortcutsConfig;
    expect(on_disk.schemaVersion).toBe(1);
    expect(on_disk.bindings.nextSlide).toEqual(['Space', 'ArrowRight']);
  });

  it('rejects_invalid_preset_non_array_binding_and_invalid_shortcut_without_writing', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const base = createDefaultShortcutsConfig('leftRight');

    await expect(
      saveShortcuts(data_paths, { ...base, arrowPreset: 'sideways' as never })
    ).rejects.toSatisfy(isFailure('INVALID_INPUT'));
    await expect(
      saveShortcuts(data_paths, {
        ...base,
        bindings: { ...base.bindings, nextSlide: 'Space' as never }
      })
    ).rejects.toSatisfy(isFailure('INVALID_INPUT'));
    await expect(
      saveShortcuts(data_paths, {
        ...base,
        bindings: { ...base.bindings, toggleBlack: ['Mod+Banana'] }
      })
    ).rejects.toSatisfy(isFailure('INVALID_INPUT'));

    await expect(fs.access(data_paths.shortcutsFile)).rejects.toBeTruthy();
  });

  it('rejects_corrupt_files_on_load', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await fs.writeFile(
      data_paths.shortcutsFile,
      JSON.stringify({ schemaVersion: 1, arrowPreset: 'sideways', bindings: {} }),
      'utf8'
    );
    await expect(loadShortcuts(data_paths)).rejects.toSatisfy(isFailure('CORRUPT_DATA'));

    await fs.writeFile(data_paths.shortcutsFile, '{not json', 'utf8');
    await expect(loadShortcuts(data_paths)).rejects.toSatisfy(isFailure('CORRUPT_DATA'));
  });

  it('reset_restores_defaults_for_requested_preset_and_persists', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await saveShortcuts(data_paths, {
      ...createDefaultShortcutsConfig('leftRight'),
      bindings: {
        ...createDefaultShortcutsConfig('leftRight').bindings,
        toggleBlack: ['Alt+B']
      }
    });

    const reset = await resetShortcuts(data_paths, 'upDown');
    expect(reset).toEqual(createDefaultShortcutsConfig('upDown'));
    expect(await loadShortcuts(data_paths)).toEqual(reset);
  });
});
