/**
 * tests/e2e/m7-output-window -- Playwright Electron E2E for the M7 Audience Output window.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Output is a pure render sink of the live OutputState; the titlebar toggle always matches reality.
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

test.describe('M7 Audience Output Window', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m7-'));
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

  test('f2_opens_an_output_window_that_mirrors_live_slides_and_closing_it_resets_the_toggle', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const app = launched.app;
    const page = launched.page;
    const output_toggle = page.getByRole('button', { name: 'Output', exact: true });

    // F2 opens a real second window routed as the Audience Output.
    const output_promise = app.waitForEvent('window');
    await page.keyboard.press('F2');
    const output_page = await output_promise;
    await output_page.waitForSelector('[data-testid="output-root"]');
    expect(output_page.url()).toContain('window=output');
    await expect(output_toggle).toHaveAttribute('aria-pressed', 'true');

    // Presenting a slide in Control reaches the Output window (one-way broadcast).
    await page.getByTestId('slide-card-1').click();
    await expect(page.getByTestId('slide-card-1')).toHaveAttribute('data-live', 'true');
    const control_text = (
      await page.getByTestId('preview-stage').getByTestId('output-content-lines').innerText()
    ).trim();
    await expect(output_page.getByTestId('output-content-lines')).toContainText(
      control_text.split('\n')[0]
    );

    // F2 again closes it and the toggle follows.
    const closed = output_page.waitForEvent('close');
    await page.keyboard.press('F2');
    await closed;
    await expect(output_toggle).toHaveAttribute('aria-pressed', 'false');

    // Closing the Output window itself (OS close) also resets the toggle.
    const reopened_promise = app.waitForEvent('window');
    await output_toggle.click();
    const reopened = await reopened_promise;
    await reopened.waitForSelector('[data-testid="output-root"]');
    await expect(output_toggle).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (win.webContents.getURL().includes('window=output')) {
          win.close();
        }
      }
    });
    await expect(output_toggle).toHaveAttribute('aria-pressed', 'false');
    expect(app.windows()).toHaveLength(1);
  });
});
