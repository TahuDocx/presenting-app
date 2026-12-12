/**
 * tests/e2e/m3-songs-library -- Playwright Electron E2E tests for M3 song paste-import, disk persistence across restart, section type persistence, duplicate & delete.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Uses an isolated PRESENTING_APP_USER_DATA temp directory per test run.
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
    env: {
      ...process.env,
      PRESENTING_APP_USER_DATA: user_data_dir
    }
  });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-testid="studio-workspace"]');
  return { app, page };
}

test.describe('M3 Songs Library & Disk Persistence', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m3-'));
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

  test('imports_song_strips_chords_persists_section_type_across_restart_duplicates_and_deletes', async () => {
    // 1) Launch app, add/paste a song via single '+' NewSongModal using default maxLinesPerSlide=2
    let session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    let { page } = session;

    await page
      .getByTestId('bottom-panel-songs')
      .getByRole('button', { name: 'New Song', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Max lines per slide')).toHaveValue('2');

    await dialog.getByLabel('Lyrics').fill(
      [
        'Title: Kasih Bapa',
        'Author: Sidney Mohede',
        'Key: G',
        '',
        '[Bait 1]',
        '[G]Seperti rusa rindu sungaiMu',
        '[C]Jiwaku rindu Engkau',
        '[Em]Kaulah Tuhan hasrat hatiku',
        '[D]Kurindu menyembahMu',
        '',
        '[Reff]',
        '[G]Engkau kekuatan dan perisaiku'
      ].join('\n')
    );
    await dialog.getByRole('button', { name: 'Create Song' }).click();
    await expect(dialog).toHaveCount(0);

    const song_row = page.getByTestId('library-song-kasih-bapa');
    await expect(song_row).toBeVisible();

    // Default start blank slide (slide 0) + 2 Verse slides (1, 2) + 1 Chorus slide (3) with chords stripped
    await expect(page.getByTestId('slide-card-0')).toHaveAttribute('data-section-type', 'other');
    await expect(page.getByTestId('slide-card-1')).toHaveAttribute('data-section-type', 'verse');
    await expect(page.getByTestId('slide-card-2')).toBeVisible();
    await expect(page.getByTestId('slide-card-3')).toHaveAttribute('data-section-type', 'chorus');

    await page.getByTestId('slide-card-1').click();
    await expect(page.getByTestId('preview-stage').getByTestId('output-content-lines')).toContainText(
      'Seperti rusa rindu sungaiMu'
    );
    await expect(page.getByTestId('preview-stage').getByTestId('output-content-lines')).not.toContainText(
      '[G]'
    );

    // Clicking start blank slide (slide 0) clears lyrics cleanly on output preview
    await page.getByTestId('slide-card-0').click();
    await expect(page.getByTestId('preview-stage').getByTestId('output-content-lines')).toHaveText('');

    // Override auto-recognized section 'Bait 1' -> 'Bridge' via Inspector Groups Select
    await page.getByTestId('inspector-panel-groups').getByRole('combobox', { name: /Bait 1/i }).click();
    await page.getByRole('option', { name: 'Bridge', exact: true }).click();
    await expect(page.getByTestId('slide-card-1')).toHaveAttribute('data-section-type', 'bridge');

    const song_json_path = path.join(tmp_dir, 'songs', 'kasih-bapa', 'song.json');
    await expect
      .poll(() => {
        if (!fs.existsSync(song_json_path)) return undefined;
        const parsed = JSON.parse(fs.readFileSync(song_json_path, 'utf8')) as {
          sectionTypes?: Record<string, string>;
        };
        return parsed.sectionTypes?.['Bait 1'];
      })
      .toBe('bridge');

    // Close and relaunch Electron to verify song + sectionTypes override persisted on disk
    await active_app.close();
    active_app = null;

    session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    page = session.page;

    const persisted_row = page.getByTestId('library-song-kasih-bapa');
    await expect(persisted_row).toBeVisible();
    await persisted_row.click();
    await expect(page.getByTestId('slide-card-1')).toHaveAttribute('data-section-type', 'bridge');

    // Duplicate via right-click ContextMenu -> Delete copy via confirmation Modal
    await persisted_row.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Duplicate' }).click();
    const copy_row = page.getByTestId('library-song-kasih-bapa-2');
    await expect(copy_row).toBeVisible();

    await copy_row.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Delete…' }).click();
    const delete_dialog = page.getByRole('dialog');
    await expect(delete_dialog).toBeVisible();
    await delete_dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(copy_row).toHaveCount(0);
  });
});
