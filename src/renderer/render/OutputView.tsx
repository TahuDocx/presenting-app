/**
 * renderer/render/OutputView -- Fixed 1920x1080 fractional stage renderer.
 * Layer: renderer/render  Rank: 2  (prop-driven; NEVER imports model/stores)
 * Invariant: Preview == Output; Audience windows, inline preview, and thumbnails all render this component.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BackgroundSpec,
  LayoutElement,
  OutputState,
  ShowState,
  TextStyle,
  TimerState
} from '../../shared/types';
import { computeAutoFitFontSize, createTextWidthMeasurer } from './autofit';
import { diffOutputState } from './output-diff';
import { formatTimerClock } from './timers';

export interface OutputViewProps {
  state: OutputState;
  muteMedia?: boolean;
  isThumbnail?: boolean;
  className?: string;
}

interface LayerKeys {
  bg: number;
  slideBg: number;
  content: number;
  message: number;
  overlays: number;
}

const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;
/** Extra time (ms) an outgoing slot lingers after its fade so the CSS transition always finishes. */
const FADE_CLEANUP_PAD_MS = 30;

function computeStageScale(width: number, height: number): number {
  if (width <= 0) {
    return 1;
  }
  if (height <= 0) {
    return width / STAGE_WIDTH;
  }
  return Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT);
}

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isCoveringShowState(show_state: ShowState | undefined): boolean {
  return show_state === 'black' || show_state === 'logo';
}

function isIdleLogoState(state: OutputState | null | undefined, is_thumbnail: boolean): boolean {
  return !is_thumbnail && state?.showState === 'program' && state?.idleOutput === 'logo';
}

/**
 * Run `callback` after the browser has painted at least one frame (double requestAnimationFrame),
 * so a freshly mounted slot always paints its starting opacity before the CSS transition begins.
 * Returns a cancel function.
 */
function scheduleAfterPaint(callback: () => void): () => void {
  if (typeof requestAnimationFrame !== 'function') {
    const timer = setTimeout(callback, 16);
    return () => clearTimeout(timer);
  }
  let second_frame: number | null = null;
  const first_frame = requestAnimationFrame(() => {
    second_frame = requestAnimationFrame(() => {
      second_frame = null;
      callback();
    });
  });
  return () => {
    cancelAnimationFrame(first_frame);
    if (second_frame !== null) {
      cancelAnimationFrame(second_frame);
    }
  };
}

function fadeStyle(opacity: number, duration_ms: number): CSSProperties {
  return {
    opacity,
    transitionProperty: 'opacity',
    transitionDuration: `${duration_ms}ms`,
    transitionTimingFunction: 'ease-out'
  };
}

interface DissolveSlot {
  key: string;
  payload: OutputState;
}

interface DissolveState {
  active: DissolveSlot | null;
  outgoing: DissolveSlot | null;
  entered: boolean;
  hold: boolean;
}

interface DissolveView {
  active: DissolveSlot | null;
  outgoing: DissolveSlot | null;
  activeOpacity: number;
  outgoingOpacity: number;
}

interface DissolveOptions {
  /** Outgoing slot stays fully opaque (an opaque overlay is fading in above it). */
  hold: boolean;
  /** Incoming slot appears at full opacity immediately (an opaque overlay is fading out above it). */
  instant: boolean;
}

/**
 * Simultaneous cross-dissolve for one layer: the incoming slot fades 0 -> 1 while the outgoing slot
 * fades 1 -> 0 over the same `duration_ms`, starting together on the first painted frame.
 * `payload` is snapshotted per slot so the outgoing slot keeps rendering its previous content.
 */
function useCrossDissolve(
  desired_key: string | null,
  payload: OutputState,
  duration_ms: number,
  options: DissolveOptions
): DissolveView {
  const [slot, setSlot] = useState<DissolveState>(() => ({
    active: desired_key !== null ? { key: desired_key, payload } : null,
    outgoing: null,
    entered: true,
    hold: false
  }));

  if ((slot.active?.key ?? null) !== desired_key) {
    const is_instant = duration_ms <= 0 || options.instant;
    setSlot({
      active: desired_key !== null ? { key: desired_key, payload } : null,
      outgoing: is_instant ? null : (slot.active ?? slot.outgoing),
      entered: is_instant,
      hold: options.hold
    });
  }

  useEffect(() => {
    if (slot.entered) {
      return;
    }
    return scheduleAfterPaint(() => {
      setSlot((prev) => (prev.entered ? prev : { ...prev, entered: true }));
    });
  }, [slot.entered, slot.active?.key, slot.outgoing?.key]);

  useEffect(() => {
    if (!slot.outgoing || !slot.entered) {
      return;
    }
    const cleanup_timer = setTimeout(() => {
      setSlot((prev) => (prev.outgoing ? { ...prev, outgoing: null } : prev));
    }, duration_ms + FADE_CLEANUP_PAD_MS);
    return () => clearTimeout(cleanup_timer);
  }, [slot.outgoing, slot.entered, duration_ms]);

  return {
    active: slot.active,
    outgoing: slot.outgoing,
    activeOpacity: slot.entered ? 1 : 0,
    outgoingOpacity: slot.entered && !slot.hold ? 0 : 1
  };
}

function buildTextStyle(style: TextStyle, resolved_font_size?: number): CSSProperties {
  return {
    fontFamily: style.fontFamily ?? 'Inter, system-ui, sans-serif',
    fontSize: resolved_font_size ?? style.fontSize ?? 64,
    fontWeight: style.fontWeight ?? 600,
    color: style.color ?? '#FFFFFF',
    textAlign: style.align ?? 'center',
    lineHeight: style.lineHeight ?? 1.25,
    textShadow: style.shadow,
    WebkitTextStroke: style.stroke,
    paintOrder: style.stroke ? 'stroke fill' : undefined,
    textTransform: style.uppercase ? 'uppercase' : undefined,
    padding: style.padding ?? 0
  };
}

function resolveElementFontSize(
  el: LayoutElement,
  state: OutputState,
  box_width_px: number,
  box_height_px: number
): number {
  const base_size = el.style.fontSize ?? 64;
  if (!el.style.autoShrink) {
    return base_size;
  }

  let lines: string[] = [];
  let extra_height_px = 0;
  let gap_px = 0;

  if (el.type === 'content') {
    if (state.content.verseSpans && state.content.verseSpans.length > 0) {
      lines = state.content.verseSpans.map((span) =>
        span.verseNumber !== undefined ? `${span.verseNumber} ${span.text}` : span.text
      );
    } else {
      lines = state.content.lines;
    }
    if (state.content.reference) {
      extra_height_px = base_size * 0.5 * 1.6;
    }
    gap_px = 12;
  } else if (el.type === 'text') {
    lines = el.text ? el.text.split('\n') : [];
  } else if (el.type === 'copyright') {
    const text = state.content.copyright ?? el.text ?? '';
    lines = text ? text.split('\n') : [];
  } else {
    return base_size;
  }

  if (lines.length === 0) {
    return base_size;
  }

  const font_family = el.style.fontFamily ?? 'Inter, system-ui, sans-serif';
  const font_weight = el.style.fontWeight ?? 600;
  return computeAutoFitFontSize({
    lines,
    boxWidthPx: box_width_px,
    boxHeightPx: box_height_px,
    maxFontSizePx: base_size,
    minFontSizePx: el.style.minSize ?? 16,
    lineHeight: el.style.lineHeight ?? 1.25,
    paddingPx: el.style.padding ?? 0,
    gapPx: gap_px,
    extraHeightPx: extra_height_px,
    measureTextWidth: createTextWidthMeasurer(font_family, font_weight, Boolean(el.style.uppercase))
  });
}

function getTimerCornerStyle(position: TimerState['position']): CSSProperties {
  switch (position) {
    case 'top-left':
      return { top: 36, left: 48 };
    case 'bottom-left':
      return { bottom: 36, left: 48 };
    case 'bottom-right':
      return { bottom: 36, right: 48 };
    case 'top-right':
    default:
      return { top: 36, right: 48 };
  }
}

interface BackgroundTransitionSlot {
  key: string;
  spec: BackgroundSpec;
}

interface BackgroundTransitionState {
  key: string | null;
  spec: BackgroundSpec | null;
  outgoing: BackgroundTransitionSlot | null;
  /** Incoming has decoded + painted (or no fade is needed); for `fade-out` mode: the fade has started. */
  incomingReady: boolean;
  /** `under`: outgoing stays opaque beneath incoming; `fade-out`: outgoing animates 1 -> 0 (no incoming). */
  outgoingMode: 'under' | 'fade-out';
}

function renderVideoOrPoster(
  src: string | undefined,
  is_thumbnail: boolean,
  mute_media: boolean,
  loop: boolean,
  fit: 'cover' | 'contain' = 'cover',
  on_ready?: () => void
) {
  if (is_thumbnail) {
    // D6: static poster frame. A paused, metadata-only <video> seeked to 0.1 s shows the real first
    // frame without autoplay or audio; the dark fill shows until the frame decodes.
    return (
      <div
        data-testid="thumbnail-video-poster"
        data-src={src ?? ''}
        style={{ width: '100%', height: '100%', background: '#14120F' }}
      >
        {src ? (
          <video
            src={`${src}#t=0.1`}
            preload="metadata"
            muted
            playsInline
            style={{ width: '100%', height: '100%', objectFit: fit, display: 'block' }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <video
      src={src}
      autoPlay
      muted={mute_media}
      loop={loop}
      playsInline
      onLoadedData={on_ready}
      onCanPlay={on_ready}
      onError={on_ready}
      ref={(el) => {
        if (el && el.readyState >= 2) {
          on_ready?.();
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        objectFit: fit,
        display: 'block'
      }}
    />
  );
}

function renderLayoutElement(
  el: LayoutElement,
  state: OutputState,
  is_thumbnail: boolean,
  mute_media: boolean,
  is_outgoing: boolean,
  box_width_px: number,
  box_height_px: number
) {
  const fitted_font_size = resolveElementFontSize(el, state, box_width_px, box_height_px);
  const text_style = buildTextStyle(el.style, fitted_font_size);

  switch (el.type) {
    case 'content':
      return (
        <div
          data-testid={is_outgoing ? 'output-content-lines-outgoing' : 'output-content-lines'}
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 12,
            ...text_style
          }}
        >
          {state.content.verseSpans && state.content.verseSpans.length > 0
            ? state.content.verseSpans.map((span, span_idx) => (
                <div key={span_idx}>
                  {span.verseNumber !== undefined && (
                    <sup
                      data-testid={is_outgoing ? undefined : 'output-verse-number'}
                      style={{
                        fontSize: '0.58em',
                        verticalAlign: 'super',
                        marginRight: '0.26em',
                        opacity: 0.82
                      }}
                    >
                      {span.verseNumber}
                    </sup>
                  )}
                  {span.text}
                </div>
              ))
            : state.content.lines.map((line, line_idx) => <div key={line_idx}>{line}</div>)}
          {state.content.reference && (
            <div
              data-testid={is_outgoing ? undefined : 'output-scripture-ref'}
              style={{
                fontSize: '0.5em',
                fontWeight: 500,
                opacity: 0.85,
                marginTop: '0.55em'
              }}
            >
              {state.content.reference}
            </div>
          )}
        </div>
      );

    case 'text':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent:
              el.style.align === 'left'
                ? 'flex-start'
                : el.style.align === 'right'
                  ? 'flex-end'
                  : 'center',
            whiteSpace: 'pre-wrap',
            ...text_style
          }}
        >
          {el.text ?? ''}
        </div>
      );

    case 'copyright':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent:
              el.style.align === 'left'
                ? 'flex-start'
                : el.style.align === 'right'
                  ? 'flex-end'
                  : 'center',
            ...text_style
          }}
        >
          {state.content.copyright ?? el.text ?? ''}
        </div>
      );

    case 'image':
      return el.src ? (
        <img
          src={el.src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            borderRadius: el.radius ?? 0,
            border: el.stroke ? `2px solid ${el.stroke}` : undefined,
            boxShadow: el.shadow,
            boxSizing: 'border-box'
          }}
        />
      ) : null;

    case 'media':
      return el.src ? (
        <div
          style={{
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            borderRadius: el.radius ?? 0,
            border: el.stroke ? `2px solid ${el.stroke}` : undefined,
            boxShadow: el.shadow,
            boxSizing: 'border-box'
          }}
        >
          {renderVideoOrPoster(el.src, is_thumbnail, mute_media, true, 'cover')}
        </div>
      ) : null;

    case 'shape':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: el.fill ?? 'transparent',
            border: el.stroke ? `2px solid ${el.stroke}` : undefined,
            boxShadow: el.shadow,
            borderRadius: el.radius ?? 0,
            boxSizing: 'border-box'
          }}
        />
      );

    case 'timer': {
      const visible_timer = state.timers.find((timer) => timer.showOnOutput);
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            ...text_style
          }}
        >
          {visible_timer ? formatTimerClock(visible_timer, Date.now()).text : ''}
        </div>
      );
    }
  }
}

function renderForegroundElements(
  slot_state: OutputState,
  is_thumbnail: boolean,
  mute_media: boolean,
  is_outgoing: boolean,
  stage_width: number,
  stage_height: number
): ReactNode {
  const elements = (slot_state.content.elements ?? slot_state.template.elements)
    .filter((el) => el.isBackground !== true && el.hidden !== true)
    .sort((a, b) => a.z - b.z);
  return elements.map((el) => {
    const box_w = el.w * stage_width;
    const box_h = el.h * stage_height;
    return (
      <div
        key={el.id}
        data-element-id={is_outgoing ? undefined : el.id}
        data-element-type={is_outgoing ? undefined : el.type}
        style={{
          position: 'absolute',
          left: el.x * stage_width,
          top: el.y * stage_height,
          width: box_w,
          height: box_h,
          zIndex: el.z,
          opacity: el.opacity ?? 1,
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined
        }}
      >
        {renderLayoutElement(el, slot_state, is_thumbnail, mute_media, is_outgoing, box_w, box_h)}
      </div>
    );
  });
}

function renderMessageBar(slot_state: OutputState): ReactNode {
  const message = slot_state.message;
  if (!message) {
    return null;
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        ...(message.position === 'top' ? { top: 0 } : { bottom: 0 }),
        padding: '20px 48px',
        backgroundColor: 'rgba(13, 11, 8, 0.86)',
        color: '#FAFAF9',
        fontSize: 40,
        fontWeight: 600,
        textAlign: 'center'
      }}
    >
      {message.text}
    </div>
  );
}

function renderOverlayItems(slot_state: OutputState, now_epoch_ms: number): ReactNode {
  const visible_timers = slot_state.timers.filter((timer) => timer.showOnOutput);
  const visible_props = (slot_state.props ?? []).filter((prop) => prop.visible);
  const timers_by_pos = new Map<NonNullable<TimerState['position']>, TimerState[]>();
  for (const timer of visible_timers) {
    const pos = timer.position ?? 'top-right';
    const list = timers_by_pos.get(pos) ?? [];
    list.push(timer);
    timers_by_pos.set(pos, list);
  }
  return (
    <>
      {slot_state.alert?.visible && (
        <div
          style={{
            position: 'absolute',
            top: 36,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '16px 36px',
            borderRadius: 12,
            backgroundColor: 'rgba(196, 61, 61, 0.92)',
            color: '#FFFFFF',
            fontSize: 38,
            fontWeight: 700
          }}
        >
          {slot_state.alert.text}
        </div>
      )}

      {Array.from(timers_by_pos.entries()).map(([position, timers]) => (
        <div
          key={position}
          data-testid={`output-timer-overlay-${position}`}
          style={{
            position: 'absolute',
            ...getTimerCornerStyle(position),
            display: 'flex',
            gap: 16
          }}
        >
          {timers.map((timer) => {
            const formatted = formatTimerClock(timer, now_epoch_ms);
            return (
              <div
                key={timer.id}
                data-testid={`output-timer-${timer.id}`}
                data-overrun={String(formatted.isOverrun)}
                data-blinking={String(formatted.isBlinking)}
                className={formatted.isBlinking ? 'timer-alert-blinking' : undefined}
                style={{
                  padding: '12px 24px',
                  borderRadius: 10,
                  backgroundColor: formatted.isOverrun
                    ? 'rgba(160, 32, 32, 0.88)'
                    : 'rgba(13, 11, 8, 0.78)',
                  color: formatted.isOverrun ? '#FFE4E4' : '#FAFAF9',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: 44,
                  fontWeight: 700
                }}
              >
                {formatted.text}
              </div>
            );
          })}
        </div>
      ))}

      {visible_props.map((prop) => (
        <div
          key={prop.id}
          style={{
            position: 'absolute',
            bottom: 48,
            left: 64,
            padding: '14px 28px',
            borderRadius: 10,
            backgroundColor: 'rgba(30, 27, 21, 0.88)',
            color: '#FAFAF9',
            fontSize: 34,
            fontWeight: 600
          }}
        >
          {prop.src ? (
            <img src={prop.src} alt={prop.label} style={{ maxHeight: 120 }} />
          ) : (
            (prop.text ?? prop.label)
          )}
        </div>
      ))}
    </>
  );
}

function renderLogoContent(
  slot_state: OutputState,
  is_thumbnail: boolean,
  mute_media: boolean
): ReactNode {
  const logo = slot_state.logoMedia;
  if (logo) {
    if (logo.kind === 'image') {
      return (
        <img
          src={logo.src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: logo.fit ?? 'contain',
            display: 'block'
          }}
        />
      );
    }
    return renderVideoOrPoster(
      logo.src,
      is_thumbnail,
      mute_media,
      logo.loop ?? true,
      logo.fit ?? 'contain'
    );
  }
  return (
    <div
      style={{
        padding: '28px 56px',
        borderRadius: 16,
        border: '2px solid #474339',
        backgroundColor: '#1E1B15',
        color: '#FAFAF9',
        fontSize: 48,
        fontWeight: 700,
        letterSpacing: '0.08em'
      }}
    >
      LOGO
    </div>
  );
}

/**
 * Prop-driven 1920x1080 fractional stage renderer shared across Output windows,
 * Control inline preview, and slide thumbnails.
 * Side effect: observes host element resize via ResizeObserver to compute stage scale.
 *
 * Transitions (default `template.transition`, 300ms fade; instant for `none`, reduced motion, thumbnails):
 * - Background: incoming fades 0 -> 1 on top while the outgoing stays opaque underneath, and the
 *   outgoing unmounts only once the incoming is fully solid (clear fades the previous background out).
 * - Content / message / overlays / logo / black: simultaneous cross-dissolve (incoming 0 -> 1 while
 *   outgoing 1 -> 0 over the same period).
 */
export function OutputView({
  state,
  muteMedia = true,
  isThumbnail = false,
  className
}: OutputViewProps) {
  const is_thumbnail = isThumbnail;
  const mute_media = muteMedia;

  const container_ref = useRef<HTMLDivElement | null>(null);
  const [stage_scale, setStageScale] = useState<number>(1);
  const [prefers_reduced_motion, setPrefersReducedMotion] =
    useState<boolean>(getPrefersReducedMotion);

  // Track previous OutputState via ref to assign per-layer keys without re-keying unchanged layers.
  const prev_state_ref = useRef<OutputState | null>(null);
  const was_covering_ref = useRef<boolean>(false);
  const layer_keys_ref = useRef<LayerKeys>({
    bg: 0,
    slideBg: 0,
    content: 0,
    message: 0,
    overlays: 0
  });

  if (prev_state_ref.current !== state) {
    const diff = diffOutputState(prev_state_ref.current, state);
    if (prev_state_ref.current !== null) {
      layer_keys_ref.current = {
        bg: diff.backgroundChanged ? layer_keys_ref.current.bg + 1 : layer_keys_ref.current.bg,
        slideBg: diff.slideBackgroundChanged
          ? layer_keys_ref.current.slideBg + 1
          : layer_keys_ref.current.slideBg,
        content: diff.contentChanged
          ? layer_keys_ref.current.content + 1
          : layer_keys_ref.current.content,
        message: diff.messageChanged
          ? layer_keys_ref.current.message + 1
          : layer_keys_ref.current.message,
        overlays: diff.overlaysChanged
          ? layer_keys_ref.current.overlays + 1
          : layer_keys_ref.current.overlays
      };
    }
    was_covering_ref.current =
      isCoveringShowState(prev_state_ref.current?.showState) ||
      isIdleLogoState(prev_state_ref.current, is_thumbnail);
    prev_state_ref.current = state;
  }

  const layer_keys = layer_keys_ref.current;

  useEffect(() => {
    const host = container_ref.current;
    if (!host) {
      return;
    }

    const updateScale = (): void => {
      const rect = host.getBoundingClientRect();
      setStageScale(computeStageScale(rect.width, rect.height));
    };

    updateScale();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        updateScale();
        return;
      }
      setStageScale(computeStageScale(entry.contentRect.width, entry.contentRect.height));
    });
    observer.observe(host);

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media_query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (): void => {
      setPrefersReducedMotion(media_query.matches);
    };
    media_query.addEventListener?.('change', handleChange);
    return () => {
      media_query.removeEventListener?.('change', handleChange);
    };
  }, []);

  const is_program = state.showState === 'program';
  const is_idle_logo = isIdleLogoState(state, is_thumbnail);
  // Clear hides only the slide text (content layer); background, message, and overlays stay on screen.
  const shows_stage = (is_program || state.showState === 'clear') && !is_idle_logo;
  const is_covering = isCoveringShowState(state.showState) || is_idle_logo;
  const was_covering = was_covering_ref.current;
  // D23: when no background is actively played (background === null), fall back to resolved emptyBackground (null = blank black).
  const effective_background = state.background ?? state.emptyBackground;
  const transition_duration_ms =
    prefers_reduced_motion || is_thumbnail || state.template.transition.type === 'none'
      ? 0
      : state.template.transition.durationMs;

  const desired_bg_key =
    !is_thumbnail && shows_stage && effective_background !== null
      ? `${effective_background.kind}:${effective_background.src}:${effective_background.fit ?? 'cover'}:${layer_keys.bg}`
      : null;

  const [bg_transition, setBgTransition] = useState<BackgroundTransitionState>(() => ({
    key: desired_bg_key,
    spec: desired_bg_key ? effective_background : null,
    outgoing: null,
    incomingReady: true,
    outgoingMode: 'under'
  }));

  if (bg_transition.key !== desired_bg_key) {
    const prev_slot: BackgroundTransitionSlot | null =
      bg_transition.incomingReady && bg_transition.key && bg_transition.spec
        ? { key: bg_transition.key, spec: bg_transition.spec }
        : bg_transition.outgoing;

    if (desired_bg_key === null || effective_background === null) {
      if (transition_duration_ms > 0 && prev_slot !== null) {
        setBgTransition({
          key: null,
          spec: null,
          outgoing: prev_slot,
          // Covered by an opaque Black/Logo overlay: hold opaque underneath; otherwise fade 1 -> 0.
          incomingReady: is_covering,
          outgoingMode: is_covering ? 'under' : 'fade-out'
        });
      } else {
        setBgTransition({
          key: null,
          spec: null,
          outgoing: null,
          incomingReady: true,
          outgoingMode: 'under'
        });
      }
    } else {
      const needs_fade_in = transition_duration_ms > 0 && !was_covering;
      setBgTransition({
        key: desired_bg_key,
        spec: effective_background,
        outgoing: transition_duration_ms > 0 ? prev_slot : null,
        incomingReady: !needs_fade_in,
        outgoingMode: 'under'
      });
    }
  }

  const cancel_ready_ref = useRef<(() => void) | null>(null);
  const markIncomingReady = useCallback((): void => {
    const target_key = bg_transition.key;
    if (bg_transition.incomingReady || !target_key) {
      return;
    }
    cancel_ready_ref.current?.();
    cancel_ready_ref.current = scheduleAfterPaint(() => {
      cancel_ready_ref.current = null;
      setBgTransition((prev) =>
        prev.key !== target_key || prev.incomingReady ? prev : { ...prev, incomingReady: true }
      );
    });
  }, [bg_transition.key, bg_transition.incomingReady]);

  // Fade-out of the previous background (no incoming): start the 1 -> 0 transition after first paint.
  useEffect(() => {
    if (bg_transition.key !== null || !bg_transition.outgoing || bg_transition.incomingReady) {
      return;
    }
    return scheduleAfterPaint(() => {
      setBgTransition((prev) =>
        prev.key !== null || prev.incomingReady ? prev : { ...prev, incomingReady: true }
      );
    });
  }, [bg_transition.key, bg_transition.outgoing, bg_transition.incomingReady]);

  // Safety: never leave the incoming background invisible if decode events never fire.
  useEffect(() => {
    if (bg_transition.key === null || bg_transition.incomingReady) {
      return;
    }
    const target_key = bg_transition.key;
    const safety_timer = setTimeout(() => {
      setBgTransition((prev) =>
        prev.key !== target_key || prev.incomingReady ? prev : { ...prev, incomingReady: true }
      );
    }, 500);
    return () => clearTimeout(safety_timer);
  }, [bg_transition.key, bg_transition.incomingReady]);

  // Solid-then-remove: drop the outgoing slot only after the incoming is fully solid (or fade-out finished).
  useEffect(() => {
    if (!bg_transition.outgoing || !bg_transition.incomingReady) {
      return;
    }
    const cleanup_delay =
      transition_duration_ms > 0 ? transition_duration_ms + FADE_CLEANUP_PAD_MS : 0;
    const cleanup_timer = setTimeout(() => {
      setBgTransition((prev) => (prev.outgoing ? { ...prev, outgoing: null } : prev));
    }, cleanup_delay);
    return () => clearTimeout(cleanup_timer);
  }, [bg_transition.outgoing, bg_transition.incomingReady, transition_duration_ms]);

  useEffect(() => {
    return () => {
      cancel_ready_ref.current?.();
    };
  }, []);

  const active_elements = state.content.elements ?? state.template.elements;
  const sorted_elements = [...active_elements].sort((a, b) => a.z - b.z);
  const foreground_count = sorted_elements.filter(
    (el) => el.isBackground !== true && el.hidden !== true
  ).length;

  const dissolve_options: DissolveOptions = { hold: is_covering, instant: was_covering };

  const content_dissolve = useCrossDissolve(
    is_program && !is_idle_logo && !state.cleared.content && foreground_count > 0
      ? `content-${layer_keys.content}`
      : null,
    state,
    transition_duration_ms,
    dissolve_options
  );
  const message_dissolve = useCrossDissolve(
    shows_stage && !state.cleared.message && state.message?.visible
      ? `message-${layer_keys.message}`
      : null,
    state,
    transition_duration_ms,
    dissolve_options
  );
  const overlays_dissolve = useCrossDissolve(
    shows_stage && !state.cleared.overlay ? `overlays-${layer_keys.overlays}` : null,
    state,
    transition_duration_ms,
    dissolve_options
  );
  const logo_dissolve = useCrossDissolve(
    state.showState === 'logo' || is_idle_logo ? 'logo' : null,
    state,
    transition_duration_ms,
    { hold: false, instant: false }
  );
  const black_dissolve = useCrossDissolve(
    state.showState === 'black' ? 'black' : null,
    state,
    transition_duration_ms,
    { hold: false, instant: false }
  );

  const slide_bg_elements = sorted_elements.filter((el) => {
    if (el.isBackground !== true || el.hidden === true) {
      return false;
    }
    // D21 (amended) & D22: hide slide-owned isBackground elements when cleared.bg is active,
    // when backgroundPriority is 'media' and a played background is active, or when the
    // slide background is already promoted onto state.background (avoids double rendering).
    return !(
      state.cleared.bg ||
      (state.backgroundPriority === 'media' && state.background !== null) ||
      (state.background !== null && state.background.src === el.src)
    );
  });

  let slide_bg_occurrence = 0;

  const bg_active_opacity = !is_thumbnail && !bg_transition.incomingReady ? 0 : 1;
  const bg_outgoing_mode = bg_transition.outgoingMode;
  const bg_outgoing_opacity =
    bg_outgoing_mode === 'fade-out' && bg_transition.incomingReady ? 0 : 1;

  const [now_epoch_ms, setNowEpochMs] = useState<number>(() => Date.now());
  const has_live_output_timer =
    !is_thumbnail &&
    !state.cleared.overlay &&
    state.timers.some((timer) => timer.showOnOutput && (timer.status === 'running' || timer.kind === 'clock'));

  useEffect(() => {
    if (!has_live_output_timer) {
      return;
    }
    setNowEpochMs(Date.now());
    const tick = setInterval(() => {
      setNowEpochMs(Date.now());
    }, 1000);
    return () => {
      clearInterval(tick);
    };
  }, [has_live_output_timer]);

  // Title-safe inset (`safeAreaPct`, 0..15%) shrinks foreground layers while backgrounds remain full-bleed.
  const safe_area_pct = Math.min(15, Math.max(0, state.safeAreaPct ?? 0));
  const safe_inset_x = (safe_area_pct / 100) * STAGE_WIDTH;
  const safe_inset_y = (safe_area_pct / 100) * STAGE_HEIGHT;
  const content_stage_w = STAGE_WIDTH - safe_inset_x * 2;
  const content_stage_h = STAGE_HEIGHT - safe_inset_y * 2;

  return (
    <div
      ref={container_ref}
      data-testid="output-view"
      data-show-state={state.showState}
      data-thumbnail={String(is_thumbnail)}
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '16 / 9',
        overflow: 'hidden',
        backgroundColor: '#000000'
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transform: `scale(${stage_scale})`,
          transformOrigin: 'top left',
          backgroundColor: '#000000'
        }}
      >
        {/* Layer 1: Background (layer-over, solid-then-remove) */}
        <div
          data-layer="background"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 0,
            backgroundColor: '#000000'
          }}
        >
          {/* Outgoing first (under), then active. Both are keyed by their slot key so the previously active
              element is reused as the outgoing one: remounting it would reload a <video> from scratch and
              paint blank frames under the incoming fade (visible blink). */}
          {!is_thumbnail && bg_transition.outgoing !== null && (
            <div
              key={`bg-slot-${bg_transition.outgoing.key}`}
              data-bg-role={bg_outgoing_mode === 'fade-out' ? 'fading-out' : 'outgoing'}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 0,
                ...fadeStyle(bg_outgoing_opacity, transition_duration_ms)
              }}
            >
              {bg_transition.outgoing.spec.kind === 'image' ? (
                <img
                  src={bg_transition.outgoing.spec.src}
                  alt=""
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: bg_transition.outgoing.spec.fit ?? 'cover',
                    display: 'block'
                  }}
                />
              ) : (
                renderVideoOrPoster(
                  bg_transition.outgoing.spec.src,
                  false,
                  true,
                  bg_transition.outgoing.spec.loop ?? true,
                  bg_transition.outgoing.spec.fit ?? 'cover'
                )
              )}
            </div>
          )}

          {shows_stage && effective_background !== null && (
            <div
              key={`bg-slot-${bg_transition.key ?? `thumb-${layer_keys.bg}`}`}
              data-bg-role="active"
              data-bg-source={state.background !== null ? 'played' : 'empty-fallback'}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                ...fadeStyle(bg_active_opacity, transition_duration_ms)
              }}
            >
              {effective_background.kind === 'image' ? (
                <img
                  src={effective_background.src}
                  alt=""
                  onLoad={markIncomingReady}
                  onError={markIncomingReady}
                  ref={(el) => {
                    if (el && el.complete && el.naturalWidth > 0) {
                      markIncomingReady();
                    }
                  }}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: effective_background.fit ?? 'cover',
                    display: 'block'
                  }}
                />
              ) : (
                renderVideoOrPoster(
                  effective_background.src,
                  is_thumbnail,
                  mute_media,
                  effective_background.loop ?? true,
                  effective_background.fit ?? 'cover',
                  markIncomingReady
                )
              )}
            </div>
          )}
        </div>

        {/* Layer 2: Content (slide backgrounds are static; foreground cross-dissolves inside title-safe bounds) */}
        <div
          data-layer="content"
          data-safe-area-pct={String(safe_area_pct)}
          style={{
            position: 'absolute',
            left: safe_inset_x,
            top: safe_inset_y,
            width: content_stage_w,
            height: content_stage_h,
            zIndex: 1,
            pointerEvents: 'none'
          }}
        >
          {shows_stage && !state.cleared.content && slide_bg_elements.length > 0 && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
              {slide_bg_elements.map((el) => {
                const box_w = el.w * content_stage_w;
                const box_h = el.h * content_stage_h;
                return (
                  <div
                    key={`slide-bg-${layer_keys.slideBg}-${el.src ?? el.id}-${slide_bg_occurrence++}`}
                    style={{
                      position: 'absolute',
                      left: el.x * content_stage_w,
                      top: el.y * content_stage_h,
                      width: box_w,
                      height: box_h,
                      zIndex: el.z,
                      opacity: el.opacity ?? 1,
                      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined
                    }}
                  >
                    {renderLayoutElement(el, state, is_thumbnail, mute_media, false, box_w, box_h)}
                  </div>
                );
              })}
            </div>
          )}

          {content_dissolve.outgoing && (
            <div
              key={`content-out-${content_dissolve.outgoing.key}`}
              data-content-role="outgoing"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                ...fadeStyle(content_dissolve.outgoingOpacity, transition_duration_ms)
              }}
            >
              {renderForegroundElements(
                content_dissolve.outgoing.payload,
                is_thumbnail,
                mute_media,
                true,
                content_stage_w,
                content_stage_h
              )}
            </div>
          )}
          {content_dissolve.active && (
            <div
              key={`content-${content_dissolve.active.key}`}
              data-content-role="active"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 2,
                ...fadeStyle(content_dissolve.activeOpacity, transition_duration_ms)
              }}
            >
              {renderForegroundElements(
                state,
                is_thumbnail,
                mute_media,
                false,
                content_stage_w,
                content_stage_h
              )}
            </div>
          )}
        </div>

        {/* Layer 3: Message */}
        <div
          data-layer="message"
          style={{
            position: 'absolute',
            left: safe_inset_x,
            top: safe_inset_y,
            width: content_stage_w,
            height: content_stage_h,
            zIndex: 2,
            pointerEvents: 'none'
          }}
        >
          {message_dissolve.outgoing && (
            <div
              key={`message-out-${message_dissolve.outgoing.key}`}
              data-message-role="outgoing"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                ...fadeStyle(message_dissolve.outgoingOpacity, transition_duration_ms)
              }}
            >
              {renderMessageBar(message_dissolve.outgoing.payload)}
            </div>
          )}
          {message_dissolve.active && (
            <div
              key={`message-${message_dissolve.active.key}`}
              data-message-role="active"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 2,
                ...fadeStyle(message_dissolve.activeOpacity, transition_duration_ms)
              }}
            >
              {renderMessageBar(state)}
            </div>
          )}
        </div>

        {/* Layer 4: Overlays */}
        <div
          data-layer="overlays"
          style={{
            position: 'absolute',
            left: safe_inset_x,
            top: safe_inset_y,
            width: content_stage_w,
            height: content_stage_h,
            zIndex: 3,
            pointerEvents: 'none'
          }}
        >
          {overlays_dissolve.outgoing && (
            <div
              key={`overlays-out-${overlays_dissolve.outgoing.key}`}
              data-overlays-role="outgoing"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                ...fadeStyle(overlays_dissolve.outgoingOpacity, transition_duration_ms)
              }}
            >
              {renderOverlayItems(overlays_dissolve.outgoing.payload, now_epoch_ms)}
            </div>
          )}
          {overlays_dissolve.active && (
            <div
              key={`overlays-${overlays_dissolve.active.key}`}
              data-overlays-role="active"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 2,
                ...fadeStyle(overlays_dissolve.activeOpacity, transition_duration_ms)
              }}
            >
              {renderOverlayItems(state, now_epoch_ms)}
            </div>
          )}
        </div>

        {/* Logo Show State Override */}
        {logo_dissolve.outgoing && (
          <div
            key="logo-out"
            data-testid="output-logo-layer-outgoing"
            data-logo-role="outgoing"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#0D0B08',
              ...fadeStyle(logo_dissolve.outgoingOpacity, transition_duration_ms)
            }}
          >
            {renderLogoContent(logo_dissolve.outgoing.payload, is_thumbnail, mute_media)}
          </div>
        )}
        {logo_dissolve.active && (
          <div
            key="logo"
            data-testid="output-logo-layer"
            data-logo-role="active"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#0D0B08',
              ...fadeStyle(logo_dissolve.activeOpacity, transition_duration_ms)
            }}
          >
            {renderLogoContent(state, is_thumbnail, mute_media)}
          </div>
        )}

        {/* Black Show State Override */}
        {black_dissolve.outgoing && (
          <div
            key="black-out"
            data-testid="output-black-layer-outgoing"
            data-black-role="outgoing"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 5,
              backgroundColor: '#000000',
              ...fadeStyle(black_dissolve.outgoingOpacity, transition_duration_ms)
            }}
          />
        )}
        {black_dissolve.active && (
          <div
            key="black"
            data-testid="output-black-layer"
            data-black-role="active"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 5,
              backgroundColor: '#000000',
              ...fadeStyle(black_dissolve.activeOpacity, transition_duration_ms)
            }}
          />
        )}
      </div>
    </div>
  );
}
