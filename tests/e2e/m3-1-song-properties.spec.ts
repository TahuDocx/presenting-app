/**
 * tests/e2e/m3-1-song-properties -- Playwright Electron E2E tests for M3.1 New Song flow, SongPropertiesModal, immutable slug across renames, restart persistence, and delete confirmation.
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

test.describe('M3.1 New Song & Song Properties', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m3-1-'));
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

  test('creates_new_song_edits_properties_keeps_slug_immutable_across_restart_and_deletes', async () => {
    let session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    let { page } = session;

    // 1) Click single 'New Song' button in Libraries -> fill title, maxLinesPerSlide=3, and details in ONE modal
    await expect(
      page.getByTestId('bottom-panel-songs').getByRole('button', { name: /Import Song/i })
    ).toHaveCount(0);
    await page
      .getByTestId('bottom-panel-songs')
      .getByRole('button', { name: 'New Song', exact: true })
      .click();

    const new_dialog = page.getByRole('dialog');
    await expect(new_dialog).toBeVisible();
    await new_dialog.getByLabel('Title').fill('Amazing Mercy');
    await new_dialog.getByLabel('Max lines per slide').fill('3');
    await new_dialog.getByLabel('Author').fill('Worship Team');
    await new_dialog.getByLabel('Key').fill('A');
    await new_dialog.getByLabel('CCLI').fill('998877');
    const tag_input = new_dialog.getByRole('textbox', { name: 'Add tag' });
    await tag_input.fill('worship');
    await tag_input.press('Enter');
    await tag_input.fill('opener');
    await tag_input.press('Enter');
    await new_dialog.getByRole('button', { name: 'Create Song' }).click();
    await expect(new_dialog).toHaveCount(0);

    // 2) Right-click -> Edit Properties… -> rename title while keeping folder slug immutable
    const created_row = page.getByTestId('library-song-amazing-mercy');
    await expect(created_row).toBeVisible();
    await created_row.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Edit Properties…' }).click();

    const props_dialog = page.getByRole('dialog');
    await expect(props_dialog).toBeVisible();
    await expect(props_dialog.getByText('Song Properties')).toBeVisible();
    await expect(props_dialog.getByText('amazing-mercy')).toBeVisible();
    await props_dialog.getByLabel('Title').fill('Amazing Mercy (Reprise)');
    await props_dialog.getByRole('button', { name: 'Save Properties' }).click();
    await expect(props_dialog).toHaveCount(0);

    const row = page.getByTestId('library-song-amazing-mercy');
    await expect(row).toBeVisible();
    await expect(row).toContainText('Amazing Mercy (Reprise)');
    await expect(row).toContainText('A');

    // Verify immutable folder slug on disk (renamed slug folder must NOT exist)
    const original_song_json = path.join(tmp_dir, 'songs', 'amazing-mercy', 'song.json');
    const renamed_dir = path.join(tmp_dir, 'songs', 'amazing-mercy-reprise');
    expect(fs.existsSync(original_song_json)).toBe(true);
    expect(fs.existsSync(renamed_dir)).toBe(false);
    const saved_meta = JSON.parse(fs.readFileSync(original_song_json, 'utf8')) as {
      slug: string;
      title: string;
      tags: string[];
      key?: string;
      ccli?: string;
      author?: string;
      maxLinesPerSlide?: number;
    };
    expect(saved_meta.slug).toBe('amazing-mercy');
    expect(saved_meta.title).toBe('Amazing Mercy (Reprise)');
    expect(saved_meta.tags).toEqual(['worship', 'opener']);
    expect(saved_meta.maxLinesPerSlide).toBe(3);

    // 3) Restart Electron and verify persisted metadata + tags in Inspector Metadata
    await active_app.close();
    active_app = null;

    session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    page = session.page;

    const persisted_row = page.getByTestId('library-song-amazing-mercy');
    await expect(persisted_row).toBeVisible();
    await persisted_row.click();

    await page.getByRole('tab', { name: 'Metadata' }).click();
    const meta_panel = page.getByTestId('inspector-panel-metadata');
    await expect(meta_panel).toContainText('Amazing Mercy (Reprise)');
    await expect(meta_panel).toContainText('Worship Team');
    await expect(meta_panel).toContainText('998877');
    await expect(meta_panel).toContainText('worship');
    await expect(meta_panel).toContainText('opener');

    // 4) Right-click -> Delete… with confirmOnDelete modal removes song from list & disk
    await persisted_row.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Delete…' }).click();
    const delete_dialog = page.getByRole('dialog');
    await expect(delete_dialog).toBeVisible();
    await delete_dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(persisted_row).toHaveCount(0);
    expect(fs.existsSync(original_song_json)).toBe(false);
  });
});
