/**
 * tests/main/services/bible -- Unit & SQLite integration tests for M4 bundled Bibles, reference parsing, and scripture queries.
 * Layer: tests/main  Rank: test  (TDD suite written before main/services/bible implementation)
 * Invariant: Verifies first-run copy from resources/bibles/, accent/case-insensitive book resolution (Judges != Jude), pre-built KJV/WEB FTS5 DBs, and corrupt DB skip.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqliteDatabase, closeSqliteDatabase } from '../../../src/main/infra/db';
import { AppFailure } from '../../../src/main/infra/error';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import {
  ensureBundledBibles,
  getBibleBooks,
  getBibleChapter,
  listBibleTranslations,
  lookupBibleReference,
  parseReference
} from '../../../src/main/services/bible';
import type { BibleBook } from '../../../src/shared/types';

const SAMPLE_BOOKS: BibleBook[] = [
  { id: 1, name: 'Genesis', shortName: 'Gen', aliases: ['gen', 'ge', 'génesis'], chapterCount: 50 },
  { id: 7, name: 'Judges', shortName: 'Judg', aliases: ['judg', 'jdg', 'jg', 'hakim-hakim'], chapterCount: 21 },
  { id: 19, name: 'Psalms', shortName: 'Ps', aliases: ['ps', 'psa', 'psalm', 'mazmur'], chapterCount: 150 },
  { id: 43, name: 'John', shortName: 'John', aliases: ['jn', 'joh', 'yohanes'], chapterCount: 21 },
  { id: 62, name: '1 John', shortName: '1John', aliases: ['1jn', '1jo', 'i john', '1 yohanes'], chapterCount: 5 },
  { id: 65, name: 'Jude', shortName: 'Jude', aliases: ['jude', 'jud', 'jd', 'yudas'], chapterCount: 1 },
  { id: 101, name: 'Kejadian', shortName: 'Kej', aliases: ['kej', 'kejadian'], chapterCount: 50 }
];

describe('main/services/bible', () => {
  let temp_dir: string;

  beforeEach(async () => {
    temp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-bible-'));
  });

  afterEach(async () => {
    await fs.rm(temp_dir, { recursive: true, force: true });
  });

  it('copies_bundled_bibles_on_first_run_without_overwriting_existing_files', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    const bundled_dir = path.resolve('resources/bibles');

    const copied_first = await ensureBundledBibles(data_paths, bundled_dir);
    expect(copied_first.sort()).toEqual(['kjv.sqlite', 'web.sqlite']);

    const kjv_dest = path.join(data_paths.biblesDir, 'kjv.sqlite');
    const custom_dest = path.join(data_paths.biblesDir, 'web.sqlite');
    expect((await fs.stat(kjv_dest)).size).toBeGreaterThan(100_000);
    expect((await fs.stat(custom_dest)).size).toBeGreaterThan(100_000);

    // Replace web.sqlite with sentinel marker to confirm second startup never overwrites user edits/versions
    await fs.writeFile(custom_dest, 'sentinel-keep', 'utf8');
    const copied_second = await ensureBundledBibles(data_paths, bundled_dir);
    expect(copied_second).toEqual([]);
    expect(await fs.readFile(custom_dest, 'utf8')).toBe('sentinel-keep');
  });

  it('parses_references_accurately_including_Judges_vs_Jude_numbered_books_whole_chapters_and_non_English_accents', () => {
    const judges = parseReference('Judges 6:12', SAMPLE_BOOKS);
    expect(judges).toMatchObject({
      bookId: 7,
      bookName: 'Judges',
      chapter: 6,
      verseStart: 12,
      verseEnd: undefined,
      wholeChapter: false,
      normalizedRef: 'Judges 6:12'
    });

    const jude_full = parseReference('Jude 1:24', SAMPLE_BOOKS);
    expect(jude_full).toMatchObject({
      bookId: 65,
      bookName: 'Jude',
      chapter: 1,
      verseStart: 24,
      wholeChapter: false,
      normalizedRef: 'Jude 1:24'
    });

    const jude_short = parseReference('Jude 24-25', SAMPLE_BOOKS);
    expect(jude_short).toMatchObject({
      bookId: 65,
      bookName: 'Jude',
      chapter: 1,
      verseStart: 24,
      verseEnd: 25,
      wholeChapter: false,
      normalizedRef: 'Jude 1:24-25'
    });

    const jude_chapter = parseReference('Jude 1', SAMPLE_BOOKS);
    expect(jude_chapter).toMatchObject({
      bookId: 65,
      chapter: 1,
      verseStart: 1,
      wholeChapter: true,
      normalizedRef: 'Jude 1'
    });

    expect(parseReference('1 John 3:16-18', SAMPLE_BOOKS)).toMatchObject({
      bookId: 62,
      chapter: 3,
      verseStart: 16,
      verseEnd: 18,
      normalizedRef: '1 John 3:16-18'
    });
    expect(parseReference('1Jn 3:16–18', SAMPLE_BOOKS)?.bookId).toBe(62);
    expect(parseReference('I John 3:16', SAMPLE_BOOKS)?.bookId).toBe(62);

    expect(parseReference('Psalm 23', SAMPLE_BOOKS)).toMatchObject({
      bookId: 19,
      bookName: 'Psalms',
      chapter: 23,
      wholeChapter: true,
      normalizedRef: 'Psalms 23'
    });

    expect(parseReference('Kejadian 1:1-3', SAMPLE_BOOKS)?.bookId).toBe(101);
    expect(parseReference('Mázmur 23:1', SAMPLE_BOOKS)?.bookId).toBe(19);
    expect(parseReference('Génesis 1:1', SAMPLE_BOOKS)?.bookId).toBe(1);

    // Reject ambiguous single-letter, out-of-range chapter, and inverted ranges
    expect(parseReference('J 1:1', SAMPLE_BOOKS)).toBeNull();
    expect(parseReference('John 99:1', SAMPLE_BOOKS)).toBeNull();
    expect(parseReference('John 3:18-16', SAMPLE_BOOKS)).toBeNull();
  });

  it('lists_translations_queries_books_chapters_and_ranges_from_prebuilt_KJV_and_WEB_and_skips_corrupt_dbs', async () => {
    const data_paths = resolveDataPaths(temp_dir);
    await ensureBundledBibles(data_paths, path.resolve('resources/bibles'));
    await fs.writeFile(path.join(data_paths.biblesDir, 'broken.sqlite'), 'not-a-sqlite-db', 'utf8');

    const translations = await listBibleTranslations(data_paths);
    expect(translations.map((t) => t.id)).toEqual(['kjv', 'web']);
    expect(translations[0]).toMatchObject({
      id: 'kjv',
      abbreviation: 'KJV',
      bookCount: 66
    });
    expect(translations[1]).toMatchObject({
      id: 'web',
      abbreviation: 'WEB',
      bookCount: 66
    });

    const kjv_books = getBibleBooks(data_paths, 'kjv');
    expect(kjv_books).toHaveLength(66);
    expect(kjv_books.find((b) => b.name === 'Judges')?.id).toBe(7);
    expect(kjv_books.find((b) => b.name === 'Jude')?.id).toBe(65);

    const kjv_john_3 = getBibleChapter(data_paths, 'kjv', 43, 3);
    expect(kjv_john_3.length).toBeGreaterThanOrEqual(36);
    expect(kjv_john_3.find((v) => v.verse === 16)?.text).toContain('For God so loved the world');

    const kjv_lookup = lookupBibleReference(data_paths, 'kjv', 'Judges 6:12');
    expect(kjv_lookup.verses).toHaveLength(1);
    expect(kjv_lookup.verses[0].bookName).toBe('Judges');

    const web_lookup = lookupBibleReference(data_paths, 'web', 'John 3:16-18');
    expect(web_lookup.translationAbbreviation).toBe('WEB');
    expect(web_lookup.verses).toHaveLength(3);
    expect(web_lookup.verses[0].text).toContain('For God so loved the world');

    // Verify FTS5 index works cleanly in both pre-built SQLite databases (shared M4/M16 schema)
    for (const id of ['kjv', 'web']) {
      const db = openSqliteDatabase(path.join(data_paths.biblesDir, `${id}.sqlite`), { readonly: true });
      try {
        const fts_hits = db
          .prepare('SELECT COUNT(*) AS cnt FROM verses_fts WHERE verses_fts MATCH ?')
          .get('everlasting') as { cnt: number };
        expect(fts_hits.cnt).toBeGreaterThan(10);
      } finally {
        closeSqliteDatabase(db);
      }
    }

    expect(() => getBibleBooks(data_paths, '../escape')).toThrowError(AppFailure);
  });
});
