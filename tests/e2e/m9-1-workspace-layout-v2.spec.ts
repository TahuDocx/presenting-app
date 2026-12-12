/**
 * tests/e2e/m9-1-workspace-layout-v2 -- Playwright Electron E2E for M9.1 Workspace Layout v2 geometry and Songs tab drag.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Service Plan sits top-left at full top-row height; BottomBin spans the window edge to edge at 1440x900 and 1280x720.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

const MAIN_ENTRY_PATH = path.join(process.cwd(), 'out/main/index.js');

function writeSong(library_dir: string, slug: string, title: string): void {
  const song_dir = path.join(library_dir, 'songs', slug);
  fs.mkdirSync(song_dir, { recursive: true });
  fs.writeFileSync(path.join(song_dir, 'lyrics.txt'), `Title: ${title}\n\n[Verse 1]\nLine one\nLine two\n`);
  fs.writeFileSync(
    path.join(song_dir, 'song.json'),
    JSON.stringify({ schemaVersion: 1, slug, title, tags: ['Hymn'], collections: [], maxLinesPerSlide: 2 })
  );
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

async function resizeControlWindow(
  app: ElectronApplication,
  page: Page,
  width: number,
  height: number
): Promise<void> {
  await app.evaluate(
    ({ BrowserWindow }, size) => {
      const win = BrowserWindow.getAllWindows()[0];
      win.unmaximize();
      win.setContentSize(size.width, size.height);
    },
    { width, height }
  );
  await expect
    .poll(() => page.evaluate(() => [window.innerWidth, window.innerHeight]))
    .toEqual([width, height]);
}

async function expectV2Geometry(page: Page, width: number, height: number): Promise<void> {
  const workspace = await page.getByTestId('studio-workspace').boundingBox();
  const service = await page.getByTestId('panel-service').boundingBox();
  const slides = await page.getByTestId('panel-slides').boundingBox();
  const preview = await page.getByTestId('panel-preview').boundingBox();
  const bin = await page.getByTestId('bottom-bin').boundingBox();
  expect(workspace && service && slides && preview && bin).toBeTruthy();
  if (!workspace || !service || !slides || !preview || !bin) {
    return;
  }

  // BottomBin spans the full window width and ends at the window bottom.
  expect(bin.x).toBeLessThanOrEqual(1);
  expect(bin.x + bin.width).toBeGreaterThanOrEqual(width - 1);
  expect(bin.y + bin.height).toBeLessThanOrEqual(height + 1);
  expect(bin.y + bin.height).toBeGreaterThanOrEqual(height - 2);

  // Service Plan is the top-left panel and fills the top row down to the bin.
  expect(service.x).toBeLessThanOrEqual(1);
  expect(Math.abs(service.y - workspace.y)).toBeLessThanOrEqual(1);
  expect(service.y + service.height).toBeLessThanOrEqual(bin.y + 1);
  expect(service.y + service.height).toBeGreaterThanOrEqual(bin.y - 8);

  // Slides sit right of the Service Plan, Preview at the right edge, all above the bin.
  expect(slides.x).toBeGreaterThanOrEqual(service.x + service.width - 1);
  expect(preview.x).toBeGreaterThanOrEqual(slides.x + slides.width - 1);
  expect(preview.x + preview.width).toBeLessThanOrEqual(width + 1);
  expect(slides.y + slides.height).toBeLessThanOrEqual(bin.y + 1);

  // Inspector stays inside the top row (scrolls instead of clipping into the bin).
  const inspector_slot_bottom = await page
    .getByTestId('panel-inspector')
    .evaluate((el) => el.getBoundingClientRect().bottom);
  expect(inspector_slot_bottom).toBeLessThanOrEqual(bin.y + 1);
}

test.describe('M9.1 Workspace Layout v2', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m9-1-'));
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

  test('places_service_plan_top_left_and_bottom_bin_edge_to_edge_at_1440x900_and_1280x720', async () => {
    const session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    const { app, page } = session;

    await resizeControlWindow(app, page, 1440, 900);
    await expectV2Geometry(page, 1440, 900);

    await resizeControlWindow(app, page, 1280, 720);
    await expectV2Geometry(page, 1280, 720);
  });

  test('drags_a_song_from_the_songs_tab_into_the_service_plan', async () => {
    writeSong(tmp_dir, 'amazing-grace', 'Amazing Grace');
    const session = await launchIsolatedApp(tmp_dir);
    active_app = session.app;
    const { page } = session;

    const songs_tab = page.getByTestId('bottom-bin').getByRole('tab', { name: 'Songs', exact: true });
    await expect(songs_tab).toHaveAttribute('aria-selected', 'true');
    const song_row = page.getByTestId('library-song-amazing-grace');
    await expect(song_row).toBeVisible();

    await song_row.dragTo(page.getByTestId('panel-service'));
    await expect(page.getByTestId('panel-service')).toContainText('Amazing Grace');
  });
});
