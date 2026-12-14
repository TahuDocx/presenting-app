/**
 * tests/e2e/m19-remote-service -- Playwright Electron + mobile Chromium E2E for M19 phone Service / Song / Bible / Control tabs.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js + real 390x844 mobile browser)
 * Invariant: The phone only sends commands; Control inserts after the live item and the plan reaches the phone by snapshot push.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, chromium, expect, test } from '@playwright/test';
import type { Browser, ElectronApplication, Page } from '@playwright/test';
import type { PresenterBridge } from '../../src/shared/ipc';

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

function seedMachineSettings(dir: string, port: number): void {
  fs.writeFileSync(
    path.join(dir, 'settings.machine.json'),
    JSON.stringify(
      {
        schemaVersion: 1,
        libraryFolder: null,
        lastPlaylistId: null,
        outputMonitor: null,
        stageMonitor: null,
        confidenceMonitor: null,
        remote: { enabled: false, port },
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
}

async function enableRemoteAndReadPin(control_page: Page): Promise<string> {
  await control_page.getByTestId('remote-popover-trigger').click();
  await control_page.getByRole('switch', { name: 'Toggle Wireless Remote Server' }).click();
  const pin_el = control_page.getByTestId('remote-popover-pin');
  await expect(pin_el).toBeVisible();
  const live_pin = (await pin_el.textContent())?.trim() ?? '';
  expect(live_pin).toMatch(/^\d{6}$/);
  await control_page.keyboard.press('Escape');
  return live_pin;
}

test.describe('M19 Remote Service Plan, Add Song/Bible & Countdown', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;
  let mobile_browser: Browser | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m19-'));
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

  test('phone_adds_song_and_passage_triggers_service_item_and_drives_countdown', async () => {
    const test_port = 18000 + Math.floor(Math.random() * 8000);
    seedMachineSettings(tmp_dir, test_port);

    active_app = await electron.launch({
      args: [MAIN_ENTRY_PATH],
      env: { ...process.env, PRESENTING_APP_USER_DATA: tmp_dir }
    });
    const control_page = await active_app.firstWindow();
    await control_page.waitForSelector('[data-testid="studio-workspace"]');

    await control_page.evaluate(async () => {
      const bridge = (window as unknown as { presenter: PresenterBridge }).presenter;
      await bridge.importSong({
        lyricsText: 'How great thou art',
        titleFallback: 'How Great Thou Art',
        maxLinesPerSlide: 2
      });
    });

    const live_pin = await enableRemoteAndReadPin(control_page);

    mobile_browser = await launchMobileBrowser();
    const phone_context = await mobile_browser.newContext({ viewport: { width: 390, height: 844 } });
    const phone_page = await phone_context.newPage();
    await phone_page.goto(`http://127.0.0.1:${test_port}/`);
    await phone_page.getByTestId('remote-pin-input').fill(live_pin);
    await phone_page.getByTestId('remote-pin-submit').click();
    await expect(phone_page.getByTestId('remote-control-screen')).toBeVisible();

    const control_service = control_page.getByTestId('panel-service');

    // 1) Song tab: nothing live -> AT END; search + add.
    await phone_page.getByRole('tab', { name: 'Song' }).click();
    await expect(phone_page.getByTestId('remote-insert-slot')).toHaveText('AT END');
    await phone_page.getByTestId('remote-song-search').fill('great');
    await phone_page.getByTestId('remote-song-search-btn').click();
    await phone_page.getByTestId('remote-song-add-how-great-thou-art').click();
    await expect(control_service).toContainText('How Great Thou Art');

    // 2) Bible tab: preview + add one passage item.
    await phone_page.getByRole('tab', { name: 'Bible' }).click();
    await phone_page.getByTestId('remote-bible-ref').fill('John 3:16');
    await phone_page.getByTestId('remote-bible-preview-btn').click();
    await expect(phone_page.getByTestId('remote-bible-preview')).toContainText('For God so loved');
    await phone_page.getByTestId('remote-bible-add-btn').click();
    await expect(control_service).toContainText('John 3:16');

    // 3) Service tab: the plan arrived by snapshot push; tap the song -> live on slide 1.
    await phone_page.getByRole('tab', { name: 'Service' }).click();
    const song_row = phone_page.locator('[data-testid^="remote-service-item-"]', {
      hasText: 'How Great Thou Art'
    });
    await expect(phone_page.locator('[data-testid^="remote-service-item-"]')).toHaveCount(2);
    await song_row.click();
    // Slide 1 is the song's default empty lead slide; Next (still visible on this tab) shows the lyric.
    await expect(song_row).toHaveAttribute('data-live', 'true');
    await expect(phone_page.getByTestId('remote-slide-counter')).toHaveText('1 / 2');
    await phone_page.getByTestId('remote-next-btn').click();
    await expect(
      control_page.getByTestId('preview-stage').getByTestId('output-content-lines')
    ).toContainText('How great thou art');
    await expect(phone_page.getByTestId('remote-current-lines')).toContainText('How great thou art');

    // 4) Song tab now shows the slot after the live item.
    await phone_page.getByRole('tab', { name: 'Song' }).click();
    await expect(phone_page.getByTestId('remote-insert-slot')).toHaveText('AFTER 01');

    // 5) Control tab: start then reset the countdown.
    await phone_page.getByRole('tab', { name: 'Control' }).click();
    const countdown = phone_page.getByTestId('remote-countdown-timer-countdown');
    await expect(countdown).toHaveAttribute('data-status', 'idle');
    await phone_page.getByTestId('remote-countdown-toggle-timer-countdown').click();
    await expect(countdown).toHaveAttribute('data-status', 'running');
    await phone_page.getByTestId('remote-countdown-reset-timer-countdown').click();
    await expect(countdown).toHaveAttribute('data-status', 'idle');

    // 6) Tablet / desktop (1024x768): no tabs, Service column left of the monitor, Song opens as a prompt.
    await phone_page.setViewportSize({ width: 1024, height: 768 });
    await expect(phone_page.getByRole('tablist')).toHaveCount(0);
    const service_box = await phone_page.getByTestId('remote-service-col').boundingBox();
    const monitor_box = await phone_page.getByTestId('remote-monitor-col').boundingBox();
    const rail_box = await phone_page.getByTestId('remote-controls-col').boundingBox();
    expect(service_box && monitor_box && rail_box).toBeTruthy();
    if (service_box && monitor_box && rail_box) {
      expect(monitor_box.x).toBeGreaterThan(service_box.x + service_box.width - 2);
      expect(rail_box.x).toBeGreaterThan(monitor_box.x + monitor_box.width - 2);
      expect(monitor_box.width).toBeGreaterThan(600);
    }
    await phone_page.getByTestId('remote-open-song-prompt').click();
    const song_prompt = phone_page.getByRole('dialog', { name: 'Add Song' });
    await expect(song_prompt).toBeVisible();
    await song_prompt.getByTestId('remote-song-search').fill('great');
    await song_prompt.getByTestId('remote-song-search-btn').click();
    await song_prompt.getByTestId('remote-song-add-how-great-thou-art').click();
    await expect(song_prompt).toHaveCount(0);
    await expect(phone_page.locator('[data-testid^="remote-service-item-"]')).toHaveCount(3);
  });

  test('phone_customizes_song_arrangement_from_sections_prompt', async () => {
    const test_port = 18000 + Math.floor(Math.random() * 8000);
    seedMachineSettings(tmp_dir, test_port);

    active_app = await electron.launch({
      args: [MAIN_ENTRY_PATH],
      env: { ...process.env, PRESENTING_APP_USER_DATA: tmp_dir }
    });
    const control_page = await active_app.firstWindow();
    await control_page.waitForSelector('[data-testid="studio-workspace"]');

    await control_page.evaluate(async () => {
      const bridge = (window as unknown as { presenter: PresenterBridge }).presenter;
      await bridge.importSong({
        lyricsText: '[Verse 1]\nAmazing grace how sweet the sound\n\n[Chorus]\nMy chains are gone',
        titleFallback: 'Amazing Grace',
        maxLinesPerSlide: 2
      });
    });

    const live_pin = await enableRemoteAndReadPin(control_page);

    mobile_browser = await launchMobileBrowser();
    const phone_context = await mobile_browser.newContext({ viewport: { width: 390, height: 844 } });
    const phone_page = await phone_context.newPage();
    await phone_page.goto(`http://127.0.0.1:${test_port}/`);
    await phone_page.getByTestId('remote-pin-input').fill(live_pin);
    await phone_page.getByTestId('remote-pin-submit').click();
    await expect(phone_page.getByTestId('remote-control-screen')).toBeVisible();

    // Add song & Bible passage, then trigger the song live.
    await phone_page.getByRole('tab', { name: 'Song' }).click();
    await phone_page.getByTestId('remote-song-add-amazing-grace').click();
    await phone_page.getByRole('tab', { name: 'Bible' }).click();
    await phone_page.getByTestId('remote-bible-ref').fill('John 3:16');
    await phone_page.getByTestId('remote-bible-preview-btn').click();
    await expect(phone_page.getByTestId('remote-bible-preview')).toContainText('For God so loved');
    await phone_page.getByTestId('remote-bible-add-btn').click();

    await phone_page.getByRole('tab', { name: 'Service' }).click();
    await phone_page
      .locator('[data-testid^="remote-service-item-"]', { hasText: 'Amazing Grace' })
      .click();

    // Sections header now shows Arrange; open prompt, append Chorus, reorder, and reset.
    const arrange_btn = phone_page.getByTestId('remote-open-arrangement-prompt');
    await expect(arrange_btn).toBeVisible();
    await arrange_btn.click();

    const dialog = phone_page.getByRole('dialog', { name: 'Customize Arrangement' });
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('remote-arrangement-add-Chorus').click();
    await expect(dialog.getByTestId('remote-arrangement-reset')).toBeVisible();

    // Move chip 1 (Chorus) up to position 0 -> order becomes Chorus, Verse 1, Chorus.
    await dialog.getByTestId('remote-arrangement-up-1').click();
    await expect(dialog.getByTestId('remote-arrangement-chip-0')).toContainText('Chorus');
    await expect(dialog.getByTestId('remote-arrangement-chip-1')).toContainText('Verse 1');
    await expect(dialog.getByTestId('remote-arrangement-chip-2')).toContainText('Chorus');

    // Control's Slides panel arrangement pills mirror the updated custom order (Blank + 3 sections).
    await expect(control_page.locator('.studio-arrangement-pill-label')).toHaveText([
      'Blank',
      'Chorus',
      'Verse 1',
      'Chorus'
    ]);

    // Reset Order restores canonical Verse 1 -> Chorus in both Remote and Control.
    await dialog.getByTestId('remote-arrangement-reset').click();
    await expect(dialog.getByTestId('remote-arrangement-reset')).toHaveCount(0);
    await expect(control_page.locator('.studio-arrangement-pill-label')).toHaveText([
      'Blank',
      'Verse 1',
      'Chorus'
    ]);

    await dialog.getByTestId('remote-prompt-close').click();
    await expect(dialog).toHaveCount(0);

    // Switching to a Bible passage hides the Arrange button.
    await phone_page
      .locator('[data-testid^="remote-service-item-"]', { hasText: 'John 3:16' })
      .click();
    await expect(arrange_btn).toHaveCount(0);
  });
});
