/**
 * tests/e2e/m23-slide-editor -- Playwright Electron E2E for M23 Rich Slide Editor, live-edit safety, Audience Output parity, and persistence.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Per-slide elements save to presentation.json without altering live Output until re-select; Audience Output renders identical elements and persists across restart.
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

test.describe('M23 Rich Slide Editor', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m23-'));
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

  test('designs_custom_slide_holds_live_output_until_reselect_mirrors_to_output_window_and_persists_across_restart', async () => {
    const first = await launchIsolatedApp(tmp_dir);
    active_app = first.app;
    const page = first.page;

    // 1) Create a presentation and present Slide 1 live, then open real Audience Output window (F2).
    await page.getByTestId('bottom-bin').getByRole('tab', { name: 'Presentations' }).click();
    await page.getByTestId('presentations-new-btn').click();
    await page.getByLabel('Presentation Title').fill('Easter Message');
    await page.getByLabel('Slide 1 heading').fill('He Is Risen');
    await page.getByLabel('Slide 1 body').fill('Matthew 28:6');
    await page.getByTestId('new-presentation-submit').click();

    await expect(page.getByTestId('panel-slides')).toContainText('He Is Risen');
    await page.getByTestId('panel-slides').getByText('He Is Risen').first().click();
    await expect(page.getByTestId('preview-stage')).toContainText('He Is Risen');

    const output_page_promise = first.app.waitForEvent('window');
    await page.keyboard.press('F2');
    const output_page = await output_page_promise;
    await output_page.waitForSelector('[data-testid="output-root"]');
    await expect(output_page.getByTestId('output-root')).toContainText('He Is Risen');

    // 2) Open Slide 1 in Rich Slide Editor via SlidesPanel header button.
    await page.getByTestId('slides-edit-slide-btn').click();
    await expect(page.getByTestId('slide-editor-root')).toBeVisible();
    await expect(page.getByTestId('edit-live-banner')).toContainText(
      'Applies to output on re-select'
    );

    // Add a Backdrop Shape and a custom Text Box, edit text, and Save Slide Override.
    await page.getByTestId('slide-add-shape').click();
    await page.getByTestId('slide-add-text').click();
    const text_input = page.getByLabel('Text', { exact: true });
    await text_input.fill('EASTER SUNDAY 2026');
    await page.getByTestId('slide-editor-save').click();

    // Live-edit safety: Audience Output must NOT show the new text until slide is re-selected.
    await expect(output_page.getByTestId('output-root')).not.toContainText('EASTER SUNDAY 2026');

    // 3) Return to Show mode and re-select Slide 1 -> both Preview and Audience Output show custom text + shape!
    await page.getByRole('tab', { name: 'Show' }).click();
    await page.getByTestId('panel-slides').getByText('He Is Risen').first().click();
    await expect(page.getByTestId('preview-stage')).toContainText('EASTER SUNDAY 2026');
    await expect(output_page.getByTestId('output-root')).toContainText('EASTER SUNDAY 2026');
    expect(
      await output_page.locator('[data-element-type="shape"]').count()
    ).toBeGreaterThanOrEqual(1);

    // 4) Close and relaunch Electron -> verify per-slide elements persisted in presentation.json!
    await first.app.close();
    active_app = null;

    const second = await launchIsolatedApp(tmp_dir);
    active_app = second.app;
    const page2 = second.page;

    await page2.getByTestId('bottom-bin').getByRole('tab', { name: 'Presentations' }).click();
    await page2.getByTestId('presentation-card-easter-message').click();
    await page2.getByTestId('panel-slides').getByText('He Is Risen').first().click();
    await expect(page2.getByTestId('preview-stage')).toContainText('EASTER SUNDAY 2026');

    // Reset Slide to Template prompts danger confirmation then clears the override.
    await page2.getByTestId('slides-edit-slide-btn').click();
    await expect(page2.getByTestId('slide-editor-root')).toBeVisible();
    await page2.getByTestId('slide-editor-reset').click();
    await expect(page2.getByTestId('confirm-danger-modal')).toBeVisible();
    await page2.getByTestId('confirm-danger-accept').click();
    await page2.getByRole('tab', { name: 'Show' }).click();
    await page2.getByTestId('panel-slides').getByText('He Is Risen').first().click();
    await expect(page2.getByTestId('preview-stage')).not.toContainText('EASTER SUNDAY 2026');
  });
});
