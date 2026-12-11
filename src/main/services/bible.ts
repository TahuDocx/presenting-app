/**
 * main/services/bible -- First-run bundled SQLite Bible provisioning, accent-insensitive reference parser, and read-only scripture queries.
 * Layer: main/services  Rank: 3  (imports shared/types, infra/{db,paths,error}, node:fs, node:path; never imports electron or infra/state)
 * Invariant: Book resolution is driven exclusively by each database's own `books` table; corrupt `.sqlite` files are skipped without crashing.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  BibleBook,
  BibleLookupResult,
  BibleTranslationInfo,
  BibleVerse,
  ParsedBibleReference
} from '../../shared/types';
import {
  closeSqliteDatabase,
  openSqliteDatabase,
  validateBibleDatabase
} from '../infra/db';
import { AppFailure, createAppError } from '../infra/error';
import type { DataPaths } from '../infra/paths';

const SAFE_TRANSLATION_ID_RE = /^[a-z0-9][a-z0-9_-]*$/;
const COLON_REF_RE = /^(.*?)\s+(\d+)\s*:\s*(\d+)(?:\s*-\s*(\d+))?$/;
const CHAPTER_OR_SINGLE_VERSE_REF_RE = /^(.*?)\s+(\d+)(?:\s*-\s*(\d+))?$/;

function assertSafeTranslationId(translation_id: string): string {
  const trimmed = typeof translation_id === 'string' ? translation_id.trim().toLowerCase() : '';
  if (
    !trimmed ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    !SAFE_TRANSLATION_ID_RE.test(trimmed)
  ) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', `Invalid Bible translation id: "${translation_id}".`)
    );
  }
  return trimmed;
}

function resolveBibleDbPath(paths: DataPaths, translation_id: string): string {
  const safe_id = assertSafeTranslationId(translation_id);
  return path.join(paths.biblesDir, `${safe_id}.sqlite`);
}

/**
 * Copy missing pre-built `.sqlite` Bible files from `bundled_bibles_dir` into `paths.biblesDir` on first launch.
 * Side effect: writes `<biblesDir>/<name>.sqlite` atomically via temp file + rename; never overwrites existing files.
 */
export async function ensureBundledBibles(
  paths: DataPaths,
  bundled_bibles_dir: string
): Promise<string[]> {
  let bundled_entries: Array<{ name: string; isFile: () => boolean }>;
  try {
    bundled_entries = await fs.readdir(bundled_bibles_dir, { withFileTypes: true });
  } catch (err) {
    const node_err = err as NodeJS.ErrnoException;
    if (node_err.code === 'ENOENT') {
      return [];
    }
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to read bundled Bibles directory: ${bundled_bibles_dir}`, node_err.message),
      err
    );
  }

  const sqlite_files = bundled_entries.filter(
    (entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.sqlite')
  );
  if (sqlite_files.length === 0) {
    return [];
  }

  await fs.mkdir(paths.biblesDir, { recursive: true });
  const copied: string[] = [];

  for (const entry of sqlite_files) {
    const source_path = path.join(bundled_bibles_dir, entry.name);
    const dest_path = path.join(paths.biblesDir, entry.name);

    try {
      await fs.stat(dest_path);
      continue;
    } catch (err) {
      const node_err = err as NodeJS.ErrnoException;
      if (node_err.code !== 'ENOENT') {
        throw new AppFailure(
          createAppError('IO_ERROR', `Failed to inspect Bible destination: ${dest_path}`, node_err.message),
          err
        );
      }
    }

    const temp_path = `${dest_path}.tmp.${process.pid}.${Date.now()}`;
    try {
      await fs.copyFile(source_path, temp_path);
      await fs.rename(temp_path, dest_path);
      copied.push(entry.name);
    } catch (err) {
      await fs.rm(temp_path, { force: true }).catch(() => undefined);
      const detail = err instanceof Error ? err.message : String(err);
      throw new AppFailure(
        createAppError('IO_ERROR', `Failed to provision bundled Bible "${entry.name}".`, detail),
        err
      );
    }
  }

  return copied;
}

/**
 * Fold diacritics, punctuation, Roman numerals, and whitespace for accent/case-insensitive Bible book lookup.
 */
export function normalizeBibleLookupToken(raw: string): string {
  const folded = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!folded) {
    return '';
  }

  return folded
    .replace(/^(?:iii|third|3rd)\s+/, '3 ')
    .replace(/^(?:ii|second|2nd)\s+/, '2 ')
    .replace(/^(?:i|first|1st)\s+/, '1 ')
    .replace(/^([123])([a-z])/, '$1 $2');
}

function getBookTokens(book: BibleBook): string[] {
  const raw_tokens = [book.name, book.shortName, ...book.aliases];
  const normalized = new Set<string>();
  for (const token of raw_tokens) {
    const clean = normalizeBibleLookupToken(token);
    if (clean) {
      normalized.add(clean);
    }
  }
  return Array.from(normalized);
}

function resolveBookByToken(raw_book_query: string, books: readonly BibleBook[]): BibleBook | null {
  const query_token = normalizeBibleLookupToken(raw_book_query);
  if (!query_token) {
    return null;
  }
  const query_compact = query_token.replace(/\s+/g, '');

  const exact_matches: BibleBook[] = [];
  for (const book of books) {
    const tokens = getBookTokens(book);
    if (
      tokens.some((token) => token === query_token || token.replace(/\s+/g, '') === query_compact)
    ) {
      exact_matches.push(book);
    }
  }
  if (exact_matches.length === 1) {
    return exact_matches[0];
  }
  if (exact_matches.length > 1) {
    return null;
  }

  if (query_compact.length < 2) {
    return null;
  }

  const prefix_matches: BibleBook[] = [];
  for (const book of books) {
    const tokens = getBookTokens(book);
    if (
      tokens.some(
        (token) =>
          token.startsWith(query_token) || token.replace(/\s+/g, '').startsWith(query_compact)
      )
    ) {
      prefix_matches.push(book);
    }
  }

  return prefix_matches.length === 1 ? prefix_matches[0] : null;
}

/**
 * Parse a typed scripture reference (`John 3:16-18`, `Jude 24`, `Psalm 23`, `Génesis 1:1`) against a translation's book table.
 */
export function parseReference(
  raw_query: string,
  books: readonly BibleBook[]
): ParsedBibleReference | null {
  if (typeof raw_query !== 'string' || books.length === 0) {
    return null;
  }

  const normalized_query = raw_query
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized_query) {
    return null;
  }

  const colon_match = COLON_REF_RE.exec(normalized_query);
  if (colon_match) {
    const book = resolveBookByToken(colon_match[1], books);
    if (!book) {
      return null;
    }
    const chapter = Number.parseInt(colon_match[2], 10);
    const verse_start = Number.parseInt(colon_match[3], 10);
    const verse_end = colon_match[4] ? Number.parseInt(colon_match[4], 10) : undefined;

    if (
      !Number.isInteger(chapter) ||
      chapter < 1 ||
      chapter > book.chapterCount ||
      !Number.isInteger(verse_start) ||
      verse_start < 1 ||
      (verse_end !== undefined && (!Number.isInteger(verse_end) || verse_end < verse_start))
    ) {
      return null;
    }

    const ref_suffix = verse_end !== undefined ? `${verse_start}-${verse_end}` : `${verse_start}`;
    return {
      bookId: book.id,
      bookName: book.name,
      chapter,
      verseStart: verse_start,
      verseEnd: verse_end,
      wholeChapter: false,
      normalizedRef: `${book.name} ${chapter}:${ref_suffix}`
    };
  }

  const chapter_match = CHAPTER_OR_SINGLE_VERSE_REF_RE.exec(normalized_query);
  if (!chapter_match) {
    return null;
  }

  const book = resolveBookByToken(chapter_match[1], books);
  if (!book) {
    return null;
  }

  const num1 = Number.parseInt(chapter_match[2], 10);
  const num2 = chapter_match[3] ? Number.parseInt(chapter_match[3], 10) : undefined;
  if (!Number.isInteger(num1) || num1 < 1) {
    return null;
  }

  // Single-chapter books (e.g. Jude) accept `Jude 24` and `Jude 24-25`, while `Jude 1` selects the whole chapter.
  if (book.chapterCount === 1 && (num2 !== undefined || num1 > 1)) {
    if (num2 !== undefined && (!Number.isInteger(num2) || num2 < num1)) {
      return null;
    }
    const ref_suffix = num2 !== undefined ? `${num1}-${num2}` : `${num1}`;
    return {
      bookId: book.id,
      bookName: book.name,
      chapter: 1,
      verseStart: num1,
      verseEnd: num2,
      wholeChapter: false,
      normalizedRef: `${book.name} 1:${ref_suffix}`
    };
  }

  if (num2 !== undefined || num1 > book.chapterCount) {
    return null;
  }

  return {
    bookId: book.id,
    bookName: book.name,
    chapter: num1,
    verseStart: 1,
    wholeChapter: true,
    normalizedRef: `${book.name} ${num1}`
  };
}

function readMetaMap(db_path: string): {
  meta: Map<string, string>;
  bookCount: number;
} {
  const db = openSqliteDatabase(db_path, { readonly: true, fileMustExist: true });
  try {
    validateBibleDatabase(db);
    const meta_rows = db.prepare('SELECT key, value FROM meta').all() as Array<{
      key: string;
      value: string;
    }>;
    const book_count_row = db.prepare('SELECT COUNT(*) AS cnt FROM books').get() as { cnt: number };
    const meta = new Map<string, string>();
    for (const row of meta_rows) {
      meta.set(row.key, row.value);
    }
    return { meta, bookCount: book_count_row.cnt };
  } finally {
    closeSqliteDatabase(db);
  }
}

/**
 * List valid `.sqlite` Bible translations installed under `paths.biblesDir`, skipping any corrupt files gracefully.
 */
export async function listBibleTranslations(paths: DataPaths): Promise<BibleTranslationInfo[]> {
  let entries: Array<{ name: string; isFile: () => boolean }>;
  try {
    entries = await fs.readdir(paths.biblesDir, { withFileTypes: true });
  } catch (err) {
    const node_err = err as NodeJS.ErrnoException;
    if (node_err.code === 'ENOENT') {
      return [];
    }
    throw new AppFailure(
      createAppError('IO_ERROR', `Failed to read Bibles folder: ${paths.biblesDir}`, node_err.message),
      err
    );
  }

  const translations: BibleTranslationInfo[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.sqlite')) {
      continue;
    }
    const raw_id = entry.name.slice(0, -'.sqlite'.length).toLowerCase();
    if (!SAFE_TRANSLATION_ID_RE.test(raw_id)) {
      continue;
    }

    const db_path = path.join(paths.biblesDir, entry.name);
    try {
      const { meta, bookCount } = readMetaMap(db_path);
      if (bookCount === 0) {
        continue;
      }
      const abbreviation = meta.get('abbreviation')?.trim() || raw_id.toUpperCase();
      const name = meta.get('name')?.trim() || abbreviation;
      const language = meta.get('language')?.trim() || 'en';
      translations.push({
        id: raw_id,
        name,
        abbreviation,
        language,
        bookCount
      });
    } catch {
      // Skip corrupt or incompatible SQLite files cleanly so valid Bibles still load.
    }
  }

  const priority = (id: string): number => (id === 'kjv' ? 0 : id === 'web' ? 1 : 2);
  translations.sort((a, b) => {
    const rank_diff = priority(a.id) - priority(b.id);
    return rank_diff !== 0 ? rank_diff : a.name.localeCompare(b.name);
  });

  return translations;
}

function readBooksFromOpenDb(db: ReturnType<typeof openSqliteDatabase>): BibleBook[] {
  const rows = db
    .prepare(
      `
      SELECT
        b.id AS id,
        b.name AS name,
        b.short_name AS shortName,
        b.aliases AS aliases,
        COALESCE(MAX(v.chapter), 1) AS chapterCount
      FROM books b
      LEFT JOIN verses v ON v.book_id = b.id
      GROUP BY b.id
      ORDER BY b.id ASC
      `
    )
    .all() as Array<{
    id: number;
    name: string;
    shortName: string;
    aliases: string;
    chapterCount: number;
  }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    shortName: row.shortName,
    aliases: row.aliases
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
    chapterCount: row.chapterCount
  }));
}

/**
 * Load the translation-driven ordered book table (`id`, `name`, `shortName`, `aliases`, `chapterCount`).
 */
export function getBibleBooks(paths: DataPaths, translation_id: string): BibleBook[] {
  const db_path = resolveBibleDbPath(paths, translation_id);
  const db = openSqliteDatabase(db_path, { readonly: true, fileMustExist: true });
  try {
    validateBibleDatabase(db);
    return readBooksFromOpenDb(db);
  } finally {
    closeSqliteDatabase(db);
  }
}

/**
 * Load all verses of a single `(book_id, chapter)` ordered by verse number.
 */
export function getBibleChapter(
  paths: DataPaths,
  translation_id: string,
  book_id: number,
  chapter: number
): BibleVerse[] {
  if (!Number.isInteger(book_id) || book_id < 1 || !Number.isInteger(chapter) || chapter < 1) {
    throw new AppFailure(
      createAppError('INVALID_INPUT', 'Bible book id and chapter must be positive integers.')
    );
  }

  const db_path = resolveBibleDbPath(paths, translation_id);
  const db = openSqliteDatabase(db_path, { readonly: true, fileMustExist: true });
  try {
    validateBibleDatabase(db);
    return db
      .prepare(
        `
        SELECT
          v.book_id AS bookId,
          b.name AS bookName,
          v.chapter AS chapter,
          v.verse AS verse,
          v.text AS text
        FROM verses v
        JOIN books b ON b.id = v.book_id
        WHERE v.book_id = ? AND v.chapter = ?
        ORDER BY v.verse ASC
        `
      )
      .all(book_id, chapter) as BibleVerse[];
  } finally {
    closeSqliteDatabase(db);
  }
}

/**
 * Resolve a typed Bible reference against `translation_id`'s book table and fetch matching verses.
 */
export function lookupBibleReference(
  paths: DataPaths,
  translation_id: string,
  reference_query: string
): BibleLookupResult {
  const safe_id = assertSafeTranslationId(translation_id);
  const db_path = resolveBibleDbPath(paths, safe_id);
  const db = openSqliteDatabase(db_path, { readonly: true, fileMustExist: true });

  try {
    validateBibleDatabase(db);
    const abbr_row = db.prepare("SELECT value FROM meta WHERE key = 'abbreviation'").get() as
      | { value: string }
      | undefined;
    const translation_abbr = abbr_row?.value?.trim() || safe_id.toUpperCase();

    const books = readBooksFromOpenDb(db);
    const parsed_ref = parseReference(reference_query, books);
    if (!parsed_ref) {
      throw new AppFailure(
        createAppError('NOT_FOUND', `Bible reference not recognized: "${reference_query}".`)
      );
    }

    const verses = parsed_ref.wholeChapter
      ? (db
          .prepare(
            `
            SELECT
              v.book_id AS bookId,
              b.name AS bookName,
              v.chapter AS chapter,
              v.verse AS verse,
              v.text AS text
            FROM verses v
            JOIN books b ON b.id = v.book_id
            WHERE v.book_id = ? AND v.chapter = ?
            ORDER BY v.verse ASC
            `
          )
          .all(parsed_ref.bookId, parsed_ref.chapter) as BibleVerse[])
      : (db
          .prepare(
            `
            SELECT
              v.book_id AS bookId,
              b.name AS bookName,
              v.chapter AS chapter,
              v.verse AS verse,
              v.text AS text
            FROM verses v
            JOIN books b ON b.id = v.book_id
            WHERE v.book_id = ? AND v.chapter = ? AND v.verse BETWEEN ? AND ?
            ORDER BY v.verse ASC
            `
          )
          .all(
            parsed_ref.bookId,
            parsed_ref.chapter,
            parsed_ref.verseStart,
            parsed_ref.verseEnd ?? parsed_ref.verseStart
          ) as BibleVerse[]);

    if (verses.length === 0) {
      throw new AppFailure(
        createAppError(
          'NOT_FOUND',
          `No verses found for "${parsed_ref.normalizedRef}" in ${translation_abbr}.`
        )
      );
    }

    return {
      translationId: safe_id,
      translationAbbreviation: translation_abbr,
      reference: parsed_ref,
      verses
    };
  } finally {
    closeSqliteDatabase(db);
  }
}
