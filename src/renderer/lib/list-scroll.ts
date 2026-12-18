/**
 * renderer/lib/list-scroll -- Pure helpers for pick lists: centre-the-selection scroll offset and joined-run positions.
 * Layer: renderer/lib  Rank: 2  (no React, no stores)
 * Invariant: the offset is clamped to 0..(content - view); a run position is null for an unselected row.
 */

/** Position of a selected row inside a run of adjacent selected rows. */
export type SelectionRunPosition = 'single' | 'start' | 'mid' | 'end';

/**
 * Scroll offset that centres an item in its scroll view.
 *
 * @param item_top Item top edge inside the scroll content (px).
 * @param item_height Item height (px).
 * @param view_height Visible height of the scroll view (px).
 * @param content_height Total scroll content height (px).
 * @returns Scroll offset (px), never below 0 or above `content_height - view_height`.
 */
export function centerScrollTop(
  item_top: number,
  item_height: number,
  view_height: number,
  content_height: number
): number {
  const max_top = Math.max(0, content_height - view_height);
  const wanted = item_top - (view_height - item_height) / 2;
  return Math.min(max_top, Math.max(0, wanted));
}

/**
 * Classify each row of a selection mask as the start, middle, end or a lone row of its run.
 *
 * @param selected One flag per row, true when the row is selected.
 * @returns Run position per row, null where the row is not selected.
 */
export function selectionRunPositions(selected: readonly boolean[]): (SelectionRunPosition | null)[] {
  return selected.map((is_on, idx) => {
    if (!is_on) {
      return null;
    }
    const prev = idx > 0 && selected[idx - 1];
    const next = idx < selected.length - 1 && selected[idx + 1];
    if (prev && next) {
      return 'mid';
    }
    if (prev) {
      return 'end';
    }
    if (next) {
      return 'start';
    }
    return 'single';
  });
}
