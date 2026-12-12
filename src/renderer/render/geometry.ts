/**
 * renderer/render/geometry -- Fractional (0..1) stage layout math: 8-handle resize, move, snapping guides, alignment, and z-order.
 * Layer: renderer/render  Rank: 1  (imports shared/types only; NEVER imports stores or DOM)
 * Invariant: Output rectangles stay clamped inside [0, 1] with w >= MIN_ELEMENT_WIDTH and h >= MIN_ELEMENT_HEIGHT.
 */
import type { LayoutElement } from '../../shared/types';

export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export type SnapGuideKind = 'center' | 'quarter' | 'edge' | 'safe-area' | 'element';

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  kind: SnapGuideKind;
}

export interface SnapResult {
  rect: NormalizedRect;
  guides: SnapGuide[];
}

export interface SnapOptions {
  safeAreaPct?: number;
  threshold?: number;
  enabled?: boolean;
  mode?: 'move' | 'resize';
  handle?: ResizeHandle;
}

export type AlignAction = 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom';

export type ZOrderDirection = 'up' | 'down' | 'front' | 'back';

export const MIN_ELEMENT_WIDTH = 0.04;
export const MIN_ELEMENT_HEIGHT = 0.04;
export const DEFAULT_SNAP_THRESHOLD = 0.022;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Clamp a fractional rectangle into [0, 1] while preserving minimum dimensions and 4-decimal precision.
 */
export function clampRect(rect: NormalizedRect): NormalizedRect {
  const w = round4(clamp(rect.w, MIN_ELEMENT_WIDTH, 1));
  const h = round4(clamp(rect.h, MIN_ELEMENT_HEIGHT, 1));
  const x = round4(clamp(rect.x, 0, Math.max(0, 1 - w)));
  const y = round4(clamp(rect.y, 0, Math.max(0, 1 - h)));
  return { x, y, w, h };
}

/**
 * Compute the normalized title-safe rectangle inset by `safe_area_pct` (clamped to `0..15`).
 */
export function computeSafeAreaRect(safe_area_pct: number): NormalizedRect {
  const safe_pct = clamp(Number.isFinite(safe_area_pct) ? safe_area_pct : 0, 0, 15);
  const inset = round4(safe_pct / 100);
  return {
    x: inset,
    y: inset,
    w: round4(1 - inset * 2),
    h: round4(1 - inset * 2)
  };
}

/**
 * Translate a rectangle by normalized `(dx, dy)` deltas and clamp within the 0..1 stage.
 */
export function moveRect(start: NormalizedRect, dx: number, dy: number): NormalizedRect {
  return clampRect({
    x: start.x + dx,
    y: start.y + dy,
    w: start.w,
    h: start.h
  });
}

/**
 * Resize a rectangle from one of the 8 handles (`nw|n|ne|e|se|s|sw|w`), keeping opposite anchor edges fixed.
 */
export function resizeRect(
  start: NormalizedRect,
  handle: ResizeHandle,
  dx: number,
  dy: number
): NormalizedRect {
  let left = start.x;
  let right = start.x + start.w;
  let top = start.y;
  let bottom = start.y + start.h;

  if (handle.includes('w')) {
    left = clamp(start.x + dx, 0, right - MIN_ELEMENT_WIDTH);
  }
  if (handle.includes('e')) {
    right = clamp(start.x + start.w + dx, left + MIN_ELEMENT_WIDTH, 1);
  }
  if (handle.includes('n')) {
    top = clamp(start.y + dy, 0, bottom - MIN_ELEMENT_HEIGHT);
  }
  if (handle.includes('s')) {
    bottom = clamp(start.y + start.h + dy, top + MIN_ELEMENT_HEIGHT, 1);
  }

  return clampRect({
    x: left,
    y: top,
    w: right - left,
    h: bottom - top
  });
}

interface SnapCandidate {
  position: number;
  kind: SnapGuideKind;
}

function collectSnapCandidates(
  siblings: readonly NormalizedRect[],
  safe_area_pct: number
): { vertical: SnapCandidate[]; horizontal: SnapCandidate[] } {
  const vertical: SnapCandidate[] = [
    { position: 0.5, kind: 'center' },
    { position: 0, kind: 'edge' },
    { position: 1, kind: 'edge' },
    { position: 0.25, kind: 'quarter' },
    { position: 0.75, kind: 'quarter' }
  ];
  const horizontal: SnapCandidate[] = [
    { position: 0.5, kind: 'center' },
    { position: 0, kind: 'edge' },
    { position: 1, kind: 'edge' },
    { position: 0.25, kind: 'quarter' },
    { position: 0.75, kind: 'quarter' }
  ];

  const safe = computeSafeAreaRect(safe_area_pct);
  if (safe.x > 0) {
    vertical.push(
      { position: safe.x, kind: 'safe-area' },
      { position: round4(safe.x + safe.w), kind: 'safe-area' }
    );
    horizontal.push(
      { position: safe.y, kind: 'safe-area' },
      { position: round4(safe.y + safe.h), kind: 'safe-area' }
    );
  }

  for (const sib of siblings) {
    vertical.push(
      { position: round4(sib.x), kind: 'element' },
      { position: round4(sib.x + sib.w / 2), kind: 'element' },
      { position: round4(sib.x + sib.w), kind: 'element' }
    );
    horizontal.push(
      { position: round4(sib.y), kind: 'element' },
      { position: round4(sib.y + sib.h / 2), kind: 'element' },
      { position: round4(sib.y + sib.h), kind: 'element' }
    );
  }

  return { vertical, horizontal };
}

function findBestSnapDelta(
  points: readonly number[],
  candidates: readonly SnapCandidate[],
  threshold: number
): { delta: number; candidate: SnapCandidate } | null {
  let best: { delta: number; abs: number; candidate: SnapCandidate } | null = null;
  for (const pt of points) {
    for (const candidate of candidates) {
      const delta = candidate.position - pt;
      const abs = Math.abs(delta);
      if (abs <= threshold && (!best || abs < best.abs)) {
        best = { delta, abs, candidate };
      }
    }
  }
  return best ? { delta: best.delta, candidate: best.candidate } : null;
}

/**
 * Snap a dragged or resized rectangle to canvas center, safe-area inset, and sibling element lines.
 * Returns the snapped clamped rectangle plus active guide lines for canvas rendering.
 */
export function snapRect(
  rect: NormalizedRect,
  siblings: readonly NormalizedRect[],
  options: SnapOptions = {}
): SnapResult {
  const clamped = clampRect(rect);
  if (options.enabled === false) {
    return { rect: clamped, guides: [] };
  }

  const threshold = options.threshold ?? DEFAULT_SNAP_THRESHOLD;
  const safe_area_pct = options.safeAreaPct ?? 0;
  const { vertical, horizontal } = collectSnapCandidates(siblings, safe_area_pct);
  const guides: SnapGuide[] = [];

  if (options.mode === 'resize' && options.handle) {
    let left = clamped.x;
    let right = clamped.x + clamped.w;
    let top = clamped.y;
    let bottom = clamped.y + clamped.h;

    if (options.handle.includes('w')) {
      const hit = findBestSnapDelta([left], vertical, threshold);
      if (hit && right - (left + hit.delta) >= MIN_ELEMENT_WIDTH) {
        left += hit.delta;
        guides.push({ orientation: 'vertical', position: hit.candidate.position, kind: hit.candidate.kind });
      }
    } else if (options.handle.includes('e')) {
      const hit = findBestSnapDelta([right], vertical, threshold);
      if (hit && right + hit.delta - left >= MIN_ELEMENT_WIDTH) {
        right += hit.delta;
        guides.push({ orientation: 'vertical', position: hit.candidate.position, kind: hit.candidate.kind });
      }
    }

    if (options.handle.includes('n')) {
      const hit = findBestSnapDelta([top], horizontal, threshold);
      if (hit && bottom - (top + hit.delta) >= MIN_ELEMENT_HEIGHT) {
        top += hit.delta;
        guides.push({ orientation: 'horizontal', position: hit.candidate.position, kind: hit.candidate.kind });
      }
    } else if (options.handle.includes('s')) {
      const hit = findBestSnapDelta([bottom], horizontal, threshold);
      if (hit && bottom + hit.delta - top >= MIN_ELEMENT_HEIGHT) {
        bottom += hit.delta;
        guides.push({ orientation: 'horizontal', position: hit.candidate.position, kind: hit.candidate.kind });
      }
    }

    return {
      rect: clampRect({ x: left, y: top, w: right - left, h: bottom - top }),
      guides
    };
  }

  let next_x = clamped.x;
  let next_y = clamped.y;

  const v_hit = findBestSnapDelta(
    [clamped.x + clamped.w / 2, clamped.x, clamped.x + clamped.w],
    vertical,
    threshold
  );
  if (v_hit) {
    next_x += v_hit.delta;
    guides.push({ orientation: 'vertical', position: v_hit.candidate.position, kind: v_hit.candidate.kind });
  }

  const h_hit = findBestSnapDelta(
    [clamped.y + clamped.h / 2, clamped.y, clamped.y + clamped.h],
    horizontal,
    threshold
  );
  if (h_hit) {
    next_y += h_hit.delta;
    guides.push({ orientation: 'horizontal', position: h_hit.candidate.position, kind: h_hit.candidate.kind });
  }

  return {
    rect: clampRect({ x: next_x, y: next_y, w: clamped.w, h: clamped.h }),
    guides
  };
}

/**
 * Align a normalized rectangle within the title-safe stage bounds.
 */
export function alignRect(
  rect: NormalizedRect,
  action: AlignAction,
  safe_area_pct = 0
): NormalizedRect {
  const safe = computeSafeAreaRect(safe_area_pct);
  switch (action) {
    case 'left':
      return clampRect({ ...rect, x: safe.x });
    case 'centerH':
      return clampRect({ ...rect, x: safe.x + (safe.w - rect.w) / 2 });
    case 'right':
      return clampRect({ ...rect, x: safe.x + safe.w - rect.w });
    case 'top':
      return clampRect({ ...rect, y: safe.y });
    case 'centerV':
      return clampRect({ ...rect, y: safe.y + (safe.h - rect.h) / 2 });
    case 'bottom':
      return clampRect({ ...rect, y: safe.y + safe.h - rect.h });
  }
}

/**
 * Reorder an element's stacking `z` index relative to siblings (`up | down | front | back`).
 */
export function reorderElementZ(
  elements: readonly LayoutElement[],
  element_id: string,
  direction: ZOrderDirection
): LayoutElement[] {
  const ordered = [...elements].sort((a, b) => a.z - b.z);
  const idx = ordered.findIndex((el) => el.id === element_id);
  if (idx < 0) {
    return ordered.map((el) => ({ ...el }));
  }

  const [item] = ordered.splice(idx, 1);
  if (direction === 'up') {
    ordered.splice(Math.min(ordered.length, idx + 1), 0, item);
  } else if (direction === 'down') {
    ordered.splice(Math.max(0, idx - 1), 0, item);
  } else if (direction === 'front') {
    ordered.push(item);
  } else {
    ordered.unshift(item);
  }

  return ordered.map((el, order_idx) => ({ ...el, z: order_idx + 1 }));
}
