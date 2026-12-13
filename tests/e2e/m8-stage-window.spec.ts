/**
 * tests/e2e/m8-stage-window -- Playwright Electron E2E for the M8 Stage Display window.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Stage is a pure render sink of OutputState (current, next, clock, timers, cue); TitleBar toggle matches reality.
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

test.describe('M8 Stage Display Window', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m8-'));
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

  test('f3_opens_stage_window_that_renders_current_next_and_clock_and_closing_resets_toggle', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const app = launched.app;
    const page = launched.page;
    const stage_toggle = page.getByRole('button', { name: 'Stage', exact: true });

    // F3 opens a real second window routed as the Stage Display.
    const stage_promise = app.waitForEvent('window');
    await page.keyboard.press('F3');
    const stage_page = await stage_promise;
    await stage_page.waitForSelector('[data-testid="stage-root"]');
    expect(stage_page.url()).toContain('window=stage');
    await expect(stage_toggle).toHaveAttribute('aria-pressed', 'true');

    // Presenting slide 1 in Control broadcasts current + next preview to the Stage window.
    await page.getByTestId('slide-card-0').click();
    await expect(page.getByTestId('slide-card-0')).toHaveAttribute('data-live', 'true');
    await expect(stage_page.getByTestId('stage-item-current')).toContainText(
      'Amazing grace how sweet the sound'
    );
    await expect(stage_page.getByTestId('stage-item-next')).toContainText(
      'I once was lost, but now am found'
    );
    await expect(stage_page.getByTestId('stage-item-clock')).toContainText(/\d{1,2}:\d{2}:\d{2}/);

    // Clear mode keeps the current lyrics readable but grayed out on Stage.
    await page.getByTestId('preview-states').getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(stage_page.getByTestId('stage-item-current')).toHaveAttribute('data-cleared', 'true');
    await expect(stage_page.getByTestId('stage-item-current')).toContainText(
      'Amazing grace how sweet the sound'
    );
    await expect(stage_page.getByTestId('stage-item-current')).toContainText('CLEARED');

    // F3 again closes it and resets the TitleBar toggle.
    const closed = stage_page.waitForEvent('close');
    await page.keyboard.press('F3');
    await closed;
    await expect(stage_toggle).toHaveAttribute('aria-pressed', 'false');

    // Clicking the TitleBar Stage button reopens it; OS-level close also resets the toggle.
    const reopened_promise = app.waitForEvent('window');
    await stage_toggle.click();
    const reopened = await reopened_promise;
    await reopened.waitForSelector('[data-testid="stage-root"]');
    await expect(stage_toggle).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (win.webContents.getURL().includes('window=stage')) {
          win.close();
        }
      }
    });
    await expect(stage_toggle).toHaveAttribute('aria-pressed', 'false');
    expect(app.windows()).toHaveLength(1);
  });
});
