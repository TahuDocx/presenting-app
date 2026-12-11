/**
 * main/infra/db -- SQLite / better-sqlite3 connection helper and shared M4/M16 Bible schema validator.
 * Layer: main/infra  Rank: 2  (imports error, better-sqlite3, node:fs; never imports electron or infra/state)
 * Invariant: Read-only callers must explicitly close handles; schema versions greater than BIBLE_DB_SCHEMA_VERSION fail explicitly with SCHEMA_TOO_NEW.
 */
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { AppFailure, createAppError } from './error';

export const BIBLE_DB_SCHEMA_VERSION = 1;

export interface OpenSqliteOptions {
  readonly?: boolean;
  fileMustExist?: boolean;
}

const REQUIRED_BIBLE_TABLES = ['meta', 'books', 'verses'] as const;

/**
 * Open a SQLite database at `db_path` using the Electron-ABI `better-sqlite3` driver.
 * Side effect: opens a file handle and sets `foreign_keys = ON` (plus WAL when writable).
 */
export function openSqliteDatabase(
  db_path: string,
  options: OpenSqliteOptions = {}
): Database.Database {
  const is_readonly = Boolean(options.readonly);
  const file_must_exist = options.fileMustExist ?? is_readonly;

  if (file_must_exist && !fs.existsSync(db_path)) {
    throw new AppFailure(
      createAppError('NOT_FOUND', `SQLite database file not found: ${db_path}`)
    );
  }

  let db: Database.Database;
  try {
    db = new Database(db_path, {
      readonly: is_readonly,
      fileMustExist: file_must_exist
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('CORRUPT_DATA', `Failed to open SQLite database: ${db_path}`, detail),
      err
    );
  }

  try {
    db.pragma('foreign_keys = ON');
    if (!is_readonly) {
      db.pragma('journal_mode = WAL');
    }
    return db;
  } catch (err) {
    try {
      db.close();
    } catch {
      // Ignore cleanup errors on failed open.
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('CORRUPT_DATA', `Invalid SQLite database header: ${db_path}`, detail),
      err
    );
  }
}

/**
 * Initialize the shared M4/M16 SQLite schema (including FTS5 diacritic-folding verse index) on a writable DB.
 * Side effect: creates tables, indexes, virtual FTS5 table, and sets `PRAGMA user_version = 1`.
 */
export function initBibleDatabaseSchema(db: Database.Database): void {
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS books (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        aliases TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS verses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
        chapter INTEGER NOT NULL,
        verse INTEGER NOT NULL,
        text TEXT NOT NULL,
        UNIQUE(book_id, chapter, verse)
      );

      CREATE INDEX IF NOT EXISTS idx_verses_book_chapter
        ON verses(book_id, chapter, verse);

      CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts USING fts5(
        text,
        content='verses',
        content_rowid='id',
        tokenize='unicode61 remove_diacritics 2'
      );

      PRAGMA user_version = ${BIBLE_DB_SCHEMA_VERSION};
    `);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('IO_ERROR', 'Failed to initialize Bible SQLite schema.', detail),
      err
    );
  }
}

/**
 * Read `PRAGMA user_version` cleanly as a non-negative integer.
 */
export function getDatabaseUserVersion(db: Database.Database): number {
  const version = db.pragma('user_version', { simple: true });
  return typeof version === 'number' && Number.isFinite(version) ? version : 0;
}

/**
 * Validate that an opened Bible database has a supported `user_version` and required `meta`, `books`, and `verses` tables.
 */
export function validateBibleDatabase(db: Database.Database): void {
  let version: number;
  try {
    version = getDatabaseUserVersion(db);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('CORRUPT_DATA', 'Database is corrupt or unreadable.', detail),
      err
    );
  }

  if (version > BIBLE_DB_SCHEMA_VERSION) {
    throw new AppFailure(
      createAppError(
        'SCHEMA_TOO_NEW',
        `Bible database schema v${version} is newer than supported v${BIBLE_DB_SCHEMA_VERSION}.`
      )
    );
  }

  let table_rows: Array<{ name: string }>;
  try {
    table_rows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new AppFailure(
      createAppError('CORRUPT_DATA', 'Failed to inspect SQLite schema.', detail),
      err
    );
  }

  const table_names = new Set(table_rows.map((row) => row.name));
  for (const required of REQUIRED_BIBLE_TABLES) {
    if (!table_names.has(required)) {
      throw new AppFailure(
        createAppError('CORRUPT_DATA', `Bible database missing required table "${required}".`)
      );
    }
  }
}

/**
 * Close an opened SQLite database handle safely.
 */
export function closeSqliteDatabase(db: Database.Database | null | undefined): void {
  if (!db || !db.open) {
    return;
  }
  db.close();
}
