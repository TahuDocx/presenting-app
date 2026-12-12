/**
 * renderer/render/autofit -- Deterministic binary-search text auto-shrink-to-fit solver.
 * Layer: renderer/render  Rank: 1  (pure helper; NEVER imports stores)
 * Invariant: Returns the largest integer font size in [minFontSizePx, maxFontSizePx] whose wrapped lines fit the element box.
 */

export type TextWidthMeasurer = (text: string, font_size_px: number) => number;

export interface AutoFitInput {
  lines: readonly string[];
  boxWidthPx: number;
  boxHeightPx: number;
  maxFontSizePx: number;
  minFontSizePx: number;
  lineHeight: number;
  paddingPx?: number;
  gapPx?: number;
  extraHeightPx?: number;
  measureTextWidth: TextWidthMeasurer;
}

const MIN_ALLOWED_FONT_PX = 8;

/**
 * Estimate how many visual lines `line` wraps onto inside `avail_width_px` at `font_size_px`.
 */
export function estimateWrappedLineCount(
  line: string,
  font_size_px: number,
  avail_width_px: number,
  measure_text_width: TextWidthMeasurer
): number {
  const trimmed = line.trim();
  if (!trimmed) {
    return 1;
  }
  const safe_width = Math.max(1, avail_width_px);
  const words = trimmed.split(/\s+/);
  let line_count = 0;
  let current = '';

  for (const word of words) {
    const word_width = measure_text_width(word, font_size_px);
    if (!current) {
      if (word_width > safe_width) {
        line_count += Math.ceil(word_width / safe_width);
      } else {
        current = word;
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (measure_text_width(candidate, font_size_px) <= safe_width) {
      current = candidate;
    } else {
      line_count += 1;
      if (word_width > safe_width) {
        line_count += Math.ceil(word_width / safe_width);
        current = '';
      } else {
        current = word;
      }
    }
  }

  if (current) {
    line_count += 1;
  }

  return Math.max(1, line_count);
}

/**
 * Check whether all `lines` fit inside `boxHeightPx` at `font_size_px`.
 */
export function doesTextFitAtSize(input: AutoFitInput, font_size_px: number): boolean {
  const padding = Math.max(0, input.paddingPx ?? 0);
  const gap = Math.max(0, input.gapPx ?? 0);
  const extra_h = Math.max(0, input.extraHeightPx ?? 0);
  const avail_w = Math.max(1, input.boxWidthPx - padding * 2);
  const avail_h = Math.max(1, input.boxHeightPx - padding * 2 - extra_h);
  const line_height = Number.isFinite(input.lineHeight) && input.lineHeight > 0 ? input.lineHeight : 1.25;

  let total_wrapped = 0;
  for (const line of input.lines) {
    total_wrapped += estimateWrappedLineCount(line, font_size_px, avail_w, input.measureTextWidth);
  }

  const total_height =
    total_wrapped * font_size_px * line_height + Math.max(0, input.lines.length - 1) * gap;
  return total_height <= avail_h;
}

/**
 * Binary-search the largest integer font size in `[minFontSizePx, maxFontSizePx]` that fits the box.
 */
export function computeAutoFitFontSize(input: AutoFitInput): number {
  const min_size = Math.max(MIN_ALLOWED_FONT_PX, Math.floor(input.minFontSizePx));
  const max_size = Math.max(min_size, Math.floor(input.maxFontSizePx));

  if (input.lines.length === 0 || input.boxWidthPx <= 0 || input.boxHeightPx <= 0) {
    return max_size;
  }
  if (doesTextFitAtSize(input, max_size)) {
    return max_size;
  }
  if (!doesTextFitAtSize(input, min_size)) {
    return min_size;
  }

  let lo = min_size;
  let hi = max_size;
  let best = min_size;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (doesTextFitAtSize(input, mid)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return best;
}

let cached_canvas_ctx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cached_canvas_ctx !== undefined) {
    return cached_canvas_ctx;
  }
  if (
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    cached_canvas_ctx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    cached_canvas_ctx = canvas.getContext('2d');
  } catch {
    cached_canvas_ctx = null;
  }
  return cached_canvas_ctx;
}

/**
 * Create a text width measurer backed by Canvas 2D `measureText` in Chromium/Electron,
 * with a deterministic character-width heuristic fallback in headless test environments (jsdom).
 */
export function createTextWidthMeasurer(
  font_family: string,
  font_weight: number | string,
  uppercase = false
): TextWidthMeasurer {
  const ctx = getMeasureContext();
  return (text: string, font_size_px: number): number => {
    const sample = uppercase ? text.toUpperCase() : text;
    if (ctx) {
      ctx.font = `${font_weight} ${font_size_px}px ${font_family}`;
      const width = ctx.measureText(sample).width;
      if (Number.isFinite(width) && width > 0) {
        return width;
      }
    }
    // Deterministic fallback for jsdom (where Canvas 2D is unimplemented).
    const weight_factor = Number(font_weight) >= 700 || font_weight === 'bold' ? 0.6 : 0.56;
    return sample.length * font_size_px * weight_factor;
  };
}
