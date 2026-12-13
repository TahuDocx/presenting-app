/**
 * tests/e2e/m8-1-confidence-window -- Playwright Electron E2E for the M8.1 Confidence Display window.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Confidence is a pure render sink of OutputState backed by confidencelayouts/default.json; TitleBar toggle matches reality.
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

test.describe('M8.1 Confidence Display Window', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m8-1-'));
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

  test('f4_opens_confidence_window_mirrors_lyrics_and_clear_dimming_and_seeds_layout_json', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const app = launched.app;
    const page = launched.page;
    const confidence_toggle = page.getByRole('button', { name: 'Confidence', exact: true });

    // F4 opens a real second window routed as the Confidence Display.
    const confidence_promise = app.waitForEvent('window');
    await page.keyboard.press('F4');
    const confidence_page = await confidence_promise;
    await confidence_page.waitForSelector('[data-testid="confidence-root"]');
    expect(confidence_page.url()).toContain('window=confidence');
    await expect(confidence_toggle).toHaveAttribute('aria-pressed', 'true');

    // Presenting slide 1 in Control broadcasts current + section badge + key + next to Confidence.
    await page.getByTestId('slide-card-0').click();
    await expect(page.getByTestId('slide-card-0')).toHaveAttribute('data-live', 'true');
    await expect(confidence_page.getByTestId('confidence-current')).toContainText(
      'Amazing grace how sweet the sound'
    );
    await expect(confidence_page.getByTestId('confidence-section-badge')).toContainText('Verse 1');
    await expect(confidence_page.getByTestId('confidence-song-meta')).toContainText(
      'Amazing Grace · Key of G'
    );
    await expect(confidence_page.getByTestId('confidence-next')).toContainText(
      'I once was lost, but now am found'
    );

    // Clear mode dims current lyrics on Confidence rather than blanking them.
    await page.getByTestId('preview-states').getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(confidence_page.getByTestId('confidence-current')).toHaveAttribute(
      'data-cleared',
      'true'
    );
    await expect(confidence_page.getByTestId('confidence-current')).toContainText(
      'Amazing grace how sweet the sound'
    );
    await expect(confidence_page.getByTestId('confidence-header')).toContainText('CLEARED');

    // First load seeded confidencelayouts/default.json on disk.
    const layout_file = path.join(tmp_dir, 'confidencelayouts', 'default.json');
    expect(fs.existsSync(layout_file)).toBe(true);

    // F4 closes Confidence and resets the TitleBar toggle.
    const closed = confidence_page.waitForEvent('close');
    await page.keyboard.press('F4');
    await closed;
    await expect(confidence_toggle).toHaveAttribute('aria-pressed', 'false');

    // Clicking TitleBar Confidence reopens it; OS-level close also resets the toggle.
    const reopened_promise = app.waitForEvent('window');
    await confidence_toggle.click();
    const reopened = await reopened_promise;
    await reopened.waitForSelector('[data-testid="confidence-root"]');
    await expect(confidence_toggle).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (win.webContents.getURL().includes('window=confidence')) {
          win.close();
        }
      }
    });
    await expect(confidence_toggle).toHaveAttribute('aria-pressed', 'false');
    expect(app.windows()).toHaveLength(1);
  });
});
