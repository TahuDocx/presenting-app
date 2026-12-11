/**
 * tests/e2e/m1-studio-shell -- Playwright Electron E2E tests for M1 Studio Shell, persistence, and error toast.
 * Layer: tests/e2e  Rank: test  (drives built Electron app in out/main/index.js)
 * Invariant: Runs against an isolated PRESENTING_APP_USER_DATA directory per test.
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

test.describe('M1 Studio Shell, Persistence & Error Toast', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m1-'));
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

  test('renders_workspace_6_menubar_items_and_dark_textinput_context_menu', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const { page } = launched;

    await expect(page.getByTestId('studio-workspace')).toBeVisible();

    for (const menu_label of ['File', 'Edit', 'View', 'Presentation', 'Window', 'Help']) {
      await expect(page.getByRole('menuitem', { name: menu_label })).toBeVisible();
    }

    const search_input = page.getByTestId('library-search-input');
    await expect(search_input).toBeVisible();
    await search_input.click({ button: 'right' });

    for (const item_label of [
      'Undo',
      'Redo',
      'Cut',
      'Copy',
      'Paste',
      'Paste as Plain Text',
      'Select All'
    ]) {
      await expect(page.getByRole('menuitem', { name: item_label, exact: true })).toBeVisible();
    }
  });

  test('persists_bottom_bin_tab_collapse_and_theme_across_app_restart', async () => {
    const first_launch = await launchIsolatedApp(tmp_dir);
    active_app = first_launch.app;

    await first_launch.page.getByRole('tab', { name: 'Bible' }).click();
    await expect(first_launch.page.getByTestId('bottom-panel-bible')).toBeVisible();

    await first_launch.page.getByTestId('bottom-bin-toggle').click();
    await expect(first_launch.page.getByTestId('bottom-bin')).toHaveAttribute(
      'data-collapsed',
      'true'
    );

    await first_launch.page.getByTestId('theme-toggle').click();
    await expect
      .poll(() =>
        first_launch.page.evaluate(() => document.documentElement.dataset.theme)
      )
      .toBe('light');

    const machine_settings_path = path.join(tmp_dir, 'settings.machine.json');
    const library_settings_path = path.join(tmp_dir, 'settings.library.json');

    await expect
      .poll(() => {
        if (!fs.existsSync(machine_settings_path)) return null;
        return JSON.parse(fs.readFileSync(machine_settings_path, 'utf8')).workspaceLayout;
      })
      .toMatchObject({
        activeBottomTab: 'bible',
        bottomBinCollapsed: true
      });

    await expect
      .poll(() => {
        if (!fs.existsSync(library_settings_path)) return null;
        return JSON.parse(fs.readFileSync(library_settings_path, 'utf8')).theme;
      })
      .toBe('light');

    await active_app.close();
    active_app = null;

    const second_launch = await launchIsolatedApp(tmp_dir);
    active_app = second_launch.app;

    await expect(second_launch.page.getByTestId('bottom-bin')).toHaveAttribute(
      'data-collapsed',
      'true'
    );
    await expect(second_launch.page.getByRole('tab', { name: 'Bible' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    const reloaded_theme = await second_launch.page.evaluate(
      () => document.documentElement.dataset.theme
    );
    expect(reloaded_theme).toBe('light');
  });

  test('help_force_ipc_error_test_shows_alert_toast_and_writes_disk_log', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const { page } = launched;

    await page.getByRole('menuitem', { name: 'Help' }).click();
    await page.getByRole('menuitem', { name: 'Force IPC Error Test' }).click();

    const alert_toast = page.getByRole('alert');
    await expect(alert_toast).toBeVisible();
    await expect(alert_toast).toContainText('Intentional IPC error test');

    await expect
      .poll(() => {
        const log_files = findLogFiles(tmp_dir);
        if (log_files.length === 0) return '';
        return fs.readFileSync(log_files[0], 'utf8');
      })
      .toContain('Intentional IPC error test');
  });

  test('clamps_preview_splitter_above_transport_and_triggers_F2_F4_Ctrl_J_shortcuts', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const { page } = launched;

    // Press F2-F4 to toggle Output, Stage, Confidence buttons
    await page.keyboard.press('F2');
    await page.keyboard.press('F3');
    await page.keyboard.press('F4');
    await expect(page.getByRole('button', { name: 'Output', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(page.getByRole('button', { name: 'Stage', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(page.getByRole('button', { name: 'Confidence', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Toggle Bottom Bin with Ctrl+J
    await page.keyboard.press('Control+j');
    await expect(page.getByTestId('bottom-bin')).toHaveAttribute('data-collapsed', 'true');
    await page.keyboard.press('Control+j');
    await expect(page.getByTestId('bottom-bin')).toHaveAttribute('data-collapsed', 'false');

    // Drag Right sidebar splitter LEFT (-120px) then RIGHT (+120px) -> column tracks mouse cleanly both ways without ratcheting
    const initial_preview_box = await page.getByTestId('panel-preview').boundingBox();
    expect(initial_preview_box).not.toBeNull();
    const right_col_splitter = page.getByRole('separator', { name: 'Resize Right sidebar' });
    const initial_splitter_box = await right_col_splitter.boundingBox();
    expect(initial_splitter_box).not.toBeNull();

    if (initial_preview_box && initial_splitter_box) {
      const mid_y = initial_splitter_box.y + initial_splitter_box.height / 2;
      await page.mouse.move(initial_splitter_box.x + initial_splitter_box.width / 2, mid_y);
      await page.mouse.down();
      await page.mouse.move(initial_splitter_box.x - 120, mid_y, { steps: 6 });
      await page.mouse.up();

      const widened_mid_box = await page.getByTestId('panel-preview').boundingBox();
      expect(widened_mid_box).not.toBeNull();
      expect(widened_mid_box!.width).toBeGreaterThanOrEqual(initial_preview_box.width + 100);

      const widened_splitter_box = await right_col_splitter.boundingBox();
      expect(widened_splitter_box).not.toBeNull();
      await page.mouse.move(widened_splitter_box!.x + widened_splitter_box!.width / 2, mid_y);
      await page.mouse.down();
      await page.mouse.move(widened_splitter_box!.x + 120, mid_y, { steps: 6 });
      await page.mouse.up();

      const restored_preview_box = await page.getByTestId('panel-preview').boundingBox();
      expect(restored_preview_box).not.toBeNull();
      expect(Math.abs(restored_preview_box!.width - initial_preview_box.width)).toBeLessThanOrEqual(6);
    }

    // Drag Right sidebar splitter far RIGHT (+220px) to shrink right column -> clamps at intrinsic transport floor
    const right_splitter_box = await right_col_splitter.boundingBox();
    expect(right_splitter_box).not.toBeNull();
    if (right_splitter_box) {
      await page.mouse.move(
        right_splitter_box.x + right_splitter_box.width / 2,
        right_splitter_box.y + right_splitter_box.height / 2
      );
      await page.mouse.down();
      await page.mouse.move(right_splitter_box.x + 220, right_splitter_box.y + right_splitter_box.height / 2, {
        steps: 6
      });
      await page.mouse.up();
    }

    const narrowed_preview_box = await page.getByTestId('panel-preview').boundingBox();
    expect(narrowed_preview_box).not.toBeNull();
    if (initial_preview_box && narrowed_preview_box) {
      expect(narrowed_preview_box.width).toBeLessThan(initial_preview_box.width);
    }

    const narrowed_stage_box = await page.getByTestId('preview-stage').boundingBox();
    const narrowed_states_box = await page.getByTestId('preview-states').boundingBox();
    const narrowed_prev_box = await page.getByRole('button', { name: 'Prev' }).boundingBox();
    const narrowed_next_group_box = await page.getByRole('button', { name: 'Next Group' }).boundingBox();
    const narrowed_clear_all_box = await page.getByRole('button', { name: 'Clear All' }).boundingBox();
    const lock_box = await page.getByRole('button', { name: 'Output Lock (M2)' }).boundingBox();
    expect(narrowed_stage_box).not.toBeNull();
    expect(narrowed_states_box).not.toBeNull();
    expect(narrowed_prev_box).not.toBeNull();
    expect(narrowed_next_group_box).not.toBeNull();
    expect(narrowed_clear_all_box).not.toBeNull();
    expect(lock_box).not.toBeNull();
    if (
      narrowed_stage_box &&
      narrowed_states_box &&
      narrowed_prev_box &&
      narrowed_next_group_box &&
      narrowed_clear_all_box &&
      lock_box
    ) {
      expect(Math.abs(narrowed_prev_box.x - narrowed_stage_box.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(narrowed_states_box.height - narrowed_stage_box.height)).toBeLessThanOrEqual(4);
      expect(narrowed_next_group_box.x + narrowed_next_group_box.width).toBeLessThanOrEqual(
        lock_box.x
      );
      expect(
        Math.abs(
          lock_box.x + lock_box.width - (narrowed_states_box.x + narrowed_states_box.width)
        )
      ).toBeLessThanOrEqual(2);
      expect(Math.abs(lock_box.y - narrowed_next_group_box.y)).toBeLessThanOrEqual(2);
      expect(narrowed_clear_all_box.y).toBeGreaterThan(lock_box.y + lock_box.height);
    }

    // Confirm Preview panel hugs its items tightly right above Inspector (no vertical dead space)
    const narrowed_layer_row_box = await page.getByTestId('preview-layer-clear-row').boundingBox();
    const narrowed_inspector_box = await page.getByTestId('panel-inspector').boundingBox();
    expect(narrowed_layer_row_box).not.toBeNull();
    expect(narrowed_inspector_box).not.toBeNull();
    if (
      narrowed_preview_box &&
      narrowed_stage_box &&
      narrowed_layer_row_box &&
      narrowed_inspector_box
    ) {
      expect(narrowed_stage_box.y - narrowed_preview_box.y).toBeLessThanOrEqual(56);
      expect(
        narrowed_inspector_box.y - (narrowed_layer_row_box.y + narrowed_layer_row_box.height)
      ).toBeLessThanOrEqual(20);
    }

    // Drag Right sidebar splitter LEFT (-140px) to widen column -> Preview grows and still hugs tightly above Inspector
    if (right_splitter_box) {
      const widened_start = await right_col_splitter.boundingBox();
      expect(widened_start).not.toBeNull();
      if (widened_start) {
        await page.mouse.move(
          widened_start.x + widened_start.width / 2,
          widened_start.y + widened_start.height / 2
        );
        await page.mouse.down();
        await page.mouse.move(widened_start.x - 140, widened_start.y + widened_start.height / 2, {
          steps: 6
        });
        await page.mouse.up();
      }
    }

    const preview_panel_box = await page.getByTestId('panel-preview').boundingBox();
    const stage_box = await page.getByTestId('preview-stage').boundingBox();
    const states_box = await page.getByTestId('preview-states').boundingBox();
    const clear_all_box = await page.getByRole('button', { name: 'Clear All' }).boundingBox();
    const wide_prev_box = await page.getByRole('button', { name: 'Prev' }).boundingBox();
    const wide_next_group_box = await page.getByRole('button', { name: 'Next Group' }).boundingBox();
    const wide_lock_box = await page.getByRole('button', { name: 'Output Lock (M2)' }).boundingBox();
    const wide_layer_row_box = await page.getByTestId('preview-layer-clear-row').boundingBox();
    const inspector_box = await page.getByTestId('panel-inspector').boundingBox();
    expect(preview_panel_box).not.toBeNull();
    expect(stage_box).not.toBeNull();
    expect(states_box).not.toBeNull();
    expect(clear_all_box).not.toBeNull();
    expect(wide_prev_box).not.toBeNull();
    expect(wide_next_group_box).not.toBeNull();
    expect(wide_lock_box).not.toBeNull();
    expect(wide_layer_row_box).not.toBeNull();
    expect(inspector_box).not.toBeNull();
    if (
      preview_panel_box &&
      narrowed_stage_box &&
      stage_box &&
      states_box &&
      clear_all_box &&
      wide_prev_box &&
      wide_next_group_box &&
      wide_lock_box &&
      wide_layer_row_box &&
      inspector_box
    ) {
      expect(stage_box.width).toBeGreaterThan(narrowed_stage_box.width);
      expect(stage_box.y - preview_panel_box.y).toBeLessThanOrEqual(56);
      expect(wide_prev_box.y - (stage_box.y + stage_box.height)).toBeLessThanOrEqual(20);
      expect(Math.abs(wide_prev_box.x - stage_box.x)).toBeLessThanOrEqual(2);
      expect(wide_next_group_box.x + wide_next_group_box.width).toBeLessThanOrEqual(
        wide_lock_box.x
      );
      expect(
        Math.abs(wide_lock_box.x + wide_lock_box.width - (states_box.x + states_box.width))
      ).toBeLessThanOrEqual(2);
      expect(clear_all_box.y).toBeGreaterThan(wide_lock_box.y + wide_lock_box.height);
      expect(
        inspector_box.y - (wide_layer_row_box.y + wide_layer_row_box.height)
      ).toBeLessThanOrEqual(20);
    }
  });
});
