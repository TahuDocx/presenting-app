/**
 * tests/e2e/m10-stage-timers -- Playwright Electron E2E for M10 Stage Layout Editor, Countdown Engine, TimersTab, live Stage sync, and restart persistence.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Saving a Stage layout updates the live Stage Display window immediately and persists in stagelayouts/*.json across restart; anchor-timestamp countdown syncs live.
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

test.describe('M10 Stage Layout Editor & Countdown Engine', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m10-'));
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

  test('edits_stage_layout_syncs_live_stage_window_runs_countdown_from_TimersTab_and_persists_across_restart', async () => {
    const first = await launchIsolatedApp(tmp_dir);
    active_app = first.app;
    const page = first.page;

    // 1) Open real Stage Display window (F3).
    const stage_page_promise = first.app.waitForEvent('window');
    await page.keyboard.press('F3');
    const stage_page = await stage_page_promise;
    await stage_page.waitForSelector('[data-testid="stage-root"]');
    await expect(stage_page.getByTestId('stage-item-countdown')).toBeVisible();

    // 2) Switch TopBar to Stage mode, add Custom Text item, edit it, and Save Layout.
    await page.getByRole('tab', { name: 'Stage' }).click();
    await expect(page.getByTestId('stage-mode-root')).toBeVisible();

    await page.getByTestId('stage-palette-text').click();
    const custom_text = page.getByLabel('Custom Text');
    await custom_text.fill('STAGE CUE LIVE');
    await page.getByTestId('stage-save-layout').click();

    // Verify live Stage Display window updated immediately without restart.
    await expect(stage_page.getByTestId('stage-root')).toContainText('STAGE CUE LIVE');

    // Verify JSON persisted on disk in stagelayouts/.
    const saved_path = path.join(tmp_dir, 'stagelayouts', 'default-stage.json');
    expect(fs.existsSync(saved_path)).toBe(true);
    expect(fs.readFileSync(saved_path, 'utf8')).toContain('STAGE CUE LIVE');

    // 3) Return to Show mode, open Bottom Bin Timers tab, nudge +1m (06:00), route to Output, and Start via Ctrl+F5.
    await page.getByRole('tab', { name: 'Show' }).click();
    await page.getByTestId('bottom-bin').getByRole('tab', { name: 'Timers' }).click();
    await expect(page.getByTestId('bottom-panel-timers')).toBeVisible();

    await page.getByTestId('timers-nudge-plus-1m').click();
    await expect(page.getByTestId('timer-value-timer-countdown')).toHaveText('06:00');
    await expect(stage_page.getByTestId('stage-item-countdown')).toContainText('06:00');

    await page.getByTestId('timers-adjust-out').click();
    await expect(page.getByTestId('preview-stage')).toContainText('06:00');

    await page.keyboard.press('Control+F5');
    await expect(page.getByTestId('timer-row-timer-countdown')).toHaveAttribute(
      'data-running',
      'true'
    );

    // 4) Close and relaunch Electron -> verify saved Stage layout persists in Stage mode and Stage Display.
    await first.app.close();
    active_app = null;

    const second = await launchIsolatedApp(tmp_dir);
    active_app = second.app;
    const page2 = second.page;

    const stage_page2_promise = second.app.waitForEvent('window');
    await page2.keyboard.press('F3');
    const stage_page2 = await stage_page2_promise;
    await stage_page2.waitForSelector('[data-testid="stage-root"]');
    await expect(stage_page2.getByTestId('stage-root')).toContainText('STAGE CUE LIVE');
  });
});
