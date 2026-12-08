/**
 * tests/main/services/section-types -- Unit tests for section types persistence, validation, and migration.
 * Layer: tests/main  Rank: test  (verifies main/services/section-types)
 * Invariant: First load materializes 8 built-in section types; invalid saves fail with INVALID_INPUT before disk writes.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppFailure } from '../../../src/main/infra/error';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  CURRENT_SECTION_TYPES_VERSION,
  DEFAULT_SECTION_TYPES,
  cloneDefaultSectionTypes,
  loadSectionTypes,
  saveSectionTypes
} from '../../../src/main/services/section-types';
import type { SectionTypeDef, SectionTypesFile } from '../../../src/shared/types';

describe('main/services/section-types', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-section-types-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('creates_default_section_types_json_with_8_built_in_types_on_first_load', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const loaded = await loadSectionTypes(data_paths);

    expect(loaded).toHaveLength(8);
    expect(loaded).toEqual(DEFAULT_SECTION_TYPES);
    expect(loaded.map((item) => item.id)).toEqual([
      'verse',
      'chorus',
      'bridge',
      'pre-chorus',
      'tag',
      'intro',
      'outro',
      'other'
    ]);

    const raw_file = JSON.parse(
      await fs.readFile(data_paths.sectionTypesFile, 'utf8')
    ) as SectionTypesFile;
    expect(raw_file.schemaVersion).toBe(CURRENT_SECTION_TYPES_VERSION);
    expect(raw_file.types).toEqual(DEFAULT_SECTION_TYPES);

    const cloned = cloneDefaultSectionTypes();
    cloned[0].label = 'Modified';
    expect(DEFAULT_SECTION_TYPES[0].label).toBe('Verse');
  });

  it('saves_and_reloads_custom_section_types_with_trimmed_fields', async () => {
    const data_paths = resolveDataPaths(temp_dir, path.join(temp_dir, 'library'));
    const custom_types: SectionTypeDef[] = [
      ...cloneDefaultSectionTypes(),
      {
        id: ' refrain ',
        label: ' Refrain ',
        colorToken: '--section-chorus',
        customColor: ' #E67E22 '
      }
    ];

    const saved = await saveSectionTypes(data_paths, custom_types);
    expect(saved).toHaveLength(9);
    expect(saved[8]).toEqual({
      id: 'refrain',
      label: 'Refrain',
      colorToken: '--section-chorus',
      customColor: '#E67E22'
    });

    const reloaded = await loadSectionTypes(data_paths);
    expect(reloaded).toEqual(saved);
  });

  it('rejects_empty_array_duplicate_ids_empty_labels_and_invalid_colors_with_invalid_input', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await loadSectionTypes(data_paths);

    // Empty array
    await expect(saveSectionTypes(data_paths, [])).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    // Duplicate IDs (case-insensitive + trimmed)
    await expect(
      saveSectionTypes(data_paths, [
        { id: 'verse', label: 'Verse', colorToken: '--section-verse' },
        { id: ' Verse ', label: 'Verse 2', colorToken: '--section-chorus' }
      ])
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    // Empty label
    await expect(
      saveSectionTypes(data_paths, [
        { id: 'verse', label: '   ', colorToken: '--section-verse' }
      ])
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    // Empty ID
    await expect(
      saveSectionTypes(data_paths, [
        { id: '  ', label: 'Verse', colorToken: '--section-verse' }
      ])
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    // Invalid colorToken
    await expect(
      saveSectionTypes(data_paths, [
        { id: 'verse', label: 'Verse', colorToken: '--bg-base' }
      ])
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    // Unsafe customColor
    await expect(
      saveSectionTypes(data_paths, [
        {
          id: 'verse',
          label: 'Verse',
          colorToken: '--section-verse',
          customColor: 'javascript:alert(1)'
        }
      ])
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'INVALID_INPUT'
    );

    // Valid customColor without section token succeeds
    const custom_hex_saved = await saveSectionTypes(data_paths, [
      { id: 'vamp', label: 'Vamp', colorToken: '', customColor: '#3B82F6' }
    ]);
    expect(custom_hex_saved).toEqual([
      { id: 'vamp', label: 'Vamp', colorToken: '', customColor: '#3B82F6' }
    ]);
  });

  it('migrates_v0_section_types_json_and_persists_v1', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await fs.mkdir(data_paths.libraryDir, { recursive: true });
    await fs.writeFile(
      data_paths.sectionTypesFile,
      JSON.stringify({
        schemaVersion: 0,
        types: [
          { id: 'verse', label: 'Verse', colorToken: '--section-verse' },
          { id: 'chorus', label: 'Chorus', colorToken: '--section-chorus' }
        ]
      }),
      'utf8'
    );

    const loaded = await loadSectionTypes(data_paths);
    expect(loaded).toEqual([
      { id: 'verse', label: 'Verse', colorToken: '--section-verse' },
      { id: 'chorus', label: 'Chorus', colorToken: '--section-chorus' }
    ]);

    const persisted = JSON.parse(
      await fs.readFile(data_paths.sectionTypesFile, 'utf8')
    ) as SectionTypesFile;
    expect(persisted.schemaVersion).toBe(CURRENT_SECTION_TYPES_VERSION);
    expect(persisted.types).toEqual(loaded);
  });

  it('rejects_corrupt_empty_types_and_future_schema_versions', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await fs.mkdir(data_paths.libraryDir, { recursive: true });

    await fs.writeFile(
      data_paths.sectionTypesFile,
      JSON.stringify({ schemaVersion: 1, types: [] }),
      'utf8'
    );
    await expect(loadSectionTypes(data_paths)).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'CORRUPT_DATA'
    );

    await fs.writeFile(
      data_paths.sectionTypesFile,
      JSON.stringify({
        schemaVersion: 99,
        types: [{ id: 'verse', label: 'Verse', colorToken: '--section-verse' }]
      }),
      'utf8'
    );
    await expect(loadSectionTypes(data_paths)).rejects.toSatisfy(
      (err: unknown) => err instanceof AppFailure && err.appError.code === 'SCHEMA_TOO_NEW'
    );
  });
});
