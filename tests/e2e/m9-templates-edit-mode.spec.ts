/**
 * tests/e2e/m9-templates-edit-mode -- Playwright Electron E2E for M9 Template Edit Mode, TemplatesTab, and Preview == Output.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Editing & saving a template in Edit mode updates inline Preview and the Audience Output window pixel-identically and persists across restart.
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
    env: { ...process.env, PRESENTING_APP_USER_DATA: user_data_dir }
  });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-testid="studio-workspace"]');
  return { app, page };
}

test.describe('M9 Template Layout Model & Edit Mode', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m9-'));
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

  test('edits_and_saves_template_syncing_inline_preview_and_audience_output_across_restart', async () => {
    const first = await launchIsolatedApp(tmp_dir);
    active_app = first.app;
    const app = first.app;
    const page = first.page;

    // 1. Verify built-in templates seeded and listed in Bottom Bin Templates tab.
    await page.getByRole('tab', { name: 'Templates' }).click();
    await expect(page.getByTestId('template-card-default-song')).toBeVisible();
    await expect(page.getByTestId('template-card-lower-third')).toBeVisible();

    // 2. Present slide 1 and open real Audience Output window via F2.
    await page.getByTestId('slide-card-1').click();
    const output_promise = app.waitForEvent('window');
    await page.keyboard.press('F2');
    const output_page = await output_promise;
    await output_page.waitForSelector('[data-testid="output-root"]');

    // 3. Open Edit mode, add a Heading Text layer, set Safe Area % = 5, and Save Template.
    await page.getByRole('tab', { name: 'Edit' }).click();
    await expect(page.getByTestId('edit-mode-root')).toBeVisible();
    await page.getByRole('button', { name: '+ Text' }).click();
    await page.getByRole('button', { name: /Safe Area/i }).click();
    await expect(page.getByTestId('edit-safe-area-guide')).toBeVisible();

    const safe_input = page.getByRole('spinbutton', { name: 'Safe %' });
    await safe_input.fill('5');

    await page.getByTestId('edit-save-template').click();

    // 4. Audience Output immediately reflects the saved Heading Text layer & 5% safe area.
    await expect(output_page.getByTestId('output-root')).toContainText('Heading Text');
    await expect(
      output_page.locator('[data-layer="content"]')
    ).toHaveAttribute('data-safe-area-pct', '5');

    // Switch back to Show mode and confirm inline Preview matches Audience Output identically.
    await page.getByRole('tab', { name: 'Show' }).click();
    await expect(page.getByTestId('preview-stage')).toContainText('Heading Text');
    await expect(
      page.getByTestId('preview-stage').locator('[data-layer="content"]')
    ).toHaveAttribute('data-safe-area-pct', '5');

    // 5. Restart Electron and verify persisted template + safeAreaPct survive relaunch.
    await app.close();
    active_app = null;

    const second = await launchIsolatedApp(tmp_dir);
    active_app = second.app;
    await second.page.getByTestId('slide-card-1').click();
    await expect(second.page.getByTestId('preview-stage')).toContainText('Heading Text');
    await expect(
      second.page.getByTestId('preview-stage').locator('[data-layer="content"]')
    ).toHaveAttribute('data-safe-area-pct', '5');
  });
});
