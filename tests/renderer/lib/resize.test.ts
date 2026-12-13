/**
 * tests/renderer/lib/resize -- Unit tests for workspace splitter math, clamping, and platform detection.
 * Layer: tests/renderer  Rank: test  (verifies resize.ts and platform.ts pure helpers)
 * Invariant: Center column and top area minimum sizes are always preserved across drag extremes.
 */
import { describe, expect, it } from 'vitest';
import { isMacPlatform } from '../../../src/renderer/lib/platform';
import {
  WORKSPACE_LIMITS,
  clampNumber,
  clampWorkspaceLayout,
  computeBottomBinHeight,
  computeHorizontalColumnWidth,
  computeMediaPreviewWidth,
  computeVerticalSplitPct
} from '../../../src/renderer/lib/resize';
import { DEFAULT_WORKSPACE_LAYOUT } from '../../../src/shared/types';

describe('isMacPlatform', () => {
  it('detects_mac_and_darwin_case_insensitively', () => {
    expect(isMacPlatform('MacIntel')).toBe(true);
    expect(isMacPlatform('Macintosh; Intel Mac OS X')).toBe(true);
    expect(isMacPlatform('darwin')).toBe(true);
    expect(isMacPlatform('Win32')).toBe(false);
    expect(isMacPlatform('Linux x86_64')).toBe(false);
    expect(isMacPlatform('')).toBe(false);
  });
});

describe('clampNumber', () => {
  it('clamps_within_bounds_and_handles_NaN_or_inverted_bounds', () => {
    expect(clampNumber(50, 10, 100)).toBe(50);
    expect(clampNumber(-5, 10, 100)).toBe(10);
    expect(clampNumber(250, 10, 100)).toBe(100);
    expect(clampNumber(Number.NaN, 10, 100)).toBe(10);
    expect(clampNumber(50, 80, 40)).toBe(80);
  });
});

describe('computeHorizontalColumnWidth', () => {
  it('grows_left_column_on_positive_delta_and_clamps_to_min_max', () => {
    expect(computeHorizontalColumnWidth(260, 40, 'left', 1200, 340)).toBe(300);
    expect(computeHorizontalColumnWidth(260, -200, 'left', 1200, 340)).toBe(
      WORKSPACE_LIMITS.leftMinPx
    );
    expect(computeHorizontalColumnWidth(260, 400, 'left', 1400, 340)).toBe(
      WORKSPACE_LIMITS.leftMaxPx
    );
  });

  it('protects_center_panel_minimum_width_for_left_column', () => {
    // Container 900 - right 340 - centerMin 320 = 240 max allowed for left
    expect(computeHorizontalColumnWidth(200, 200, 'left', 900, 340)).toBe(240);
    // Tight container still respects leftMinPx floor
    expect(computeHorizontalColumnWidth(200, 200, 'left', 700, 340)).toBe(
      WORKSPACE_LIMITS.leftMinPx
    );
  });

  it('grows_right_column_when_dragging_left_and_protects_center_panel', () => {
    expect(computeHorizontalColumnWidth(340, -60, 'right', 1400, 260)).toBe(400);
    expect(computeHorizontalColumnWidth(340, 200, 'right', 1400, 260)).toBe(
      WORKSPACE_LIMITS.rightMinPx
    );
    expect(computeHorizontalColumnWidth(340, -300, 'right', 1400, 260)).toBe(
      WORKSPACE_LIMITS.rightMaxPx
    );
    // Container 900 - left 260 - centerMin 320 = 320 max allowed for right
    expect(computeHorizontalColumnWidth(280, -150, 'right', 900, 260)).toBe(320);
  });

  it('respects_dynamic_min_override_when_shrinking_column', () => {
    // Trying to shrink right column below min_override_px=330 stops cleanly at 330 instead of rightMinPx (260)
    expect(computeHorizontalColumnWidth(380, 200, 'right', 1400, 260, 330)).toBe(330);
    // Container tight floor still respects min_override_px
    expect(computeHorizontalColumnWidth(330, -200, 'right', 900, 300, 330)).toBe(330);
  });
});

describe('computeBottomBinHeight', () => {
  it('grows_when_dragging_up_and_protects_top_area', () => {
    expect(computeBottomBinHeight(220, -40, 900)).toBe(260);
    expect(computeBottomBinHeight(220, 200, 900)).toBe(WORKSPACE_LIMITS.bottomMinPx);
    expect(computeBottomBinHeight(220, -400, 900)).toBe(WORKSPACE_LIMITS.bottomMaxPx);
    // Container 480 - minTopArea 220 = 260 max allowed
    expect(computeBottomBinHeight(180, -200, 480)).toBe(260);
    // Tiny container respects bottomMinPx floor
    expect(computeBottomBinHeight(150, -200, 280)).toBe(WORKSPACE_LIMITS.bottomMinPx);
  });
});

describe('computeVerticalSplitPct', () => {
  it('computes_rounded_percentage_and_handles_collapsed_zero_height', () => {
    expect(computeVerticalSplitPct(50, 50, 500)).toBe(60);
    expect(computeVerticalSplitPct(50, 33, 300)).toBe(61);
    expect(computeVerticalSplitPct(50, 10, 300)).toBe(53.3);
    expect(computeVerticalSplitPct(50, -200, 400)).toBe(WORKSPACE_LIMITS.verticalMinPct);
    expect(computeVerticalSplitPct(50, 200, 400)).toBe(WORKSPACE_LIMITS.verticalMaxPct);
    // Collapsed / zero column height clamps start_pct safely without NaN
    expect(computeVerticalSplitPct(50, 100, 0)).toBe(50);
    expect(computeVerticalSplitPct(95, 100, -10)).toBe(WORKSPACE_LIMITS.verticalMaxPct);
  });

  it('respects_min_top_px_and_min_bottom_px_when_computing_vertical_split', () => {
    // 500px column with min_top=248px (49.6%) and min_bottom=140px (top <= 360px -> 72%)
    expect(computeVerticalSplitPct(60, -200, 500, 248, 140)).toBe(49.6);
    expect(computeVerticalSplitPct(60, 200, 500, 248, 140)).toBe(72);
    // Tight column where min_top exceeds column_height - min_bottom still preserves min_top
    expect(computeVerticalSplitPct(60, -200, 320, 248, 140)).toBe(77.5);
  });
});

describe('computeMediaPreviewWidth', () => {
  it('grows_on_leftward_drag_clamps_bounds_and_protects_main_media_area', () => {
    expect(computeMediaPreviewWidth(220, -80, 1200)).toBe(300);
    expect(computeMediaPreviewWidth(220, 200, 1200)).toBe(WORKSPACE_LIMITS.mediaPreviewMinPx);
    expect(computeMediaPreviewWidth(220, -400, 1200)).toBe(WORKSPACE_LIMITS.mediaPreviewMaxPx);
    // Container 560 - mediaMinMainPx 320 = 240 max allowed for preview
    expect(computeMediaPreviewWidth(220, -200, 560)).toBe(240);
    // Tight container still respects mediaPreviewMinPx floor
    expect(computeMediaPreviewWidth(220, -200, 420)).toBe(WORKSPACE_LIMITS.mediaPreviewMinPx);
  });
});

describe('clampWorkspaceLayout', () => {
  it('clamps_all_numeric_dimensions_and_preserves_flags_and_active_tab', () => {
    const clamped = clampWorkspaceLayout({
      ...DEFAULT_WORKSPACE_LAYOUT,
      leftColumnWidthPx: 50,
      rightColumnWidthPx: 999,
      libraryTopPct: 5,
      previewTopPct: 95,
      bottomBinHeightPx: 999,
      mediaPreviewWidthPx: 999,
      bottomBinCollapsed: true,
      activeBottomTab: 'bible'
    });

    expect(clamped).toEqual({
      leftColumnWidthPx: WORKSPACE_LIMITS.leftMinPx,
      rightColumnWidthPx: WORKSPACE_LIMITS.rightMaxPx,
      libraryTopPct: WORKSPACE_LIMITS.verticalMinPct,
      previewTopPct: WORKSPACE_LIMITS.verticalMaxPct,
      bottomBinHeightPx: WORKSPACE_LIMITS.bottomMaxPx,
      mediaPreviewWidthPx: WORKSPACE_LIMITS.mediaPreviewMaxPx,
      bottomBinCollapsed: true,
      activeBottomTab: 'bible'
    });
  });
});
