/**
 * tests/main/infra/displays -- Unit tests for Audience Output display selection and windowed 16:9 bounds.
 * Layer: tests/main  Rank: test  (verifies main/infra/displays; pure, no electron)
 * Invariant: Never fullscreen the Output on the primary (Control) display; windowed bounds stay 16:9 and on screen.
 */
import { describe, expect, it } from 'vitest';
import { computeWindowedOutputBounds, pickOutputDisplay } from '../../../src/main/infra/displays';
import type { DisplayInfo } from '../../../src/shared/types';

function display(id: string, is_primary: boolean, x: number): DisplayInfo {
  const bounds = { x, y: 0, width: 1920, height: 1080 };
  return {
    id,
    label: `Display ${id}`,
    bounds,
    workArea: { ...bounds, height: 1040 },
    isPrimary: is_primary
  };
}

const PRIMARY = display('1', true, 0);
const PROJECTOR = display('2', false, 1920);
const STREAM = display('3', false, 3840);

describe('main/infra/displays pickOutputDisplay', () => {
  it('uses_the_first_non_primary_display_automatically', () => {
    expect(pickOutputDisplay([PRIMARY, PROJECTOR, STREAM], null)).toBe(PROJECTOR);
  });

  it('honours_a_chosen_display_and_falls_back_when_it_is_missing', () => {
    expect(pickOutputDisplay([PRIMARY, PROJECTOR, STREAM], '3')).toBe(STREAM);
    expect(pickOutputDisplay([PRIMARY, PROJECTOR], '3')).toBe(PROJECTOR);
  });

  it('returns_null_for_single_display_or_when_the_primary_is_chosen', () => {
    expect(pickOutputDisplay([PRIMARY], null)).toBeNull();
    expect(pickOutputDisplay([PRIMARY, PROJECTOR], '1')).toBeNull();
  });

  it('picks_next_free_non_primary_display_when_excluded_ids_are_provided', () => {
    expect(pickOutputDisplay([PRIMARY, PROJECTOR, STREAM], null, new Set(['2']))).toBe(STREAM);
    expect(pickOutputDisplay([PRIMARY, PROJECTOR], null, new Set(['2']))).toBeNull();
    // Confidence excludes both active Output and Stage displays.
    expect(pickOutputDisplay([PRIMARY, PROJECTOR, STREAM], null, new Set(['2', '3']))).toBeNull();
    // Explicit user choice overrides exclusion.
    expect(pickOutputDisplay([PRIMARY, PROJECTOR, STREAM], '2', new Set(['2']))).toBe(PROJECTOR);
  });
});

describe('main/infra/displays computeWindowedOutputBounds', () => {
  it('centers_a_960x540_window_inside_a_large_work_area', () => {
    expect(computeWindowedOutputBounds({ x: 0, y: 0, width: 1920, height: 1040 })).toEqual({
      x: 480,
      y: 250,
      width: 960,
      height: 540
    });
    expect(computeWindowedOutputBounds({ x: 0, y: 0, width: 1920, height: 1040 }, 36)).toEqual({
      x: 516,
      y: 286,
      width: 960,
      height: 540
    });
  });

  it('shrinks_to_fit_small_work_areas_keeping_16_by_9', () => {
    const bounds = computeWindowedOutputBounds({ x: 100, y: 20, width: 1000, height: 600 });
    expect(bounds.width).toBe(600);
    expect(bounds.height).toBe(338);
    expect(bounds.x).toBe(300);
    expect(bounds.y).toBe(151);
  });
});
