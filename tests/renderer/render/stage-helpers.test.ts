/**
 * tests/renderer/render/stage-helpers -- Unit tests for OS-locale 12h/24h clock formatting, anchor timer math, and cross-item nextPreview builder.
 * Layer: tests/renderer  Rank: test  (verifies renderer/render/stage-helpers Rank 1)
 * Invariant: Pure deterministic helpers with zero DOM, IPC, or store side effects.
 */
import { describe, expect, it } from 'vitest';
import type { ServiceItem, TimerState } from '../../../src/shared/types';
import { buildFlatDeckSlides } from '../../../src/renderer/render/group-colors';
import {
  buildCrossItemNextPreview,
  computeTimerDisplayMs,
  detectLocaleUses12Hour,
  formatLocaleClock,
  formatStageTimer
} from '../../../src/renderer/render/stage-helpers';

const SAMPLE_DECK = {
  id: 'song-grace',
  kind: 'song' as const,
  title: 'Amazing Grace',
  sections: [
    {
      id: 'sec-v1',
      label: 'Verse 1',
      type: 'verse',
      slides: [
        { id: 's1', lines: ['Amazing grace how sweet the sound'], notes: 'Slow intro' },
        { id: 's2', lines: ['I once was lost, but now am found'] }
      ]
    },
    {
      id: 'sec-ch',
      label: 'Chorus',
      type: 'chorus',
      slides: [{ id: 's3', lines: ['My chains are gone'] }]
    }
  ]
};

const NEXT_SERVICE_ITEM: ServiceItem = {
  id: 'svc-sermon',
  kind: 'presentation',
  title: 'Sermon Notes',
  subtitle: 'Romans 8:1-11'
};

describe('renderer/render/stage-helpers', () => {
  it('formats_clock_following_OS_locale_12h_vs_24h_preference', () => {
    const afternoon = new Date(2026, 11, 13, 15, 5, 9);

    expect(detectLocaleUses12Hour('en-US')).toBe(true);
    expect(detectLocaleUses12Hour('en-GB')).toBe(false);

    const us_clock = formatLocaleClock(afternoon, 'en-US');
    expect(us_clock).toMatch(/03:05:09\s*PM/i);

    const gb_clock = formatLocaleClock(afternoon, 'en-GB');
    expect(gb_clock).toBe('15:05:09');

    // Explicit 12h / 24h override beats locale default (including midnight 00:xx in h23).
    const midnight = new Date(2026, 11, 13, 0, 5, 9);
    expect(formatLocaleClock(afternoon, 'en-US', '24h')).toBe('15:05:09');
    expect(formatLocaleClock(midnight, 'en-US', '24h')).toBe('00:05:09');
    expect(formatLocaleClock(afternoon, 'en-GB', '12h')).toMatch(/03:05:09\s*pm/i);
  });

  it('builds_nextPreview_within_deck_and_honors_crossItemNext_at_deck_end', () => {
    const flat_slides = buildFlatDeckSlides(SAMPLE_DECK);
    expect(flat_slides[0].content.slideNumber).toBe(1);
    expect(flat_slides[0].content.totalSlides).toBe(3);
    expect(flat_slides[0].content.sectionType).toBe('verse');
    expect(flat_slides[0].content.notes).toBe('Slow intro');

    // Mid-deck: always previews next slide in the deck; exposes nextItemTitle when crossItemNext='nextItem'.
    const mid = buildCrossItemNextPreview({
      flatSlides: flat_slides,
      currentIndex: 1,
      crossItemNext: 'nextItem',
      nextServiceItem: NEXT_SERVICE_ITEM
    });
    expect(mid.nextPreview?.id).toBe('s3');
    expect(mid.nextPreview?.sectionLabel).toBe('Chorus');
    expect(mid.nextItemTitle).toBe('Sermon Notes');

    // End-of-deck with crossItemNext='nextItem': synthesizes a Next Item preview card.
    const end_next_item = buildCrossItemNextPreview({
      flatSlides: flat_slides,
      currentIndex: 2,
      crossItemNext: 'nextItem',
      nextServiceItem: NEXT_SERVICE_ITEM
    });
    expect(end_next_item.nextPreview).toMatchObject({
      id: 'next-item-svc-sermon',
      title: 'Sermon Notes',
      sectionLabel: 'Next Item',
      lines: ['Sermon Notes', 'Romans 8:1-11'],
      isNextItemPreview: true
    });
    expect(end_next_item.nextItemTitle).toBe('Sermon Notes');

    // End-of-deck with crossItemNext='blank': returns blank (undefined nextPreview & nextItemTitle).
    const end_blank = buildCrossItemNextPreview({
      flatSlides: flat_slides,
      currentIndex: 2,
      crossItemNext: 'blank',
      nextServiceItem: NEXT_SERVICE_ITEM
    });
    expect(end_blank.nextPreview).toBeUndefined();
    expect(end_blank.nextItemTitle).toBeUndefined();
  });

  it('computes_countdown_and_elapsed_timers_locally_from_anchor_timestamps', () => {
    const t0 = 1_700_000_000_000;
    const countdown_running: TimerState = {
      id: 'cd-1',
      kind: 'countdown',
      status: 'running',
      startedAtEpochMs: t0,
      durationMs: 300_000,
      showOnOutput: false,
      showOnStage: true
    };
    expect(computeTimerDisplayMs(countdown_running, t0 + 30_000)).toBe(270_000);
    expect(formatStageTimer(countdown_running, t0 + 30_000)).toEqual({
      text: '04:30',
      isOverrun: false,
      isRunning: true
    });

    // Overrun countdown displays negative sign when allowOverrun is not false.
    expect(formatStageTimer(countdown_running, t0 + 315_000)).toEqual({
      text: '-00:15',
      isOverrun: true,
      isRunning: true
    });

    // Zero-hold countdown clamps at 00:00 (or endMessage) when allowOverrun === false.
    expect(
      formatStageTimer({ ...countdown_running, allowOverrun: false }, t0 + 315_000)
    ).toEqual({
      text: '00:00',
      isOverrun: false,
      isRunning: false
    });
    expect(
      formatStageTimer(
        { ...countdown_running, allowOverrun: false, endMessage: 'Service Starting!' },
        t0 + 315_000
      )
    ).toEqual({
      text: 'Service Starting!',
      isOverrun: false,
      isRunning: false
    });

    const elapsed_running: TimerState = {
      id: 'el-1',
      kind: 'elapsed',
      status: 'running',
      startedAtEpochMs: t0,
      showOnOutput: false,
      showOnStage: true
    };
    expect(formatStageTimer(elapsed_running, t0 + 78_000)).toEqual({
      text: '01:18',
      isOverrun: false,
      isRunning: true
    });

    // Elapsed timer with threshold flags isOverrun (no minus prefix) once reached.
    const elapsed_with_limit: TimerState = {
      ...elapsed_running,
      elapsedThresholdMs: 60_000
    };
    expect(formatStageTimer(elapsed_with_limit, t0 + 59_000)).toEqual({
      text: '00:59',
      isOverrun: false,
      isRunning: true
    });
    expect(formatStageTimer(elapsed_with_limit, t0 + 65_000)).toEqual({
      text: '01:05',
      isOverrun: true,
      isRunning: true
    });

    const countdown_to: TimerState = {
      id: 'cdt-1',
      kind: 'countdownTo',
      status: 'running',
      targetEpochMs: t0 + 90_000,
      showOnOutput: false,
      showOnStage: true
    };
    expect(formatStageTimer(countdown_to, t0)).toEqual({
      text: '01:30',
      isOverrun: false,
      isRunning: true
    });
  });
});
