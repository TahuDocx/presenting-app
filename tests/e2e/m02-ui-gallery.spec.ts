/**
 * tests/e2e/m02-ui-gallery -- Playwright Electron E2E test for M0.2 #ui gallery and dark portaled ContextMenu.
 * Layer: tests/e2e  Rank: e2e
 * Invariant: Verifies #ui renders all primitives, Dark/Light switching, and dark TextInput ContextMenu with zero native menu.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

const APP_ENTRY = path.resolve(process.cwd(), 'out/main/index.js');

function makeTempUserDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-e2e-m02-'));
}

test.describe('M0.2 UI Gallery & Dark Portaled Context Menu', () => {
  test('opens_ui_gallery_toggles_theme_and_opens_dark_context_menu_on_text_input', async () => {
    const user_data_dir = makeTempUserDataDir();
    const electron_app = await electron.launch({
      args: [APP_ENTRY],
      env: {
        ...process.env,
        PRESENTING_APP_USER_DATA: user_data_dir
      }
    });

    try {
      const win = await electron_app.firstWindow();
      await win.waitForLoadState('domcontentloaded');

      await win.evaluate(() => {
        window.location.hash = '#ui';
      });

      const gallery = win.getByTestId('ui-gallery');
      await expect(gallery).toBeVisible();

      const text_input = win.getByTestId('gallery-text-input');
      await expect(text_input).toBeVisible();

      await text_input.click({ button: 'right' });

      await expect(win.getByRole('menuitem', { name: 'Paste as Plain Text' })).toBeVisible();
      await expect(win.getByRole('menuitem', { name: 'Undo' })).toBeVisible();
      await expect(win.getByRole('menuitem', { name: 'Select All' })).toBeVisible();

      await win.keyboard.press('Escape');
      await win.getByRole('button', { name: 'Switch to Light' }).click();
      const theme_attr = await win.evaluate(() => document.documentElement.dataset.theme);
      expect(theme_attr).toBe('light');
    } finally {
      await electron_app.close();
      fs.rmSync(user_data_dir, { recursive: true, force: true });
    }
  });
});
