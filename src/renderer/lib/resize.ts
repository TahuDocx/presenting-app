/**
 * renderer/lib/resize -- Pure workspace splitter math and layout clamping helpers.
 * Layer: renderer/lib  Rank: 0  (imports shared/types only; pure leaf helper)
 * Invariant: Center panel and top workspace area always keep their minimum usable dimensions.
 */
import type { WorkspaceLayoutState } from '../../shared/types';

export const WORKSPACE_LIMITS = {
  leftMinPx: 180,
  leftMaxPx: 420,
  rightMinPx: 260,
  rightMaxPx: 520,
  minCenterPx: 320,
  bottomMinPx: 120,
  bottomMaxPx: 420,
  mediaPreviewMinPx: 184,
  mediaPreviewMaxPx: 480,
  mediaMinMainPx: 320,
  minTopAreaPx: 220,
  verticalMinPct: 20,
  verticalMaxPct: 80,
  libraryMinHeightPx: 160,
  serviceMinHeightPx: 140,
  previewMinHeightPx: 268,
  inspectorMinHeightPx: 140
} as const;

/**
 * Clamp `value` to `[min, max]`, safely returning `min` when `value` is NaN or `min > max`.
 */
export function clampNumber(value: number, min: number, max: number): number {
  if (Number.isNaN(value) || min > max) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

/**
 * Compute clamped left or right column width while protecting the center panel's minimum width and optional dynamic floor.
 */
export function computeHorizontalColumnWidth(
  start_width_px: number,
  delta_x_px: number,
  side: 'left' | 'right',
  container_width_px: number,
  other_column_px: number,
  min_override_px?: number
): number {
  if (side === 'left') {
    const min_px = Math.max(WORKSPACE_LIMITS.leftMinPx, min_override_px ?? 0);
    const raw = start_width_px + delta_x_px;
    const upper = Math.min(
      WORKSPACE_LIMITS.leftMaxPx,
      Math.max(min_px, container_width_px - other_column_px - WORKSPACE_LIMITS.minCenterPx)
    );
    return Math.round(clampNumber(raw, min_px, upper));
  }

  // Dragging the right splitter leftward (negative delta) expands the right column.
  const min_px = Math.max(WORKSPACE_LIMITS.rightMinPx, min_override_px ?? 0);
  const raw = start_width_px - delta_x_px;
  const upper = Math.min(
    WORKSPACE_LIMITS.rightMaxPx,
    Math.max(min_px, container_width_px - other_column_px - WORKSPACE_LIMITS.minCenterPx)
  );
  return Math.round(clampNumber(raw, min_px, upper));
}

/**
 * Compute clamped bottom bin height while preserving the minimum upper workspace height.
 */
export function computeBottomBinHeight(
  start_height_px: number,
  delta_y_px: number,
  container_height_px: number
): number {
  // Dragging upward (negative delta) grows the bottom bin.
  const raw = start_height_px - delta_y_px;
  const upper = Math.min(
    WORKSPACE_LIMITS.bottomMaxPx,
    Math.max(WORKSPACE_LIMITS.bottomMinPx, container_height_px - WORKSPACE_LIMITS.minTopAreaPx)
  );
  return Math.round(clampNumber(raw, WORKSPACE_LIMITS.bottomMinPx, upper));
}

/**
 * Compute clamped vertical split percentage rounded to 1 decimal place, optionally respecting top/bottom min px heights.
 */
export function computeVerticalSplitPct(
  start_pct: number,
  delta_y_px: number,
  column_height_px: number,
  min_top_px = 0,
  min_bottom_px = 0
): number {
  if (column_height_px <= 0) {
    const clamped = clampNumber(
      start_pct,
      WORKSPACE_LIMITS.verticalMinPct,
      WORKSPACE_LIMITS.verticalMaxPct
    );
    return Math.round(clamped * 10) / 10;
  }

  const min_pct = Math.max(WORKSPACE_LIMITS.verticalMinPct, (min_top_px / column_height_px) * 100);
  const max_pct = Math.min(
    WORKSPACE_LIMITS.verticalMaxPct,
    ((column_height_px - min_bottom_px) / column_height_px) * 100
  );
  const next_pct = start_pct + (delta_y_px / column_height_px) * 100;
  const clamped =
    min_pct > max_pct
      ? Math.min(WORKSPACE_LIMITS.verticalMaxPct, min_pct)
      : clampNumber(next_pct, min_pct, max_pct);
  return Math.round(clamped * 10) / 10;
}

/**
 * Compute clamped Media Bin preview pane width when dragging its left vertical splitter.
 */
export function computeMediaPreviewWidth(
  start_width_px: number,
  delta_x_px: number,
  container_width_px: number
): number {
  // Dragging leftward (negative delta) grows the right-hand Media Preview pane.
  const raw = start_width_px - delta_x_px;
  const upper = Math.min(
    WORKSPACE_LIMITS.mediaPreviewMaxPx,
    Math.max(WORKSPACE_LIMITS.mediaPreviewMinPx, container_width_px - WORKSPACE_LIMITS.mediaMinMainPx)
  );
  return Math.round(clampNumber(raw, WORKSPACE_LIMITS.mediaPreviewMinPx, upper));
}

/**
 * Clamp all numeric dimensions of a `WorkspaceLayoutState` within `WORKSPACE_LIMITS`.
 */
export function clampWorkspaceLayout(layout: WorkspaceLayoutState): WorkspaceLayoutState {
  const clampPct = (pct: number): number =>
    Math.round(
      clampNumber(pct, WORKSPACE_LIMITS.verticalMinPct, WORKSPACE_LIMITS.verticalMaxPct) * 10
    ) / 10;

  return {
    leftColumnWidthPx: Math.round(
      clampNumber(layout.leftColumnWidthPx, WORKSPACE_LIMITS.leftMinPx, WORKSPACE_LIMITS.leftMaxPx)
    ),
    rightColumnWidthPx: Math.round(
      clampNumber(
        layout.rightColumnWidthPx,
        WORKSPACE_LIMITS.rightMinPx,
        WORKSPACE_LIMITS.rightMaxPx
      )
    ),
    libraryTopPct: clampPct(layout.libraryTopPct),
    previewTopPct: clampPct(layout.previewTopPct),
    bottomBinHeightPx: Math.round(
      clampNumber(
        layout.bottomBinHeightPx,
        WORKSPACE_LIMITS.bottomMinPx,
        WORKSPACE_LIMITS.bottomMaxPx
      )
    ),
    mediaPreviewWidthPx: Math.round(
      clampNumber(
        layout.mediaPreviewWidthPx ?? 220,
        WORKSPACE_LIMITS.mediaPreviewMinPx,
        WORKSPACE_LIMITS.mediaPreviewMaxPx
      )
    ),
    bottomBinCollapsed: Boolean(layout.bottomBinCollapsed),
    activeBottomTab: layout.activeBottomTab
  };
}
