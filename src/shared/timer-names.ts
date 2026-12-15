/**
 * shared/timer-names -- User-chosen names for the four built-in timers.
 * Layer: shared  Rank: 1  (imports shared/types only)
 * Invariant: Only overrides are stored; a timer without one shows its default label.
 */
import type { TimerState } from './types';

/** Longest timer name that is kept. */
export const TIMER_NAME_MAX_LENGTH = 40;

/**
 * Trim a typed name and cap it at `TIMER_NAME_MAX_LENGTH`; blank input gives ''.
 */
export function normalizeTimerName(input: string): string {
  return input.trim().slice(0, TIMER_NAME_MAX_LENGTH).trim();
}

/**
 * Return a new override map with `timer_id` set to `input`, or removed when `input` is blank.
 */
export function withTimerName(
  names: Record<string, string>,
  timer_id: string,
  input: string
): Record<string, string> {
  const next = { ...names };
  const name = normalizeTimerName(input);
  if (name) {
    next[timer_id] = name;
  } else {
    delete next[timer_id];
  }
  return next;
}

/**
 * Label each timer with its saved name, falling back to the label of the same id in `defaults`.
 */
export function applyTimerNames(
  timers: TimerState[],
  defaults: TimerState[],
  names: Record<string, string>
): TimerState[] {
  return timers.map((timer) => ({
    ...timer,
    label: names[timer.id] ?? defaults.find((item) => item.id === timer.id)?.label ?? timer.label
  }));
}
