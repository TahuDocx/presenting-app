/**
 * tests/e2e/m4-bible-bin -- Playwright Electron E2E tests for M4 pre-built KJV/WEB provisioning, BibleTab lookup, translation switching, versesPerSlide, superscript toggle, and ContextMenu.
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

test.describe('M4 Bible Bin & Bundled SQLite FTS5 Bibles', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m4-'));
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

  test('provisions_KJV_and_WEB_on_first_run_looks_up_scripture_and_presents_superscripts_live', async () => {
    const session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    const { page } = session;

    // 1) First run copies bundled kjv.sqlite and web.sqlite into <library>/bibles/
    expect(fs.existsSync(path.join(tmp_dir, 'bibles', 'kjv.sqlite'))).toBe(true);
    expect(fs.existsSync(path.join(tmp_dir, 'bibles', 'web.sqlite'))).toBe(true);

    // 2) M9.1: BottomBin spans under the Left and Right panels (full width) and list rows are not squashed
    const bottom_bin_box = await page.getByTestId('bottom-bin').boundingBox();
    const left_box = await page.getByTestId('panel-service').boundingBox();
    const right_box = await page.getByTestId('panel-preview').boundingBox();
    expect(bottom_bin_box).not.toBeNull();
    expect(left_box).not.toBeNull();
    expect(right_box).not.toBeNull();
    if (bottom_bin_box && left_box && right_box) {
      expect(bottom_bin_box.x).toBeLessThanOrEqual(left_box.x + 1);
      expect(bottom_bin_box.x + bottom_bin_box.width).toBeGreaterThanOrEqual(
        right_box.x + right_box.width - 1
      );
    }

    // Open Bottom Bin Bible tab -> verify KJV + WEB translations loaded and rows have full height (>= 22px)
    await page.getByTestId('bottom-bin').getByRole('tab', { name: 'Bible' }).click();
    const bible_panel = page.getByTestId('bottom-panel-bible');
    await expect(bible_panel.getByTestId('bible-books-list')).toContainText('Genesis');
    await expect(bible_panel.getByRole('button', { name: 'WEB', exact: true })).toBeVisible();

    const first_book_box = await bible_panel
      .getByTestId('bible-books-list')
      .getByRole('button', { name: 'Genesis', exact: true })
      .boundingBox();
    const first_chapter_box = await bible_panel
      .getByTestId('bible-chapters-list')
      .getByRole('button', { name: 'Ch 1', exact: true })
      .boundingBox();
    expect(first_book_box?.height).toBeGreaterThanOrEqual(22);
    expect(first_chapter_box?.height).toBeGreaterThanOrEqual(22);

    // 3) Type John 3:16-18 in reference bar -> verify KJV text in passage preview
    const ref_input = bible_panel.getByTestId('bible-reference-input');
    await ref_input.fill('John 3:16-18');
    await ref_input.press('Enter');

    const passage_preview = bible_panel.getByTestId('bible-passage-preview');
    await expect(passage_preview).toContainText('John 3:16-18 (KJV)');
    await expect(passage_preview).toContainText('For God so loved the world');

    const first_verse_box = await bible_panel
      .getByTestId('bible-verses-list')
      .getByRole('button', { name: 'v. 16', exact: true })
      .boundingBox();
    expect(first_verse_box?.height).toBeGreaterThanOrEqual(22);

    // 4) Switch to WEB via quick chip -> verify WEB wording updates cleanly
    await bible_panel.getByRole('button', { name: 'WEB', exact: true }).click();
    await expect(passage_preview).toContainText('John 3:16-18 (WEB)');
    await expect(passage_preview).toContainText('one and only Son');

    // 5) Set Verses / slide = 2 -> click Present -> verify 2 slides + live superscripts
    await bible_panel.getByRole('combobox', { name: 'Verses per slide' }).click();
    await page.getByRole('option', { name: '2 verses', exact: true }).click();
    await bible_panel.getByRole('button', { name: 'Present', exact: true }).click();

    await expect(page.getByTestId('slide-card-0')).toBeVisible();
    await expect(page.getByTestId('slide-card-1')).toBeVisible();

    const preview_stage = page.getByTestId('preview-stage');
    await expect(preview_stage.getByTestId('output-verse-number').first()).toHaveText('16');
    await expect(preview_stage.getByTestId('output-scripture-ref')).toHaveText('John 3:16-17 (WEB)');

    // 6) Toggle Superscript off -> removes <sup data-testid="output-verse-number"> live
    await bible_panel.getByRole('switch', { name: 'Superscript verse numbers' }).click();
    await expect(preview_stage.getByTestId('output-verse-number')).toHaveCount(0);

    // 7) Right-click a verse row -> verify dark portaled ContextMenu items
    const verses_list = bible_panel.getByTestId('bible-verses-list');
    await verses_list.getByRole('button', { name: /v\. 16/i }).click({ button: 'right' });
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: 'Present Verse(s)' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Add to Service' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Copy Reference & Text' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Verses per Slide' })).toBeVisible();
  });
});
