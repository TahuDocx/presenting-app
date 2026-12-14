/**
 * tests/renderer/remote/remote-model -- Unit tests for M19 phone remote pure helpers (slot label, countdown math).
 * Layer: tests/renderer  Rank: test  (pure functions from src/remote/remote-model)
 * Invariant: The phone computes countdown time locally from OutputState.timers anchors.
 */
import { describe, expect, it } from 'vitest';
import type { RemoteServiceSnapshot, TimerState } from '../../../src/shared/types';
import {
  computeCountdownRemainingMs,
  formatCountdownText,
  formatInsertSlotLabel,
  listRemoteCountdowns,
  reorderRemoteList
} from '../../../src/remote/remote-model';

function makeSnapshot(insert_index: number, count: number): RemoteServiceSnapshot {
  return {
    playlistName: 'Sunday',
    items: Array.from({ length: count }, (_, idx) => ({
      id: `i${idx}`,
      kind: 'note' as const,
      title: `Item ${idx + 1}`
    })),
    activeItemId: null,
    insertIndex: insert_index
  };
}

const BASE_TIMER: TimerState = {
  id: 'timer-countdown',
  kind: 'countdown',
  status: 'idle',
  durationMs: 300_000,
  showOnOutput: false,
  showOnStage: true
};

describe('remote/remote-model', () => {
  it('labels_the_insert_slot_after_the_live_item_or_at_the_end', () => {
    expect(formatInsertSlotLabel(makeSnapshot(2, 4))).toBe('AFTER 02');
    expect(formatInsertSlotLabel(makeSnapshot(4, 4))).toBe('AT END');
    expect(formatInsertSlotLabel(makeSnapshot(0, 0))).toBe('AT END');
    expect(formatInsertSlotLabel(null)).toBe('AT END');
  });

  it('lists_only_duration_countdowns', () => {
    const timers: TimerState[] = [
      BASE_TIMER,
      { ...BASE_TIMER, id: 'timer-clock', kind: 'clock' },
      { ...BASE_TIMER, id: 'timer-elapsed', kind: 'elapsed' }
    ];
    expect(listRemoteCountdowns(timers).map((timer) => timer.id)).toEqual(['timer-countdown']);
  });

  it('computes_remaining_time_for_idle_running_and_paused_countdowns', () => {
    expect(computeCountdownRemainingMs(BASE_TIMER, 1_000)).toBe(300_000);
    expect(
      computeCountdownRemainingMs(
        { ...BASE_TIMER, status: 'running', startedAtEpochMs: 10_000 },
        70_000
      )
    ).toBe(240_000);
    expect(
      computeCountdownRemainingMs(
        { ...BASE_TIMER, status: 'running', startedAtEpochMs: 10_000, pausedRemainingMs: 60_000 },
        40_000
      )
    ).toBe(30_000);
    expect(
      computeCountdownRemainingMs({ ...BASE_TIMER, status: 'paused', pausedRemainingMs: 12_345 }, 0)
    ).toBe(12_345);
    // Zero-hold without overrun; negative with overrun.
    expect(
      computeCountdownRemainingMs({ ...BASE_TIMER, status: 'running', startedAtEpochMs: 0 }, 400_000)
    ).toBe(0);
    expect(
      computeCountdownRemainingMs(
        { ...BASE_TIMER, status: 'running', startedAtEpochMs: 0, allowOverrun: true },
        400_000
      )
    ).toBe(-100_000);
  });

  it('formats_countdown_text', () => {
    expect(formatCountdownText(300_000)).toBe('05:00');
    expect(formatCountdownText(59_400)).toBe('00:59');
    expect(formatCountdownText(-61_000)).toBe('-01:01');
    expect(formatCountdownText(3_725_000)).toBe('1:02:05');
  });

  it('reorders_arrangement_items_immutably_and_ignores_out_of_bounds_moves', () => {
    const source = ['Verse 1', 'Chorus', 'Bridge'];
    expect(reorderRemoteList(source, 0, 2)).toEqual(['Chorus', 'Bridge', 'Verse 1']);
    expect(reorderRemoteList(source, 2, 0)).toEqual(['Bridge', 'Verse 1', 'Chorus']);
    expect(reorderRemoteList(source, 1, 1)).toEqual(['Verse 1', 'Chorus', 'Bridge']);
    expect(reorderRemoteList(source, -1, 1)).toEqual(['Verse 1', 'Chorus', 'Bridge']);
    expect(reorderRemoteList(source, 0, 5)).toEqual(['Verse 1', 'Chorus', 'Bridge']);
    expect(source).toEqual(['Verse 1', 'Chorus', 'Bridge']);
  });
});
