/**
 * main/infra/displays -- Pure Audience Output display selection and windowed 16:9 bounds.
 * Layer: main/infra  Rank: 0  (imports shared/types only; NO electron so it is unit-testable)
 * Invariant: The Output never goes fullscreen on the primary (Control) display.
 */
import type { DisplayInfo, ScreenRect } from '../../shared/types';

const WINDOWED_MAX_WIDTH = 960;
const WINDOWED_WORK_AREA_SHARE = 0.6;

/**
 * Pick the display for a fullscreen Audience Output: the chosen `output_monitor` when it is connected and not
 * primary, otherwise the first non-primary display. Returns null when only the primary display is usable
 * (single-monitor setup or the primary was chosen) so the caller opens a movable window instead.
 */
export function pickOutputDisplay(
  displays: readonly DisplayInfo[],
  output_monitor: string | null
): DisplayInfo | null {
  const chosen =
    output_monitor === null ? undefined : displays.find((item) => item.id === output_monitor);
  if (chosen) {
    return chosen.isPrimary ? null : chosen;
  }
  return displays.find((item) => !item.isPrimary) ?? null;
}

/**
 * Centered 16:9 bounds for the windowed (single-monitor) Output: at most 960 px wide and 60% of the work area.
 */
export function computeWindowedOutputBounds(work_area: ScreenRect): ScreenRect {
  const width = Math.min(
    WINDOWED_MAX_WIDTH,
    Math.round(work_area.width * WINDOWED_WORK_AREA_SHARE)
  );
  const height = Math.round((width * 9) / 16);
  return {
    x: work_area.x + Math.round((work_area.width - width) / 2),
    y: work_area.y + Math.round((work_area.height - height) / 2),
    width,
    height
  };
}
