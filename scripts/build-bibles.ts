/**
 * Build offline public-domain SQLite FTS5 Bible databases (`kjv.sqlite`, `web.sqlite`)
 * into `resources/bibles/` using the shared M4 / M16 schema (`meta`, `books`, `verses`, `verses_fts`).
 *
 * Run via: `npm run build:bibles` (executes under Electron's Node runtime for native `better-sqlite3` ABI).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import Database from 'better-sqlite3';

interface CanonicalBookSpec {
  id: number;
  name: string;
  shortName: string;
  aliases: string[];
  webSlug: string;
  kjvSourceName: string;
}

interface KjvJsonVerse {
  verse: number;
  text: string;
}

interface KjvJsonChapter {
  chapter: number;
  verses: KjvJsonVerse[];
}

interface KjvJsonBook {
  name: string;
  chapters: KjvJsonChapter[];
}

interface KjvJsonPayload {
  translation: string;
  books: KjvJsonBook[];
}

interface WebJsonChunk {
  type: string;
  chapterNumber?: number;
  verseNumber?: number;
  value?: string;
}

interface BuiltBookData {
  spec: CanonicalBookSpec;
  verses: Array<{ chapter: number; verse: number; text: string }>;
}

const BIBLE_DB_SCHEMA_VERSION = 1;
const KJV_SOURCE_URL =
  'https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/KJVPCE.json';
const WEB_BASE_URL =
  'https://raw.githubusercontent.com/TehShrike/world-english-bible/master/json';

const CANONICAL_BOOKS: ReadonlyArray<CanonicalBookSpec> = [
  { id: 1, name: 'Genesis', shortName: 'Gen', aliases: ['ge', 'gn', 'gen', 'genesis'], webSlug: 'genesis', kjvSourceName: 'Genesis' },
  { id: 2, name: 'Exodus', shortName: 'Exod', aliases: ['ex', 'exo', 'exod', 'exodus'], webSlug: 'exodus', kjvSourceName: 'Exodus' },
  { id: 3, name: 'Leviticus', shortName: 'Lev', aliases: ['le', 'lv', 'lev', 'leviticus'], webSlug: 'leviticus', kjvSourceName: 'Leviticus' },
  { id: 4, name: 'Numbers', shortName: 'Num', aliases: ['nu', 'nm', 'nb', 'num', 'numbers'], webSlug: 'numbers', kjvSourceName: 'Numbers' },
  { id: 5, name: 'Deuteronomy', shortName: 'Deut', aliases: ['dt', 'deu', 'deut', 'deuteronomy'], webSlug: 'deuteronomy', kjvSourceName: 'Deuteronomy' },
  { id: 6, name: 'Joshua', shortName: 'Josh', aliases: ['jos', 'josh', 'joshua'], webSlug: 'joshua', kjvSourceName: 'Joshua' },
  { id: 7, name: 'Judges', shortName: 'Judg', aliases: ['jdg', 'jg', 'jdgs', 'judg', 'judges'], webSlug: 'judges', kjvSourceName: 'Judges' },
  { id: 8, name: 'Ruth', shortName: 'Ruth', aliases: ['ru', 'rth', 'ruth'], webSlug: 'ruth', kjvSourceName: 'Ruth' },
  { id: 9, name: '1 Samuel', shortName: '1Sam', aliases: ['1sa', '1sam', '1 sm', 'i samuel', 'first samuel'], webSlug: '1samuel', kjvSourceName: 'I Samuel' },
  { id: 10, name: '2 Samuel', shortName: '2Sam', aliases: ['2sa', '2sam', '2 sm', 'ii samuel', 'second samuel'], webSlug: '2samuel', kjvSourceName: 'II Samuel' },
  { id: 11, name: '1 Kings', shortName: '1Kgs', aliases: ['1ki', '1kgs', '1 kg', 'i kings', 'first kings'], webSlug: '1kings', kjvSourceName: 'I Kings' },
  { id: 12, name: '2 Kings', shortName: '2Kgs', aliases: ['2ki', '2kgs', '2 kg', 'ii kings', 'second kings'], webSlug: '2kings', kjvSourceName: 'II Kings' },
  { id: 13, name: '1 Chronicles', shortName: '1Chr', aliases: ['1ch', '1chr', 'i chronicles', 'first chronicles'], webSlug: '1chronicles', kjvSourceName: 'I Chronicles' },
  { id: 14, name: '2 Chronicles', shortName: '2Chr', aliases: ['2ch', '2chr', 'ii chronicles', 'second chronicles'], webSlug: '2chronicles', kjvSourceName: 'II Chronicles' },
  { id: 15, name: 'Ezra', shortName: 'Ezra', aliases: ['ezr', 'ezra'], webSlug: 'ezra', kjvSourceName: 'Ezra' },
  { id: 16, name: 'Nehemiah', shortName: 'Neh', aliases: ['ne', 'neh', 'nehemiah'], webSlug: 'nehemiah', kjvSourceName: 'Nehemiah' },
  { id: 17, name: 'Esther', shortName: 'Esth', aliases: ['es', 'est', 'esth', 'esther'], webSlug: 'esther', kjvSourceName: 'Esther' },
  { id: 18, name: 'Job', shortName: 'Job', aliases: ['jb', 'job'], webSlug: 'job', kjvSourceName: 'Job' },
  { id: 19, name: 'Psalms', shortName: 'Ps', aliases: ['ps', 'psa', 'psm', 'psalm', 'psalms'], webSlug: 'psalms', kjvSourceName: 'Psalms' },
  { id: 20, name: 'Proverbs', shortName: 'Prov', aliases: ['pr', 'pro', 'prv', 'prov', 'proverbs'], webSlug: 'proverbs', kjvSourceName: 'Proverbs' },
  { id: 21, name: 'Ecclesiastes', shortName: 'Eccl', aliases: ['ec', 'ecc', 'eccl', 'eccles', 'ecclesiastes'], webSlug: 'ecclesiastes', kjvSourceName: 'Ecclesiastes' },
  { id: 22, name: 'Song of Solomon', shortName: 'Song', aliases: ['sos', 'cant', 'song', 'song of songs', 'song of solomon', 'canticles'], webSlug: 'songofsolomon', kjvSourceName: 'Song of Solomon' },
  { id: 23, name: 'Isaiah', shortName: 'Isa', aliases: ['is', 'isa', 'isaiah'], webSlug: 'isaiah', kjvSourceName: 'Isaiah' },
  { id: 24, name: 'Jeremiah', shortName: 'Jer', aliases: ['je', 'jer', 'jeremiah'], webSlug: 'jeremiah', kjvSourceName: 'Jeremiah' },
  { id: 25, name: 'Lamentations', shortName: 'Lam', aliases: ['la', 'lam', 'lamentations'], webSlug: 'lamentations', kjvSourceName: 'Lamentations' },
  { id: 26, name: 'Ezekiel', shortName: 'Ezek', aliases: ['ez', 'eze', 'ezk', 'ezek', 'ezekiel'], webSlug: 'ezekiel', kjvSourceName: 'Ezekiel' },
  { id: 27, name: 'Daniel', shortName: 'Dan', aliases: ['da', 'dn', 'dan', 'daniel'], webSlug: 'daniel', kjvSourceName: 'Daniel' },
  { id: 28, name: 'Hosea', shortName: 'Hos', aliases: ['ho', 'hos', 'hosea'], webSlug: 'hosea', kjvSourceName: 'Hosea' },
  { id: 29, name: 'Joel', shortName: 'Joel', aliases: ['jl', 'joe', 'joel'], webSlug: 'joel', kjvSourceName: 'Joel' },
  { id: 30, name: 'Amos', shortName: 'Amos', aliases: ['am', 'amo', 'amos'], webSlug: 'amos', kjvSourceName: 'Amos' },
  { id: 31, name: 'Obadiah', shortName: 'Obad', aliases: ['ob', 'oba', 'obad', 'obadiah'], webSlug: 'obadiah', kjvSourceName: 'Obadiah' },
  { id: 32, name: 'Jonah', shortName: 'Jonah', aliases: ['jnh', 'jon', 'jonah'], webSlug: 'jonah', kjvSourceName: 'Jonah' },
  { id: 33, name: 'Micah', shortName: 'Mic', aliases: ['mi', 'mic', 'micah'], webSlug: 'micah', kjvSourceName: 'Micah' },
  { id: 34, name: 'Nahum', shortName: 'Nah', aliases: ['na', 'nah', 'nahum'], webSlug: 'nahum', kjvSourceName: 'Nahum' },
  { id: 35, name: 'Habakkuk', shortName: 'Hab', aliases: ['hb', 'hab', 'habakkuk'], webSlug: 'habakkuk', kjvSourceName: 'Habakkuk' },
  { id: 36, name: 'Zephaniah', shortName: 'Zeph', aliases: ['zep', 'zeph', 'zephaniah'], webSlug: 'zephaniah', kjvSourceName: 'Zephaniah' },
  { id: 37, name: 'Haggai', shortName: 'Hag', aliases: ['hg', 'hag', 'haggai'], webSlug: 'haggai', kjvSourceName: 'Haggai' },
  { id: 38, name: 'Zechariah', shortName: 'Zech', aliases: ['zec', 'zech', 'zechariah'], webSlug: 'zechariah', kjvSourceName: 'Zechariah' },
  { id: 39, name: 'Malachi', shortName: 'Mal', aliases: ['ml', 'mal', 'malachi'], webSlug: 'malachi', kjvSourceName: 'Malachi' },
  { id: 40, name: 'Matthew', shortName: 'Matt', aliases: ['mt', 'mat', 'matt', 'matthew'], webSlug: 'matthew', kjvSourceName: 'Matthew' },
  { id: 41, name: 'Mark', shortName: 'Mark', aliases: ['mk', 'mr', 'mrk', 'mark'], webSlug: 'mark', kjvSourceName: 'Mark' },
  { id: 42, name: 'Luke', shortName: 'Luke', aliases: ['lk', 'lu', 'luk', 'luke'], webSlug: 'luke', kjvSourceName: 'Luke' },
  { id: 43, name: 'John', shortName: 'John', aliases: ['jn', 'joh', 'jhn', 'john'], webSlug: 'john', kjvSourceName: 'John' },
  { id: 44, name: 'Acts', shortName: 'Acts', aliases: ['ac', 'act', 'acts'], webSlug: 'acts', kjvSourceName: 'Acts' },
  { id: 45, name: 'Romans', shortName: 'Rom', aliases: ['ro', 'rm', 'rom', 'romans'], webSlug: 'romans', kjvSourceName: 'Romans' },
  { id: 46, name: '1 Corinthians', shortName: '1Cor', aliases: ['1co', '1cor', 'i corinthians', 'first corinthians'], webSlug: '1corinthians', kjvSourceName: 'I Corinthians' },
  { id: 47, name: '2 Corinthians', shortName: '2Cor', aliases: ['2co', '2cor', 'ii corinthians', 'second corinthians'], webSlug: '2corinthians', kjvSourceName: 'II Corinthians' },
  { id: 48, name: 'Galatians', shortName: 'Gal', aliases: ['ga', 'gal', 'galatians'], webSlug: 'galatians', kjvSourceName: 'Galatians' },
  { id: 49, name: 'Ephesians', shortName: 'Eph', aliases: ['ep', 'eph', 'ephesians'], webSlug: 'ephesians', kjvSourceName: 'Ephesians' },
  { id: 50, name: 'Philippians', shortName: 'Phil', aliases: ['php', 'phl', 'phil', 'philippians'], webSlug: 'philippians', kjvSourceName: 'Philippians' },
  { id: 51, name: 'Colossians', shortName: 'Col', aliases: ['co', 'col', 'colossians'], webSlug: 'colossians', kjvSourceName: 'Colossians' },
  { id: 52, name: '1 Thessalonians', shortName: '1Thess', aliases: ['1th', '1thes', '1thess', 'i thessalonians', 'first thessalonians'], webSlug: '1thessalonians', kjvSourceName: 'I Thessalonians' },
  { id: 53, name: '2 Thessalonians', shortName: '2Thess', aliases: ['2th', '2thes', '2thess', 'ii thessalonians', 'second thessalonians'], webSlug: '2thessalonians', kjvSourceName: 'II Thessalonians' },
  { id: 54, name: '1 Timothy', shortName: '1Tim', aliases: ['1ti', '1tm', '1tim', 'i timothy', 'first timothy'], webSlug: '1timothy', kjvSourceName: 'I Timothy' },
  { id: 55, name: '2 Timothy', shortName: '2Tim', aliases: ['2ti', '2tm', '2tim', 'ii timothy', 'second timothy'], webSlug: '2timothy', kjvSourceName: 'II Timothy' },
  { id: 56, name: 'Titus', shortName: 'Titus', aliases: ['ti', 'tit', 'titus'], webSlug: 'titus', kjvSourceName: 'Titus' },
  { id: 57, name: 'Philemon', shortName: 'Phlm', aliases: ['phm', 'phlm', 'philemon'], webSlug: 'philemon', kjvSourceName: 'Philemon' },
  { id: 58, name: 'Hebrews', shortName: 'Heb', aliases: ['he', 'heb', 'hebrews'], webSlug: 'hebrews', kjvSourceName: 'Hebrews' },
  { id: 59, name: 'James', shortName: 'Jas', aliases: ['ja', 'jas', 'jm', 'james'], webSlug: 'james', kjvSourceName: 'James' },
  { id: 60, name: '1 Peter', shortName: '1Pet', aliases: ['1pe', '1pt', '1pet', 'i peter', 'first peter'], webSlug: '1peter', kjvSourceName: 'I Peter' },
  { id: 61, name: '2 Peter', shortName: '2Pet', aliases: ['2pe', '2pt', '2pet', 'ii peter', 'second peter'], webSlug: '2peter', kjvSourceName: 'II Peter' },
  { id: 62, name: '1 John', shortName: '1John', aliases: ['1jn', '1jo', '1john', '1 jn', 'i john', 'first john'], webSlug: '1john', kjvSourceName: 'I John' },
  { id: 63, name: '2 John', shortName: '2John', aliases: ['2jn', '2jo', '2john', '2 jn', 'ii john', 'second john'], webSlug: '2john', kjvSourceName: 'II John' },
  { id: 64, name: '3 John', shortName: '3John', aliases: ['3jn', '3jo', '3john', '3 jn', 'iii john', 'third john'], webSlug: '3john', kjvSourceName: 'III John' },
  { id: 65, name: 'Jude', shortName: 'Jude', aliases: ['jd', 'jud', 'jude'], webSlug: 'jude', kjvSourceName: 'Jude' },
  { id: 66, name: 'Revelation', shortName: 'Rev', aliases: ['re', 'rv', 'rev', 'revelation', 'revelations', 'revelation of john'], webSlug: 'revelation', kjvSourceName: 'Revelation of John' }
];

function cleanVerseText(raw: string): string {
  return raw.replace(/^¶\s*/, '').replace(/\s+/g, ' ').trim();
}

async function fetchJson<T>(url: string): Promise<T> {
  let last_err: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching ${url}`);
      }
      return (await response.json()) as T;
    } catch (err) {
      last_err = err;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  throw last_err instanceof Error ? last_err : new Error(String(last_err));
}

async function loadKjvBooks(): Promise<BuiltBookData[]> {
  const payload = await fetchJson<KjvJsonPayload>(KJV_SOURCE_URL);
  const by_name = new Map<string, KjvJsonBook>();
  for (const book of payload.books) {
    by_name.set(book.name, book);
  }

  return CANONICAL_BOOKS.map((spec) => {
    const source_book = by_name.get(spec.kjvSourceName);
    if (!source_book) {
      throw new Error(`KJV source missing book "${spec.kjvSourceName}"`);
    }
    const verses: BuiltBookData['verses'] = [];
    for (const ch of source_book.chapters) {
      for (const v of ch.verses) {
        verses.push({
          chapter: ch.chapter,
          verse: v.verse,
          text: cleanVerseText(v.text)
        });
      }
    }
    return { spec, verses };
  });
}

async function fetchWebBook(spec: CanonicalBookSpec): Promise<BuiltBookData> {
  const url = `${WEB_BASE_URL}/${spec.webSlug}.json`;
  const chunks = await fetchJson<WebJsonChunk[]>(url);
  const verse_map = new Map<string, { chapter: number; verse: number; parts: string[] }>();

  for (const chunk of chunks) {
    if (chunk.type !== 'paragraph text' && chunk.type !== 'line text') {
      continue;
    }
    if (
      typeof chunk.chapterNumber !== 'number' ||
      typeof chunk.verseNumber !== 'number' ||
      typeof chunk.value !== 'string'
    ) {
      continue;
    }
    const key = `${chunk.chapterNumber}:${chunk.verseNumber}`;
    const existing = verse_map.get(key);
    if (existing) {
      existing.parts.push(chunk.value);
    } else {
      verse_map.set(key, {
        chapter: chunk.chapterNumber,
        verse: chunk.verseNumber,
        parts: [chunk.value]
      });
    }
  }

  const verses = Array.from(verse_map.values())
    .map((entry) => ({
      chapter: entry.chapter,
      verse: entry.verse,
      text: cleanVerseText(entry.parts.join(' '))
    }))
    .sort((a, b) => (a.chapter !== b.chapter ? a.chapter - b.chapter : a.verse - b.verse));

  return { spec, verses };
}

async function loadWebBooks(): Promise<BuiltBookData[]> {
  const results: BuiltBookData[] = [];
  const batch_size = 8;
  for (let offset = 0; offset < CANONICAL_BOOKS.length; offset += batch_size) {
    const batch = CANONICAL_BOOKS.slice(offset, offset + batch_size);
    const batch_results = await Promise.all(batch.map((spec) => fetchWebBook(spec)));
    results.push(...batch_results);
    console.log(`  WEB progress: ${Math.min(offset + batch.length, CANONICAL_BOOKS.length)}/${CANONICAL_BOOKS.length} books`);
  }
  return results;
}

function writeSqliteTranslation(
  out_path: string,
  meta: { id: string; name: string; abbreviation: string; language: string; source: string },
  books: readonly BuiltBookData[]
): { bookCount: number; verseCount: number } {
  const db = new Database(out_path);
  try {
    db.pragma('journal_mode = DELETE');
    db.pragma('foreign_keys = ON');
    db.exec(`
      CREATE TABLE meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE books (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        aliases TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE verses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
        chapter INTEGER NOT NULL,
        verse INTEGER NOT NULL,
        text TEXT NOT NULL,
        UNIQUE(book_id, chapter, verse)
      );

      CREATE INDEX idx_verses_book_chapter ON verses(book_id, chapter, verse);

      CREATE VIRTUAL TABLE verses_fts USING fts5(
        text,
        content='verses',
        content_rowid='id',
        tokenize='unicode61 remove_diacritics 2'
      );

      PRAGMA user_version = ${BIBLE_DB_SCHEMA_VERSION};
    `);

    const insert_meta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    const insert_book = db.prepare(
      'INSERT INTO books (id, name, short_name, aliases) VALUES (?, ?, ?, ?)'
    );
    const insert_verse = db.prepare(
      'INSERT INTO verses (book_id, chapter, verse, text) VALUES (?, ?, ?, ?)'
    );

    let verse_count = 0;
    const write_all = db.transaction(() => {
      insert_meta.run('id', meta.id);
      insert_meta.run('name', meta.name);
      insert_meta.run('abbreviation', meta.abbreviation);
      insert_meta.run('language', meta.language);
      insert_meta.run('source', meta.source);
      insert_meta.run('schemaVersion', String(BIBLE_DB_SCHEMA_VERSION));

      for (const entry of books) {
        insert_book.run(
          entry.spec.id,
          entry.spec.name,
          entry.spec.shortName,
          entry.spec.aliases.join(',')
        );
        for (const verse of entry.verses) {
          insert_verse.run(entry.spec.id, verse.chapter, verse.verse, verse.text);
          verse_count += 1;
        }
      }

      db.exec("INSERT INTO verses_fts(verses_fts) VALUES('rebuild')");
    });

    write_all();
    db.exec('PRAGMA optimize');
    db.exec('VACUUM');
    return { bookCount: books.length, verseCount: verse_count };
  } finally {
    db.close();
  }
}

async function main(): Promise<void> {
  const out_dir = path.resolve('resources/bibles');
  await fs.mkdir(out_dir, { recursive: true });

  console.log('Fetching KJV (Pure Cambridge Edition)...');
  const kjv_books = await loadKjvBooks();
  const kjv_path = path.join(out_dir, 'kjv.sqlite');
  await fs.rm(kjv_path, { force: true });
  const kjv_stats = writeSqliteTranslation(
    kjv_path,
    {
      id: 'kjv',
      name: 'King James Version',
      abbreviation: 'KJV',
      language: 'en',
      source: KJV_SOURCE_URL
    },
    kjv_books
  );
  console.log(`Built ${kjv_path} (${kjv_stats.bookCount} books, ${kjv_stats.verseCount} verses)`);

  console.log('Fetching WEB (World English Bible)...');
  const web_books = await loadWebBooks();
  const web_path = path.join(out_dir, 'web.sqlite');
  await fs.rm(web_path, { force: true });
  const web_stats = writeSqliteTranslation(
    web_path,
    {
      id: 'web',
      name: 'World English Bible',
      abbreviation: 'WEB',
      language: 'en',
      source: WEB_BASE_URL
    },
    web_books
  );
  console.log(`Built ${web_path} (${web_stats.bookCount} books, ${web_stats.verseCount} verses)`);

  const sources_md = [
    '# Bundled Public-Domain Bible Sources',
    '',
    'Both databases in this folder are pre-built offline SQLite FTS5 files generated by `scripts/build-bibles.ts` (`npm run build:bibles`).',
    '',
    '## Translations',
    '',
    `- **KJV (\`kjv.sqlite\`)** — *King James Version (Pure Cambridge Edition)*, Public Domain. Source: \`${KJV_SOURCE_URL}\` (${kjv_stats.bookCount} books, ${kjv_stats.verseCount} verses).`,
    `- **WEB (\`web.sqlite\`)** — *World English Bible*, Public Domain. Source: \`${WEB_BASE_URL}/<book>.json\` (${web_stats.bookCount} books, ${web_stats.verseCount} verses).`,
    '',
    '## Shared Schema (`M4` Lookup & `M16` FTS5 Text Search)',
    '',
    '- `meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)` (`id`, `name`, `abbreviation`, `language`, `source`, `schemaVersion`)',
    '- `books (id INTEGER PRIMARY KEY, name TEXT NOT NULL, short_name TEXT NOT NULL, aliases TEXT NOT NULL DEFAULT \'\')`',
    '- `verses (id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, chapter INTEGER NOT NULL, verse INTEGER NOT NULL, text TEXT NOT NULL, UNIQUE(book_id, chapter, verse))`',
    '- `verses_fts USING fts5(text, content=\'verses\', content_rowid=\'id\', tokenize=\'unicode61 remove_diacritics 2\')`',
    '- `PRAGMA user_version = 1`',
    ''
  ].join('\n');

  await fs.writeFile(path.join(out_dir, 'SOURCES.md'), sources_md, 'utf8');
  console.log(`Wrote ${path.join(out_dir, 'SOURCES.md')}`);
}

void main();
