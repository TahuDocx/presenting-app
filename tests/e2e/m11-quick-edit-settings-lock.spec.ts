/**
 * tests/e2e/m11-quick-edit-settings-lock -- Playwright Electron E2E for M11 Quick-Edit, Arrangements, Settings Modal, Clicker Rejection, and Advisory library.lock.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Stale library.lock opens read-only until overridden; quick-edit, arrangements, and settings persist across restart.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

const MAIN_ENTRY_PATH = path.join(process.cwd(), 'out/main/index.js');

function writeSong(library_dir: string, slug: string, title: string): void {
  const song_dir = path.join(library_dir, 'songs', slug);
  fs.mkdirSync(song_dir, { recursive: true });
  fs.writeFileSync(
    path.join(song_dir, 'lyrics.txt'),
    `Title: ${title}\n\n[Verse 1]\nLine one\nLine two\n\n[Chorus]\nChorus line one\n`
  );
  fs.writeFileSync(
    path.join(song_dir, 'song.json'),
    JSON.stringify({
      schemaVersion: 1,
      slug,
      title,
      tags: ['Hymn'],
      collections: [],
      maxLinesPerSlide: 2
    })
  );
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

test.describe('M11 Quick-Edit, Arrangements, Settings Modal & Library Lock', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m11-'));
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

  test('opens_readOnly_on_stale_library_lock_overrides_then_persists_quick_edit_arrangement_and_clicker_settings_across_restart', async () => {
    writeSong(tmp_dir, 'amazing-grace', 'Amazing Grace');
    // Seed a stale library.lock held by another host/PID before launch.
    fs.writeFileSync(
      path.join(tmp_dir, 'library.lock'),
      JSON.stringify({
        pid: 999999,
        host: 'other-booth-pc',
        user: 'volunteer',
        startedAt: '2026-01-01T00:00:00.000Z',
        heartbeatAt: '2026-01-01T00:00:00.000Z'
      })
    );

    const first_session = await launchIsolatedApp(tmp_dir);
    active_app = first_session.app;
    const { page } = first_session;

    // 1) Read-only banner appears for stale lock; clicking Override Lock enables editing.
    const lock_banner = page.getByTestId('library-lock-banner');
    await expect(lock_banner).toBeVisible();
    await expect(lock_banner).toContainText('stale library.lock');
    await expect(lock_banner).toContainText('volunteer@other-booth-pc');

    await page.getByTestId('library-lock-override-btn').click();
    await expect(lock_banner).toBeHidden();

    // 2) Select song, Quick Edit lyrics, and add a repeated Chorus in Arrangement Editor.
    const song_row = page.getByTestId('library-song-amazing-grace');
    await expect(song_row).toBeVisible();
    await song_row.getByRole('button', { name: 'Amazing Grace', exact: true }).click();

    await page.getByTestId('slides-quick-edit-btn').click();
    const textarea = page.getByTestId('quick-edit-textarea');
    await expect(textarea).toBeVisible();
    await textarea.fill(
      'Title: Amazing Grace\n\n[Verse 1]\nUpdated verse line\n\n[Chorus]\nChorus line one\n'
    );
    await page.getByTestId('quick-edit-save').click();
    await expect(page.getByTestId('panel-slides')).toContainText('Updated verse line');

    await page.getByTestId('panel-inspector').getByRole('tab', { name: 'Arrangement' }).click();
    await page.getByTestId('arrangement-add-Chorus').click();
    await expect(page.getByTestId('arrangement-reset')).toBeVisible();

    // 3) Open Settings modal via Ctrl+,, configure Presenter Clicker Rejection for PageDown, save.
    await page.keyboard.press('Control+,');
    await expect(page.getByTestId('settings-modal-body')).toBeVisible();
    await page.getByTestId('settings-tab-clicker').click();
    await page.getByRole('switch', { name: 'Ignore Presenter Clicker Keys' }).click();
    await page.getByTestId('clicker-detect-btn').click();
    await page.keyboard.press('PageDown');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('clicker-keys-list')).toContainText('PageDown');
    await page.getByTestId('settings-save').click();
    await expect(page.getByTestId('settings-modal-body')).toBeHidden();

    // Pressing PageDown flashes "Clicker ignored" in TitleBar.
    await page.keyboard.press('PageDown');
    await expect(page.getByTestId('clicker-indicator')).toContainText('Clicker ignored');

    await first_session.app.close();
    active_app = null;

    // 4) Relaunch and verify quick-edited lyrics, arrangement, and clicker rejection all persisted.
    const second_session = await launchIsolatedApp(tmp_dir);
    active_app = second_session.app;
    const page2 = second_session.page;

    await expect(page2.getByTestId('library-lock-banner')).toBeHidden();
    await expect(page2.getByTestId('clicker-indicator')).toBeVisible();

    await page2
      .getByTestId('library-song-amazing-grace')
      .getByRole('button', { name: 'Amazing Grace', exact: true })
      .click();
    await expect(page2.getByTestId('panel-slides')).toContainText('Updated verse line');
    await page2.getByTestId('panel-inspector').getByRole('tab', { name: 'Arrangement' }).click();
    await expect(page2.getByTestId('arrangement-reset')).toBeVisible();
  });
});
