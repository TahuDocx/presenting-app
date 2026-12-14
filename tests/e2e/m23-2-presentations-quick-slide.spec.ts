/**
 * tests/e2e/m23-2-presentations-quick-slide -- Playwright Electron E2E for M23.2 Presentations & Quick Text Slide.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Presentations persist under presentations/<slug>/presentation.json across restarts; Ctrl+Shift+T fires Quick Slide live.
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

test.describe('M23.2 Generic Presentations & Quick Text Slide', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m23-2-'));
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

  test('creates_presentation_adds_to_service_fires_quick_slide_and_persists_across_restart', async () => {
    const first = await launchIsolatedApp(tmp_dir);
    active_app = first.app;
    const page = first.page;

    // 1) Switch to Presentations tab and create a new sermon deck.
    await page.getByTestId('bottom-bin').getByRole('tab', { name: 'Presentations' }).click();
    await page.getByTestId('presentations-new-btn').click();
    await page.getByLabel('Presentation Title').fill('Sunday Sermon — John 3');
    await page.getByLabel('Collection', { exact: true }).fill('Sermons');
    await page.getByLabel('Slide 1 heading').fill('For God So Loved');
    await page.getByLabel('Slide 1 body').fill('John 3:16');
    await page.getByTestId('new-presentation-submit').click();

    const deck_card = page.getByTestId('presentation-card-sunday-sermon-john-3');
    await expect(deck_card).toBeVisible();
    await expect(page.getByTestId('panel-slides')).toContainText('For God So Loved');

    // Verify Presentations layout geometry: sidebar left of main, actions in BinTabBar above sidebar.
    const sidebar_box = await page
      .getByRole('navigation', { name: 'Presentation Collections' })
      .boundingBox();
    const grid_box = await page.getByTestId('presentations-grid').boundingBox();
    const new_btn_box = await page.getByTestId('presentations-new-btn').boundingBox();
    const card_box = await deck_card.boundingBox();
    expect(sidebar_box).not.toBeNull();
    expect(grid_box).not.toBeNull();
    expect(new_btn_box).not.toBeNull();
    expect(card_box).not.toBeNull();
    expect(sidebar_box!.x + sidebar_box!.width).toBeLessThanOrEqual(grid_box!.x + 2);
    expect(new_btn_box!.y + new_btn_box!.height).toBeLessThanOrEqual(sidebar_box!.y + 2);
    expect(card_box!.width).toBeGreaterThanOrEqual(180);
    expect(card_box!.height).toBeLessThanOrEqual(180);

    // Add deck to Service Plan and confirm presentation.json exists on disk.
    await deck_card.getByRole('button', { name: /add sunday sermon/i }).click();
    await expect(page.getByTestId('panel-service')).toContainText('Sunday Sermon — John 3');
    expect(
      fs.existsSync(path.join(tmp_dir, 'presentations', 'sunday-sermon-john-3', 'presentation.json'))
    ).toBe(true);

    // 2) Fire a Quick Text Slide via Ctrl+Shift+T and confirm it renders in Live Preview.
    await page.keyboard.press('Control+Shift+T');
    await expect(page.getByTestId('quick-slide-body')).toBeVisible();
    await page.getByTestId('quick-slide-title').fill('Nursery Alert');
    await page.getByTestId('quick-slide-body').fill('Room 104 parent needed');
    await page.getByTestId('quick-slide-present').click();
    await expect(page.getByTestId('preview-stage')).toContainText('Nursery Alert');

    // 3) Save a Quick Text Slide as a Presentation.
    await page.getByTestId('slides-quick-slide-btn').click();
    await page.getByTestId('quick-slide-title').fill('Welcome Visitors');
    await page.getByTestId('quick-slide-body').fill('Coffee after service');
    await page.getByTestId('quick-slide-save-presentation').click();
    await expect(page.getByTestId('presentation-card-welcome-visitors')).toBeVisible();

    await first.app.close();
    active_app = null;

    // 4) Relaunch and verify both presentations persisted.
    const second = await launchIsolatedApp(tmp_dir);
    active_app = second.app;
    const page2 = second.page;

    await page2.getByTestId('bottom-bin').getByRole('tab', { name: 'Presentations' }).click();
    await expect(page2.getByTestId('presentation-card-sunday-sermon-john-3')).toBeVisible();
    await expect(page2.getByTestId('presentation-card-welcome-visitors')).toBeVisible();
  });
});
