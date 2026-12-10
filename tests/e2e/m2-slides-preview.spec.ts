/**
 * tests/e2e/m2-slides-preview -- Playwright Electron E2E tests for M2 Slides Grid/List, Preview ContextMenu, Transport, Lock, Layer Clear, and Inspector.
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

test.describe('M2 Slides Grid/List, Live Preview & Transport', () => {
  let tmp_dir = '';
  let active_app: ElectronApplication | null = null;

  test.beforeEach(() => {
    tmp_dir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenting-app-m2-'));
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

  test('presents_slide_on_click_drives_transport_and_enforces_Output_Lock', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const { page } = launched;

    const preview_stage = page.getByTestId('preview-stage');
    const slide_card_1 = page.getByTestId('slide-card-1');
    await expect(slide_card_1).toBeVisible();

    await slide_card_1.click();
    await expect(slide_card_1).toHaveAttribute('data-live', 'true');
    await expect(slide_card_1.getByText('LIVE')).toBeVisible();
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'I once was lost, but now am found'
    );

    // Next advances to slide 2 (Chorus)
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByTestId('slide-card-2')).toHaveAttribute('data-live', 'true');
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'My chains are gone'
    );

    // Next Group jumps to slide 3 (Verse 2)
    await page.getByRole('button', { name: 'Next Group', exact: true }).click();
    await expect(page.getByTestId('slide-card-3')).toHaveAttribute('data-live', 'true');

    // Lock blocks advancing
    const lock_btn = page.getByRole('button', { name: 'Output Lock (M2)' });
    await lock_btn.click();
    await expect(lock_btn).toHaveAttribute('aria-pressed', 'true');
    await expect(lock_btn).toHaveAttribute('data-locked', 'true');

    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByTestId('slide-card-3')).toHaveAttribute('data-live', 'true');

    // Unlock + Prev steps back to slide 2
    await lock_btn.click();
    await expect(lock_btn).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Prev', exact: true }).click();
    await expect(page.getByTestId('slide-card-2')).toHaveAttribute('data-live', 'true');

    // ArrowRight / ArrowLeft keyboard stepping
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('slide-card-3')).toHaveAttribute('data-live', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('slide-card-2')).toHaveAttribute('data-live', 'true');

    // Space advances next even when focus is on a clicked slide card
    await page.getByTestId('slide-card-2').click();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('slide-card-3')).toHaveAttribute('data-live', 'true');

    // Mouse-clicking Prev blurs focus so Space immediately afterwards advances Next (not Prev)
    await page.getByRole('button', { name: 'Prev', exact: true }).click();
    await expect(page.getByTestId('slide-card-2')).toHaveAttribute('data-live', 'true');
    await page.keyboard.press('Space');
    await expect(page.getByTestId('slide-card-3')).toHaveAttribute('data-live', 'true');

    // Optical pill math check: concentric left swatch & pi-compensated label right margin
    const pill_metrics = await page.locator('.studio-arrangement-pill').first().evaluate((pill) => {
      const trigger = pill.querySelector('.ui-chip-trigger');
      const swatch = pill.querySelector('.studio-section-swatch');
      const label = pill.querySelector('.studio-arrangement-pill-label');
      if (!trigger || !swatch || !label) {
        return null;
      }
      const pill_rect = pill.getBoundingClientRect();
      const pill_style = window.getComputedStyle(pill);
      const swatch_rect = swatch.getBoundingClientRect();
      const trigger_style = window.getComputedStyle(trigger);
      const label_style = window.getComputedStyle(label);
      const border_left = parseFloat(pill_style.borderLeftWidth);
      const border_top = parseFloat(pill_style.borderTopWidth);
      const border_bottom = parseFloat(pill_style.borderBottomWidth);

      return {
        leftSpace: swatch_rect.left - (pill_rect.left + border_left),
        topSpace: swatch_rect.top - (pill_rect.top + border_top),
        bottomSpace: pill_rect.bottom - border_bottom - swatch_rect.bottom,
        labelMarginEnd: parseFloat(label_style.marginInlineEnd),
        gap: parseFloat(trigger_style.columnGap || trigger_style.gap)
      };
    });

    expect(pill_metrics).not.toBeNull();
    expect(Math.abs(pill_metrics!.leftSpace - pill_metrics!.topSpace)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(pill_metrics!.topSpace - pill_metrics!.bottomSpace)).toBeLessThanOrEqual(1.5);
    expect(pill_metrics!.labelMarginEnd).toBeGreaterThan(2);
    expect(pill_metrics!.labelMarginEnd).toBeLessThan(3.5);
    expect(pill_metrics!.gap).toBeGreaterThan(4);
  });

  test('toggles_Grid_List_recolors_via_Slide_ContextMenu_and_controls_Preview_ContextMenu_and_Layer_Clear', async () => {
    const launched = await launchIsolatedApp(tmp_dir);
    active_app = launched.app;
    const { page } = launched;

    // Grid <-> List toggle with FigCraft section groups
    await page.getByRole('tab', { name: 'List' }).click();
    await expect(page.getByTestId('slide-group-0')).toBeVisible();
    await expect(page.getByTestId('slide-row-0')).toBeVisible();
    await expect(page.getByTestId('slide-card-0')).toHaveCount(0);

    await page.getByRole('tab', { name: 'Grid' }).click();
    await expect(page.getByTestId('slide-card-0')).toBeVisible();

    // Slide Card right-click -> Section Type submenu -> Bridge recolor
    await page.getByTestId('slide-card-0').click({ button: 'right' });
    const section_type_item = page.getByRole('menuitem', { name: 'Section Type' });
    await expect(section_type_item).toBeVisible();
    await section_type_item.hover();
    const bridge_item = page.getByRole('menuitem', { name: 'Bridge' });
    await expect(bridge_item).toBeVisible();
    await bridge_item.click();
    await expect(page.getByTestId('slide-card-0')).toHaveAttribute('data-section-type', 'bridge');

    // Present Slide 0, then Preview canvas right-click -> Black
    await page.getByTestId('slide-card-0').click();
    const preview_stage = page.getByTestId('preview-stage');
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'Amazing grace how sweet the sound'
    );

    await preview_stage.click({ button: 'right' });
    const black_radio = page.getByRole('menuitemradio', { name: 'Black' });
    await expect(black_radio).toBeVisible();
    await black_radio.click();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'black'
    );

    // Black holds across single slide click and Next until turned off
    await page.getByTestId('slide-card-1').click();
    await expect(page.getByTestId('slide-card-1')).toHaveAttribute('data-live', 'true');
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'black'
    );

    // Return to program via Black toggle button
    await page.getByTestId('preview-states').getByRole('button', { name: 'Black' }).click();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'program'
    );
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'I once was lost, but now am found'
    );

    // Clear holds on single-click, and double-clicking a slide lyric restores program
    await page
      .getByTestId('preview-states')
      .getByRole('button', { name: 'Clear', exact: true })
      .click();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'clear'
    );
    await page.getByTestId('slide-card-2').click();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'clear'
    );
    await page.getByTestId('slide-card-2').dblclick();
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'program'
    );
    await expect(preview_stage.getByTestId('output-content-lines')).toContainText(
      'My chains are gone'
    );

    // Black and Logo are mutually exclusive, while Clear toggles independently underneath
    const preview_states = page.getByTestId('preview-states');
    const clear_btn = preview_states.getByRole('button', { name: 'Clear', exact: true });
    const black_btn = preview_states.getByRole('button', { name: 'Black', exact: true });
    const logo_btn = preview_states.getByRole('button', { name: 'Logo', exact: true });

    await black_btn.click();
    await expect(black_btn).toHaveAttribute('aria-pressed', 'true');
    await logo_btn.click();
    await expect(black_btn).toHaveAttribute('aria-pressed', 'false');
    await expect(logo_btn).toHaveAttribute('aria-pressed', 'true');
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'logo'
    );

    await clear_btn.click();
    await expect(clear_btn).toHaveAttribute('aria-pressed', 'true');
    await expect(logo_btn).toHaveAttribute('aria-pressed', 'true');
    await logo_btn.click();
    await expect(logo_btn).toHaveAttribute('aria-pressed', 'false');
    await expect(clear_btn).toHaveAttribute('aria-pressed', 'true');
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'clear'
    );
    await page.getByTestId('slide-card-2').dblclick();
    await expect(clear_btn).toHaveAttribute('aria-pressed', 'false');
    await expect(preview_stage.getByTestId('output-view')).toHaveAttribute(
      'data-show-state',
      'program'
    );

    await page
      .getByTestId('preview-layer-clear-row')
      .getByRole('button', { name: 'Content' })
      .click();
    await expect(preview_stage.getByTestId('output-content-lines')).toHaveCount(0);
  });
});
