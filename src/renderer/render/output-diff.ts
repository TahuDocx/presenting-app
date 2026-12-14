/**
 * renderer/render/output-diff -- Per-layer OutputState diffing and slide-background identity checks.
 * Layer: renderer/render  Rank: 1  (imports shared/types only)
 * Invariant: Lyric/content changes never trigger background or shared slide-background transitions (D21).
 */
import type {
  AlertState,
  BackgroundSpec,
  LayoutElement,
  OutputState,
  PropItem,
  TextStyle,
  TickerState,
  TimerState,
  VerseSpan
} from '../../shared/types';

export interface OutputDiffResult {
  showStateChanged: boolean;
  backgroundChanged: boolean;
  slideBackgroundChanged: boolean;
  contentChanged: boolean;
  messageChanged: boolean;
  overlaysChanged: boolean;
}

function areStringArraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function areBackgroundsEqual(a: BackgroundSpec | null, b: BackgroundSpec | null): boolean {
  if (a === b) {
    return true;
  }
  if (a === null || b === null) {
    return false;
  }
  // Loop updates apply live in-place on the existing <video> element without triggering a background fade/restart.
  return a.kind === b.kind && a.src === b.src && a.fit === b.fit && a.muted === b.muted;
}

function areTextStylesEqual(a: TextStyle, b: TextStyle): boolean {
  return (
    a.fontFamily === b.fontFamily &&
    a.fontSize === b.fontSize &&
    a.fontWeight === b.fontWeight &&
    a.color === b.color &&
    a.align === b.align &&
    a.lineHeight === b.lineHeight &&
    a.shadow === b.shadow &&
    a.stroke === b.stroke &&
    a.uppercase === b.uppercase &&
    a.padding === b.padding &&
    a.autoShrink === b.autoShrink &&
    a.minSize === b.minSize
  );
}

function areLayoutElementsEqual(a: readonly LayoutElement[], b: readonly LayoutElement[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    const el_a = a[i];
    const el_b = b[i];
    if (
      el_a.id !== el_b.id ||
      el_a.type !== el_b.type ||
      el_a.x !== el_b.x ||
      el_a.y !== el_b.y ||
      el_a.w !== el_b.w ||
      el_a.h !== el_b.h ||
      el_a.z !== el_b.z ||
      el_a.rotation !== el_b.rotation ||
      el_a.opacity !== el_b.opacity ||
      el_a.fill !== el_b.fill ||
      el_a.stroke !== el_b.stroke ||
      el_a.shadow !== el_b.shadow ||
      el_a.radius !== el_b.radius ||
      el_a.src !== el_b.src ||
      el_a.isBackground !== el_b.isBackground ||
      el_a.hidden !== el_b.hidden ||
      el_a.text !== el_b.text ||
      !areTextStylesEqual(el_a.style, el_b.style)
    ) {
      return false;
    }
  }
  return true;
}

function areMessagesEqual(a: TickerState | undefined, b: TickerState | undefined): boolean {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return (
    a.text === b.text &&
    a.position === b.position &&
    a.mode === b.mode &&
    a.speedPxPerSec === b.speedPxPerSec &&
    a.visible === b.visible
  );
}

function areAlertsEqual(a: AlertState | undefined, b: AlertState | undefined): boolean {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return (
    a.text === b.text &&
    a.visible === b.visible &&
    a.expiresAtEpochMs === b.expiresAtEpochMs
  );
}

function areTimersEqual(a: readonly TimerState[], b: readonly TimerState[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    const t_a = a[i];
    const t_b = b[i];
    if (
      t_a.id !== t_b.id ||
      t_a.kind !== t_b.kind ||
      t_a.status !== t_b.status ||
      t_a.startedAtEpochMs !== t_b.startedAtEpochMs ||
      t_a.targetEpochMs !== t_b.targetEpochMs ||
      t_a.durationMs !== t_b.durationMs ||
      t_a.pausedRemainingMs !== t_b.pausedRemainingMs ||
      t_a.showOnOutput !== t_b.showOnOutput ||
      t_a.showOnStage !== t_b.showOnStage ||
      t_a.endMessage !== t_b.endMessage
    ) {
      return false;
    }
  }
  return true;
}

function arePropsEqual(a: readonly PropItem[] | undefined, b: readonly PropItem[] | undefined): boolean {
  if (a === b) {
    return true;
  }
  const list_a = a ?? [];
  const list_b = b ?? [];
  if (list_a.length !== list_b.length) {
    return false;
  }
  for (let i = 0; i < list_a.length; i += 1) {
    const p_a = list_a[i];
    const p_b = list_b[i];
    if (
      p_a.id !== p_b.id ||
      p_a.label !== p_b.label ||
      p_a.src !== p_b.src ||
      p_a.text !== p_b.text ||
      p_a.visible !== p_b.visible
    ) {
      return false;
    }
  }
  return true;
}

function areVerseSpansEqual(
  a: readonly VerseSpan[] | undefined,
  b: readonly VerseSpan[] | undefined
): boolean {
  if (a === b) {
    return true;
  }
  const list_a = a ?? [];
  const list_b = b ?? [];
  if (list_a.length !== list_b.length) {
    return false;
  }
  for (let i = 0; i < list_a.length; i += 1) {
    if (
      list_a[i].verseNumber !== list_b[i].verseNumber ||
      list_a[i].text !== list_b[i].text
    ) {
      return false;
    }
  }
  return true;
}

function getActiveElements(state: OutputState): readonly LayoutElement[] {
  return state.content.elements ?? state.template.elements;
}

function getEffectiveBackground(state: OutputState): BackgroundSpec | null {
  return state.background ?? state.emptyBackground;
}

/**
 * Collect sorted `src` strings for all active slide/template elements marked `isBackground === true`.
 */
export function getSlideBackgroundSrcs(state: OutputState): string[] {
  if (state.cleared.bg) {
    return [];
  }
  return getActiveElements(state)
    .filter(
      (el) =>
        el.isBackground === true &&
        el.hidden !== true &&
        typeof el.src === 'string' &&
        el.src.length > 0
    )
    .map((el) => el.src as string)
    .sort();
}

/**
 * Compute per-layer change flags between two OutputState snapshots so unchanged layers
 * keep their DOM nodes and transition keys intact across slide advances.
 */
export function diffOutputState(prev: OutputState | null, next: OutputState): OutputDiffResult {
  if (prev === null) {
    return {
      showStateChanged: true,
      backgroundChanged: getEffectiveBackground(next) !== null,
      slideBackgroundChanged: getSlideBackgroundSrcs(next).length > 0,
      contentChanged: true,
      messageChanged: true,
      overlaysChanged: true
    };
  }

  const prev_fg_elements = getActiveElements(prev).filter((el) => el.isBackground !== true);
  const next_fg_elements = getActiveElements(next).filter((el) => el.isBackground !== true);

  const content_changed =
    prev.cleared.content !== next.cleared.content ||
    prev.template.id !== next.template.id ||
    prev.content.id !== next.content.id ||
    prev.content.copyright !== next.content.copyright ||
    prev.content.reference !== next.content.reference ||
    !areStringArraysEqual(prev.content.lines, next.content.lines) ||
    !areVerseSpansEqual(prev.content.verseSpans, next.content.verseSpans) ||
    !areLayoutElementsEqual(prev_fg_elements, next_fg_elements);

  const slide_background_changed = !areStringArraysEqual(
    getSlideBackgroundSrcs(prev),
    getSlideBackgroundSrcs(next)
  );

  const message_changed =
    prev.cleared.message !== next.cleared.message || !areMessagesEqual(prev.message, next.message);

  const overlays_changed =
    prev.cleared.overlay !== next.cleared.overlay ||
    !areTimersEqual(prev.timers, next.timers) ||
    !areAlertsEqual(prev.alert, next.alert) ||
    !arePropsEqual(prev.props, next.props);

  return {
    showStateChanged: prev.showState !== next.showState,
    backgroundChanged: !areBackgroundsEqual(
      getEffectiveBackground(prev),
      getEffectiveBackground(next)
    ),
    slideBackgroundChanged: slide_background_changed,
    contentChanged: content_changed,
    messageChanged: message_changed,
    overlaysChanged: overlays_changed
  };
}
