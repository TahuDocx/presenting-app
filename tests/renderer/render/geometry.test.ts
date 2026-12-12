/**
 * tests/renderer/render/geometry -- Unit tests for fractional 8-handle resize, move clamping, snapping guides, alignment, and z-order.
 * Layer: tests/renderer  Rank: test  (pure geometry math for EditMode / StageMode)
 * Invariant: All rects stay within [0, 1] with minimum dimensions and deterministic snap guides.
 */
import { describe, expect, it } from 'vitest';
import type { LayoutElement } from '../../../src/shared/types';
import {
  MIN_ELEMENT_HEIGHT,
  MIN_ELEMENT_WIDTH,
  alignRect,
  computeSafeAreaRect,
  moveRect,
  reorderElementZ,
  resizeRect,
  snapRect
} from '../../../src/renderer/render/geometry';

describe('renderer/render/geometry', () => {
  it('moves_and_clamps_rectangles_inside_the_normalized_stage', () => {
    const start = { x: 0.2, y: 0.3, w: 0.5, h: 0.4 };
    expect(moveRect(start, 0.1, -0.1)).toEqual({ x: 0.3, y: 0.2, w: 0.5, h: 0.4 });
    // Clamped at top-left and bottom-right boundaries without shrinking w/h
    expect(moveRect(start, -0.9, -0.9)).toEqual({ x: 0, y: 0, w: 0.5, h: 0.4 });
    expect(moveRect(start, 0.9, 0.9)).toEqual({ x: 0.5, y: 0.6, w: 0.5, h: 0.4 });
  });

  it('resizes_from_all_8_handles_preserving_opposite_edges_and_minimum_size', () => {
    const start = { x: 0.2, y: 0.2, w: 0.4, h: 0.4 };

    expect(resizeRect(start, 'e', 0.1, 0)).toEqual({ x: 0.2, y: 0.2, w: 0.5, h: 0.4 });
    expect(resizeRect(start, 'w', -0.1, 0)).toEqual({ x: 0.1, y: 0.2, w: 0.5, h: 0.4 });
    expect(resizeRect(start, 's', 0, 0.15)).toEqual({ x: 0.2, y: 0.2, w: 0.4, h: 0.55 });
    expect(resizeRect(start, 'n', 0, -0.05)).toEqual({ x: 0.2, y: 0.15, w: 0.4, h: 0.45 });
    expect(resizeRect(start, 'nw', 0.1, 0.1)).toEqual({ x: 0.3, y: 0.3, w: 0.3, h: 0.3 });
    expect(resizeRect(start, 'se', -0.1, -0.1)).toEqual({ x: 0.2, y: 0.2, w: 0.3, h: 0.3 });
    expect(resizeRect(start, 'ne', 0.1, -0.1)).toEqual({ x: 0.2, y: 0.1, w: 0.5, h: 0.5 });
    expect(resizeRect(start, 'sw', -0.1, 0.1)).toEqual({ x: 0.1, y: 0.2, w: 0.5, h: 0.5 });

    // Overshrinking west handle stops at right edge - MIN_ELEMENT_WIDTH
    const shrunk_w = resizeRect(start, 'w', 0.9, 0);
    expect(shrunk_w.w).toBeCloseTo(MIN_ELEMENT_WIDTH, 4);
    expect(shrunk_w.x + shrunk_w.w).toBeCloseTo(0.6, 4);

    // Overshrinking north handle stops at bottom edge - MIN_ELEMENT_HEIGHT
    const shrunk_n = resizeRect(start, 'n', 0, 0.9);
    expect(shrunk_n.h).toBeCloseTo(MIN_ELEMENT_HEIGHT, 4);
    expect(shrunk_n.y + shrunk_n.h).toBeCloseTo(0.6, 4);
  });

  it('snaps_to_stage_center_safe_area_and_sibling_edges_returning_active_guides', () => {
    // Near center X (center = 0.256 + 0.25 = 0.506 -> snaps to 0.5 -> x = 0.25)
    const center_snap = snapRect({ x: 0.256, y: 0.2, w: 0.5, h: 0.2 }, [], {
      safeAreaPct: 5,
      threshold: 0.015
    });
    expect(center_snap.rect.x).toBe(0.25);
    expect(center_snap.guides).toContainEqual({
      orientation: 'vertical',
      position: 0.5,
      kind: 'center'
    });

    // Near 5% safe-area left/top inset
    const safe_snap = snapRect({ x: 0.056, y: 0.044, w: 0.3, h: 0.2 }, [], {
      safeAreaPct: 5,
      threshold: 0.015
    });
    expect(safe_snap.rect.x).toBe(0.05);
    expect(safe_snap.rect.y).toBe(0.05);
    expect(safe_snap.guides).toEqual(
      expect.arrayContaining([
        { orientation: 'vertical', position: 0.05, kind: 'safe-area' },
        { orientation: 'horizontal', position: 0.05, kind: 'safe-area' }
      ])
    );

    // Snaps to sibling edge
    const sibling = { x: 0.12, y: 0.7, w: 0.4, h: 0.15 };
    const sib_snap = snapRect({ x: 0.128, y: 0.2, w: 0.3, h: 0.15 }, [sibling], {
      threshold: 0.015
    });
    expect(sib_snap.rect.x).toBe(0.12);
    expect(sib_snap.guides).toContainEqual({
      orientation: 'vertical',
      position: 0.12,
      kind: 'element'
    });

    // Disabled snapping returns original clamped rect with no guides
    const disabled = snapRect({ x: 0.256, y: 0.2, w: 0.5, h: 0.2 }, [], { enabled: false });
    expect(disabled.rect.x).toBe(0.256);
    expect(disabled.guides).toEqual([]);

    // Magnetic default threshold snaps to stage edges (0, 1) and quarter lines (0.25, 0.75)
    const quarter_snap = snapRect({ x: 0.015, y: 0.056, w: 0.4, h: 0.4 }, []);
    // Left x=0.015 snaps to stage edge 0; vertical center 0.056 + 0.2 = 0.256 snaps to 0.25 -> y = 0.05
    expect(quarter_snap.rect.x).toBe(0);
    expect(quarter_snap.rect.y).toBe(0.05);
    expect(quarter_snap.guides).toEqual(
      expect.arrayContaining([
        { orientation: 'vertical', position: 0, kind: 'edge' },
        { orientation: 'horizontal', position: 0.25, kind: 'quarter' }
      ])
    );
  });

  it('computes_safe_area_aligns_rectangles_and_reorders_z_indices', () => {
    expect(computeSafeAreaRect(5)).toEqual({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
    expect(computeSafeAreaRect(25)).toEqual({ x: 0.15, y: 0.15, w: 0.7, h: 0.7 });

    const rect = { x: 0.2, y: 0.2, w: 0.4, h: 0.2 };
    expect(alignRect(rect, 'left', 5).x).toBe(0.05);
    expect(alignRect(rect, 'centerH', 5).x).toBe(0.3);
    expect(alignRect(rect, 'right', 5).x).toBe(0.55);
    expect(alignRect(rect, 'top', 5).y).toBe(0.05);
    expect(alignRect(rect, 'centerV', 5).y).toBe(0.4);
    expect(alignRect(rect, 'bottom', 5).y).toBe(0.75);

    const els: LayoutElement[] = [
      { id: 'a', type: 'shape', x: 0, y: 0, w: 1, h: 1, z: 1, style: {} },
      { id: 'b', type: 'content', x: 0.1, y: 0.1, w: 0.8, h: 0.8, z: 2, style: {} },
      { id: 'c', type: 'text', x: 0.1, y: 0.1, w: 0.5, h: 0.1, z: 3, style: {} }
    ];
    const moved_up = reorderElementZ(els, 'a', 'up');
    expect(moved_up.sort((x, y) => x.z - y.z).map((e) => e.id)).toEqual(['b', 'a', 'c']);
    const moved_back = reorderElementZ(els, 'c', 'back');
    expect(moved_back.sort((x, y) => x.z - y.z).map((e) => e.id)).toEqual(['c', 'a', 'b']);
  });
});
