/**
 * main/services/search -- SQLite FTS5 library search index (library.sqlite) over Songs and Presentations (M15).
 * Layer: main/services  Rank: 3  (imports shared/*, infra/{db,paths,json,error}; NEVER imports storage or presentations)
 * Invariant: library.sqlite is a rebuildable FTS5 index (unicode61 remove_diacritics 2, NFC queries); canonical files remain truth.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { parseLyricsText } from '../../shared/lyrics';
import type {
  Presentation,
  RebuildSearchIndexResult,
  RemoteSongHit,
  SearchItemKind,
  SearchLibraryHit,
  SearchLibraryResponse,
  Song,
  SongMeta,
  SongSummary
} from '../../shared/types';
import { closeSqliteDatabase, openSqliteDatabase } from '../infra/db';
import { AppFailure } from '../infra/error';
import { readJsonFile } from '../infra/json';
import type { DataPaths } from '../infra/paths';

export const SEARCH_DB_SCHEMA_VERSION = 1;
const REMOTE_SONG_SEARCH_LIMIT = 30;
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

interface IndexedRecord {
  itemKey: string;
  kind: SearchItemKind;
  slug: string;
  title: string;
  author: string;
  tags: string;
  body: string;
  stamp: string;
}

interface SearchRow {
  item_key: string;
  kind: SearchItemKind;
  slug: string;
  title: string;
  score: number;
}

function itemKey(kind: SearchItemKind, slug: string): string {
  return `${kind}:${slug}`;
}

function foldForPrefixCheck(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Build a safe FTS5 MATCH expression with NFC normalization and prefix matching per word token.
 * Returns null when the query contains no searchable word tokens.
 */
export function buildFtsMatchQuery(raw_query: string): string | null {
  const nfc_query = raw_query.normalize('NFC').trim();
  if (!nfc_query) {
    return null;
  }
  const tokens = nfc_query
    .split(/[\s"()*^:]+/)
    .map((token) => token.replace(/["*^:]/g, '').trim())
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return null;
  }
  return tokens.map((token) => `"${token}"*`).join(' ');
}

/**
 * Extract clean searchable text fields from a Song using the shared lyrics parser so
 * `[Section]`, `[Chord]`, `@note:`, and `@dwell:` directives are stripped before indexing.
 */
export function extractSongSearchFields(
  song: Pick<Song, 'slug' | 'title' | 'author' | 'tags' | 'lyricsRaw' | 'maxLinesPerSlide'>,
  stamp = ''
): IndexedRecord {
  const parsed = parseLyricsText(song.lyricsRaw, {
    maxLinesPerSlide: song.maxLinesPerSlide
  });
  const body = parsed.sections
    .flatMap((section) => section.slides.map((slide) => slide.lines.join(' ')))
    .join('\n');
  return {
    itemKey: itemKey('song', song.slug),
    kind: 'song',
    slug: song.slug,
    title: song.title,
    author: song.author ?? '',
    tags: song.tags.join(' '),
    body,
    stamp
  };
}

/**
 * Extract searchable title, tags, and slide text from a Presentation deck.
 */
export function extractPresentationSearchFields(
  presentation: Presentation,
  stamp = ''
): IndexedRecord {
  const slide_texts: string[] = [];
  for (const section of presentation.sections) {
    for (const slide of section.slides) {
      for (const line of slide.lines) {
        if (line.trim()) {
          slide_texts.push(line);
        }
      }
      for (const element of slide.elements ?? []) {
        if (element.type === 'text' && element.text) {
          slide_texts.push(element.text);
        }
      }
    }
  }
  return {
    itemKey: itemKey('presentation', presentation.slug),
    kind: 'presentation',
    slug: presentation.slug,
    title: presentation.title,
    author: '',
    tags: (presentation.tags ?? []).join(' '),
    body: slide_texts.join('\n'),
    stamp
  };
}

function initLibrarySearchSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS library_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_hashes (
      item_key TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      slug TEXT NOT NULL,
      stamp TEXT NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS library_fts USING fts5(
      item_key UNINDEXED,
      kind UNINDEXED,
      slug UNINDEXED,
      title,
      author,
      tags,
      body,
      tokenize = 'unicode61 remove_diacritics 2'
    );

    INSERT OR REPLACE INTO library_meta (key, value) VALUES ('schemaVersion', '${SEARCH_DB_SCHEMA_VERSION}');
    PRAGMA user_version = ${SEARCH_DB_SCHEMA_VERSION};
  `);
}

function isCorruptSqliteError(err: unknown): boolean {
  if (err instanceof AppFailure && err.appError.code === 'CORRUPT_DATA') {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /SQLITE_CORRUPT|SQLITE_NOTADB|database disk image is malformed|file is not a database|no such table/i.test(
    msg
  );
}

async function unlinkSearchDbFiles(db_path: string): Promise<void> {
  await Promise.all([
    fs.rm(db_path, { force: true }),
    fs.rm(`${db_path}-wal`, { force: true }),
    fs.rm(`${db_path}-shm`, { force: true })
  ]);
}

async function openWritableSearchDb(paths: DataPaths): Promise<Database.Database> {
  await fs.mkdir(paths.libraryDir, { recursive: true });
  const db = openSqliteDatabase(paths.libraryDb, { readonly: false, fileMustExist: false });
  const version = Number(db.pragma('user_version', { simple: true }) ?? 0);
  if (version !== SEARCH_DB_SCHEMA_VERSION) {
    initLibrarySearchSchema(db);
    return db;
  }
  const fts_exists = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'library_fts'")
    .get();
  if (!fts_exists) {
    initLibrarySearchSchema(db);
  }
  return db;
}

function upsertRecord(db: Database.Database, record: IndexedRecord): void {
  db.prepare('DELETE FROM library_fts WHERE item_key = ?').run(record.itemKey);
  db.prepare(
    'INSERT INTO library_fts (item_key, kind, slug, title, author, tags, body) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    record.itemKey,
    record.kind,
    record.slug,
    record.title,
    record.author,
    record.tags,
    record.body
  );
  db.prepare(
    'INSERT OR REPLACE INTO library_hashes (item_key, kind, slug, stamp) VALUES (?, ?, ?, ?)'
  ).run(record.itemKey, record.kind, record.slug, record.stamp);
}

function deleteRecord(db: Database.Database, item_key: string): void {
  db.prepare('DELETE FROM library_fts WHERE item_key = ?').run(item_key);
  db.prepare('DELETE FROM library_hashes WHERE item_key = ?').run(item_key);
}

async function readSongFromDisk(paths: DataPaths, slug: string): Promise<IndexedRecord | null> {
  if (!SAFE_SLUG_RE.test(slug)) {
    return null;
  }
  const folder = path.join(paths.songsDir, slug);
  const meta_path = path.join(folder, 'song.json');
  const lyrics_path = path.join(folder, 'lyrics.txt');
  try {
    const [meta_stat, lyrics_stat, meta_result, lyrics_raw] = await Promise.all([
      fs.stat(meta_path),
      fs.stat(lyrics_path),
      readJsonFile<SongMeta>(meta_path, 1, {}),
      fs.readFile(lyrics_path, 'utf8')
    ]);
    const meta = meta_result.data;
    if (!meta || typeof meta.title !== 'string') {
      return null;
    }
    const stamp = `${meta_stat.mtimeMs}:${meta_stat.size}|${lyrics_stat.mtimeMs}:${lyrics_stat.size}`;
    return extractSongSearchFields(
      {
        slug,
        title: meta.title,
        author: meta.author,
        maxLinesPerSlide: meta.maxLinesPerSlide ?? 2,
        tags: Array.isArray(meta.tags) ? meta.tags : [],
        lyricsRaw: lyrics_raw
      },
      stamp
    );
  } catch {
    return null;
  }
}

async function readPresentationFromDisk(
  paths: DataPaths,
  slug: string
): Promise<IndexedRecord | null> {
  if (!SAFE_SLUG_RE.test(slug)) {
    return null;
  }
  const deck_path = path.join(paths.presentationsDir, slug, 'presentation.json');
  try {
    const [deck_stat, deck_result] = await Promise.all([
      fs.stat(deck_path),
      readJsonFile<Presentation>(deck_path, 1, {})
    ]);
    const raw = deck_result.data;
    if (!raw || typeof raw.title !== 'string' || !Array.isArray(raw.sections)) {
      return null;
    }
    const stamp = `${deck_stat.mtimeMs}:${deck_stat.size}`;
    return extractPresentationSearchFields({ ...raw, slug }, stamp);
  } catch {
    return null;
  }
}

async function listSubdirSlugs(dir_path: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir_path, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory() && SAFE_SLUG_RE.test(entry.name))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

async function fileStampForSong(paths: DataPaths, slug: string): Promise<string | null> {
  const folder = path.join(paths.songsDir, slug);
  try {
    const [meta_stat, lyrics_stat] = await Promise.all([
      fs.stat(path.join(folder, 'song.json')),
      fs.stat(path.join(folder, 'lyrics.txt'))
    ]);
    return `${meta_stat.mtimeMs}:${meta_stat.size}|${lyrics_stat.mtimeMs}:${lyrics_stat.size}`;
  } catch {
    return null;
  }
}

async function fileStampForPresentation(paths: DataPaths, slug: string): Promise<string | null> {
  try {
    const deck_stat = await fs.stat(path.join(paths.presentationsDir, slug, 'presentation.json'));
    return `${deck_stat.mtimeMs}:${deck_stat.size}`;
  } catch {
    return null;
  }
}

/**
 * Rebuild `library.sqlite` from scratch by scanning all canonical songs and presentations on disk.
 * Side effect: unlinks any existing/corrupt `library.sqlite` and writes a fresh FTS5 index.
 */
export async function rebuildSearchIndex(paths: DataPaths): Promise<RebuildSearchIndexResult> {
  const started_at = Date.now();
  await unlinkSearchDbFiles(paths.libraryDb);

  const [song_slugs, presentation_slugs] = await Promise.all([
    listSubdirSlugs(paths.songsDir),
    listSubdirSlugs(paths.presentationsDir)
  ]);

  const song_records = (
    await Promise.all(song_slugs.map((slug) => readSongFromDisk(paths, slug)))
  ).filter((rec): rec is IndexedRecord => rec !== null);

  const presentation_records = (
    await Promise.all(presentation_slugs.map((slug) => readPresentationFromDisk(paths, slug)))
  ).filter((rec): rec is IndexedRecord => rec !== null);

  const db = await openWritableSearchDb(paths);
  try {
    const writeAll = db.transaction((records: IndexedRecord[]) => {
      for (const record of records) {
        upsertRecord(db, record);
      }
    });
    writeAll([...song_records, ...presentation_records]);
  } finally {
    closeSqliteDatabase(db);
  }

  return {
    songsIndexed: song_records.length,
    presentationsIndexed: presentation_records.length,
    durationMs: Date.now() - started_at
  };
}

/**
 * Incrementally synchronize `library.sqlite` with canonical files on disk (used at startup and after library relocation).
 * Rebuilds automatically if `library.sqlite` is missing or corrupt.
 */
export async function syncSearchIndex(paths: DataPaths): Promise<RebuildSearchIndexResult> {
  const started_at = Date.now();
  let db: Database.Database;
  try {
    db = await openWritableSearchDb(paths);
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      return rebuildSearchIndex(paths);
    }
    throw err;
  }

  try {
    const existing_rows = db
      .prepare('SELECT item_key, stamp FROM library_hashes')
      .all() as Array<{ item_key: string; stamp: string }>;
    const existing_stamps = new Map<string, string>(
      existing_rows.map((row) => [row.item_key, row.stamp])
    );

    const [song_slugs, presentation_slugs] = await Promise.all([
      listSubdirSlugs(paths.songsDir),
      listSubdirSlugs(paths.presentationsDir)
    ]);

    const live_keys = new Set<string>();
    const to_upsert: IndexedRecord[] = [];
    let songs_count = 0;
    let presentations_count = 0;

    for (const slug of song_slugs) {
      const key = itemKey('song', slug);
      const stamp = await fileStampForSong(paths, slug);
      if (!stamp) {
        continue;
      }
      live_keys.add(key);
      songs_count += 1;
      if (existing_stamps.get(key) !== stamp) {
        const record = await readSongFromDisk(paths, slug);
        if (record) {
          to_upsert.push(record);
        }
      }
    }

    for (const slug of presentation_slugs) {
      const key = itemKey('presentation', slug);
      const stamp = await fileStampForPresentation(paths, slug);
      if (!stamp) {
        continue;
      }
      live_keys.add(key);
      presentations_count += 1;
      if (existing_stamps.get(key) !== stamp) {
        const record = await readPresentationFromDisk(paths, slug);
        if (record) {
          to_upsert.push(record);
        }
      }
    }

    const to_delete: string[] = [];
    for (const key of existing_stamps.keys()) {
      if (!live_keys.has(key)) {
        to_delete.push(key);
      }
    }

    if (to_upsert.length > 0 || to_delete.length > 0) {
      const applySync = db.transaction(() => {
        for (const key of to_delete) {
          deleteRecord(db, key);
        }
        for (const record of to_upsert) {
          upsertRecord(db, record);
        }
      });
      applySync();
    }

    return {
      songsIndexed: songs_count,
      presentationsIndexed: presentations_count,
      durationMs: Date.now() - started_at
    };
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      closeSqliteDatabase(db);
      return rebuildSearchIndex(paths);
    }
    throw err;
  } finally {
    closeSqliteDatabase(db);
  }
}

/**
 * Incrementally upsert a single Song into `library.sqlite` after create/save/duplicate/metadata edits.
 * Side effect: opens or initializes `library.sqlite` and updates the song's FTS5 row.
 */
export async function upsertSongInIndex(paths: DataPaths, song: Song): Promise<void> {
  const stamp = (await fileStampForSong(paths, song.slug)) ?? '';
  const record = extractSongSearchFields(song, stamp);
  let db: Database.Database;
  try {
    db = await openWritableSearchDb(paths);
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      await rebuildSearchIndex(paths);
      return;
    }
    throw err;
  }

  try {
    upsertRecord(db, record);
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      closeSqliteDatabase(db);
      await rebuildSearchIndex(paths);
      return;
    }
    throw err;
  } finally {
    closeSqliteDatabase(db);
  }
}

/**
 * Incrementally upsert a single Presentation into `library.sqlite` after create/save/duplicate edits.
 * Side effect: opens or initializes `library.sqlite` and updates the presentation's FTS5 row.
 */
export async function upsertPresentationInIndex(
  paths: DataPaths,
  presentation: Presentation
): Promise<void> {
  const stamp = (await fileStampForPresentation(paths, presentation.slug)) ?? '';
  const record = extractPresentationSearchFields(presentation, stamp);
  let db: Database.Database;
  try {
    db = await openWritableSearchDb(paths);
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      await rebuildSearchIndex(paths);
      return;
    }
    throw err;
  }

  try {
    upsertRecord(db, record);
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      closeSqliteDatabase(db);
      await rebuildSearchIndex(paths);
      return;
    }
    throw err;
  } finally {
    closeSqliteDatabase(db);
  }
}

/**
 * Remove a deleted Song or Presentation from `library.sqlite`.
 */
export async function removeSearchItem(
  paths: DataPaths,
  kind: SearchItemKind,
  slug: string
): Promise<void> {
  let db: Database.Database;
  try {
    db = await openWritableSearchDb(paths);
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      await rebuildSearchIndex(paths);
      return;
    }
    throw err;
  }

  try {
    deleteRecord(db, itemKey(kind, slug));
  } catch (err) {
    if (isCorruptSqliteError(err)) {
      closeSqliteDatabase(db);
      await rebuildSearchIndex(paths);
      return;
    }
    throw err;
  } finally {
    closeSqliteDatabase(db);
  }
}

function runFtsQuery(
  db: Database.Database,
  match_expr: string,
  kind?: SearchItemKind
): SearchRow[] {
  const sql = kind
    ? `SELECT item_key, kind, slug, title, bm25(library_fts, 10.0, 4.0, 3.0, 1.0) AS score
       FROM library_fts
       WHERE library_fts MATCH ? AND kind = ?
       ORDER BY score ASC, title COLLATE NOCASE ASC`
    : `SELECT item_key, kind, slug, title, bm25(library_fts, 10.0, 4.0, 3.0, 1.0) AS score
       FROM library_fts
       WHERE library_fts MATCH ?
       ORDER BY score ASC, title COLLATE NOCASE ASC`;
  return (
    kind ? db.prepare(sql).all(match_expr, kind) : db.prepare(sql).all(match_expr)
  ) as SearchRow[];
}

/**
 * Query `library.sqlite` FTS5 index with NFC-normalized, diacritic-insensitive prefix matching.
 * Automatically builds or rebuilds `library.sqlite` if missing or corrupt.
 */
export async function querySearchIndex(
  paths: DataPaths,
  raw_query: string,
  kind?: SearchItemKind
): Promise<SearchLibraryResponse> {
  const match_expr = buildFtsMatchQuery(raw_query);
  if (!match_expr) {
    return { query: raw_query, songSlugs: [], presentationSlugs: [], hits: [] };
  }

  let rows: SearchRow[];
  try {
    const db = openSqliteDatabase(paths.libraryDb, { readonly: true, fileMustExist: true });
    try {
      rows = runFtsQuery(db, match_expr, kind);
    } finally {
      closeSqliteDatabase(db);
    }
  } catch (err) {
    if (
      isCorruptSqliteError(err) ||
      (err instanceof AppFailure && err.appError.code === 'NOT_FOUND')
    ) {
      await rebuildSearchIndex(paths);
      const db = openSqliteDatabase(paths.libraryDb, { readonly: true, fileMustExist: true });
      try {
        rows = runFtsQuery(db, match_expr, kind);
      } finally {
        closeSqliteDatabase(db);
      }
    } else {
      throw err;
    }
  }

  const prefix_needle = foldForPrefixCheck(raw_query);
  const ranked = rows
    .map((row) => {
      const title_key = foldForPrefixCheck(row.title);
      const prefix_tier = prefix_needle && title_key.startsWith(prefix_needle) ? 0 : 1;
      return { row, prefix_tier, title_key };
    })
    .sort(
      (a, b) =>
        a.prefix_tier - b.prefix_tier ||
        a.row.score - b.row.score ||
        a.title_key.localeCompare(b.title_key)
    );

  const song_slugs: string[] = [];
  const presentation_slugs: string[] = [];
  const hits: SearchLibraryHit[] = [];

  for (const { row } of ranked) {
    hits.push({ kind: row.kind, slug: row.slug, rank: row.score });
    if (row.kind === 'song') {
      song_slugs.push(row.slug);
    } else {
      presentation_slugs.push(row.slug);
    }
  }

  return {
    query: raw_query,
    songSlugs: song_slugs,
    presentationSlugs: presentation_slugs,
    hits
  };
}

/**
 * Search songs for the `M19` phone remote using the FTS5 index when `text` is non-blank,
 * returning up to `limit` non-corrupt `RemoteSongHit` entries in relevance order.
 */
export async function searchRemoteSongs(
  paths: DataPaths,
  songs: readonly SongSummary[],
  text: string,
  limit: number = REMOTE_SONG_SEARCH_LIMIT
): Promise<RemoteSongHit[]> {
  const by_slug = new Map<string, SongSummary>();
  for (const song of songs) {
    if (!song.corrupt) {
      by_slug.set(song.slug, song);
    }
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return [...by_slug.values()]
      .sort((a, b) => foldForPrefixCheck(a.title).localeCompare(foldForPrefixCheck(b.title)))
      .slice(0, Math.max(0, limit))
      .map((song) => ({
        slug: song.slug,
        title: song.title,
        ...(song.author ? { author: song.author } : {}),
        ...(song.key ? { key: song.key } : {})
      }));
  }

  const result = await querySearchIndex(paths, trimmed, 'song');
  const hits: RemoteSongHit[] = [];
  for (const slug of result.songSlugs) {
    const song = by_slug.get(slug);
    if (!song) {
      continue;
    }
    hits.push({
      slug: song.slug,
      title: song.title,
      ...(song.author ? { author: song.author } : {}),
      ...(song.key ? { key: song.key } : {})
    });
    if (hits.length >= limit) {
      break;
    }
  }
  return hits;
}
