/**
 * renderer/render/timers -- Pure anchor-timestamp timer/countdown state machine, duration/time parsing, and zero-hold/overrun math (M10).
 * Layer: renderer/render  Rank: 1  (imports shared/types only; NEVER imports stores or DOM)
 * Invariant: All windows compute display time locally from OutputState.timers anchors (zero per-second IPC).
 */
import type { TimerState } from '../../shared/types';

export interface EvaluatedTimer {
  displayMs: number;
  isDone: boolean;
  isOverrun: boolean;
  shouldBlinkZero: boolean;
}

export interface FormattedTimerDisplay {
  text: string;
  isOverrun: boolean;
  isDone: boolean;
  isRunning: boolean;
  isBlinking: boolean;
}

const DEFAULT_COUNTDOWN_MS = 5 * 60 * 1000;

/**
 * Create the 4 built-in MVP timer rows (Countdown, Countdown-to-Time, Elapsed, System Clock) matching FigCraft #1620.
 */
export function createDefaultTimers(): TimerState[] {
  return [
    {
      id: 'timer-countdown',
      label: 'Pre-Service',
      kind: 'countdown',
      status: 'idle',
      durationMs: DEFAULT_COUNTDOWN_MS,
      pausedRemainingMs: DEFAULT_COUNTDOWN_MS,
      showOnOutput: false,
      showOnStage: true,
      allowOverrun: false,
      position: 'top-right'
    },
    {
      id: 'timer-countdown-to',
      label: 'Start 10:00',
      kind: 'countdownTo',
      status: 'idle',
      targetTimeText: '10:00',
      showOnOutput: false,
      showOnStage: true,
      allowOverrun: false,
      position: 'top-right'
    },
    {
      id: 'timer-elapsed',
      label: 'Sermon',
      kind: 'elapsed',
      status: 'idle',
      pausedRemainingMs: 0,
      showOnOutput: false,
      showOnStage: true,
      position: 'top-right'
    },
    {
      id: 'timer-clock',
      label: 'System Clock',
      kind: 'clock',
      status: 'running',
      showOnOutput: false,
      showOnStage: true,
      clockFormat: 'auto',
      position: 'top-right'
    }
  ];
}

/**
 * Parse `"MM:SS"`, `"HH:MM:SS"`, or whole minutes (`"5"` -> 5 min) into milliseconds, or null if invalid.
 */
export function parseDurationInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  if (/^\d+$/.test(trimmed)) {
    const mins = Number(trimmed);
    return Number.isFinite(mins) && mins >= 0 ? mins * 60_000 : null;
  }

  const parts = trimmed.split(':').map((part) => part.trim());
  if (parts.length !== 2 && parts.length !== 3) {
    return null;
  }
  const nums = parts.map((part) => (/^\d+$/.test(part) ? Number(part) : Number.NaN));
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) {
    return null;
  }

  if (nums.length === 2) {
    const [mm, ss] = nums;
    if (ss >= 60) {
      return null;
    }
    return (mm * 60 + ss) * 1000;
  }

  const [hh, mm, ss] = nums;
  if (mm >= 60 || ss >= 60) {
    return null;
  }
  return (hh * 3600 + mm * 60 + ss) * 1000;
}

/**
 * Format a duration in milliseconds as `MM:SS` (or `HH:MM:SS` when >= 1 hour).
 */
export function formatDurationMs(ms: number): string {
  const abs_seconds = Math.floor(Math.abs(ms) / 1000);
  const hours = Math.floor(abs_seconds / 3600);
  const minutes = Math.floor((abs_seconds % 3600) / 60);
  const seconds = abs_seconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Parse a wall-clock target time string (`"10:30"`, `"10:30 AM"`, `"22:15"`) into the next upcoming epoch ms
 * relative to `now_epoch_ms` (rolling over to tomorrow if the time today has already passed).
 */
export function resolveTargetEpochMs(time_text: string, now_epoch_ms: number): number | null {
  const match = time_text
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) {
    return null;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] ? Number(match[3]) : 0;
  const meridiem = match[4]?.toLowerCase();

  if (minutes > 59 || seconds > 59) {
    return null;
  }

  if (meridiem) {
    if (hours < 1 || hours > 12) {
      return null;
    }
    if (meridiem === 'am') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else if (hours > 23) {
    return null;
  }

  const now_date = new Date(now_epoch_ms);
  const target = new Date(
    now_date.getFullYear(),
    now_date.getMonth(),
    now_date.getDate(),
    hours,
    minutes,
    seconds,
    0
  );

  // If the target time today is already in the past, roll over to tomorrow.
  if (target.getTime() < now_epoch_ms) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

function normalizeTimeText24(time_text: string): string | null {
  const match = time_text
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) {
    return null;
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[4]?.toLowerCase();
  if (minutes > 59) {
    return null;
  }
  if (meridiem) {
    if (hours < 1 || hours > 12) {
      return null;
    }
    hours = meridiem === 'am' ? (hours === 12 ? 0 : hours) : hours === 12 ? 12 : hours + 12;
  } else if (hours > 23) {
    return null;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function computeRawTimerMs(timer: TimerState, now_epoch_ms: number): number {
  if (timer.kind === 'elapsed') {
    if (timer.status === 'running' && timer.startedAtEpochMs !== undefined) {
      return Math.max(
        0,
        (timer.pausedRemainingMs ?? 0) + Math.max(0, now_epoch_ms - timer.startedAtEpochMs)
      );
    }
    return Math.max(0, timer.pausedRemainingMs ?? 0);
  }

  if (timer.kind === 'countdownTo') {
    if (timer.status === 'running' && timer.targetEpochMs !== undefined) {
      return timer.targetEpochMs - now_epoch_ms;
    }
    if (timer.targetEpochMs !== undefined && timer.status === 'idle') {
      return timer.targetEpochMs - now_epoch_ms;
    }
    if (timer.pausedRemainingMs !== undefined) {
      return timer.pausedRemainingMs;
    }
    const resolved = timer.targetTimeText
      ? resolveTargetEpochMs(timer.targetTimeText, now_epoch_ms)
      : null;
    return resolved !== null ? resolved - now_epoch_ms : 0;
  }

  if (timer.kind === 'clock') {
    return now_epoch_ms;
  }

  // Countdown (duration-based)
  if (timer.status === 'running' && timer.startedAtEpochMs !== undefined) {
    const base_ms = timer.pausedRemainingMs ?? timer.durationMs ?? 0;
    return base_ms - (now_epoch_ms - timer.startedAtEpochMs);
  }
  return timer.pausedRemainingMs ?? timer.durationMs ?? 0;
}

/**
 * Evaluate a timer at `now_epoch_ms`, applying zero-hold vs overrun semantics for countdown timers.
 */
export function evaluateTimerAt(timer: TimerState, now_epoch_ms: number): EvaluatedTimer {
  if (timer.kind === 'clock') {
    return { displayMs: now_epoch_ms, isDone: false, isOverrun: false, shouldBlinkZero: false };
  }
  if (timer.kind === 'elapsed') {
    const elapsed_ms = computeRawTimerMs(timer, now_epoch_ms);
    const has_threshold =
      typeof timer.elapsedThresholdMs === 'number' && timer.elapsedThresholdMs > 0;
    const is_over = has_threshold && elapsed_ms >= timer.elapsedThresholdMs!;
    return {
      displayMs: elapsed_ms,
      isDone: false,
      isOverrun: is_over,
      shouldBlinkZero: is_over && timer.status === 'running'
    };
  }

  const raw_ms = computeRawTimerMs(timer, now_epoch_ms);
  const reached_zero =
    timer.status === 'done' || (timer.status === 'running' && raw_ms <= 0);

  if (raw_ms < 0 && timer.allowOverrun) {
    return {
      displayMs: raw_ms,
      isDone: false,
      isOverrun: true,
      shouldBlinkZero: false
    };
  }

  if (reached_zero) {
    return {
      displayMs: 0,
      isDone: true,
      isOverrun: false,
      shouldBlinkZero: true
    };
  }

  return {
    displayMs: Math.max(0, raw_ms),
    isDone: false,
    isOverrun: false,
    shouldBlinkZero: false
  };
}

/**
 * Format any timer (`countdown`, `countdownTo`, `elapsed`, `clock`) into display text + status flags at `now_epoch_ms`.
 */
export function formatTimerClock(
  timer: TimerState,
  now_epoch_ms: number,
  locale?: string
): FormattedTimerDisplay {
  if (timer.kind === 'clock') {
    const date = new Date(now_epoch_ms);
    const fmt = timer.clockFormat ?? 'auto';
    const hour_cycle = fmt === '24h' ? 'h23' : fmt === '12h' ? 'h12' : undefined;
    let text: string;
    try {
      text = new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        ...(hour_cycle ? { hourCycle: hour_cycle } : {})
      }).format(date);
    } catch {
      const raw_hours = date.getHours();
      const mm = String(date.getMinutes()).padStart(2, '0');
      const ss = String(date.getSeconds()).padStart(2, '0');
      if (fmt === '12h') {
        const suffix = raw_hours >= 12 ? 'PM' : 'AM';
        const h12 = raw_hours % 12 || 12;
        text = `${String(h12).padStart(2, '0')}:${mm}:${ss} ${suffix}`;
      } else {
        text = `${String(raw_hours).padStart(2, '0')}:${mm}:${ss}`;
      }
    }
    return { text, isOverrun: false, isDone: false, isRunning: true, isBlinking: false };
  }

  const evaluated = evaluateTimerAt(timer, now_epoch_ms);
  if (evaluated.isDone && timer.endMessage?.trim()) {
    return {
      text: timer.endMessage.trim(),
      isOverrun: false,
      isDone: true,
      isRunning: false,
      isBlinking: false
    };
  }

  const base_text = formatDurationMs(evaluated.displayMs);
  const show_minus = evaluated.isOverrun && timer.kind !== 'elapsed';
  const is_running = timer.status === 'running' && !evaluated.isDone;
  return {
    text: show_minus ? `-${base_text}` : base_text,
    isOverrun: evaluated.isOverrun,
    isDone: evaluated.isDone,
    isRunning: is_running,
    isBlinking: evaluated.isOverrun && timer.kind === 'elapsed' && is_running
  };
}

/**
 * Start or resume a timer anchored at `now_epoch_ms`.
 */
export function startTimer(timer: TimerState, now_epoch_ms: number): TimerState {
  if (timer.kind === 'clock') {
    return { ...timer, status: 'running' };
  }

  if (timer.kind === 'countdownTo') {
    const resolved_target =
      timer.targetEpochMs ??
      (timer.targetTimeText ? resolveTargetEpochMs(timer.targetTimeText, now_epoch_ms) : null) ??
      now_epoch_ms + DEFAULT_COUNTDOWN_MS;
    return {
      ...timer,
      status: 'running',
      startedAtEpochMs: now_epoch_ms,
      targetEpochMs: resolved_target,
      pausedRemainingMs: undefined
    };
  }

  if (timer.kind === 'elapsed') {
    return {
      ...timer,
      status: 'running',
      startedAtEpochMs: now_epoch_ms,
      pausedRemainingMs: timer.pausedRemainingMs ?? 0
    };
  }

  // Countdown: if previously completed (<=0), restart from full durationMs.
  const current_remaining = timer.pausedRemainingMs ?? timer.durationMs ?? DEFAULT_COUNTDOWN_MS;
  const starting_ms = current_remaining <= 0 ? (timer.durationMs ?? DEFAULT_COUNTDOWN_MS) : current_remaining;
  return {
    ...timer,
    status: 'running',
    startedAtEpochMs: now_epoch_ms,
    pausedRemainingMs: starting_ms
  };
}

/**
 * Pause a running timer at `now_epoch_ms`, snapshotting remaining or elapsed milliseconds cleanly.
 */
export function pauseTimer(timer: TimerState, now_epoch_ms: number): TimerState {
  if (timer.kind === 'clock' || timer.status !== 'running') {
    return { ...timer };
  }

  const raw_ms = computeRawTimerMs(timer, now_epoch_ms);
  const clamped = timer.allowOverrun ? raw_ms : Math.max(0, raw_ms);
  return {
    ...timer,
    status: 'paused',
    startedAtEpochMs: undefined,
    pausedRemainingMs: clamped
  };
}

/**
 * Toggle a timer between running and paused at `now_epoch_ms`.
 */
export function toggleTimerStartPause(timer: TimerState, now_epoch_ms: number): TimerState {
  if (timer.status === 'running') {
    return pauseTimer(timer, now_epoch_ms);
  }
  return startTimer(timer, now_epoch_ms);
}

/**
 * Reset a timer to its idle initial state (`durationMs` for countdown, `0` for elapsed).
 */
export function resetTimer(timer: TimerState): TimerState {
  if (timer.kind === 'clock') {
    return { ...timer, status: 'running' };
  }
  if (timer.kind === 'elapsed') {
    return {
      ...timer,
      status: 'idle',
      startedAtEpochMs: undefined,
      pausedRemainingMs: 0
    };
  }
  if (timer.kind === 'countdownTo') {
    return {
      ...timer,
      status: 'idle',
      startedAtEpochMs: undefined,
      pausedRemainingMs: undefined
    };
  }
  const duration = timer.durationMs ?? DEFAULT_COUNTDOWN_MS;
  return {
    ...timer,
    status: 'idle',
    startedAtEpochMs: undefined,
    pausedRemainingMs: duration
  };
}

/**
 * Nudge a timer by `delta_ms` (`-60_000`, `+60_000`, `+300_000`) while running, paused, or idle.
 */
export function nudgeTimer(timer: TimerState, delta_ms: number, now_epoch_ms: number): TimerState {
  if (timer.kind === 'clock') {
    return { ...timer };
  }

  if (timer.kind === 'countdownTo') {
    const base_target =
      timer.targetEpochMs ??
      (timer.targetTimeText ? resolveTargetEpochMs(timer.targetTimeText, now_epoch_ms) : null) ??
      now_epoch_ms;
    const next_target = base_target + delta_ms;
    return {
      ...timer,
      targetEpochMs: next_target,
      ...(timer.status === 'paused'
        ? { pausedRemainingMs: Math.max(0, (timer.pausedRemainingMs ?? 0) + delta_ms) }
        : {})
    };
  }

  if (timer.kind === 'elapsed') {
    const current_ms = computeRawTimerMs(timer, now_epoch_ms);
    const next_ms = Math.max(0, current_ms + delta_ms);
    return {
      ...timer,
      ...(timer.status === 'running' ? { startedAtEpochMs: now_epoch_ms } : {}),
      pausedRemainingMs: next_ms
    };
  }

  // Duration countdown
  const current_remaining = computeRawTimerMs(timer, now_epoch_ms);
  const next_remaining = Math.max(0, current_remaining + delta_ms);
  if (timer.status === 'running') {
    return {
      ...timer,
      startedAtEpochMs: now_epoch_ms,
      pausedRemainingMs: next_remaining
    };
  }
  return {
    ...timer,
    durationMs: Math.max(0, (timer.durationMs ?? DEFAULT_COUNTDOWN_MS) + delta_ms),
    pausedRemainingMs: next_remaining
  };
}

/**
 * Update a duration countdown's target length (clamped >= 0) and re-anchor if currently running.
 */
export function setTimerDurationMs(
  timer: TimerState,
  duration_ms: number,
  now_epoch_ms: number
): TimerState {
  const safe_ms = Math.max(0, Math.round(duration_ms));
  if (timer.status === 'running') {
    return {
      ...timer,
      durationMs: safe_ms,
      startedAtEpochMs: now_epoch_ms,
      pausedRemainingMs: safe_ms
    };
  }
  return {
    ...timer,
    durationMs: safe_ms,
    pausedRemainingMs: safe_ms,
    status: timer.status === 'done' ? 'idle' : timer.status
  };
}

/**
 * Update a `countdownTo` timer's target clock time string and resolve `targetEpochMs` at `now_epoch_ms`.
 */
export function setTimerTargetTime(
  timer: TimerState,
  time_text: string,
  now_epoch_ms: number
): TimerState {
  const resolved = resolveTargetEpochMs(time_text, now_epoch_ms);
  const normalized = normalizeTimeText24(time_text) ?? time_text.trim();
  return {
    ...timer,
    kind: 'countdownTo',
    targetTimeText: normalized,
    ...(resolved !== null ? { targetEpochMs: resolved } : {}),
    pausedRemainingMs: undefined
  };
}
