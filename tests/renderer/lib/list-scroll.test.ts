/**
 * tests/renderer/lib/list-scroll -- Centre-the-selection scroll offset and joined-run positions for pick lists.
 * Layer: tests  Rank: 5
 * Invariant: the offset centres the item and is clamped to 0..(content - view); runs mark adjacent selected rows.
 */
import { describe, expect, it } from 'vitest';
import { centerScrollTop, selectionRunPositions } from '../../../src/renderer/lib/list-scroll';

describe('centerScrollTop', () => {
  it('centres an item in the middle of a long list', () => {
    // item 100..126 in a 132 px view: top = 100 - (132 - 26) / 2 = 47
    expect(centerScrollTop(100, 26, 132, 1000)).toBe(47);
  });

  it('clamps to the top for an item near the start', () => {
    expect(centerScrollTop(10, 26, 132, 1000)).toBe(0);
  });

  it('clamps to the bottom for an item near the end', () => {
    expect(centerScrollTop(980, 26, 132, 1000)).toBe(868);
  });

  it('returns 0 when the content fits the view', () => {
    expect(centerScrollTop(20, 26, 132, 100)).toBe(0);
  });
});

describe('selectionRunPositions', () => {
  it('marks single, start, mid and end of runs and null for unselected', () => {
    expect(selectionRunPositions([false, true, true, true, false, true])).toEqual([
      null,
      'start',
      'mid',
      'end',
      null,
      'single'
    ]);
  });

  it('handles an empty list', () => {
    expect(selectionRunPositions([])).toEqual([]);
  });

  it('marks a two-row run as start and end', () => {
    expect(selectionRunPositions([true, true])).toEqual(['start', 'end']);
  });
});
