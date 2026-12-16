/**
 * tests/e2e/m15-search -- Playwright Electron E2E tests for M15 SQLite FTS5 lyric/presentation search, / focus shortcut, and Rebuild Search Index.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Uses an isolated PRESENTING_APP_USER_DATA temp directory per test run.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

const MAIN_ENTRY_PATH = path.join(process.cwd(), 'out/main/index.js');

async function launchIsolatedApp(
  user_data_dir: string
): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [MAIN_ENTRY_PATH],
    env: {
      ...process.env,
      PRESENTING_APP_USER_DATA: user_data_dir
    }
  });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-testid="studio-workspace"]');
  return { app, page };
}

test.describe('M15 Instant Full-Text Search (SQLite FTS5)', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m15-'));
  });

  test.afterEach(async () => {
    if (active_app) {
      await active_app.close();
      active_app = null;
    }
    if (tmp_dir) {
      fs.rmSync(tmp_dir, { recursive: true, force: true });
      tmp_dir = '';
    }
  });

  test('searches_song_by_lyrics_focuses_with_slash_and_rebuilds_index_in_settings', async () => {
    // Seed a song before launch so startup syncSearchIndex indexes it into library.sqlite
    const song_dir = path.join(tmp_dir, 'songs', 'ocean-grace');
    fs.mkdirSync(song_dir, { recursive: true });
    fs.writeFileSync(
      path.join(song_dir, 'song.json'),
      JSON.stringify({
        schemaVersion: 1,
        slug: 'ocean-grace',
        title: 'Ocean Grace',
        author: 'Sample Author',
        tags: ['Worship'],
        collections: [],
        maxLinesPerSlide: 2
      }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(song_dir, 'lyrics.txt'),
      '[Verse 1]\nKásih setiaMu menuntun langkahku\nSampai selamanya',
      'utf8'
    );

    const { app, page } = await launchIsolatedApp(tmp_dir);
    active_app = app;

    // Click workspace background so focus is outside any input, then press '/' to focus search
    await page.locator('[data-testid="studio-workspace"]').click({ position: { x: 20, y: 20 } });
    await page.keyboard.press('/');

    const search_input = page.locator('[data-testid="library-search-input"]');
    await expect(search_input).toBeFocused();

    // Type diacritic-folded lyric phrase ("kasih setiamu" matches "Kásih setiaMu" in lyrics)
    await search_input.fill('kasih setiamu');
    await expect(page.locator('[data-testid="library-song-ocean-grace"]')).toBeVisible();

    // Blur search input, then open Settings via Ctrl+, and verify Rebuild Search Index
    await page.locator('[data-testid="studio-workspace"]').click({ position: { x: 20, y: 20 } });
    await page.keyboard.press('Control+,');
    const rebuild_btn = page.locator('[data-testid="rebuild-search-index-btn"]');
    await expect(rebuild_btn).toBeVisible();
    await rebuild_btn.click();
    await expect(page.getByText('Search index rebuilt')).toBeVisible();
  });
});
