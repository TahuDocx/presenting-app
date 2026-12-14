/**
 * tests/e2e/m33-reliability -- Playwright Electron E2E for M33 Service Plan Undo/Redo, Backup/Restore, Auto Close-Backup, and Crash Recovery.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Clean exit creates a rotating canonical `.zip` backup and unlinks `session.recovery.json`; unclean exit leaves `session.recovery.json` and resumes Output on click.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { createInitialOutputState } from '../../src/shared/types';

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

test.describe('M33 Reliability (Undo/Redo, Backup/Restore, Crash Recovery)', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m33-'));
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

  test('supports_service_plan_undo_redo_manual_backup_restore_and_auto_close_backup', async () => {
    const first = await launchIsolatedApp(tmp_dir);
    active_app = first.app;
    const page = first.page;

    // 1) Create a Service Plan, add a note, rename it, then Undo & Redo via Ctrl+Z / Ctrl+Shift+Z.
    await page.getByRole('button', { name: '+ New Service Plan' }).click();
    await page.getByLabel('Service Title').fill('Morning Worship');
    await page.getByRole('button', { name: 'Create Service' }).click();
    await expect(page.getByTestId('panel-service')).toContainText('Morning Worship');

    await page.getByTestId('service-rename-btn').click();
    await page.getByLabel('Rename Service Name').fill('Easter Morning');
    await page.getByTestId('service-rename-submit').click();
    await expect(page.getByTestId('panel-service')).toContainText('Easter Morning');

    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('panel-service')).toContainText('Morning Worship');
    await page.keyboard.press('Control+Shift+Z');
    await expect(page.getByTestId('panel-service')).toContainText('Easter Morning');

    // 2) Create manual backup via File ▸ Backup Library Now…
    await page.getByRole('menuitem', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: 'Backup Library Now…' }).click();
    await expect(page.getByTestId('backup-restore-modal')).toBeVisible();
    await page.getByTestId('backup-create-now-btn').click();
    await expect(page.getByTestId('backup-create-panel')).toContainText('Latest backup:');
    await page.getByRole('button', { name: 'Close' }).last().click();

    // Mutate playlist name to "Accidental Change", then Restore backup -> recovers "Easter Morning".
    await page.getByTestId('service-rename-btn').click();
    await page.getByLabel('Rename Service Name').fill('Accidental Change');
    await page.getByTestId('service-rename-submit').click();
    await expect(page.getByTestId('panel-service')).toContainText('Accidental Change');

    await page.getByRole('menuitem', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: 'Restore Backup…' }).click();
    await expect(page.getByTestId('backup-archive-list')).toBeVisible();
    await page.locator('[data-testid^="backup-restore-backup-"]').first().click();
    await expect(page.getByTestId('confirm-danger-modal')).toBeVisible();
    await page.getByTestId('confirm-danger-accept').click();

    await expect(page.getByTestId('panel-service')).toContainText('Easter Morning');

    // 3) Clicking Close prompts first; Stay Open aborts; Close App performs expected close (backup zip + unlink recovery).
    await page.getByTestId('win-close').click();
    await expect(page.getByTestId('confirm-danger-modal')).toBeVisible();
    await expect(page.getByText('Close Presenting App?', { exact: true })).toBeVisible();
    await page.getByTestId('confirm-danger-cancel').click();
    await expect(page.getByTestId('confirm-danger-modal')).not.toBeVisible();

    const exit_promise = first.app.waitForEvent('close');
    await page.getByTestId('win-close').click();
    await expect(page.getByTestId('confirm-danger-modal')).toBeVisible();
    await page.getByTestId('confirm-danger-accept').click();
    await exit_promise;
    active_app = null;

    const backups_dir = path.join(tmp_dir, 'backups');
    const zips = fs.existsSync(backups_dir)
      ? fs.readdirSync(backups_dir).filter((f) => f.endsWith('.zip'))
      : [];
    expect(zips.length).toBeGreaterThanOrEqual(1);
    expect(fs.existsSync(path.join(tmp_dir, 'session.recovery.json'))).toBe(false);

    // 4) Relaunching after expected close must NOT show Crash Recovery banner even past the 350ms save debounce.
    const relaunched = await launchIsolatedApp(tmp_dir);
    active_app = relaunched.app;
    await relaunched.page.waitForTimeout(600);
    await expect(relaunched.page.getByTestId('crash-recovery-banner')).not.toBeVisible();
  });

  test('detects_unclean_exit_session_recovery_file_and_resumes_last_output_on_click', async () => {
    // Seed session.recovery.json simulating a mid-service force-kill before launching Electron.
    const recovery_path = path.join(tmp_dir, 'session.recovery.json');
    fs.writeFileSync(
      recovery_path,
      JSON.stringify({
        schemaVersion: 1,
        savedAt: '2026-12-14T13:00:00.000Z',
        activePlaylistId: null,
        activeServiceItemId: null,
        activeDeckKind: null,
        activeDeckSlug: null,
        activeSlideIndex: 0,
        outputState: {
          ...createInitialOutputState(),
          content: {
            id: 'crash-slide-1',
            title: 'Amazing Grace',
            lines: ['CRASH RECOVERED LYRICS']
          },
          rev: 5
        }
      }),
      'utf8'
    );

    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const page = launched.page;

    await expect(page.getByTestId('crash-recovery-banner')).toBeVisible();
    await expect(page.getByTestId('crash-recovery-banner')).toContainText('Amazing Grace');
    await page.getByTestId('recovery-resume-btn').click();

    await expect(page.getByTestId('crash-recovery-banner')).not.toBeVisible();
    await expect(page.getByTestId('preview-stage')).toContainText('CRASH RECOVERED LYRICS');
    expect(fs.existsSync(recovery_path)).toBe(false);
  });

  test('preserves_recovery_file_when_closed_without_confirming_close_prompt', async () => {
    const first = await launchIsolatedApp(tmp_dir);
    active_app = first.app;
    const page = first.page;

    // Present a live demo slide and wait for debounced session.recovery.json write.
    await page.locator('[data-testid^="slide-card-"]').first().click();
    const recovery_path = path.join(tmp_dir, 'session.recovery.json');
    await expect.poll(() => fs.existsSync(recovery_path)).toBe(true);

    // Unconfirmed exit (without clicking Close App in the prompt) preserves session.recovery.json.
    await first.app.close();
    active_app = null;
    expect(fs.existsSync(recovery_path)).toBe(true);

    // Next launch detects unexpected close and shows Crash Recovery banner.
    const second = await launchIsolatedApp(tmp_dir);
    active_app = second.app;
    await expect(second.page.getByTestId('crash-recovery-banner')).toBeVisible();
  });
});
