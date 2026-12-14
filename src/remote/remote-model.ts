/**
 * remote/remote-model -- Pure helpers for the M19 phone remote tabs: insert slot label and local countdown math.
 * Layer: remote  Rank: 0  (imports shared/types only; zero DOM, react, desktop renderer, or main imports)
 * Invariant: Countdown time is computed locally from OutputState.timers anchors (zero per-second traffic).
 */
import type { RemoteServiceSnapshot, TimerState } from '../shared/types';

export type RemoteTab = 'control' | 'service' | 'song' | 'bible';

/**
 * Label where the next phone add lands: `AFTER NN` (1-based live row) or `AT END`. Pure.
 */
export function formatInsertSlotLabel(snapshot: RemoteServiceSnapshot | null): string {
  if (!snapshot || snapshot.insertIndex <= 0 || snapshot.insertIndex >= snapshot.items.length) {
    return 'AT END';
  }
  return `AFTER ${String(snapshot.insertIndex).padStart(2, '0')}`;
}

/**
 * Return only the duration countdown timers the phone can start, pause, and reset. Pure.
 */
export function listRemoteCountdowns(timers: readonly TimerState[]): TimerState[] {
  return timers.filter((timer) => timer.kind === 'countdown');
}

/**
 * Remaining ms of a duration countdown at `now_epoch_ms`, held at 0 unless `allowOverrun`. Pure.
 */
export function computeCountdownRemainingMs(timer: TimerState, now_epoch_ms: number): number {
  const base_ms = timer.pausedRemainingMs ?? timer.durationMs ?? 0;
  const raw_ms =
    timer.status === 'running' && timer.startedAtEpochMs !== undefined
      ? base_ms - (now_epoch_ms - timer.startedAtEpochMs)
      : base_ms;
  if (timer.status === 'done') {
    return 0;
  }
  return raw_ms < 0 && !timer.allowOverrun ? 0 : raw_ms;
}

/**
 * Format ms as `MM:SS` (`H:MM:SS` from one hour), prefixed with `-` when overrun. Pure.
 */
export function formatCountdownText(ms: number): string {
  const total_seconds = Math.floor(Math.abs(ms) / 1000);
  const hours = Math.floor(total_seconds / 3600);
  const minutes = Math.floor((total_seconds % 3600) / 60);
  const seconds = total_seconds % 60;
  const sign = ms < 0 ? '-' : '';
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${sign}${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  }
  return `${sign}${String(minutes).padStart(2, '0')}:${ss}`;
}

/**
 * Return a new array with the item at `from_index` moved to `to_index`. Pure.
 */
export function reorderRemoteList<T>(
  items: readonly T[],
  from_index: number,
  to_index: number
): T[] {
  if (
    from_index < 0 ||
    to_index < 0 ||
    from_index >= items.length ||
    to_index >= items.length ||
    from_index === to_index
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(from_index, 1);
  next.splice(to_index, 0, moved);
  return next;
}
