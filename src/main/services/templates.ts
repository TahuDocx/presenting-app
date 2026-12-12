/**
 * main/services/templates -- Template JSON CRUD, built-in seeding, and schemaVersion migration.
 * Layer: main/services  Rank: 4  (imports shared/*, infra/json, infra/error, node:fs/path; zero electron)
 * Invariant: templates/<id>.json files are atomic; corrupt or future-version templates are skipped and flagged without blocking load.
 */
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { allocateUniqueSlug, slugifyAscii } from '../../shared/lyrics';
import type { MigrationStep } from '../../shared/migrate';
import { DEFAULT_TEMPLATE } from '../../shared/types';
import type {
  LayoutElement,
  LayoutElementType,
  Template,
  TemplateCorruptSummary,
  TemplateListResult
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';

const CURRENT_TEMPLATE_SCHEMA_VERSION = 1;
const SAFE_TEMPLATE_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const VALID_ELEMENT_TYPES = new Set<LayoutElementType>([
  'content',
  'text',
  'copyright',
  'image',
  'shape',
  'media',
  'timer'
]);

/** Built-in offline presentation templates seeded into `templates/` when empty. */
export const BUILT_IN_TEMPLATES: readonly Template[] = [
  {
    ...DEFAULT_TEMPLATE,
    elements: DEFAULT_TEMPLATE.elements.map((el) => ({ ...el, style: { ...el.style } }))
  },
  {
    schemaVersion: CURRENT_TEMPLATE_SCHEMA_VERSION,
    id: 'default-scripture',
    name: 'Scripture Centered',
    category: 'scripture',
    transition: { type: 'fade', durationMs: 300 },
    showVerseNumbers: true,
    elements: [
      {
        id: 'el-content',
        type: 'content',
        x: 0.08,
        y: 0.12,
        w: 0.84,
        h: 0.76,
        z: 1,
        style: {
          fontFamily: 'Lora, serif',
          fontSize: 52,
          fontWeight: 500,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.35,
          shadow: '0 4px 20px rgba(0, 0, 0, 0.75)',
          autoShrink: true,
          minSize: 18
        }
      }
    ]
  },
  {
    schemaVersion: CURRENT_TEMPLATE_SCHEMA_VERSION,
    id: 'lower-third',
    name: 'Lower-Third Bar',
    category: 'mediaText',
    transition: { type: 'fade', durationMs: 250 },
    elements: [
      {
        id: 'el-backdrop',
        type: 'shape',
        x: 0.05,
        y: 0.72,
        w: 0.9,
        h: 0.22,
        z: 0,
        fill: 'rgba(13, 11, 8, 0.78)',
        stroke: 'rgba(255, 255, 255, 0.14)',
        radius: 14,
        style: {}
      },
      {
        id: 'el-content',
        type: 'content',
        x: 0.08,
        y: 0.74,
        w: 0.84,
        h: 0.18,
        z: 1,
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 44,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'left',
          lineHeight: 1.2,
          shadow: '0 2px 10px rgba(0, 0, 0, 0.65)',
          autoShrink: true,
          minSize: 18
        }
      }
    ]
  },
  {
    schemaVersion: CURRENT_TEMPLATE_SCHEMA_VERSION,
    id: 'title-card',
    name: 'Title + Subtitle',
    category: 'presentation',
    transition: { type: 'fade', durationMs: 300 },
    elements: [
      {
        id: 'el-header',
        type: 'text',
        x: 0.1,
        y: 0.18,
        w: 0.8,
        h: 0.16,
        z: 1,
        text: 'SERMON NOTES',
        style: {
          fontFamily: 'Montserrat, sans-serif',
          fontSize: 40,
          fontWeight: 700,
          color: '#F2BB2D',
          align: 'center',
          lineHeight: 1.15,
          uppercase: true,
          autoShrink: true,
          minSize: 16
        }
      },
      {
        id: 'el-content',
        type: 'content',
        x: 0.1,
        y: 0.36,
        w: 0.8,
        h: 0.48,
        z: 2,
        style: {
          fontFamily: 'Montserrat, sans-serif',
          fontSize: 56,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.28,
          shadow: '0 4px 20px rgba(0, 0, 0, 0.7)',
          autoShrink: true,
          minSize: 16
        }
      }
    ]
  },
  {
    schemaVersion: CURRENT_TEMPLATE_SCHEMA_VERSION,
    id: 'top-half',
    name: 'Top Half Centered',
    category: 'song',
    transition: { type: 'fade', durationMs: 300 },
    elements: [
      {
        id: 'el-content',
        type: 'content',
        x: 0.08,
        y: 0.04,
        w: 0.84,
        h: 0.42,
        z: 1,
        style: {
          fontFamily: 'Inter, sans-serif',
          fontSize: 64,
          fontWeight: 600,
          color: '#FFFFFF',
          align: 'center',
          lineHeight: 1.25,
          stroke: '2px #000000',
          shadow: '0 4px 20px rgba(0, 0, 0, 0.75)',
          autoShrink: true,
          minSize: 16
        }
      }
    ]
  }
];

function cloneTemplate(template: Template): Template {
  return {
    ...template,
    tags: template.tags ? [...template.tags] : undefined,
    transition: { ...template.transition },
    elements: template.elements.map((el) => ({
      ...el,
      style: { ...el.style }
    }))
  };
}

function normalizeElementForMigration(raw: unknown, idx: number): LayoutElement {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const raw_type = typeof obj.type === 'string' && VALID_ELEMENT_TYPES.has(obj.type as LayoutElementType)
    ? (obj.type as LayoutElementType)
    : 'content';
  const raw_style =
    typeof obj.style === 'object' && obj.style !== null ? (obj.style as LayoutElement['style']) : {};

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `el-${idx + 1}`,
    type: raw_type,
    x: typeof obj.x === 'number' && Number.isFinite(obj.x) ? obj.x : 0.08,
    y: typeof obj.y === 'number' && Number.isFinite(obj.y) ? obj.y : 0.14,
    w: typeof obj.w === 'number' && Number.isFinite(obj.w) && obj.w > 0 ? obj.w : 0.84,
    h: typeof obj.h === 'number' && Number.isFinite(obj.h) && obj.h > 0 ? obj.h : 0.72,
    z: typeof obj.z === 'number' && Number.isFinite(obj.z) ? obj.z : idx + 1,
    rotation: typeof obj.rotation === 'number' && Number.isFinite(obj.rotation) ? obj.rotation : undefined,
    opacity: typeof obj.opacity === 'number' && Number.isFinite(obj.opacity) ? obj.opacity : undefined,
    fill: typeof obj.fill === 'string' ? obj.fill : undefined,
    stroke: typeof obj.stroke === 'string' ? obj.stroke : undefined,
    radius: typeof obj.radius === 'number' && Number.isFinite(obj.radius) ? obj.radius : undefined,
    src: typeof obj.src === 'string' ? obj.src : undefined,
    isBackground: typeof obj.isBackground === 'boolean' ? obj.isBackground : undefined,
    text: typeof obj.text === 'string' ? obj.text : undefined,
    style: { ...raw_style }
  };
}

const TEMPLATE_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => {
    const raw_transition =
      typeof data.transition === 'object' && data.transition !== null
        ? (data.transition as Record<string, unknown>)
        : {};
    const transition_type = raw_transition.type === 'none' ? 'none' : 'fade';
    const transition_ms =
      typeof raw_transition.durationMs === 'number' &&
      Number.isFinite(raw_transition.durationMs) &&
      raw_transition.durationMs >= 0
        ? raw_transition.durationMs
        : 300;
    const raw_elements = Array.isArray(data.elements) ? data.elements : DEFAULT_TEMPLATE.elements;

    return {
      ...data,
      schemaVersion: 1,
      id: typeof data.id === 'string' && data.id.trim() ? data.id.trim() : 'template',
      name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Untitled Template',
      transition: { type: transition_type, durationMs: transition_ms },
      elements: raw_elements.map((el, idx) => normalizeElementForMigration(el, idx))
    };
  }
};

function assertSafeTemplateId(template_id: string): string {
  const trimmed = template_id.trim();
  if (!SAFE_TEMPLATE_ID_PATTERN.test(trimmed)) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', `Invalid template id "${template_id}".`)
    );
  }
  return trimmed;
}

function resolveTemplatePath(templates_dir: string, template_id: string): string {
  const safe_id = assertSafeTemplateId(template_id);
  const target = path.resolve(templates_dir, `${safe_id}.json`);
  const resolved_root = path.resolve(templates_dir);
  if (!target.startsWith(`${resolved_root}${path.sep}`)) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Template path escapes templates folder.'));
  }
  return target;
}

function validateAndNormalizeTemplate(input: Template): Template {
  const safe_id = assertSafeTemplateId(input.id);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Template name cannot be empty.'));
  }

  const transition = input.transition;
  if (
    !transition ||
    (transition.type !== 'none' && transition.type !== 'fade') ||
    !Number.isFinite(transition.durationMs) ||
    transition.durationMs < 0 ||
    transition.durationMs > 5000
  ) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'Template transition must be none/fade with 0..5000ms.')
    );
  }

  if (!Array.isArray(input.elements)) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Template elements must be an array.'));
  }

  const normalized_elements: LayoutElement[] = input.elements.map((el, idx) => {
    if (!el || typeof el !== 'object' || !VALID_ELEMENT_TYPES.has(el.type)) {
      throw new AppFailure(
        createAppError('INVALID_INPUT', `Invalid element type at index ${idx}.`)
      );
    }
    if (
      !Number.isFinite(el.x) ||
      !Number.isFinite(el.y) ||
      !Number.isFinite(el.w) ||
      !Number.isFinite(el.h) ||
      el.w <= 0 ||
      el.h <= 0 ||
      !Number.isFinite(el.z)
    ) {
      throw new AppFailure(
        createAppError('INVALID_INPUT', `Invalid element geometry at index ${idx}.`)
      );
    }
    return {
      ...el,
      id: el.id?.trim() || `el-${idx + 1}`,
      style: el.style && typeof el.style === 'object' ? { ...el.style } : {}
    };
  });

  return {
    schemaVersion: CURRENT_TEMPLATE_SCHEMA_VERSION,
    id: safe_id,
    name,
    tags: input.tags ? input.tags.map((t) => t.trim()).filter(Boolean) : undefined,
    category: input.category?.trim() || undefined,
    transition: { type: transition.type, durationMs: Math.round(transition.durationMs) },
    showVerseNumbers: input.showVerseNumbers,
    elements: normalized_elements
  };
}

/**
 * Materialize the built-in templates into `templates_dir` if the directory does not exist or has no `.json` files.
 * Side effect: creates `templates_dir` and writes built-in `*.json` atomically.
 */
export async function ensureBuiltInTemplates(templates_dir: string): Promise<void> {
  await fs.mkdir(templates_dir, { recursive: true });
  const entries = await fs.readdir(templates_dir);
  const has_json = entries.some((name) => name.toLowerCase().endsWith('.json'));
  if (has_json) {
    return;
  }
  for (const built_in of BUILT_IN_TEMPLATES) {
    const file_path = resolveTemplatePath(templates_dir, built_in.id);
    await writeJsonAtomic(file_path, cloneTemplate(built_in));
  }
}

/**
 * List all templates under `templates_dir`, migrating v0 files and skipping/flagging corrupt or too-new JSON files.
 * Side effect: seeds built-in templates on first run and rewrites migrated v0 templates atomically.
 */
export async function listTemplates(templates_dir: string): Promise<TemplateListResult> {
  await ensureBuiltInTemplates(templates_dir);
  const entries = (await fs.readdir(templates_dir)).filter((name) =>
    name.toLowerCase().endsWith('.json')
  );

  const templates: Template[] = [];
  const corrupt: TemplateCorruptSummary[] = [];

  for (const file_name of entries) {
    const id_from_file = file_name.slice(0, -'.json'.length);
    const file_path = path.join(templates_dir, file_name);
    try {
      const { data, migrated } = await readJsonFile<Template>(
        file_path,
        CURRENT_TEMPLATE_SCHEMA_VERSION,
        TEMPLATE_MIGRATORS
      );
      const normalized = validateAndNormalizeTemplate({
        ...data,
        id: data.id || id_from_file
      });
      if (migrated) {
        await writeJsonAtomic(file_path, normalized);
      }
      templates.push(normalized);
    } catch (err) {
      const message =
        err instanceof AppFailure
          ? err.appError.message
          : err instanceof Error
            ? err.message
            : 'Invalid template file.';
      corrupt.push({ id: id_from_file, fileName: file_name, message });
    }
  }

  templates.sort((a, b) => {
    if (a.id === 'default-song') {
      return -1;
    }
    if (b.id === 'default-song') {
      return 1;
    }
    return a.name.localeCompare(b.name);
  });

  return { templates, corrupt };
}

/**
 * Read a single template by id, migrating older schema versions atomically when needed.
 * Side effect: reads (and if migrated, writes) `templates/<id>.json`.
 */
export async function readTemplate(templates_dir: string, template_id: string): Promise<Template> {
  const file_path = resolveTemplatePath(templates_dir, template_id);
  const { data, migrated } = await readJsonFile<Template>(
    file_path,
    CURRENT_TEMPLATE_SCHEMA_VERSION,
    TEMPLATE_MIGRATORS
  );
  const normalized = validateAndNormalizeTemplate({ ...data, id: data.id || template_id });
  if (migrated) {
    await writeJsonAtomic(file_path, normalized);
  }
  return normalized;
}

/**
 * Validate and atomically save a template to `templates/<id>.json`.
 * If `template.id` is empty, derives a unique ASCII slug from `template.name`.
 * Side effect: writes `templates/<id>.json` atomically.
 */
export async function saveTemplate(templates_dir: string, template: Template): Promise<Template> {
  await fs.mkdir(templates_dir, { recursive: true });
  let target_id = template.id?.trim() ?? '';
  if (!target_id) {
    const existing_files = await fs.readdir(templates_dir);
    const existing_ids = new Set(
      existing_files
        .filter((name) => name.toLowerCase().endsWith('.json'))
        .map((name) => name.slice(0, -'.json'.length))
    );
    const base_slug = slugifyAscii(template.name || 'template') || 'template';
    target_id = allocateUniqueSlug(base_slug, existing_ids);
  }

  const normalized = validateAndNormalizeTemplate({ ...template, id: target_id });
  const file_path = resolveTemplatePath(templates_dir, normalized.id);
  await writeJsonAtomic(file_path, normalized);
  return normalized;
}

/**
 * Duplicate an existing template with a collision-safe ASCII slug and `(Copy)` suffix.
 * Side effect: writes the duplicated template JSON atomically.
 */
export async function duplicateTemplate(
  templates_dir: string,
  source_id: string
): Promise<Template> {
  const source = await readTemplate(templates_dir, source_id);
  const existing_files = await fs.readdir(templates_dir);
  const existing_ids = new Set(
    existing_files
      .filter((name) => name.toLowerCase().endsWith('.json'))
      .map((name) => name.slice(0, -'.json'.length))
  );
  const copy_id = allocateUniqueSlug(`${source.id}-copy`, existing_ids);
  const copy: Template = {
    ...cloneTemplate(source),
    id: copy_id,
    name: `${source.name} (Copy)`
  };
  return saveTemplate(templates_dir, copy);
}

/**
 * Delete a template JSON file while preventing deletion of the last remaining valid template.
 * Side effect: removes `templates/<id>.json` from disk.
 */
export async function deleteTemplate(templates_dir: string, template_id: string): Promise<void> {
  const safe_id = assertSafeTemplateId(template_id);
  const file_path = resolveTemplatePath(templates_dir, safe_id);
  const listed = await listTemplates(templates_dir);
  const target_exists = listed.templates.some((item) => item.id === safe_id);
  if (!target_exists) {
    throw new AppFailure(createAppError('NOT_FOUND', `Template "${safe_id}" was not found.`));
  }
  if (listed.templates.length <= 1) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'Cannot delete the last remaining template.')
    );
  }
  await fs.unlink(file_path);
}
