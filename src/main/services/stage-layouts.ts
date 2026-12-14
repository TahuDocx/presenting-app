/**
 * main/services/stage-layouts -- Stage Display layout storage (`stagelayouts/*.json`), seeding, migration, and CRUD (M10).
 * Layer: main/services  Rank: 3  (imports shared/*, infra/{error,json,paths}, node:fs/promises, node:path; never imports electron)
 * Invariant: Seeds default-stage.json on first run (unless readOnly); rejects path traversal and deleting the last layout.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type { MigrationStep } from '../../shared/migrate';
import { DEFAULT_STAGE_LAYOUT } from '../../shared/types';
import type {
  StageItem,
  StageItemKind,
  StageLayout,
  StageLayoutCorruptSummary,
  StageLayoutListResult
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';

export const CURRENT_STAGE_LAYOUT_SCHEMA_VERSION = 1;

const SAFE_ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const VALID_KINDS = new Set<StageItemKind>([
  'current',
  'next',
  'clock',
  'countdown',
  'timer',
  'message',
  'text'
]);

const STAGE_LAYOUT_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    ...data,
    schemaVersion: 1
  })
};

function assertSafeLayoutId(id: string): string {
  const trimmed = typeof id === 'string' ? id.trim() : '';
  if (
    !trimmed ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    !SAFE_ID_RE.test(trimmed)
  ) {
    throw new AppFailure(createAppError('INVALID_INPUT', `Invalid stage layout id: "${id}".`));
  }
  return trimmed;
}

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, Math.round(value * 10000) / 10000));
}

function normalizeStageItem(raw: StageItem, index: number): StageItem {
  const kind: StageItemKind = VALID_KINDS.has(raw.kind) ? raw.kind : 'text';
  const w = Math.max(0.04, clamp01(raw.w, 0.3));
  const h = Math.max(0.04, clamp01(raw.h, 0.2));
  const x = Math.min(Math.max(0, 1 - w), clamp01(raw.x, 0.05));
  const y = Math.min(Math.max(0, 1 - h), clamp01(raw.y, 0.05));
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `stage-item-${index + 1}`,
    kind,
    x,
    y,
    w,
    h,
    ...(typeof raw.label === 'string' ? { label: raw.label } : {}),
    ...(typeof raw.text === 'string' ? { text: raw.text } : {}),
    ...(typeof raw.fill === 'string' && raw.fill.trim() ? { fill: raw.fill.trim() } : {}),
    ...(typeof raw.borderColor === 'string' && raw.borderColor.trim()
      ? { borderColor: raw.borderColor.trim() }
      : {}),
    ...(typeof raw.radius === 'number' && Number.isFinite(raw.radius)
      ? { radius: Math.max(0, Math.min(64, raw.radius)) }
      : {}),
    ...(raw.style ? { style: { ...raw.style } } : {})
  };
}

function normalizeStageLayout(raw: Partial<StageLayout>, fallback_id: string): StageLayout {
  const safe_id = assertSafeLayoutId(raw.id ?? fallback_id);
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : safe_id;
  const items =
    Array.isArray(raw.items) && raw.items.length > 0
      ? raw.items.map((item, idx) => normalizeStageItem(item, idx))
      : DEFAULT_STAGE_LAYOUT.items.map((item, idx) => normalizeStageItem(item, idx));
  return {
    schemaVersion: CURRENT_STAGE_LAYOUT_SCHEMA_VERSION,
    id: safe_id,
    name,
    items
  };
}

function resolveLayoutPath(paths: DataPaths, id: string): string {
  const safe_id = assertSafeLayoutId(id);
  return path.join(paths.stageLayoutsDir, `${safe_id}.json`);
}

function slugifyId(name: string): string {
  const folded = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return folded || 'stage-layout';
}

/**
 * List all Stage Display layouts under `stagelayouts/*.json`, seeding `default-stage.json` on first run unless read-only.
 */
export async function listStageLayouts(
  paths: DataPaths,
  read_only = false
): Promise<StageLayoutListResult> {
  let entries: string[] = [];
  try {
    entries = (await fs.readdir(paths.stageLayoutsDir)).filter((name) => name.endsWith('.json'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw new AppFailure(
        createAppError('IO_ERROR', 'Failed to read stagelayouts directory.', String(err))
      );
    }
  }

  if (entries.length === 0) {
    const seeded = normalizeStageLayout(DEFAULT_STAGE_LAYOUT, DEFAULT_STAGE_LAYOUT.id);
    if (!read_only) {
      await writeJsonAtomic(resolveLayoutPath(paths, seeded.id), seeded);
    }
    return { layouts: [seeded], corrupt: [] };
  }

  const layouts: StageLayout[] = [];
  const corrupt: StageLayoutCorruptSummary[] = [];

  for (const file_name of entries) {
    const stem = file_name.slice(0, -'.json'.length);
    if (!SAFE_ID_RE.test(stem)) {
      continue;
    }
    try {
      const loaded = await readJsonFile<StageLayout>(
        path.join(paths.stageLayoutsDir, file_name),
        CURRENT_STAGE_LAYOUT_SCHEMA_VERSION,
        STAGE_LAYOUT_MIGRATORS
      );
      layouts.push(normalizeStageLayout({ ...loaded.data, id: stem }, stem));
    } catch (err) {
      corrupt.push({
        id: stem,
        fileName: file_name,
        message: err instanceof Error ? err.message : 'Corrupt stage layout JSON'
      });
    }
  }

  if (layouts.length === 0) {
    layouts.push(normalizeStageLayout(DEFAULT_STAGE_LAYOUT, DEFAULT_STAGE_LAYOUT.id));
  }

  layouts.sort((a, b) => {
    if (a.id === DEFAULT_STAGE_LAYOUT.id) {
      return -1;
    }
    if (b.id === DEFAULT_STAGE_LAYOUT.id) {
      return 1;
    }
    return a.name.localeCompare(b.name);
  });

  return { layouts, corrupt };
}

/**
 * Validate and atomically save a Stage Display layout under `stagelayouts/<id>.json`.
 */
export async function saveStageLayout(paths: DataPaths, layout: StageLayout): Promise<StageLayout> {
  const normalized = normalizeStageLayout(layout, layout.id);
  await writeJsonAtomic(resolveLayoutPath(paths, normalized.id), normalized);
  return normalized;
}

/**
 * Duplicate an existing Stage Display layout with a collision-safe ID and `" (Copy)"` name suffix.
 */
export async function duplicateStageLayout(
  paths: DataPaths,
  source_id: string
): Promise<StageLayout> {
  const safe_source = assertSafeLayoutId(source_id);
  const { layouts } = await listStageLayouts(paths, false);
  const source = layouts.find((item) => item.id === safe_source);
  if (!source) {
    throw new AppFailure(createAppError('NOT_FOUND', `Stage layout "${safe_source}" not found.`));
  }

  const existing_ids = new Set(layouts.map((item) => item.id));
  const base_slug = slugifyId(`${source.id}-copy`);
  let next_id = base_slug;
  let suffix = 2;
  while (existing_ids.has(next_id)) {
    next_id = `${base_slug}-${suffix}`;
    suffix += 1;
  }

  const copy: StageLayout = {
    ...source,
    id: next_id,
    name: `${source.name} (Copy)`,
    items: source.items.map((item) => ({
      ...item,
      ...(item.style ? { style: { ...item.style } } : {})
    }))
  };
  return saveStageLayout(paths, copy);
}

/**
 * Delete a Stage Display layout file, refusing to remove the last remaining valid layout.
 */
export async function deleteStageLayout(paths: DataPaths, id: string): Promise<void> {
  const safe_id = assertSafeLayoutId(id);
  const { layouts } = await listStageLayouts(paths, false);
  if (layouts.length <= 1) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'Cannot delete the last remaining stage layout.')
    );
  }
  const target_path = resolveLayoutPath(paths, safe_id);
  try {
    await fs.unlink(target_path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new AppFailure(createAppError('NOT_FOUND', `Stage layout "${safe_id}" not found.`));
    }
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to delete stage layout "${safe_id}".`, String(err))
    );
  }
}
