/**
 * main/services/section-types -- Section type definitions persistence, schema migration, and validation.
 * Layer: main/services  Rank: 3  (imports shared/types, shared/migrate, infra/paths, infra/json, infra/error)
 * Invariant: Missing sectiontypes.json materializes 8 defaults; invalid payloads fail before disk writes.
 */
import type { MigrationStep } from '../../shared/migrate';
import type { AppErrorCode, SectionTypeDef, SectionTypesFile } from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';

export const CURRENT_SECTION_TYPES_VERSION = 1;

export const DEFAULT_SECTION_TYPES: readonly SectionTypeDef[] = [
  { id: 'verse', label: 'Verse', colorToken: '--section-verse' },
  { id: 'chorus', label: 'Chorus', colorToken: '--section-chorus' },
  { id: 'bridge', label: 'Bridge', colorToken: '--section-bridge' },
  { id: 'pre-chorus', label: 'Pre-Chorus', colorToken: '--section-pre-chorus' },
  { id: 'tag', label: 'Tag', colorToken: '--section-tag' },
  { id: 'intro', label: 'Intro', colorToken: '--section-intro' },
  { id: 'outro', label: 'Outro', colorToken: '--section-outro' },
  { id: 'other', label: 'Other', colorToken: '--section-other' }
];

const SECTION_COLOR_TOKEN_RE = /^--section-[a-z0-9-]+$/i;
const SAFE_HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const SECTION_TYPES_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    types: Array.isArray(data.types) ? data.types : cloneDefaultSectionTypes(),
    schemaVersion: 1
  })
};

/**
 * Return a fresh cloned copy of `DEFAULT_SECTION_TYPES` so callers cannot mutate shared defaults.
 */
export function cloneDefaultSectionTypes(): SectionTypeDef[] {
  return DEFAULT_SECTION_TYPES.map((item) => ({ ...item }));
}

/**
 * Validate and normalize an array of section type definitions.
 * Side effect: throws `AppFailure(error_code)` when any entry fails validation.
 */
function normalizeSectionTypes(
  raw_types: unknown,
  error_code: Extract<AppErrorCode, 'INVALID_INPUT' | 'CORRUPT_DATA'>
): SectionTypeDef[] {
  if (!Array.isArray(raw_types) || raw_types.length === 0) {
    throw new AppFailure(
      createAppError(error_code, 'Section types list must be a non-empty array.')
    );
  }

  const seen_ids = new Set<string>();
  const normalized: SectionTypeDef[] = [];

  for (let index = 0; index < raw_types.length; index += 1) {
    const entry = raw_types[index] as Partial<SectionTypeDef> | null | undefined;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new AppFailure(
        createAppError(error_code, `Section type at index ${index} must be an object.`)
      );
    }

    const trimmed_id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!trimmed_id) {
      throw new AppFailure(
        createAppError(error_code, `Section type at index ${index} must have a non-empty id.`)
      );
    }

    const normalized_key = trimmed_id.toLowerCase();
    if (seen_ids.has(normalized_key)) {
      throw new AppFailure(
        createAppError(error_code, `Duplicate section type id: "${trimmed_id}".`)
      );
    }
    seen_ids.add(normalized_key);

    const trimmed_label = typeof entry.label === 'string' ? entry.label.trim() : '';
    if (!trimmed_label) {
      throw new AppFailure(
        createAppError(error_code, `Section type "${trimmed_id}" must have a non-empty label.`)
      );
    }

    const raw_token = typeof entry.colorToken === 'string' ? entry.colorToken.trim() : '';
    if (raw_token.length > 0 && !SECTION_COLOR_TOKEN_RE.test(raw_token)) {
      throw new AppFailure(
        createAppError(
          error_code,
          `Section type "${trimmed_id}" has invalid colorToken: "${raw_token}".`
        )
      );
    }

    const has_custom_field = entry.customColor !== undefined;
    if (has_custom_field && typeof entry.customColor !== 'string') {
      throw new AppFailure(
        createAppError(
          error_code,
          `Section type "${trimmed_id}" has non-string customColor.`
        )
      );
    }
    const raw_custom = typeof entry.customColor === 'string' ? entry.customColor.trim() : '';
    if (raw_custom.length > 0 && !SAFE_HEX_COLOR_RE.test(raw_custom)) {
      throw new AppFailure(
        createAppError(
          error_code,
          `Section type "${trimmed_id}" has invalid hex customColor: "${raw_custom}".`
        )
      );
    }

    const has_valid_token = SECTION_COLOR_TOKEN_RE.test(raw_token);
    const has_valid_hex = raw_custom.length > 0 && SAFE_HEX_COLOR_RE.test(raw_custom);
    if (!has_valid_token && !has_valid_hex) {
      throw new AppFailure(
        createAppError(
          error_code,
          `Section type "${trimmed_id}" must specify a valid colorToken or safe hex customColor.`
        )
      );
    }

    const normalized_entry: SectionTypeDef = {
      id: trimmed_id,
      label: trimmed_label,
      colorToken: raw_token
    };
    if (raw_custom.length > 0) {
      normalized_entry.customColor = raw_custom;
    }

    normalized.push(normalized_entry);
  }

  return normalized;
}

/**
 * Load section type definitions from `data_paths.sectionTypesFile`, materializing defaults on first run or persisting migrations.
 * Side effect: reads/writes `sectiontypes.json` on disk.
 */
export async function loadSectionTypes(data_paths: DataPaths): Promise<SectionTypeDef[]> {
  try {
    const { data, migrated } = await readJsonFile<SectionTypesFile>(
      data_paths.sectionTypesFile,
      CURRENT_SECTION_TYPES_VERSION,
      SECTION_TYPES_MIGRATORS
    );
    const normalized = normalizeSectionTypes(data.types, 'CORRUPT_DATA');
    if (migrated) {
      const payload: SectionTypesFile = {
        schemaVersion: CURRENT_SECTION_TYPES_VERSION,
        types: normalized
      };
      await writeJsonAtomic(data_paths.sectionTypesFile, payload);
    }
    return normalized.map((item) => ({ ...item }));
  } catch (err) {
    if (err instanceof AppFailure && err.appError.code === 'NOT_FOUND') {
      const defaults = cloneDefaultSectionTypes();
      const payload: SectionTypesFile = {
        schemaVersion: CURRENT_SECTION_TYPES_VERSION,
        types: defaults
      };
      await writeJsonAtomic(data_paths.sectionTypesFile, payload);
      return cloneDefaultSectionTypes();
    }
    throw err;
  }
}

/**
 * Validate, normalize, and atomically persist section type definitions to `data_paths.sectionTypesFile`.
 * Side effect: writes `sectiontypes.json` on disk; throws `AppFailure('INVALID_INPUT')` if validation fails.
 */
export async function saveSectionTypes(
  data_paths: DataPaths,
  types: SectionTypeDef[]
): Promise<SectionTypeDef[]> {
  const normalized = normalizeSectionTypes(types, 'INVALID_INPUT');
  const payload: SectionTypesFile = {
    schemaVersion: CURRENT_SECTION_TYPES_VERSION,
    types: normalized
  };
  await writeJsonAtomic(data_paths.sectionTypesFile, payload);
  return normalized.map((item) => ({ ...item }));
}
