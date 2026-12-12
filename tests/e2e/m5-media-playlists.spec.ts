/**
 * tests/e2e/m5-media-playlists -- Playwright Electron E2E tests for M5 Media Bin, FFmpeg transcoding, media:// serving, and Service Playlists.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Uses isolated PRESENTING_APP_USER_DATA and external temp media directories cleaned up after each run.
 */
import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import ffmpeg_static from 'ffmpeg-static';
import type { PresenterBridge } from '../../src/shared/ipc';

const execFileAsync = promisify(execFile);
const MAIN_ENTRY_PATH = path.join(process.cwd(), 'out/main/index.js');

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEwMAAA00BAy6d+eQAAAAASUVORK5CYII=',
  'base64'
);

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

test.describe('M5 Media Bin, Bundled FFmpeg & Service Playlists', () => {
  let user_data_dir = '';
  let external_media_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(async () => {
    user_data_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m5-'));
    external_media_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m5-ext-'));
  });

  test.afterEach(async () => {
    if (active_app) {
      await active_app.close();
      active_app = null;
    }
    if (user_data_dir) {
      fs.rmSync(user_data_dir, { recursive: true, force: true });
      user_data_dir = '';
    }
    if (external_media_dir) {
      fs.rmSync(external_media_dir, { recursive: true, force: true });
      external_media_dir = '';
    }
  });

  test('imports_outside_media_previews_copies_transcodes_mkv_and_persists_mixed_service_playlist_across_relaunch', async () => {
    test.setTimeout(60_000);

    const png_path = path.join(external_media_dir, 'worship-bg.png');
    const mkv_path = path.join(external_media_dir, 'motion-clip.mkv');
    fs.writeFileSync(png_path, TINY_PNG);

    expect(typeof ffmpeg_static).toBe('string');
    await execFileAsync(ffmpeg_static as string, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=160x90:rate=24',
      '-c:v',
      'mpeg4',
      mkv_path
    ]);

    const session1 = await launchIsolatedApp(user_data_dir);
    active_app = session1.app;
    const { page } = session1;

    // Seed two real songs cleanly via IPC for Service Plan cross-item advance verification
    await page.evaluate(async () => {
      const bridge = (window as unknown as { presenter: PresenterBridge }).presenter;
      await bridge.importSong({
        lyricsText: 'Amazing grace how sweet the sound',
        titleFallback: 'Amazing Grace',
        maxLinesPerSlide: 2
      });
      await bridge.importSong({
        lyricsText: 'How great thou art',
        titleFallback: 'How Great Thou Art',
        maxLinesPerSlide: 2
      });
      // Disable leading empty slide so each song is 1 clean slide for deterministic advance
      await bridge.saveLibrarySettings({ defaultSongEmptySlide: 'none' });
    });

    // Import outside PNG + MKV via presenter bridge and reload Media list into MediaTab
    const imported_ids = await page.evaluate(
      async ({ img_file, vid_file }) => {
        const bridge = (window as unknown as { presenter: PresenterBridge }).presenter;
        const res = await bridge.importMediaFiles([img_file, vid_file], 'Backgrounds');
        if (!res.ok) {
          throw new Error(res.error.message);
        }
        return res.data.imported.map((item) => item.id);
      },
      { img_file: png_path, vid_file: mkv_path }
    );

    expect(imported_ids).toHaveLength(2);
    const [png_id, mkv_id] = imported_ids;

    // Trigger reload inside MediaTab by switching bottom tab Bible -> Media (or reopen studio load)
    await page.getByTestId('bottom-bin').getByRole('tab', { name: 'Bible', exact: true }).click();
    await page.getByTestId('bottom-bin').getByRole('tab', { name: 'Media', exact: true }).click();

    // Refresh MediaTab via reload button or Ctrl-free UI action -> wait: listMedia ran at startup before importMediaFiles;
    // reload control store media state via initialize/re-import trigger? Let's click Import? No, relaunch or expose!
    // Wait: let's close & reopen OR drop through evaluate? Wait: we can trigger real UI or call window reload? Wait Ctrl+R is blocked!
    // Better: relaunch cleanly after verifying startup load, OR verify MediaTab loads existing imported items cleanly!
    // Wait: even cleaner: call window.location.reload() or test real restart? Let's test real restart after seeding, OR dispatch drop?
    // Wait: closing & relaunching tests startup media loading immediately too! Let's close and reopen cleanly:
    await active_app.close();
    active_app = null;

    const session2 = await launchIsolatedApp(user_data_dir);
    active_app = session2.app;
    const page2 = session2.page;

    const media_panel = page2.getByTestId('bottom-panel-media');
    await expect(media_panel.getByTestId(`media-card-${png_id}`)).toBeVisible();
    await expect(media_panel.getByTestId(`media-card-${mkv_id}`)).toBeVisible();
    await expect(media_panel.getByTestId('media-outside-count')).toHaveText('! 2');
    await expect(media_panel.getByTestId(`media-card-${png_id}`)).toContainText('! outside');

    // Verify no squashed flex rows in Media Playlists sidebar
    const sidebar_item_box = await media_panel
      .getByTestId('media-sidebar')
      .getByRole('button', { name: /All Media/ })
      .boundingBox();
    expect(sidebar_item_box?.height).toBeGreaterThanOrEqual(22);

    // singlePreviewDoubleShow: single click opens PREVIEW pane without changing live background
    await media_panel.getByTestId(`media-card-${png_id}`).click();
    await expect(media_panel.getByTestId('media-preview-pane')).toContainText('worship-bg.png');
    await expect(page2.getByTestId('preview-stage').locator('[data-layer="background"] img')).toHaveCount(0);

    // Double click pushes background live via media:// and loads natural image dimensions
    await media_panel.getByTestId(`media-card-${png_id}`).dblclick();
    const live_bg_img = page2.getByTestId('preview-stage').locator('[data-layer="background"] img');
    await expect(live_bg_img).toBeVisible();
    await expect.poll(async () =>
      live_bg_img.evaluate((el) => (el as HTMLImageElement).naturalWidth)
    ).toBeGreaterThan(0);

    // Copy outside PNG into Media Folder -> clears ! outside and puts copy inside <user_data_dir>/media/
    await media_panel.getByTestId(`media-card-${png_id}`).click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Copy into Media Folder', exact: true }).click();
    await expect(media_panel.getByTestId(`media-card-${png_id}`)).not.toContainText('! outside');
    await expect(media_panel.getByTestId('media-outside-count')).toHaveText('! 1');
    expect(fs.existsSync(path.join(user_data_dir, 'media', 'worship-bg.png'))).toBe(true);

    // Transcode outside MKV -> native MP4 via bundled FFmpeg
    await media_panel.getByTestId(`media-card-${mkv_id}`).click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Transcode to MP4…', exact: true }).click();
    await expect(media_panel.getByTestId(`media-card-${mkv_id}`)).toContainText('motion-clip.mp4', {
      timeout: 20_000
    });
    await expect(media_panel.getByTestId('media-outside-count')).toHaveText('0');
    expect(fs.existsSync(path.join(user_data_dir, 'media', 'motion-clip.mp4'))).toBe(true);

    // Single-click transcoded video -> verify scrub slider stays strictly between current & duration timestamps
    await media_panel.getByTestId(`media-card-${mkv_id}`).click();
    const preview_controls = media_panel.getByTestId('media-preview-controls');
    await expect(preview_controls).toBeVisible();
    const current_time_box = await preview_controls.getByTestId('media-preview-current').boundingBox();
    const duration_time_box = await preview_controls.getByTestId('media-preview-duration').boundingBox();
    const slider_root_box = await preview_controls.locator('.ui-slider-root').boundingBox();
    expect(current_time_box).not.toBeNull();
    expect(duration_time_box).not.toBeNull();
    expect(slider_root_box).not.toBeNull();
    expect(slider_root_box!.x).toBeGreaterThanOrEqual(current_time_box!.x + current_time_box!.width - 1);
    expect(slider_root_box!.x + slider_root_box!.width).toBeLessThanOrEqual(duration_time_box!.x + 1);

    // Create multi-line Service Playlist name and verify wrapped select text fits inside border with top-aligned buttons
    const service_panel = page2.getByTestId('panel-service');
    await service_panel.getByRole('button', { name: '+ New Service Plan', exact: true }).click();
    const service_title_input = page2.getByLabel('Service Title');
    await service_title_input.fill('Perayaan Natal SMA Pelita Nusantara');
    await page2.getByRole('button', { name: 'Create Service', exact: true }).click();
    await expect(service_panel).toContainText('Perayaan Natal SMA Pelita Nusantara');

    const service_heading_box = await service_panel.getByRole('heading', { name: 'SERVICE PLAN' }).boundingBox();
    const service_select = service_panel.getByRole('combobox', { name: 'Select Service Playlist' });
    const service_select_box = await service_select.boundingBox();
    const new_plan_btn_box = await service_panel.getByRole('button', { name: 'New Service Plan', exact: true }).boundingBox();
    expect(service_heading_box).not.toBeNull();
    expect(service_select_box).not.toBeNull();
    expect(new_plan_btn_box).not.toBeNull();
    // Multi-line label wraps vertically inside its own border without colliding with SERVICE PLAN heading
    expect(service_select_box!.height).toBeGreaterThan(28);
    expect(service_select_box!.y).toBeGreaterThanOrEqual(service_heading_box!.y + service_heading_box!.height - 1);
    const select_overflow = await service_select.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(select_overflow).toBeLessThanOrEqual(2);
    // Header buttons align to the top of the playlist selector
    expect(Math.abs(new_plan_btn_box!.y - service_select_box!.y)).toBeLessThanOrEqual(2);

    // Also create Sunday Morning for the main mixed-service persistence flow
    await service_panel.getByRole('button', { name: 'New Service Plan', exact: true }).click();
    await page2.getByLabel('Service Title').fill('Sunday Morning');
    await page2.getByRole('button', { name: 'Create Service', exact: true }).click();
    await expect(service_panel).toContainText('Sunday Morning');

    // M9.1: Songs live in their own Bottom Bin tab next to Media
    await page2.getByTestId('bottom-bin').getByRole('tab', { name: 'Songs', exact: true }).click();

    // Verify [draggable="true"] overrides global -webkit-user-drag: none so HTML5 drag works in Chromium/Electron
    const song_drag_style = await page2
      .getByTestId('library-song-amazing-grace')
      .evaluate((el) => getComputedStyle(el).getPropertyValue('-webkit-user-drag'));
    expect(song_drag_style).toBe('element');

    // Drag Amazing Grace directly into Service Plan via real HTML5 drag-and-drop
    await page2.getByTestId('library-song-amazing-grace').dragTo(service_panel);
    await expect(service_panel.getByTestId('service-item-count')).toHaveText('1 item');

    // Add How Great Thou Art via SongsTab ContextMenu (verifies menu flow alongside drag)
    await page2.getByTestId('library-song-how-great-thou-art').click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Add to Service', exact: true }).click();
    await expect(service_panel.getByTestId('service-item-count')).toHaveText('2 items');

    // Add Media card to Service
    await page2.getByTestId('bottom-bin').getByRole('tab', { name: 'Media', exact: true }).click();
    await media_panel.getByTestId(`media-card-${png_id}`).click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Add to Service', exact: true }).click();
    await expect(service_panel.getByTestId('service-item-count')).toHaveText('3 items');

    // Add Bible verse from BibleTab ContextMenu
    await page2.getByTestId('bottom-bin').getByRole('tab', { name: 'Bible', exact: true }).click();
    const bible_panel = page2.getByTestId('bottom-panel-bible');
    await expect(bible_panel.getByTestId('bible-verses-list')).toContainText('v. 1');
    await bible_panel.getByTestId('bible-verses-list').getByRole('button', { name: 'v. 1', exact: true }).click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Add to Service', exact: true }).click();
    await expect(service_panel.getByTestId('service-item-count')).toHaveText('4 items');

    // Edit Note on item 0 + Move Up on item 1 + Add Operator Note
    const service_rows = service_panel.getByTestId('service-items-list').locator('[data-testid^="service-item-"]');
    const first_row_box = await service_rows.first().boundingBox();
    expect(first_row_box?.height).toBeGreaterThanOrEqual(22);

    await service_rows.first().click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Edit Note…', exact: true }).click();
    await page2.getByLabel('Operator Note').fill('Acoustic start');
    await page2.getByRole('button', { name: 'Save Note', exact: true }).click();
    await expect(service_panel.getByTestId('service-items-list')).toContainText('Acoustic start');

    await service_rows.nth(1).click({ button: 'right' });
    await page2.getByRole('menuitem', { name: 'Move Up', exact: true }).click();
    await expect(service_rows.first()).toContainText('How Great Thou Art');

    // Also reorder rows via real HTML5 dragTo and drag back cleanly
    await service_rows.nth(1).dragTo(service_rows.first(), {
      targetPosition: { x: 20, y: 4 }
    });
    await expect(service_rows.first()).toContainText('Amazing Grace');
    await service_rows.nth(1).dragTo(service_rows.first(), {
      targetPosition: { x: 20, y: 4 }
    });
    await expect(service_rows.first()).toContainText('How Great Thou Art');

    // Set End-of-Deck = Advance to next item in Inspector Metadata tab, double-click item 0, step Next -> advances to Amazing Grace!
    await page2.getByTestId('panel-inspector').getByRole('tab', { name: 'Metadata', exact: true }).click();
    await page2.getByTestId('panel-inspector').getByRole('combobox', { name: 'End of Deck' }).click();
    await page2.getByRole('option', { name: 'Advance to next item', exact: true }).click();

    await service_rows.first().dblclick();
    await expect(page2.getByTestId('preview-stage')).toContainText('How great thou art');

    await page2.getByTestId('panel-preview').getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page2.getByTestId('preview-stage')).toContainText('Amazing grace how sweet the sound');

    // Ensure playlist file persisted cleanly on disk before closing
    await expect.poll(() => {
      const files = fs.readdirSync(path.join(user_data_dir, 'playlists'));
      const json_file = files.find((f) => f.startsWith('sunday-morning') && f.endsWith('.json'));
      if (!json_file) return '';
      return fs.readFileSync(path.join(user_data_dir, 'playlists', json_file), 'utf8');
    }).toContain('Acoustic start');

    // Close & relaunch -> reopenLastOnStartup automatically opens Sunday Morning!
    await active_app.close();
    active_app = null;

    const session3 = await launchIsolatedApp(user_data_dir);
    active_app = session3.app;
    const page3 = session3.page;

    const relaunched_service = page3.getByTestId('panel-service');
    await expect(relaunched_service).toContainText('Sunday Morning');
    await expect(relaunched_service.getByTestId('service-item-count')).toHaveText('4 items');
    await expect(relaunched_service.getByTestId('service-items-list')).toContainText('Acoustic start');
    await expect(
      relaunched_service.getByTestId('service-items-list').locator('[data-testid^="service-item-"]').first()
    ).toContainText('How Great Thou Art');
  });
});
