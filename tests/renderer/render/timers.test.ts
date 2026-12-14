/**
 * tests/renderer/render/timers -- TDD unit tests for M10 anchor-timestamp timer/countdown state machine and zero-hold/overrun math.
 * Layer: tests/renderer/render  Rank: test  (imports pure render/timers and shared/types)
 * Invariant: All timer transitions are pure, deterministic with injected `now_epoch_ms`, and never mutate input TimerState objects.
 */
import { describe, expect, it } from 'vitest';
import {
  createDefaultTimers,
  evaluateTimerAt,
  formatTimerClock,
  nudgeTimer,
  parseDurationInput,
  pauseTimer,
  resetTimer,
  resolveTargetEpochMs,
  setTimerDurationMs,
  setTimerTargetTime,
  startTimer,
  toggleTimerStartPause
} from '../../../src/renderer/render/timers';

describe('M10 timer/countdown state machine', () => {
  it('seeds_four_builtin_timer_rows_for_MVP', () => {
    const timers = createDefaultTimers();
    expect(timers.map((t) => t.kind)).toEqual(['countdown', 'countdownTo', 'elapsed', 'clock']);
    expect(timers[0].durationMs).toBe(5 * 60 * 1000);
    expect(timers[0].showOnStage).toBe(true);
    expect(timers[0].showOnOutput).toBe(false);
  });

  it('transitions_countdown_start_pause_resume_reset_and_holds_zero_or_overruns_cleanly', () => {
    const t0 = 1_700_000_000_000;
    const base = createDefaultTimers()[0];

    const running = startTimer(base, t0);
    expect(running.status).toBe('running');
    expect(running.startedAtEpochMs).toBe(t0);

    // 90s elapsed -> 3:30 remaining
    const mid = evaluateTimerAt(running, t0 + 90_000);
    expect(mid.displayMs).toBe(210_000);
    expect(mid.isDone).toBe(false);
    expect(mid.isOverrun).toBe(false);
    expect(formatTimerClock(running, t0 + 90_000).text).toBe('03:30');

    // Pause preserves remaining anchor cleanly
    const paused = pauseTimer(running, t0 + 90_000);
    expect(paused.status).toBe('paused');
    expect(paused.pausedRemainingMs).toBe(210_000);
    expect(formatTimerClock(paused, t0 + 500_000).text).toBe('03:30');

    // Resume via toggle
    const resumed = toggleTimerStartPause(paused, t0 + 200_000);
    expect(resumed.status).toBe('running');
    // 220s later -> -10s past zero; allowOverrun=false holds 00:00 + blinks zero
    const at_zero = evaluateTimerAt(resumed, t0 + 420_000);
    expect(at_zero.displayMs).toBe(0);
    expect(at_zero.isDone).toBe(true);
    expect(at_zero.shouldBlinkZero).toBe(true);
    expect(at_zero.isOverrun).toBe(false);
    expect(formatTimerClock(resumed, t0 + 420_000).text).toBe('00:00');

    // With allowOverrun=true, counts negative overrun past 00:00
    const overrun_timer = { ...resumed, allowOverrun: true };
    const overrun_eval = evaluateTimerAt(overrun_timer, t0 + 420_000);
    expect(overrun_eval.isOverrun).toBe(true);
    expect(overrun_eval.displayMs).toBe(-10_000);
    expect(formatTimerClock(overrun_timer, t0 + 420_000).text).toBe('-00:10');

    // Reset restores full configured duration and idle state
    const reset = resetTimer(resumed);
    expect(reset.status).toBe('idle');
    expect(reset.pausedRemainingMs).toBe(300_000);
    expect(reset.startedAtEpochMs).toBeUndefined();
  });

  it('nudges_running_and_paused_timers_by_delta_and_tracks_elapsed_stopwatch', () => {
    const t0 = 1_700_000_000_000;
    const base = createDefaultTimers()[0];
    const running = startTimer(base, t0);

    // At t0 + 60s (4:00 left), +5m nudge -> 9:00 left
    const plus_5m = nudgeTimer(running, 5 * 60_000, t0 + 60_000);
    expect(formatTimerClock(plus_5m, t0 + 60_000).text).toBe('09:00');

    // -1m nudge on paused -> clamped to >= 0
    const short_paused = setTimerDurationMs(base, 30_000, t0);
    const nudged_down = nudgeTimer(short_paused, -60_000, t0);
    expect(evaluateTimerAt(nudged_down, t0).displayMs).toBe(0);

    // Elapsed stopwatch counts up from 00:00, pauses, and resumes
    const elapsed = createDefaultTimers()[2];
    const el_run = startTimer(elapsed, t0);
    expect(formatTimerClock(el_run, t0 + 78_000).text).toBe('01:18');
    const el_paused = pauseTimer(el_run, t0 + 78_000);
    expect(formatTimerClock(el_paused, t0 + 300_000).text).toBe('01:18');
    const el_resumed = startTimer(el_paused, t0 + 300_000);
    expect(formatTimerClock(el_resumed, t0 + 312_000).text).toBe('01:30');
  });

  it('parses_duration_strings_and_computes_countdownTo_target_clock_rollover', () => {
    expect(parseDurationInput('05:00')).toBe(300_000);
    expect(parseDurationInput('1:02:30')).toBe(3_750_000);
    expect(parseDurationInput('10')).toBe(600_000);
    expect(parseDurationInput('bad')).toBeNull();

    // 2026-12-14 09:00:00 local -> target 10:30 is 90 minutes ahead
    const nine_am = new Date(2026, 11, 14, 9, 0, 0, 0).getTime();
    const target_same_day = resolveTargetEpochMs('10:30', nine_am);
    expect(target_same_day).toBe(nine_am + 90 * 60_000);

    // Target 08:00 when already 09:00 rolls over to tomorrow 08:00 (+23h)
    const target_next_day = resolveTargetEpochMs('08:00', nine_am);
    expect(target_next_day).toBe(nine_am + 23 * 3_600_000);

    // 12-hour AM/PM parsing
    const target_ampm = resolveTargetEpochMs('10:30 AM', nine_am);
    expect(target_ampm).toBe(nine_am + 90 * 60_000);

    const to_timer = setTimerTargetTime(createDefaultTimers()[1], '10:30', nine_am);
    expect(to_timer.targetTimeText).toBe('10:30');
    expect(formatTimerClock(to_timer, nine_am).text).toBe('01:30:00');
  });

  it('flags_elapsed_timer_overrun_and_blink_once_elapsedThresholdMs_is_reached', () => {
    const t0 = 1_700_000_000_000;
    const base_elapsed = {
      ...createDefaultTimers()[2],
      elapsedThresholdMs: 30 * 60_000
    };
    const running = startTimer(base_elapsed, t0);

    // Below threshold (29:59) -> normal green, no overrun/blink
    const before = formatTimerClock(running, t0 + 29 * 60_000 + 59_000);
    expect(before.text).toBe('29:59');
    expect(before.isOverrun).toBe(false);
    expect(before.isBlinking).toBe(false);

    // At/past threshold (30:05) while running -> unsigned text, red overrun + blinking
    const over_running = formatTimerClock(running, t0 + 30 * 60_000 + 5_000);
    expect(over_running.text).toBe('30:05');
    expect(over_running.isOverrun).toBe(true);
    expect(over_running.isBlinking).toBe(true);

    // Paused past threshold -> stays red overrun, stops blinking
    const over_paused = pauseTimer(running, t0 + 30 * 60_000 + 5_000);
    const paused_fmt = formatTimerClock(over_paused, t0 + 40 * 60_000);
    expect(paused_fmt.text).toBe('30:05');
    expect(paused_fmt.isOverrun).toBe(true);
    expect(paused_fmt.isBlinking).toBe(false);

    // No threshold set -> never flags overrun
    const no_limit = startTimer(createDefaultTimers()[2], t0);
    expect(formatTimerClock(no_limit, t0 + 90 * 60_000).isOverrun).toBe(false);
  });

  it('formats_system_clock_with_explicit_12h_or_24h_override', () => {
    const afternoon_ms = new Date(2026, 11, 14, 15, 5, 9).getTime();
    const midnight_ms = new Date(2026, 11, 14, 0, 5, 9).getTime();
    const base_clock = createDefaultTimers()[3];

    expect(formatTimerClock({ ...base_clock, clockFormat: '24h' }, afternoon_ms, 'en-US').text).toBe(
      '15:05:09'
    );
    expect(formatTimerClock({ ...base_clock, clockFormat: '24h' }, midnight_ms, 'en-US').text).toBe(
      '00:05:09'
    );
    expect(
      formatTimerClock({ ...base_clock, clockFormat: '12h' }, afternoon_ms, 'en-GB').text
    ).toMatch(/03:05:09\s*pm/i);
  });
});
