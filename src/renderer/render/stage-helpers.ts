/**
 * renderer/render/stage-helpers -- Pure OS-locale clock formatter, anchor-timestamp timer math, and cross-item nextPreview builder.
 * Layer: renderer/render  Rank: 1  (imports shared/types and group-colors types only; NEVER imports stores or DOM)
 * Invariant: Timers compute live display time locally from OutputState.timers anchors (zero per-second IPC).
 */
import type { ServiceItem, SlideContent, TimerState } from '../../shared/types';
import type { FlatDeckSlide } from './group-colors';

export interface CrossItemNextInput {
  flatSlides: readonly FlatDeckSlide[];
  currentIndex: number;
  crossItemNext: 'nextItem' | 'blank';
  nextServiceItem: ServiceItem | null;
}

export interface CrossItemNextResult {
  nextPreview?: SlideContent;
  nextItemTitle?: string;
}

export interface FormattedStageTimer {
  text: string;
  isOverrun: boolean;
  isRunning: boolean;
}

/**
 * Detect whether `locale` (or the OS default locale when omitted) uses a 12-hour clock.
 */
export function detectLocaleUses12Hour(locale?: string): boolean {
  try {
    const resolved = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).resolvedOptions();
    return Boolean(resolved.hour12);
  } catch {
    return false;
  }
}

/**
 * Format `date` using the OS locale's native 12h/24h convention (`HH:MM:SS` or `hh:mm:ss AM/PM`).
 */
export function formatLocaleClock(date: Date, locale?: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(date);
  } catch {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
}

/**
 * Build the next-slide preview and upcoming service item title for Stage Display, honoring `settings.crossItemNext`.
 * - Mid-deck: previews `flatSlides[currentIndex + 1]`.
 * - Last slide of deck: when `crossItemNext === 'nextItem'` and a next service item exists, returns a Next Item preview;
 *   when `crossItemNext === 'blank'` (or no next item), returns `nextPreview: undefined`.
 */
export function buildCrossItemNextPreview({
  flatSlides,
  currentIndex,
  crossItemNext,
  nextServiceItem
}: CrossItemNextInput): CrossItemNextResult {
  const next_item_title =
    crossItemNext === 'nextItem' && nextServiceItem ? nextServiceItem.title : undefined;

  if (currentIndex + 1 < flatSlides.length) {
    return {
      nextPreview: flatSlides[currentIndex + 1].content,
      ...(next_item_title ? { nextItemTitle: next_item_title } : {})
    };
  }

  if (crossItemNext !== 'nextItem' || !nextServiceItem) {
    return {};
  }

  const preview_lines = [nextServiceItem.title];
  if (nextServiceItem.subtitle?.trim()) {
    preview_lines.push(nextServiceItem.subtitle.trim());
  }

  return {
    nextPreview: {
      id: `next-item-${nextServiceItem.id}`,
      title: nextServiceItem.title,
      sectionLabel: 'Next Item',
      sectionType: 'other',
      lines: preview_lines,
      isNextItemPreview: true
    },
    nextItemTitle: nextServiceItem.title
  };
}

/**
 * Compute current timer value in milliseconds from `timer` anchor timestamps at `now_epoch_ms`.
 * Countdown / countdownTo return remaining ms (negative on overrun); elapsed returns elapsed ms (>= 0).
 */
export function computeTimerDisplayMs(timer: TimerState, now_epoch_ms: number): number {
  if (timer.kind === 'elapsed') {
    if (timer.status === 'running' && timer.startedAtEpochMs !== undefined) {
      return Math.max(0, (timer.pausedRemainingMs ?? 0) + (now_epoch_ms - timer.startedAtEpochMs));
    }
    return Math.max(0, timer.pausedRemainingMs ?? timer.durationMs ?? 0);
  }

  if (timer.kind === 'countdownTo') {
    if (timer.targetEpochMs !== undefined) {
      return timer.targetEpochMs - now_epoch_ms;
    }
    return timer.pausedRemainingMs ?? 0;
  }

  // Countdown (duration-based)
  if (timer.status === 'running' && timer.startedAtEpochMs !== undefined) {
    const base_ms = timer.pausedRemainingMs ?? timer.durationMs ?? 0;
    return base_ms - (now_epoch_ms - timer.startedAtEpochMs);
  }
  return timer.pausedRemainingMs ?? timer.durationMs ?? 0;
}

/**
 * Format a Stage `countdown` or `elapsed` timer into monospace `MM:SS` / `HH:MM:SS` (with overrun flag).
 */
export function formatStageTimer(
  timer: TimerState | undefined,
  now_epoch_ms: number
): FormattedStageTimer {
  if (!timer) {
    return { text: '00:00', isOverrun: false, isRunning: false };
  }
  if (timer.status === 'done' && timer.endMessage?.trim()) {
    return { text: timer.endMessage.trim(), isOverrun: false, isRunning: false };
  }

  const raw_ms = computeTimerDisplayMs(timer, now_epoch_ms);
  const is_overrun = timer.kind !== 'elapsed' && raw_ms < 0;
  const abs_seconds = Math.floor(Math.abs(raw_ms) / 1000);
  const hours = Math.floor(abs_seconds / 3600);
  const minutes = Math.floor((abs_seconds % 3600) / 60);
  const seconds = abs_seconds % 60;
  const formatted =
    hours > 0
      ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return {
    text: is_overrun ? `-${formatted}` : formatted,
    isOverrun: is_overrun,
    isRunning: timer.status === 'running'
  };
}
