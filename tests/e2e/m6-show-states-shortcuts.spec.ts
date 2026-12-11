/**
 * tests/e2e/m6-show-states-shortcuts -- Playwright Electron E2E for M6 show-state shortcuts, Shortcut Recorder, and persistence.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Runs against an isolated PRESENTING_APP_USER_DATA directory; shortcuts.json survives an app restart.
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

function readShortcutsFile(
  root_dir: string
): { arrowPreset: string; bindings: Record<string, string[]> } | null {
  const shortcuts_path = path.join(root_dir, 'shortcuts.json');
  if (!fs.existsSync(shortcuts_path)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(shortcuts_path, 'utf8'));
}

test.describe('M6 Show States & Rebindable Keyboard Shortcuts', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m6-'));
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

  test('toggles_show_states_by_keyboard_records_a_binding_and_persists_keymap_across_restart', async () => {
    const first_launch = await launchIsolatedApp(tmp_dir);
    active_app = first_launch.app;
    const page = first_launch.page;
    const output_view = page.getByTestId('preview-stage').getByTestId('output-view');

    // Typing inside a text field never hijacks show-state shortcuts.
    await page.getByTestId('library-search-input').focus();
    await page.keyboard.press('Control+B');
    await expect(output_view).toHaveAttribute('data-show-state', 'program');
    await page.getByTestId('library-search-input').blur();

    await page.keyboard.press('Control+B');
    await expect(output_view).toHaveAttribute('data-show-state', 'black');
    await page.keyboard.press('Control+B');
    await expect(output_view).toHaveAttribute('data-show-state', 'program');
    await page.keyboard.press('Control+L');
    await expect(output_view).toHaveAttribute('data-show-state', 'logo');
    await page.keyboard.press('Control+K');
    await expect(output_view).toHaveAttribute('data-show-state', 'program');

    // Record Ctrl+Shift+X for Toggle Black and switch the arrow preset to Up / Down.
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await page.getByRole('menuitem', { name: /Keyboard Shortcuts/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Keyboard Shortcuts' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Add shortcut for Toggle Black' }).click();
    await page.keyboard.press('Control+Shift+X');
    await expect(dialog.getByTestId('shortcut-row-toggleBlack')).toContainText('Ctrl+Shift+X');
    await dialog.getByRole('radio', { name: /Up \/ Down/ }).click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(output_view).toHaveAttribute('data-show-state', 'program');

    await expect
      .poll(() => readShortcutsFile(tmp_dir))
      .toMatchObject({
        arrowPreset: 'upDown',
        bindings: { toggleBlack: ['Mod+B', 'Mod+Shift+X'], nextSlide: ['Space', 'ArrowDown'] }
      });

    await active_app.close();
    active_app = null;

    const second_launch = await launchIsolatedApp(tmp_dir);
    active_app = second_launch.app;
    const reloaded = second_launch.page;
    const reloaded_view = reloaded.getByTestId('preview-stage').getByTestId('output-view');

    await reloaded.keyboard.press('Control+Shift+X');
    await expect(reloaded_view).toHaveAttribute('data-show-state', 'black');
    await reloaded.keyboard.press('Control+Shift+X');
    await expect(reloaded_view).toHaveAttribute('data-show-state', 'program');

    await reloaded.keyboard.press('ArrowDown');
    await expect(reloaded.getByTestId('slide-card-0')).toHaveAttribute('data-live', 'true');
    await reloaded.keyboard.press('ArrowRight');
    await expect(reloaded.getByTestId('slide-card-2')).toHaveAttribute('data-live', 'true');
  });
});
