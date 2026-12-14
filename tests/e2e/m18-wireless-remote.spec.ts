/**
 * tests/e2e/m18-wireless-remote -- Playwright Electron + mobile Chromium E2E for M18 LAN Wireless Remote.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js + real mobile viewport browser)
 * Invariant: Remote starts off by default; enabling serves PIN-gated mobile SPA that drives Control + Audience Output live and boots cleanly on Revoke All.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, chromium, expect, test } from '@playwright/test';
import type { Browser, ElectronApplication, Page } from '@playwright/test';

const MAIN_ENTRY_PATH = path.join(process.cwd(), 'out/main/index.js');

async function launchMobileBrowser(): Promise<Browser> {
  const attempts: Array<() => Promise<Browser>> = [
    () => chromium.launch(),
    () => chromium.launch({ channel: 'msedge' }),
    () => chromium.launch({ channel: 'chrome' })
  ];
  let last_err: unknown;
  for (const launch of attempts) {
    try {
      return await launch();
    } catch (err) {
      last_err = err;
    }
  }
  throw last_err;
}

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

test.describe('M18 Wireless Server & PIN-Gated Remote', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;
  let mobile_browser: Browser | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m18-'));
  });

  test.afterEach(async () => {
    if (mobile_browser) {
      await mobile_browser.close();
      mobile_browser = null;
    }
    if (active_app) {
      await active_app.close();
      active_app = null;
    }
    if (tmp_dir) {
      fs.rmSync(tmp_dir, { recursive: true, force: true });
      tmp_dir = '';
    }
  });

  test('enables_remote_gates_phone_by_PIN_drives_live_Control_and_Output_and_revokes_session', async () => {
    const test_port = 18000 + Math.floor(Math.random() * 8000);
    // Seed an isolated random port while keeping remote disabled by default.
    fs.writeFileSync(
      path.join(tmp_dir, 'settings.machine.json'),
      JSON.stringify(
        {
          schemaVersion: 1,
          libraryFolder: null,
          lastPlaylistId: null,
          outputMonitor: null,
          stageMonitor: null,
          confidenceMonitor: null,
          remote: { enabled: false, port: test_port },
          pinLength: 6,
          safeAreaPct: 0,
          workspaceLayout: {
            leftWidthPx: 260,
            rightWidthPx: 340,
            libraryTopPct: 50,
            previewTopPct: 45,
            bottomHeightPx: 220,
            bottomCollapsed: false,
            activeBottomTab: 'songs'
          }
        },
        null,
        2
      ),
      'utf8'
    );

    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const control_page = launched.page;

    // 1) Open TitleBar Remote popover and confirm server starts OFF by default.
    await control_page.getByTestId('remote-popover-trigger').click();
    await expect(control_page.getByTestId('remote-qr-popover')).toBeVisible();
    await expect(control_page.getByTestId('remote-qr-popover')).toContainText('Server is off');

    // 2) Enable server directly from the popover toggle, read live PIN & verify QR image renders.
    await control_page.getByRole('switch', { name: 'Toggle Wireless Remote Server' }).click();
    const pin_el = control_page.getByTestId('remote-popover-pin');
    await expect(pin_el).toBeVisible();
    const live_pin = (await pin_el.textContent())?.trim() ?? '';
    expect(live_pin).toMatch(/^\d{6}$/);
    const qr_img = control_page.getByTestId('remote-popover-qr').locator('img');
    await expect(qr_img).toBeVisible();

    // Close popover, present slide 0, and open Audience Output (F2).
    await control_page.keyboard.press('Escape');
    await control_page.getByTestId('slide-card-0').click();
    const preview_stage = control_page.getByTestId('preview-stage');
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'Amazing grace how sweet the sound'
    );

    const output_win_promise = active_app.waitForEvent('window');
    await control_page.keyboard.press('F2');
    const output_page = await output_win_promise;
    await expect(output_page.getByTestId('output-content-lines')).toContainText(
      'Amazing grace how sweet the sound'
    );

    // 3) Launch a real 390x844 mobile browser against the LAN remote HTTP+WS server.
    mobile_browser = await launchMobileBrowser();
    const mobile_context = await mobile_browser.newContext({
      viewport: { width: 390, height: 844 }
    });
    const phone_page = await mobile_context.newPage();
    await phone_page.goto(`http://127.0.0.1:${test_port}/`);
    await expect(phone_page.getByTestId('remote-pin-screen')).toBeVisible();

    // Reject wrong PIN with clear attempt feedback.
    const wrong_pin = live_pin === '000000' ? '111111' : '000000';
    await phone_page.getByTestId('remote-pin-input').fill(wrong_pin);
    await phone_page.getByTestId('remote-pin-submit').click();
    await expect(phone_page.getByTestId('remote-pin-error')).toContainText('Incorrect PIN');

    // Authenticate with real live PIN.
    await phone_page.getByTestId('remote-pin-input').fill(live_pin);
    await phone_page.getByTestId('remote-pin-submit').click();
    await expect(phone_page.getByTestId('remote-control-screen')).toBeVisible();
    await expect(phone_page.getByTestId('remote-current-lines')).toContainText(
      'Amazing grace how sweet the sound'
    );
    await expect(phone_page.getByTestId('remote-output-pill')).toContainText('Out 1');

    // 4) Verify responsive layout: stacked on phone (390x844), side-by-side 2-column deck on tablet (1024x768).
    const phone_monitor_box = await phone_page.getByTestId('remote-monitor-col').boundingBox();
    const phone_controls_box = await phone_page.getByTestId('remote-controls-col').boundingBox();
    expect(phone_monitor_box).not.toBeNull();
    expect(phone_controls_box).not.toBeNull();
    if (phone_monitor_box && phone_controls_box) {
      expect(phone_controls_box.y).toBeGreaterThan(phone_monitor_box.y + phone_monitor_box.height - 2);
    }

    await phone_page.setViewportSize({ width: 1024, height: 768 });
    // Program button is removed on all viewports; Clear/Black/Logo toggle directly.
    await expect(phone_page.getByTestId('remote-state-program')).toHaveCount(0);

    const tab_monitor_box = await phone_page.getByTestId('remote-monitor-col').boundingBox();
    const tab_controls_box = await phone_page.getByTestId('remote-controls-col').boundingBox();
    const tab_stage_box = await phone_page.getByTestId('remote-current-card').boundingBox();
    const tab_transport_box = await phone_page.getByTestId('remote-transport-group').boundingBox();
    const tab_sections_box = await phone_page.getByTestId('remote-sections').boundingBox();
    const tab_prev_box = await phone_page.getByTestId('remote-prev-btn').boundingBox();
    const tab_next_box = await phone_page.getByTestId('remote-next-btn').boundingBox();
    const tab_clear_box = await phone_page.getByTestId('remote-state-clear').boundingBox();
    const tab_black_box = await phone_page.getByTestId('remote-state-black').boundingBox();
    expect(tab_monitor_box).not.toBeNull();
    expect(tab_controls_box).not.toBeNull();
    expect(tab_stage_box).not.toBeNull();
    expect(tab_transport_box).not.toBeNull();
    expect(tab_sections_box).not.toBeNull();
    expect(tab_prev_box).not.toBeNull();
    expect(tab_next_box).not.toBeNull();
    expect(tab_clear_box).not.toBeNull();
    expect(tab_black_box).not.toBeNull();
    if (
      tab_monitor_box &&
      tab_controls_box &&
      tab_stage_box &&
      tab_transport_box &&
      tab_sections_box &&
      tab_prev_box &&
      tab_next_box &&
      tab_clear_box &&
      tab_black_box
    ) {
      expect(tab_controls_box.x).toBeGreaterThan(tab_monitor_box.x + tab_monitor_box.width - 2);
      expect(tab_monitor_box.width).toBeGreaterThan(600);
      // Prev/Next transport sits under preview; Next is wider than Prev; Sections sit under Prev/Next.
      expect(Math.abs(tab_transport_box.x - tab_stage_box.x)).toBeLessThan(8);
      expect(tab_transport_box.y).toBeGreaterThan(tab_stage_box.y + tab_stage_box.height);
      expect(tab_next_box.width).toBeGreaterThan(tab_prev_box.width + 40);
      expect(tab_sections_box.y).toBeGreaterThan(tab_transport_box.y + tab_transport_box.height);
      // Clear / Black / Logo stack vertically on the right icon rail.
      expect(tab_black_box.y).toBeGreaterThan(tab_clear_box.y + tab_clear_box.height - 2);
    }

    // Quick section button jumps straight to Bridge (slide index 5 in default Amazing Grace deck).
    await expect(phone_page.getByTestId('remote-sections')).toBeVisible();
    await phone_page.getByRole('button', { name: 'Bridge' }).click();
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'ten thousand years'
    );
    await expect(output_page.getByTestId('output-content-lines')).toContainText(
      'ten thousand years'
    );
    // Jump back to Verse 1 before continuing transport assertions.
    await phone_page.getByRole('button', { name: 'Verse 1' }).click();
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'Amazing grace how sweet the sound'
    );
    await phone_page.setViewportSize({ width: 390, height: 844 });

    // 5) Drive Next Slide, Black, Program, and Layer Clear from the phone and verify Control + Output sync.
    await phone_page.getByTestId('remote-next-btn').click();
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'I once was lost, but now am found'
    );
    await expect(output_page.getByTestId('output-content-lines')).toContainText(
      'I once was lost, but now am found'
    );
    await expect(phone_page.getByTestId('remote-current-lines')).toContainText(
      'I once was lost, but now am found'
    );

    await phone_page.getByTestId('remote-state-black').click();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'black'
    );
    await expect(output_page.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'black'
    );

    // Clicking Black again toggles back to Program.
    await phone_page.getByTestId('remote-state-black').click();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'program'
    );

    await expect(phone_page.getByTestId('remote-active-layers-count')).toContainText('1 active');
    await expect(phone_page.getByTestId('remote-clear-content')).toHaveAttribute(
      'data-active',
      'true'
    );
    await phone_page.getByTestId('remote-clear-content').click();
    await expect(preview_stage.getByTestId('output-content-lines')).toHaveCount(0);
    await expect(phone_page.getByTestId('remote-active-layers-count')).toContainText('0 active');

    // 5) Revoke all remote sessions from Control -> phone immediately locks back to PIN screen.
    await control_page.getByTestId('remote-popover-trigger').click();
    await expect(control_page.getByTestId('remote-qr-popover')).toContainText('1 connected');
    await control_page.getByRole('button', { name: 'Revoke all' }).click();
    await expect(phone_page.getByTestId('remote-pin-screen')).toBeVisible();
  });
});
