/**
 * main/services/storage -- Canonical song folder storage (songs/<slug>/lyrics.txt + song.json), ASCII slug allocation, and resilient listing.
 * Layer: main/services  Rank: 4  (imports shared/*, infra/{paths,json,error}; never imports electron or infra/state)
 * Invariant: Canonical text/JSON lives per song slug; corrupt entries are flagged & skipped during listSongs without crashing.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { allocateUniqueSlug, parseLyricsText } from '../../shared/lyrics';
import type { MigrationStep } from '../../shared/migrate';
import type {
  BackgroundSpec,
  CreateSongInput,
  ImportSongInput,
  SaveSongInput,
  Song,
  SongListResult,
  SongMeta,
  SongSummary,
  UpdateSongPropertiesInput
} from '../../shared/types';
import { AppFailure, createAppError } from '../infra/error';
import { readJsonFile, writeJsonAtomic, writeTextAtomic } from '../infra/json';
import type { DataPaths } from '../infra/paths';
import { removeSearchItem, upsertSongInIndex } from './search';

export const CURRENT_SONG_SCHEMA_VERSION = 1;

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

const SONG_MIGRATORS: Record<number, MigrationStep> = {
  0: (data) => ({
    ...data,
    tags: Array.isArray(data.tags) ? data.tags : [],
    collections: Array.isArray(data.collections) ? data.collections : [],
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
    throw new AppFailure(createAppError('INVALID_INPUT', `Invalid song slug: "${slug}".`));
  }
  return trimmed;
}

function getSongDir(paths: DataPaths, slug: string): string {
  return path.join(paths.songsDir, slug);
}

/**
 * Resolve the canonical `song.json` path for Reveal in File Manager and diagnostics.
 */
export function resolveSongFilePath(paths: DataPaths, slug: string): string {
  const safe_slug = assertSafeSlug(slug);
  return path.join(getSongDir(paths, safe_slug), 'song.json');
}

function normalizeSlideBackgrounds(
  raw_map: Record<string, BackgroundSpec> | undefined
): Record<string, BackgroundSpec> | undefined {
  if (!raw_map || typeof raw_map !== 'object' || Array.isArray(raw_map)) {
    return undefined;
  }
  const normalized: Record<string, BackgroundSpec> = {};
  for (const [raw_key, spec] of Object.entries(raw_map)) {
    const key = raw_key.trim();
    if (
      !key ||
      !spec ||
      typeof spec !== 'object' ||
      (spec.kind !== 'image' && spec.kind !== 'video') ||
      typeof spec.src !== 'string' ||
      spec.src.trim().length === 0
    ) {
      continue;
    }
    normalized[key] = {
      kind: spec.kind,
      src: spec.src.trim(),
      ...(spec.fit ? { fit: spec.fit } : {}),
      ...(spec.muted !== undefined ? { muted: spec.muted } : {}),
      ...(spec.loop !== undefined ? { loop: spec.loop } : {})
    };
  }
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function validateAndNormalizeMeta(raw_meta: SongMeta, fallback_slug: string): SongMeta {
  const title = typeof raw_meta.title === 'string' ? raw_meta.title.trim() : '';
  if (!title) {
    throw new AppFailure(
      createAppError('CORRUPT_DATA', `Song "${fallback_slug}" has empty or missing title.`)
    );
  }
  const slide_backgrounds = normalizeSlideBackgrounds(raw_meta.slideBackgrounds);
  const arrangement = Array.isArray(raw_meta.arrangement)
    ? raw_meta.arrangement
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : undefined;
  return {
    ...raw_meta,
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug: fallback_slug,
    title,
    tags: Array.isArray(raw_meta.tags)
      ? raw_meta.tags.filter((item): item is string => typeof item === 'string')
      : [],
    collections: Array.isArray(raw_meta.collections)
      ? raw_meta.collections.filter((item): item is string => typeof item === 'string')
      : [],
    ...(arrangement && arrangement.length > 0 ? { arrangement } : { arrangement: undefined }),
    ...(slide_backgrounds ? { slideBackgrounds: slide_backgrounds } : { slideBackgrounds: undefined }),
    sectionTypes:
      raw_meta.sectionTypes &&
      typeof raw_meta.sectionTypes === 'object' &&
      !Array.isArray(raw_meta.sectionTypes)
        ? { ...raw_meta.sectionTypes }
        : undefined
  };
}

async function listExistingSlugs(songs_dir: string): Promise<Set<string>> {
  const slugs = new Set<string>();
  try {
    const entries = await fs.readdir(songs_dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        slugs.add(entry.name);
      }
    }
  } catch (err) {
    const node_err = err as NodeJS.ErrnoException;
    if (node_err.code !== 'ENOENT') {
      throw new AppFailure(
        createAppError(
          'IO_ERROR',
          `Failed to inspect songs directory: ${songs_dir}`,
          node_err.message
        ),
        err
      );
    }
  }
  return slugs;
}

function normalizeOptionalString(value: string | undefined): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeTags(raw_tags: readonly string[] | undefined): string[] {
  if (!Array.isArray(raw_tags)) {
    return [];
  }
  const result: string[] = [];
  const seen = new Set<string>();
  for (const tag of raw_tags) {
    if (typeof tag !== 'string') {
      continue;
    }
    const trimmed = tag.trim();
    if (!trimmed) {
      continue;
    }
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) {
      continue;
    }
    seen.add(lower);
    result.push(trimmed);
  }
  return result;
}

function buildSongFromFiles(meta: SongMeta, lyrics_raw: string): Song {
  const parsed = parseLyricsText(lyrics_raw, {
    maxLinesPerSlide: meta.maxLinesPerSlide,
    sectionTypes: meta.sectionTypes,
    titleFallback: meta.title
  });
  return {
    ...meta,
    title: meta.title || parsed.title,
    author: normalizeOptionalString(meta.author),
    key: normalizeOptionalString(meta.key),
    ccli: normalizeOptionalString(meta.ccli),
    copyright: normalizeOptionalString(meta.copyright),
    lyricsRaw: lyrics_raw,
    sections: parsed.sections
  };
}

function normalizeMaxLinesPerSlide(raw_value: number | undefined, fallback: number): number {
  if (raw_value === undefined) {
    return fallback;
  }
  if (!Number.isInteger(raw_value) || raw_value < 1 || raw_value > 20) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'maxLinesPerSlide must be an integer between 1 and 20.')
    );
  }
  return raw_value;
}

/**
 * List all songs under `paths.songsDir`, flagging and skipping corrupt entries without failing startup.
 * Side effect: reads disk directory and song files; never writes disk.
 */
export async function listSongs(paths: DataPaths): Promise<SongListResult> {
  const existing_slugs = await listExistingSlugs(paths.songsDir);
  if (existing_slugs.size === 0) {
    return { songs: [], corruptCount: 0 };
  }

  const summaries: SongSummary[] = [];
  let corrupt_count = 0;

  for (const slug of existing_slugs) {
    const song_dir = getSongDir(paths, slug);
    const meta_path = path.join(song_dir, 'song.json');
    const lyrics_path = path.join(song_dir, 'lyrics.txt');

    try {
      const { data: raw_meta } = await readJsonFile<SongMeta>(
        meta_path,
        CURRENT_SONG_SCHEMA_VERSION,
        SONG_MIGRATORS
      );
      const meta = validateAndNormalizeMeta(raw_meta, slug);
      const lyrics_raw = await fs.readFile(lyrics_path, 'utf8');
      const song = buildSongFromFiles(meta, lyrics_raw);
      const slide_count = song.sections.reduce((acc, sec) => acc + sec.slides.length, 0);

      summaries.push({
        slug: song.slug,
        title: song.title,
        ...(song.author ? { author: song.author } : {}),
        ...(song.key ? { key: song.key } : {}),
        ...(song.ccli ? { ccli: song.ccli } : {}),
        tags: [...song.tags],
        collections: [...song.collections],
        slideCount: slide_count,
        ...(song.lastPresentedAt ? { lastPresentedAt: song.lastPresentedAt } : {}),
        corrupt: false
      });
    } catch (err) {
      corrupt_count += 1;
      const error_message = err instanceof Error ? err.message : String(err);
      summaries.push({
        slug,
        title: slug,
        tags: [],
        collections: [],
        slideCount: 0,
        corrupt: true,
        errorMessage: error_message
      });
    }
  }

  summaries.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  return { songs: summaries, corruptCount: corrupt_count };
}

/**
 * Read and parse a complete song folder (`song.json` + `lyrics.txt`) by `slug`.
 */
export async function readSong(paths: DataPaths, slug: string): Promise<Song> {
  const safe_slug = assertSafeSlug(slug);
  const song_dir = getSongDir(paths, safe_slug);
  const meta_path = path.join(song_dir, 'song.json');
  const lyrics_path = path.join(song_dir, 'lyrics.txt');

  const { data: raw_meta } = await readJsonFile<SongMeta>(
    meta_path,
    CURRENT_SONG_SCHEMA_VERSION,
    SONG_MIGRATORS
  );
  const meta = validateAndNormalizeMeta(raw_meta, safe_slug);

  let lyrics_raw: string;
  try {
    lyrics_raw = await fs.readFile(lyrics_path, 'utf8');
  } catch (err) {
    const node_err = err as NodeJS.ErrnoException;
    if (node_err.code === 'ENOENT') {
      throw new AppFailure(
        createAppError(
          'NOT_FOUND',
          `Lyrics file missing for song "${safe_slug}".`,
          node_err.message
        ),
        err
      );
    }
    throw new AppFailure(
      createAppError(
        'IO_ERROR',
        `Failed to read lyrics for song "${safe_slug}".`,
        node_err.message
      ),
      err
    );
  }

  return buildSongFromFiles(meta, lyrics_raw);
}

/**
 * Import raw/pasted or dropped `.txt` lyrics into a new canonical `songs/<slug>/` folder.
 * Side effect: creates `songs/<slug>/lyrics.txt` and `songs/<slug>/song.json` atomically.
 */
export async function importSong(
  paths: DataPaths,
  input: ImportSongInput,
  default_max_lines: number = 2
): Promise<Song> {
  const raw_lyrics = typeof input.lyricsText === 'string' ? input.lyricsText : '';
  if (raw_lyrics.trim().length === 0) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Lyrics text cannot be empty.'));
  }

  const max_lines = normalizeMaxLinesPerSlide(input.maxLinesPerSlide, default_max_lines);
  const parsed = parseLyricsText(raw_lyrics, {
    maxLinesPerSlide: max_lines,
    sectionTypes: input.sectionTypes,
    titleFallback: input.titleFallback
  });

  const existing_slugs = await listExistingSlugs(paths.songsDir);
  const slug = allocateUniqueSlug(parsed.title, existing_slugs);
  const meta: SongMeta = {
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug,
    title: parsed.title,
    ...(parsed.author ? { author: parsed.author } : {}),
    ...(parsed.key ? { key: parsed.key } : {}),
    ...(parsed.ccli ? { ccli: parsed.ccli } : {}),
    ...(parsed.copyright ? { copyright: parsed.copyright } : {}),
    tags: [],
    collections: [],
    maxLinesPerSlide: max_lines,
    ...(input.sectionTypes ? { sectionTypes: { ...input.sectionTypes } } : {})
  };

  const song_dir = getSongDir(paths, slug);
  await writeTextAtomic(path.join(song_dir, 'lyrics.txt'), raw_lyrics);
  await writeJsonAtomic(path.join(song_dir, 'song.json'), meta);

  const created = buildSongFromFiles(meta, raw_lyrics);
  await upsertSongInIndex(paths, created);
  return created;
}

/**
 * Create a new canonical song (`songs/<slug>/lyrics.txt` + `song.json`) from a title and/or lyrics plus optional metadata & tags.
 * Side effect: allocates an ASCII unique slug (`-2`/`-3` on collisions) and writes both canonical files atomically.
 */
export async function createNewSong(
  paths: DataPaths,
  input: CreateSongInput,
  default_max_lines: number = 2
): Promise<Song> {
  const explicit_title = typeof input.title === 'string' ? input.title.trim() : '';
  const custom_lyrics = typeof input.lyricsText === 'string' ? input.lyricsText : '';
  const has_lyrics = custom_lyrics.trim().length > 0;
  if (!explicit_title && !has_lyrics) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'Song title or lyrics cannot be empty.')
    );
  }

  const max_lines = normalizeMaxLinesPerSlide(input.maxLinesPerSlide, default_max_lines);
  const lyrics_raw = has_lyrics ? custom_lyrics : `Title: ${explicit_title}\n\n[Verse 1]\n`;

  const parsed = parseLyricsText(lyrics_raw, {
    maxLinesPerSlide: max_lines,
    titleFallback: explicit_title || undefined
  });

  // Explicit form inputs override metadata headers parsed from pasted/dropped lyrics.
  const resolved_title = explicit_title || parsed.title;
  const author = normalizeOptionalString(input.author) ?? normalizeOptionalString(parsed.author);
  const key = normalizeOptionalString(input.key) ?? normalizeOptionalString(parsed.key);
  const ccli = normalizeOptionalString(input.ccli) ?? normalizeOptionalString(parsed.ccli);
  const copyright =
    normalizeOptionalString(input.copyright) ?? normalizeOptionalString(parsed.copyright);
  const tags = normalizeTags(input.tags);

  const existing_slugs = await listExistingSlugs(paths.songsDir);
  const slug = allocateUniqueSlug(resolved_title, existing_slugs);
  const meta: SongMeta = {
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug,
    title: resolved_title,
    ...(author ? { author } : {}),
    ...(key ? { key } : {}),
    ...(ccli ? { ccli } : {}),
    ...(copyright ? { copyright } : {}),
    tags,
    collections: [],
    maxLinesPerSlide: max_lines
  };

  const song_dir = getSongDir(paths, slug);
  await writeTextAtomic(path.join(song_dir, 'lyrics.txt'), lyrics_raw);
  await writeJsonAtomic(path.join(song_dir, 'song.json'), meta);

  const created = buildSongFromFiles(meta, lyrics_raw);
  await upsertSongInIndex(paths, created);
  return created;
}

/**
 * Update editable metadata properties (`title / author / ccli / key / copyright / tags / maxLinesPerSlide`)
 * in `songs/<slug>/song.json` while keeping the folder `slug` immutable across title renames.
 */
export async function updateSongProperties(
  paths: DataPaths,
  input: UpdateSongPropertiesInput
): Promise<Song> {
  const safe_slug = assertSafeSlug(input.slug);
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Song title cannot be empty.'));
  }

  const current = await readSong(paths, safe_slug);
  const max_lines = normalizeMaxLinesPerSlide(
    input.maxLinesPerSlide,
    current.maxLinesPerSlide ?? 2
  );
  const author = normalizeOptionalString(input.author);
  const ccli = normalizeOptionalString(input.ccli);
  const key = normalizeOptionalString(input.key);
  const copyright = normalizeOptionalString(input.copyright);
  const tags = normalizeTags(input.tags);

  const next_meta: SongMeta = {
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug: current.slug,
    title,
    ...(author ? { author } : {}),
    ...(ccli ? { ccli } : {}),
    ...(key ? { key } : {}),
    ...(copyright ? { copyright } : {}),
    ...(current.transpose !== undefined ? { transpose: current.transpose } : {}),
    ...(current.capo !== undefined ? { capo: current.capo } : {}),
    tags,
    collections: [...current.collections],
    ...(current.defaultTemplate ? { defaultTemplate: current.defaultTemplate } : {}),
    ...(current.arrangement ? { arrangement: [...current.arrangement] } : {}),
    ...(current.lastBackground !== undefined ? { lastBackground: current.lastBackground } : {}),
    ...(current.slideBackgrounds ? { slideBackgrounds: { ...current.slideBackgrounds } } : {}),
    ...(current.lastPresentedAt ? { lastPresentedAt: current.lastPresentedAt } : {}),
    maxLinesPerSlide: max_lines,
    ...(current.sectionTypes ? { sectionTypes: { ...current.sectionTypes } } : {})
  };

  await writeJsonAtomic(path.join(getSongDir(paths, current.slug), 'song.json'), next_meta);
  const updated = buildSongFromFiles(next_meta, current.lyricsRaw);
  await upsertSongInIndex(paths, updated);
  return updated;
}

/**
 * Persist updated metadata and `lyricsRaw` for an existing song slug.
 * Side effect: writes `lyrics.txt` and `song.json` atomically.
 */
export async function saveSong(paths: DataPaths, input: SaveSongInput): Promise<Song> {
  const safe_slug = assertSafeSlug(input.slug);
  const title = typeof input.meta.title === 'string' ? input.meta.title.trim() : '';
  if (!title) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Song title cannot be empty.'));
  }

  const max_lines = normalizeMaxLinesPerSlide(input.meta.maxLinesPerSlide, 2);
  const meta: SongMeta = {
    ...input.meta,
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug: safe_slug,
    title,
    maxLinesPerSlide: max_lines,
    tags: Array.isArray(input.meta.tags) ? [...input.meta.tags] : [],
    collections: Array.isArray(input.meta.collections) ? [...input.meta.collections] : [],
    slideBackgrounds: normalizeSlideBackgrounds(input.meta.slideBackgrounds),
    sectionTypes: input.meta.sectionTypes ? { ...input.meta.sectionTypes } : undefined
  };

  const song_dir = getSongDir(paths, safe_slug);
  await writeTextAtomic(path.join(song_dir, 'lyrics.txt'), input.lyricsRaw);
  await writeJsonAtomic(path.join(song_dir, 'song.json'), meta);

  const updated = buildSongFromFiles(meta, input.lyricsRaw);
  await upsertSongInIndex(paths, updated);
  return updated;
}

/**
 * Duplicate an existing song to a new collision-free slug preserving metadata and `lyrics.txt`.
 */
export async function duplicateSong(paths: DataPaths, slug: string): Promise<Song> {
  const source = await readSong(paths, slug);
  const existing_slugs = await listExistingSlugs(paths.songsDir);
  const copy_slug = allocateUniqueSlug(source.title, existing_slugs);

  const meta: SongMeta = {
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug: copy_slug,
    title: source.title,
    ...(source.author ? { author: source.author } : {}),
    ...(source.ccli ? { ccli: source.ccli } : {}),
    ...(source.key ? { key: source.key } : {}),
    ...(source.copyright ? { copyright: source.copyright } : {}),
    ...(source.transpose !== undefined ? { transpose: source.transpose } : {}),
    ...(source.capo !== undefined ? { capo: source.capo } : {}),
    tags: [...source.tags],
    collections: [...source.collections],
    ...(source.defaultTemplate ? { defaultTemplate: source.defaultTemplate } : {}),
    ...(source.arrangement ? { arrangement: [...source.arrangement] } : {}),
    ...(source.lastBackground !== undefined ? { lastBackground: source.lastBackground } : {}),
    ...(source.slideBackgrounds ? { slideBackgrounds: { ...source.slideBackgrounds } } : {}),
    ...(source.maxLinesPerSlide !== undefined ? { maxLinesPerSlide: source.maxLinesPerSlide } : {}),
    ...(source.sectionTypes ? { sectionTypes: { ...source.sectionTypes } } : {})
  };

  const copy_dir = getSongDir(paths, copy_slug);
  await writeTextAtomic(path.join(copy_dir, 'lyrics.txt'), source.lyricsRaw);
  await writeJsonAtomic(path.join(copy_dir, 'song.json'), meta);

  const duplicated = buildSongFromFiles(meta, source.lyricsRaw);
  await upsertSongInIndex(paths, duplicated);
  return duplicated;
}

/**
 * Update and persist a single section label's assigned type inside `songs/<slug>/song.json`.
 */
export async function updateSongSectionType(
  paths: DataPaths,
  slug: string,
  section_label: string,
  type_id: string
): Promise<Song> {
  const safe_label = typeof section_label === 'string' ? section_label.trim() : '';
  const safe_type = typeof type_id === 'string' ? type_id.trim() : '';
  if (!safe_label || !safe_type) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'Section label and section type must be non-empty.')
    );
  }

  const current = await readSong(paths, slug);
  const next_section_types: Record<string, string> = {
    ...(current.sectionTypes ?? {}),
    [safe_label]: safe_type
  };
  const next_meta: SongMeta = {
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION,
    slug: current.slug,
    title: current.title,
    ...(current.author ? { author: current.author } : {}),
    ...(current.ccli ? { ccli: current.ccli } : {}),
    ...(current.key ? { key: current.key } : {}),
    ...(current.copyright ? { copyright: current.copyright } : {}),
    ...(current.transpose !== undefined ? { transpose: current.transpose } : {}),
    ...(current.capo !== undefined ? { capo: current.capo } : {}),
    tags: [...current.tags],
    collections: [...current.collections],
    ...(current.defaultTemplate ? { defaultTemplate: current.defaultTemplate } : {}),
    ...(current.arrangement ? { arrangement: [...current.arrangement] } : {}),
    ...(current.lastBackground !== undefined ? { lastBackground: current.lastBackground } : {}),
    ...(current.slideBackgrounds ? { slideBackgrounds: { ...current.slideBackgrounds } } : {}),
    ...(current.lastPresentedAt ? { lastPresentedAt: current.lastPresentedAt } : {}),
    ...(current.maxLinesPerSlide !== undefined
      ? { maxLinesPerSlide: current.maxLinesPerSlide }
      : {}),
    sectionTypes: next_section_types
  };

  await writeJsonAtomic(path.join(getSongDir(paths, current.slug), 'song.json'), next_meta);
  const updated = buildSongFromFiles(next_meta, current.lyricsRaw);
  await upsertSongInIndex(paths, updated);
  return updated;
}

/** Rewrite `song.json` for `slug` with `patch` applied, keeping every other stored field. */
async function patchSongMeta(
  paths: DataPaths,
  slug: string,
  patch: Partial<SongMeta>
): Promise<Song> {
  const current = await readSong(paths, assertSafeSlug(slug));
  // lyricsRaw and sections are derived from lyrics.txt and must never be written into song.json.
  const { lyricsRaw: lyrics_raw, sections, ...current_meta } = current;
  void sections;
  const next_meta: SongMeta = {
    ...current_meta,
    ...patch,
    schemaVersion: CURRENT_SONG_SCHEMA_VERSION
  };
  await writeJsonAtomic(path.join(getSongDir(paths, current.slug), 'song.json'), next_meta);
  const updated = buildSongFromFiles(next_meta, lyrics_raw);
  await upsertSongInIndex(paths, updated);
  return updated;
}

/**
 * Record that `slug` just went live (`lastPresentedAt` = `now`, ISO) for the Library `Recent` filter.
 * Side effect: rewrites `song.json` atomically; throws `AppFailure('NOT_FOUND')` for unknown slugs.
 */
export async function markSongPresented(
  paths: DataPaths,
  slug: string,
  now: Date = new Date()
): Promise<Song> {
  return patchSongMeta(paths, slug, { lastPresentedAt: now.toISOString() });
}

/**
 * Replace a song's collections (trimmed, empty dropped, case-insensitive duplicates removed).
 * Side effect: rewrites `song.json` atomically; throws `AppFailure('NOT_FOUND')` for unknown slugs.
 */
export async function setSongCollections(
  paths: DataPaths,
  slug: string,
  collections: readonly string[]
): Promise<Song> {
  return patchSongMeta(paths, slug, { collections: normalizeTags(collections) });
}

/**
 * Update or clear a song's custom playback `arrangement` sequence in `songs/<slug>/song.json`.
 * Passing `null` or an empty array resets to the canonical `lyrics.txt` section order.
 */
export async function updateSongArrangement(
  paths: DataPaths,
  slug: string,
  arrangement: readonly string[] | null
): Promise<Song> {
  const cleaned =
    arrangement && Array.isArray(arrangement)
      ? arrangement.map((entry) => entry.trim()).filter((entry) => entry.length > 0)
      : [];
  return patchSongMeta(paths, slug, {
    arrangement: cleaned.length > 0 ? cleaned : undefined
  });
}

/**
 * Assign or clear a per-slide background (`"<section label>#<n>"` -> `BackgroundSpec`) in `songs/<slug>/song.json`.
 * Existing entries for other slides/sections stay intact across lyric edits and reorders.
 */
export async function setSongSlideBackground(
  paths: DataPaths,
  slug: string,
  slide_key: string,
  background: BackgroundSpec | null
): Promise<Song> {
  const trimmed_key = typeof slide_key === 'string' ? slide_key.trim() : '';
  if (!trimmed_key) {
    throw new AppFailure(createAppError('INVALID_INPUT', 'Slide background key cannot be empty.'));
  }
  const current = await readSong(paths, assertSafeSlug(slug));
  const next_map: Record<string, BackgroundSpec> = { ...(current.slideBackgrounds ?? {}) };
  if (background === null) {
    delete next_map[trimmed_key];
  } else {
    if (
      (background.kind !== 'image' && background.kind !== 'video') ||
      typeof background.src !== 'string' ||
      background.src.trim().length === 0
    ) {
      throw new AppFailure(createAppError('INVALID_INPUT', 'Invalid slide background media spec.'));
    }
    next_map[trimmed_key] = {
      kind: background.kind,
      src: background.src.trim(),
      ...(background.fit ? { fit: background.fit } : {}),
      ...(background.muted !== undefined ? { muted: background.muted } : {}),
      ...(background.loop !== undefined ? { loop: background.loop } : {})
    };
  }
  return patchSongMeta(paths, slug, {
    slideBackgrounds: Object.keys(next_map).length > 0 ? next_map : undefined
  });
}

/**
 * Delete the canonical song folder `songs/<slug>/`.
 * Side effect: throws `AppFailure('NOT_FOUND')` if the folder does not exist.
 */
export async function deleteSong(paths: DataPaths, slug: string): Promise<void> {
  const safe_slug = assertSafeSlug(slug);
  const song_dir = getSongDir(paths, safe_slug);

  try {
    await fs.stat(song_dir);
  } catch (err) {
    const node_err = err as NodeJS.ErrnoException;
    if (node_err.code === 'ENOENT') {
      throw new AppFailure(
        createAppError('NOT_FOUND', `Song not found: "${safe_slug}".`, node_err.message),
        err
      );
    }
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to inspect song folder: ${song_dir}`, node_err.message),
      err
    );
  }

  await fs.rm(song_dir, { recursive: true, force: false });
  await removeSearchItem(paths, 'song', safe_slug);
}
