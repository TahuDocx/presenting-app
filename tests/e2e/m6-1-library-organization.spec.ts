/**
 * tests/e2e/m6-1-library-organization -- Playwright Electron E2E for M6.1 smart filters, collections, Recent, and live reload.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Runs against an isolated PRESENTING_APP_USER_DATA directory seeded with canonical song files.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

const MAIN_ENTRY_PATH = path.join(process.cwd(), 'out/main/index.js');

function seedSong(
  library_dir: string,
  slug: string,
  title: string,
  lyrics: string,
  extra: { tags?: string[]; collections?: string[] } = {}
): void {
  const song_dir = path.join(library_dir, 'songs', slug);
  fs.mkdirSync(song_dir, { recursive: true });
  fs.writeFileSync(path.join(song_dir, 'lyrics.txt'), lyrics);
  fs.writeFileSync(
    path.join(song_dir, 'song.json'),
    JSON.stringify({
      schemaVersion: 1,
      slug,
      title,
      tags: extra.tags ?? [],
      collections: extra.collections ?? [],
      maxLinesPerSlide: 2
    })
  );
}

function readLastPresentedAt(library_dir: string, slug: string): string | undefined {
  const meta = JSON.parse(
    fs.readFileSync(path.join(library_dir, 'songs', slug, 'song.json'), 'utf8')
  );
  return meta.lastPresentedAt;
}

async function launchIsolatedApp(
  user_data_dir: string
): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [MAIN_ENTRY_PATH],
    env: { ...process.env, PRESENTING_APP_USER_DATA: user_data_dir }
  });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-testid="studio-workspace"]');
  return { app, page };
}

test.describe('M6.1 Library Organization & Folder Watcher', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m61-'));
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

  test('filters_by_tag_and_collection_lists_recent_and_reloads_external_lyrics_edits', async () => {
    seedSong(
      tmp_dir,
      'amazing-grace',
      'Amazing Grace',
      '[Verse 1]\nAmazing grace how sweet the sound',
      {
        tags: ['Hymn'],
        collections: ['Sunday Worship']
      }
    );
    seedSong(tmp_dir, 'living-hope', 'Living Hope', '[Verse 1]\nHow great the chasm', {
      collections: ['Youth']
    });

    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const page = launched.page;
    const library = page.getByTestId('bottom-panel-songs');
    const pills = library.getByTestId('library-smart-filters');

    await expect(library.getByTestId('library-song-amazing-grace')).toBeVisible();
    await expect(library.getByTestId('library-song-living-hope')).toBeVisible();

    // Tag pill narrows to tagged songs.
    await pills.getByRole('button', { name: 'Hymn' }).click();
    await expect(library.getByTestId('library-song-living-hope')).toHaveCount(0);
    await expect(library.getByTestId('library-song-amazing-grace')).toBeVisible();
    await pills.getByRole('button', { name: 'All' }).click();

    // Collection row narrows and toggles back.
    const youth = library.getByTestId('library-collection-Youth');
    await expect(youth).toContainText('1');
    await youth.click();
    await expect(library.getByTestId('library-song-amazing-grace')).toHaveCount(0);
    await youth.click();
    await expect(library.getByTestId('library-song-amazing-grace')).toBeVisible();

    // Presenting a song records lastPresentedAt and lists it under Recent.
    await library.getByTestId('library-song-living-hope').getByRole('button', { name: 'Living Hope', exact: true }).dblclick();
    await expect.poll(() => readLastPresentedAt(tmp_dir, 'living-hope')).toBeTruthy();
    await library.getByTestId('library-smart-recent').click();
    await expect(library.getByTestId('library-song-living-hope')).toBeVisible();
    await expect(library.getByTestId('library-song-amazing-grace')).toHaveCount(0);
    await pills.getByRole('button', { name: 'All' }).click();

    // External edit of the open song reloads the library and the open deck.
    await library.getByTestId('library-song-amazing-grace').getByRole('button', { name: 'Amazing Grace', exact: true }).click();
    await expect(page.getByTestId('panel-slides')).toContainText(
      'Amazing grace how sweet the sound'
    );
    fs.writeFileSync(
      path.join(tmp_dir, 'songs', 'amazing-grace', 'lyrics.txt'),
      '[Verse 1]\nEdited outside the app'
    );
    await expect(page.getByTestId('panel-slides')).toContainText('Edited outside the app', {
      timeout: 5000
    });
  });
});
