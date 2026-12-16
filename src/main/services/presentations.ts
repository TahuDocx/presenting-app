/**
 * main/services/presentations -- Canonical presentation deck storage (presentations/<slug>/presentation.json), ASCII slug allocation, and Song conversion.
 * Layer: main/services  Rank: 4  (imports shared/*, infra/{paths,json,error}, services/storage; never imports electron or infra/state)
 * Invariant: Canonical JSON lives per presentation slug; corrupt decks flag & skip cleanly during listPresentations without crashing.
 */
import type { Dirent } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { allocateUniqueSlug, songToDeckItem } from '../../shared/lyrics';
import type { MigrationStep } from '../../shared/migrate';
import type {
  CreatePresentationInput,
  Presentation,
  PresentationListResult,
  PresentationSummary,
  SavePresentationInput,
  Section,
  Slide
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';
import { readSong } from './storage';
import { removeSearchItem, upsertPresentationInIndex } from './search';

export const CURRENT_PRESENTATION_SCHEMA_VERSION = 1;

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

const PRESENTATION_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    ...data,
    tags: Array.isArray(data.tags) ? data.tags : [],
    collections: Array.isArray(data.collections) ? data.collections : [],
    sections: Array.isArray(data.sections) ? data.sections : [],
    schemaVersion: 1
  })
};

function assertSafeSlug(slug: string): string {
  const trimmed = typeof slug === 'string' ? slug.trim() : '';
  if (
    !trimmed ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    !SAFE_SLUG_RE.test(trimmed)
  ) {
    throw new AppFailure(createAppError('INVALID_INPUT', `Invalid presentation slug: "${slug}".`));
  }
  return trimmed;
}

function getPresentationDir(paths: DataPaths, slug: string): string {
  return path.join(paths.presentationsDir, slug);
}

/**
 * Resolve canonical `presentation.json` path for Reveal in File Manager and diagnostics.
 */
export function resolvePresentationFilePath(paths: DataPaths, slug: string): string {
  const safe_slug = assertSafeSlug(slug);
  return path.join(getPresentationDir(paths, safe_slug), 'presentation.json');
}

function normalizeStringList(values: readonly string[] | undefined): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    if (typeof raw !== 'string') {
      continue;
    }
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

function normalizeSections(raw_sections: readonly Section[] | undefined, fallback_title: string): Section[] {
  if (!Array.isArray(raw_sections) || raw_sections.length === 0) {
    return [
      {
        id: 'sec-1',
        label: 'Slide 1',
        type: 'intro',
        slides: [{ id: 'slide-1', lines: [fallback_title] }]
      }
    ];
  }
  return raw_sections.map((section, sec_idx) => ({
    id: section.id?.trim() || `sec-${sec_idx + 1}`,
    label: section.label?.trim() || `Slide ${sec_idx + 1}`,
    type: section.type?.trim() || 'other',
    slides:
      Array.isArray(section.slides) && section.slides.length > 0
        ? section.slides.map((slide: Slide, slide_idx: number) => ({
            ...slide,
            id: slide.id?.trim() || `slide-${sec_idx + 1}-${slide_idx + 1}`,
            lines: Array.isArray(slide.lines) ? slide.lines.map((line: unknown) => String(line)) : []
          }))
        : [{ id: `slide-${sec_idx + 1}-1`, lines: [] }]
  }));
}

async function listExistingSlugs(paths: DataPaths): Promise<Set<string>> {
  try {
    const entries = await fs.readdir(paths.presentationsDir, { withFileTypes: true });
    return new Set(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return new Set();
    }
    throw err;
  }
}

function toSummary(deck: Presentation): PresentationSummary {
  const slide_count = deck.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
  const first_slide = deck.sections.flatMap((sec) => sec.slides)[0];
  return {
    slug: deck.slug,
    title: deck.title,
    tags: deck.tags,
    collections: deck.collections,
    slideCount: slide_count,
    ...(first_slide && first_slide.lines.length > 0
      ? { previewLines: first_slide.lines.slice(0, 3) }
      : {}),
    updatedAt: deck.updatedAt,
    ...(deck.lastPresentedAt ? { lastPresentedAt: deck.lastPresentedAt } : {})
  };
}

/**
 * List all presentations in `paths.presentationsDir`; corrupt decks are flagged and skipped cleanly.
 */
export async function listPresentations(paths: DataPaths): Promise<PresentationListResult> {
  let entries: Dirent[];
  try {
    entries = await fs.readdir(paths.presentationsDir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return { presentations: [], corruptCount: 0 };
    }
    throw new AppFailure(
      createAppError('IO_ERROR', 'Failed to read presentations directory.', String(err))
    );
  }

  const summaries: PresentationSummary[] = [];
  let corrupt_count = 0;

  for (const entry of entries) {
    if (!entry.isDirectory() || !SAFE_SLUG_RE.test(entry.name)) {
      continue;
    }
    const slug = entry.name;
    try {
      const deck = await readPresentation(paths, slug);
      summaries.push(toSummary(deck));
    } catch (err) {
      corrupt_count += 1;
      summaries.push({
        slug,
        title: slug,
        tags: [],
        collections: [],
        slideCount: 0,
        updatedAt: new Date(0).toISOString(),
        corrupt: true,
        errorMessage: err instanceof Error ? err.message : 'Corrupt presentation.json'
      });
    }
  }

  summaries.sort((a, b) => a.title.localeCompare(b.title));
  return { presentations: summaries, corruptCount: corrupt_count };
}

/**
 * Read and migrate a single presentation from `presentations/<slug>/presentation.json`.
 */
export async function readPresentation(paths: DataPaths, slug: string): Promise<Presentation> {
  const safe_slug = assertSafeSlug(slug);
  const file_path = resolvePresentationFilePath(paths, safe_slug);
  const loaded = await readJsonFile<Presentation>(
    file_path,
    CURRENT_PRESENTATION_SCHEMA_VERSION,
    PRESENTATION_MIGRATORS
  );
  const raw = loaded.data;
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : safe_slug;
  const now_iso = new Date().toISOString();

  return {
    schemaVersion: CURRENT_PRESENTATION_SCHEMA_VERSION,
    slug: safe_slug,
    title,
    tags: normalizeStringList(raw.tags),
    collections: normalizeStringList(raw.collections),
    ...(typeof raw.defaultTemplate === 'string' && raw.defaultTemplate.trim()
      ? { defaultTemplate: raw.defaultTemplate.trim() }
      : {}),
    sections: normalizeSections(raw.sections, title),
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now_iso,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : now_iso,
    ...(typeof raw.lastPresentedAt === 'string' && raw.lastPresentedAt
      ? { lastPresentedAt: raw.lastPresentedAt }
      : {})
  };
}

/**
 * Create a new canonical presentation under `presentations/<slug>/presentation.json`.
 */
export async function createPresentation(
  paths: DataPaths,
  input: CreatePresentationInput
): Promise<Presentation> {
  const title = input.title?.trim();
  if (!title) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Presentation title is required.'));
  }

  const existing_slugs = await listExistingSlugs(paths);
  const slug = allocateUniqueSlug(title, existing_slugs);
  const now_iso = new Date().toISOString();

  const sections: Section[] =
    Array.isArray(input.slides) && input.slides.length > 0
      ? input.slides.map((slide, idx) => {
          const lines: string[] = [];
          if (slide.title?.trim()) {
            lines.push(slide.title.trim());
          }
          if (slide.body?.trim()) {
            for (const line of slide.body.split(/\r?\n/)) {
              const trimmed = line.trim();
              if (trimmed) {
                lines.push(trimmed);
              }
            }
          }
          return {
            id: `sec-${idx + 1}`,
            label: slide.sectionLabel?.trim() || `Slide ${idx + 1}`,
            type: idx === 0 ? 'intro' : 'other',
            slides: [{ id: `slide-${idx + 1}`, lines: lines.length > 0 ? lines : [title] }]
          };
        })
      : [
          {
            id: 'sec-1',
            label: 'Slide 1',
            type: 'intro',
            slides: [{ id: 'slide-1', lines: [title] }]
          }
        ];

  const presentation: Presentation = {
    schemaVersion: CURRENT_PRESENTATION_SCHEMA_VERSION,
    slug,
    title,
    tags: normalizeStringList(input.tags),
    collections: normalizeStringList(input.collections),
    ...(input.defaultTemplate?.trim() ? { defaultTemplate: input.defaultTemplate.trim() } : {}),
    sections,
    createdAt: now_iso,
    updatedAt: now_iso
  };

  const file_path = resolvePresentationFilePath(paths, slug);
  await writeJsonAtomic(file_path, presentation);
  await upsertPresentationInIndex(paths, presentation);
  return presentation;
}

/**
 * Save edits to an existing presentation while keeping its folder `slug` immutable.
 */
export async function savePresentation(
  paths: DataPaths,
  input: SavePresentationInput
): Promise<Presentation> {
  const safe_slug = assertSafeSlug(input.slug);
  const title = input.title?.trim();
  if (!title) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Presentation title is required.'));
  }

  let existing: Presentation | null = null;
  try {
    existing = await readPresentation(paths, safe_slug);
  } catch {
    existing = null;
  }

  const now_iso = new Date().toISOString();
  const updated: Presentation = {
    schemaVersion: CURRENT_PRESENTATION_SCHEMA_VERSION,
    slug: safe_slug,
    title,
    tags: normalizeStringList(input.tags),
    collections: normalizeStringList(input.collections),
    ...(input.defaultTemplate?.trim() ? { defaultTemplate: input.defaultTemplate.trim() } : {}),
    sections: normalizeSections(input.sections, title),
    createdAt: existing?.createdAt ?? now_iso,
    updatedAt: now_iso,
    ...(existing?.lastPresentedAt ? { lastPresentedAt: existing.lastPresentedAt } : {})
  };

  await writeJsonAtomic(resolvePresentationFilePath(paths, safe_slug), updated);
  await upsertPresentationInIndex(paths, updated);
  return updated;
}

/**
 * Duplicate an existing presentation into a new unique slug with `(Copy)` title suffix.
 */
export async function duplicatePresentation(
  paths: DataPaths,
  slug: string
): Promise<Presentation> {
  const source = await readPresentation(paths, slug);
  const existing_slugs = await listExistingSlugs(paths);
  const copy_title = `${source.title} (Copy)`;
  const copy_slug = allocateUniqueSlug(copy_title, existing_slugs);
  const now_iso = new Date().toISOString();

  const copy: Presentation = {
    ...source,
    slug: copy_slug,
    title: copy_title,
    createdAt: now_iso,
    updatedAt: now_iso,
    lastPresentedAt: undefined
  };

  await writeJsonAtomic(resolvePresentationFilePath(paths, copy_slug), copy);
  await upsertPresentationInIndex(paths, copy);
  return copy;
}

/**
 * Delete a presentation folder under `presentations/<slug>/`.
 */
export async function deletePresentation(paths: DataPaths, slug: string): Promise<void> {
  const safe_slug = assertSafeSlug(slug);
  const dir = getPresentationDir(paths, safe_slug);
  await fs.rm(dir, { recursive: true, force: true });
  await removeSearchItem(paths, 'presentation', safe_slug);
}

/**
 * Update a presentation's collections list cleanly (trimmed, deduplicated).
 */
export async function setPresentationCollections(
  paths: DataPaths,
  slug: string,
  collections: string[]
): Promise<Presentation> {
  const existing = await readPresentation(paths, slug);
  return savePresentation(paths, {
    slug: existing.slug,
    title: existing.title,
    tags: existing.tags,
    collections,
    defaultTemplate: existing.defaultTemplate,
    sections: existing.sections
  });
}

/**
 * Convert an existing Song into an independent editable Presentation deck (preserving sections, lines, backgrounds, tags, collections).
 */
export async function convertSongToPresentation(
  paths: DataPaths,
  song_slug: string
): Promise<Presentation> {
  const song = await readSong(paths, song_slug);
  const deck = songToDeckItem(song, { emptySlide: 'none' });
  const existing_slugs = await listExistingSlugs(paths);
  const slug = allocateUniqueSlug(song.title, existing_slugs);
  const now_iso = new Date().toISOString();

  const presentation: Presentation = {
    schemaVersion: CURRENT_PRESENTATION_SCHEMA_VERSION,
    slug,
    title: song.title,
    tags: normalizeStringList(song.tags),
    collections: normalizeStringList(song.collections),
    ...(song.defaultTemplate ? { defaultTemplate: song.defaultTemplate } : {}),
    sections: normalizeSections(deck.sections, song.title),
    createdAt: now_iso,
    updatedAt: now_iso
  };

  await writeJsonAtomic(resolvePresentationFilePath(paths, slug), presentation);
  await upsertPresentationInIndex(paths, presentation);
  return presentation;
}
