/**
 * tests/renderer/render/autofit -- Unit tests for deterministic binary-search text auto-shrink-to-fit.
 * Layer: tests/renderer  Rank: test  (pure auto-shrink solver for OutputView and EditMode)
 * Invariant: Returns the largest integer font size in [minFontSizePx, maxFontSizePx] whose wrapped lines fit boxHeightPx.
 */
import { describe, expect, it } from 'vitest';
import { computeAutoFitFontSize, estimateWrappedLineCount } from '../../../src/renderer/render/autofit';

/** Deterministic monospace measurer: each character is `0.6 * font_size_px` wide. */
const monoMeasure = (text: string, font_size_px: number): number => text.length * font_size_px * 0.6;

describe('renderer/render/autofit', () => {
  it('wraps_lines_by_word_boundaries_and_handles_long_unbroken_words', () => {
    // At 100px, each char = 60px; box = 300px -> max 5 chars per line.
    expect(estimateWrappedLineCount('hello world', 100, 300, monoMeasure)).toBe(2);
    expect(estimateWrappedLineCount('a b c d', 100, 300, monoMeasure)).toBe(2);
    // Single 12-char word = 720px in 300px box -> ceil(720 / 300) = 3 lines.
    expect(estimateWrappedLineCount('abcdefghijkl', 100, 300, monoMeasure)).toBe(3);
    // Blank line still occupies 1 line.
    expect(estimateWrappedLineCount('', 100, 300, monoMeasure)).toBe(1);
  });

  it('keeps_maxFontSizePx_when_text_already_fits_and_shrinks_via_binary_search_when_overflowing', () => {
    // Short text fits easily at 64px in a 1000x400 box.
    const fits_full = computeAutoFitFontSize({
      lines: ['Amazing Grace'],
      boxWidthPx: 1000,
      boxHeightPx: 400,
      maxFontSizePx: 64,
      minFontSizePx: 16,
      lineHeight: 1.25,
      measureTextWidth: monoMeasure
    });
    expect(fits_full).toBe(64);

    // 6 lines of 30 chars in a 600x260 box:
    // At 64px: line width = 30 * 64 * 0.6 = 1152px (wraps to 2+ lines -> >12 lines -> 960px >> 260px).
    // Verify the returned size fits and size + 1 does NOT fit!
    const long_lines = Array.from({ length: 6 }, () => 'For God so loved the whole world');
    const fitted = computeAutoFitFontSize({
      lines: long_lines,
      boxWidthPx: 600,
      boxHeightPx: 260,
      maxFontSizePx: 64,
      minFontSizePx: 16,
      lineHeight: 1.25,
      measureTextWidth: monoMeasure
    });
    expect(fitted).toBeGreaterThanOrEqual(16);
    expect(fitted).toBeLessThan(64);

    const totalHeightAt = (size: number): number =>
      long_lines.reduce((sum, line) => sum + estimateWrappedLineCount(line, size, 600, monoMeasure), 0) *
      size *
      1.25;
    expect(totalHeightAt(fitted)).toBeLessThanOrEqual(260);
    expect(totalHeightAt(fitted + 1)).toBeGreaterThan(260);
  });

  it('clamps_to_minFontSizePx_when_even_minimum_size_overflows', () => {
    const huge = Array.from({ length: 20 }, () => 'Very long scripture passage that overflows');
    const clamped = computeAutoFitFontSize({
      lines: huge,
      boxWidthPx: 240,
      boxHeightPx: 100,
      maxFontSizePx: 64,
      minFontSizePx: 18,
      lineHeight: 1.25,
      measureTextWidth: monoMeasure
    });
    expect(clamped).toBe(18);
  });
});
