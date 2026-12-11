/**
 * tests/e2e/m0-lockdown -- Playwright Electron E2E tests for M0 security, single-instance, and shortcut lockdown.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Runs against an isolated PRESENTING_APP_USER_DATA directory per test.
 */
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import type { PresenterBridge } from '../../src/shared/ipc';

interface M0BrowserWindow {
  presenter: PresenterBridge;
  __m0SessionToken: string;
  __lastContextMenu?: { fired: boolean; defaultPrevented: boolean };
  require?: unknown;
}

const require = createRequire(path.join(process.cwd(), 'package.json'));
const electron_executable = require('electron') as string;
const main_entry_path = path.join(process.cwd(), 'out/main/index.js');

function findLogFiles(root_dir: string): string[] {
  const logs_dir = path.join(root_dir, 'logs');
  if (!fs.existsSync(logs_dir)) {
    return [];
  }
  return fs
    .readdirSync(logs_dir)
    .filter((entry) => entry.endsWith('.log'))
    .map((entry) => path.join(logs_dir, entry));
}

async function launchIsolatedApp(
  user_data_dir: string
): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [main_entry_path],
    env: {
      ...process.env,
      PRESENTING_APP_USER_DATA: user_data_dir
    }
  });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-testid="studio-workspace"]');
  return { app, page };
}

test.describe('M0 Electron Shell & Anti-Website Lockdown', () => {
  let tmp_dir = '';
  let app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m0-'));
  });

  test.afterEach(async () => {
    if (app) {
      await app.close();
      app = null;
    }
    if (tmp_dir) {
      fs.rmSync(tmp_dir, { recursive: true, force: true });
      tmp_dir = '';
    }
  });

  test('launches_with_presenter_bridge_sandboxed_and_writes_startup_log', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    app = launched.app;
    const { page } = launched;

    const bridge_status = await page.evaluate(async () => {
      const win = window as unknown as M0BrowserWindow;
      const has_presenter = typeof win.presenter === 'object' && win.presenter !== null;
      const has_no_require = typeof win.require === 'undefined';
      const info_result = await win.presenter.getAppInfo();
      return { has_presenter, has_no_require, info_result };
    });

    expect(bridge_status.has_presenter).toBe(true);
    expect(bridge_status.has_no_require).toBe(true);
    expect(bridge_status.info_result.ok).toBe(true);
    if (bridge_status.info_result.ok) {
      expect(bridge_status.info_result.data.appDataDir).toBe(path.normalize(tmp_dir));
    }

    const log_files = findLogFiles(tmp_dir);
    expect(log_files.length).toBeGreaterThan(0);
    const log_content = fs.readFileSync(log_files[0], 'utf8');
    expect(log_content).toContain('Application started');
  });

  test('second_instance_exits_quickly_while_first_stays_open', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    app = launched.app;
    const { page } = launched;

    const token_before = await page.evaluate(
      () => (window as unknown as M0BrowserWindow).__m0SessionToken
    );
    expect(token_before).toBeTruthy();

    const exit_result = await new Promise<{ code: number | null; elapsedMs: number }>(
      (resolve, reject) => {
        const started_at = Date.now();
        const child = spawn(electron_executable, [main_entry_path], {
          env: {
            ...process.env,
            PRESENTING_APP_USER_DATA: tmp_dir
          },
          stdio: 'ignore'
        });

        const timer = setTimeout(() => {
          child.kill();
          reject(new Error('Second Electron instance did not exit within 5000ms'));
        }, 5000);

        child.once('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });

        child.once('exit', (code) => {
          clearTimeout(timer);
          resolve({ code, elapsedMs: Date.now() - started_at });
        });
      }
    );

    expect(exit_result.code).toBe(0);
    expect(exit_result.elapsedMs).toBeLessThan(5000);

    const token_after = await page.evaluate(
      () => (window as unknown as M0BrowserWindow).__m0SessionToken
    );
    expect(token_after).toBe(token_before);
  });

  test('right_click_suppresses_native_context_menu', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    app = launched.app;
    const { page } = launched;

    await page.evaluate(() => {
      const win = window as unknown as M0BrowserWindow;
      win.__lastContextMenu = { fired: false, defaultPrevented: false };
      window.addEventListener('contextmenu', (event) => {
        win.__lastContextMenu = {
          fired: true,
          defaultPrevented: event.defaultPrevented
        };
      });
    });

    await page.mouse.click(200, 200, { button: 'right' });

    const context_menu_result = await page.evaluate(() => {
      return (window as unknown as M0BrowserWindow).__lastContextMenu;
    });

    expect(context_menu_result).toEqual({ fired: true, defaultPrevented: true });
  });

  test('ctrl_r_and_ctrl_shift_r_do_not_reload_window', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    app = launched.app;
    const { page } = launched;

    const token_before = await page.evaluate(
      () => (window as unknown as M0BrowserWindow).__m0SessionToken
    );
    const accel_prefix = process.platform === 'darwin' ? 'Meta' : 'Control';

    await page.keyboard.press(`${accel_prefix}+r`);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => (window as unknown as M0BrowserWindow).__m0SessionToken)).toBe(
      token_before
    );

    await page.keyboard.press(`${accel_prefix}+Shift+r`);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => (window as unknown as M0BrowserWindow).__m0SessionToken)).toBe(
      token_before
    );
  });

  test('f5_and_ctrl_f_reach_renderer_without_reloading', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    app = launched.app;
    const { page } = launched;

    const token_before = await page.evaluate(
      () => (window as unknown as M0BrowserWindow).__m0SessionToken
    );

    await page.keyboard.press('F5');
    await expect(page.getByTestId('last-shortcut')).toHaveText('F5');
    expect(await page.evaluate(() => (window as unknown as M0BrowserWindow).__m0SessionToken)).toBe(
      token_before
    );

    const accel_prefix = process.platform === 'darwin' ? 'Meta' : 'Control';
    const expected_find_label = process.platform === 'darwin' ? 'Cmd+F' : 'Ctrl+F';

    await page.keyboard.press(`${accel_prefix}+f`);
    await expect(page.getByTestId('last-shortcut')).toHaveText(expected_find_label);
    expect(await page.evaluate(() => (window as unknown as M0BrowserWindow).__m0SessionToken)).toBe(
      token_before
    );

    // Ctrl/Cmd+F5 is the default countdown key (moved off bare F5 for presenter clickers): reaches the app, no reload.
    await page.keyboard.press(`${accel_prefix}+F5`);
    await expect(page.getByTestId('last-shortcut')).toHaveText(
      process.platform === 'darwin' ? 'Cmd+F5' : 'Ctrl+F5'
    );
    expect(await page.evaluate(() => (window as unknown as M0BrowserWindow).__m0SessionToken)).toBe(
      token_before
    );
  });
});
