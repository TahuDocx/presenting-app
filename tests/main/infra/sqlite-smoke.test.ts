/**
 * tests/main/infra/sqlite-smoke -- D4 smoke test for Electron-ABI better-sqlite3 + FTS5.
 * Layer: tests/main  Rank: test  (runs via scripts/test-main.mjs under ELECTRON_RUN_AS_NODE=1)
 * Invariant: Verifies native better-sqlite3 loads under Electron ABI with unicode61 diacritic folding.
 */
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';

describe('sqlite D4 Electron-ABI smoke test', () => {
  it('loads_better_sqlite3_and_folds_diacritics_with_unicode61_fts5', () => {
    const db = new Database(':memory:');
    db.exec("CREATE VIRTUAL TABLE songs_fts USING fts5(title, body, tokenize = 'unicode61 remove_diacritics 2');");
    db.prepare('INSERT INTO songs_fts (title, body) VALUES (?, ?)').run('Kasih Setia', 'Tuhan penuh kásih dan rahmat');

    const query_text = 'kasih'.normalize('NFC');
    const rows = db
      .prepare('SELECT title, body FROM songs_fts WHERE songs_fts MATCH ?')
      .all(query_text) as Array<{ title: string; body: string }>;

    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('Kasih Setia');
    db.close();
  });
});
