/**
 * renderer/render/OutputView -- Fixed 1920x1080 fractional stage renderer.
 * Layer: renderer/render  Rank: 2  (prop-driven; NEVER imports model/stores)
 * Invariant: Preview == Output; Audience windows, inline preview, and thumbnails all render this component.
 */
import type { CSSProperties } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BackgroundSpec, LayoutElement, OutputState, TextStyle, TimerState } from '../../shared/types';
import { diffOutputState } from './output-diff';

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

function buildTextStyle(style: TextStyle): CSSProperties {
  return {
    fontFamily: style.fontFamily ?? 'Inter, system-ui, sans-serif',
    fontSize: style.fontSize ?? 64,
    fontWeight: style.fontWeight ?? 600,
    color: style.color ?? '#FFFFFF',
    textAlign: style.align ?? 'center',
    lineHeight: style.lineHeight ?? 1.25,
    textShadow: style.shadow,
    WebkitTextStroke: style.stroke,
    textTransform: style.uppercase ? 'uppercase' : undefined,
    padding: style.padding ?? 0
  };
}

function formatTimerLabel(timer: TimerState): string {
  if (timer.endMessage) {
    return timer.endMessage;
  }
  const ms = timer.pausedRemainingMs ?? timer.durationMs ?? 0;
  const total_seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total_seconds / 60);
  const seconds = total_seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

interface BackgroundTransitionSlot {
  key: string;
  spec: BackgroundSpec;
}

interface BackgroundTransitionState {
  key: string | null;
  spec: BackgroundSpec | null;
  outgoing: BackgroundTransitionSlot | null;
  incomingReady: boolean;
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
    return (
      <div
        data-testid="thumbnail-video-poster"
        data-src={src ?? ''}
        style={{
          width: '100%',
          height: '100%',
          background: '#14120F',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#ACA59A',
          fontSize: 28,
          fontWeight: 600,
          letterSpacing: '0.06em'
        }}
      >
        VIDEO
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
  mute_media: boolean
) {
  const text_style = buildTextStyle(el.style);

  switch (el.type) {
    case 'content':
      return (
        <div
          data-testid="output-content-lines"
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
                      data-testid="output-verse-number"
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
              data-testid="output-scripture-ref"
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
            display: 'block'
          }}
        />
      ) : null;

    case 'media':
      return renderVideoOrPoster(el.src, is_thumbnail, mute_media, true, 'cover');

    case 'shape':
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: el.fill ?? 'transparent',
            border: el.stroke ? `2px solid ${el.stroke}` : undefined,
            borderRadius: el.radius ?? 0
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
          {visible_timer ? formatTimerLabel(visible_timer) : ''}
        </div>
      );
    }
  }
}

/**
 * Prop-driven 1920x1080 fractional stage renderer shared across Output windows,
 * Control inline preview, and slide thumbnails.
 * Side effect: observes host element resize via ResizeObserver to compute stage scale.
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
  const [prefers_reduced_motion, setPrefersReducedMotion] = useState<boolean>(
    getPrefersReducedMotion
  );

  // Track previous OutputState via ref to assign per-layer keys without re-keying unchanged layers.
  const prev_state_ref = useRef<OutputState | null>(null);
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
  // D23: when no background is actively played (background === null), fall back to resolved emptyBackground (null = blank black).
  const effective_background = state.background ?? state.emptyBackground;
  const transition_duration_ms =
    prefers_reduced_motion || is_thumbnail || state.template.transition.type === 'none'
      ? 0
      : state.template.transition.durationMs;

  const desired_bg_key =
    !is_thumbnail && is_program && effective_background !== null
      ? `${effective_background.kind}:${effective_background.src}:${effective_background.fit ?? 'cover'}:${layer_keys.bg}`
      : null;

  const [bg_transition, setBgTransition] = useState<BackgroundTransitionState>(() => ({
    key: desired_bg_key,
    spec: desired_bg_key ? effective_background : null,
    outgoing: null,
    incomingReady: true
  }));

  if (bg_transition.key !== desired_bg_key) {
    if (desired_bg_key === null || effective_background === null) {
      setBgTransition({
        key: null,
        spec: null,
        outgoing: null,
        incomingReady: true
      });
    } else {
      const prev_slot: BackgroundTransitionSlot | null =
        bg_transition.incomingReady && bg_transition.key && bg_transition.spec
          ? { key: bg_transition.key, spec: bg_transition.spec }
          : bg_transition.outgoing;
      setBgTransition({
        key: desired_bg_key,
        spec: effective_background,
        outgoing: prev_slot,
        incomingReady: prev_slot === null
      });
    }
  }

  const ready_raf_ref = useRef<number | null>(null);
  const markIncomingReady = useCallback((): void => {
    const target_key = bg_transition.key;
    if (bg_transition.incomingReady || !target_key) {
      return;
    }
    if (ready_raf_ref.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(ready_raf_ref.current);
      ready_raf_ref.current = null;
    }
    const commitReady = (): void => {
      ready_raf_ref.current = null;
      setBgTransition((prev) =>
        prev.key !== target_key || prev.incomingReady ? prev : { ...prev, incomingReady: true }
      );
    };
    if (typeof requestAnimationFrame === 'function') {
      ready_raf_ref.current = requestAnimationFrame(commitReady);
    } else {
      commitReady();
    }
  }, [bg_transition.key, bg_transition.incomingReady]);

  useEffect(() => {
    if (!bg_transition.outgoing) {
      return;
    }

    if (!bg_transition.incomingReady) {
      const target_key = bg_transition.key;
      const safety_timer = setTimeout(() => {
        setBgTransition((prev) =>
          prev.key !== target_key || prev.incomingReady ? prev : { ...prev, incomingReady: true }
        );
      }, 500);
      return () => clearTimeout(safety_timer);
    }

    const cleanup_delay = transition_duration_ms > 0 ? transition_duration_ms + 30 : 0;
    const cleanup_timer = setTimeout(() => {
      setBgTransition((prev) => (prev.outgoing ? { ...prev, outgoing: null } : prev));
    }, cleanup_delay);
    return () => clearTimeout(cleanup_timer);
  }, [bg_transition.key, bg_transition.outgoing, bg_transition.incomingReady, transition_duration_ms]);

  useEffect(() => {
    return () => {
      if (ready_raf_ref.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(ready_raf_ref.current);
      }
    };
  }, []);

  const layer_transition_style: CSSProperties = {
    transitionProperty: 'opacity',
    transitionDuration: `${transition_duration_ms}ms`,
    transitionTimingFunction: 'ease-out'
  };

  const active_elements = state.content.elements ?? state.template.elements;
  const sorted_elements = [...active_elements].sort((a, b) => a.z - b.z);
  const visible_timers = state.timers.filter((timer) => timer.showOnOutput);
  const visible_props = (state.props ?? []).filter((prop) => prop.visible);

  let slide_bg_occurrence = 0;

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
        {/* Layer 1: Background */}
        <div
          data-layer="background"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            backgroundColor: '#000000',
            ...layer_transition_style
          }}
        >
          {is_program && effective_background !== null && (
            <div
              key={`bg-${layer_keys.bg}`}
              data-bg-role="active"
              data-bg-source={state.background !== null ? 'played' : 'empty-fallback'}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                opacity: !is_thumbnail && bg_transition.outgoing && !bg_transition.incomingReady ? 0 : 1,
                ...layer_transition_style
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

          {!is_thumbnail && is_program && bg_transition.outgoing !== null && (
            <div
              key={`bg-out-${bg_transition.outgoing.key}`}
              data-bg-role="outgoing"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 0,
                opacity: 1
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
        </div>

        {/* Layer 2: Content */}
        <div
          data-layer="content"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none'
          }}
        >
          {is_program &&
            !state.cleared.content &&
            sorted_elements.map((el) => {
              // D21 (amended) & D22: hide slide-owned isBackground elements when cleared.bg is active,
              // when backgroundPriority is 'media' and a played background is active, or when the
              // slide background is already promoted onto state.background (avoids double rendering).
              if (
                el.isBackground === true &&
                (state.cleared.bg ||
                  (state.backgroundPriority === 'media' && state.background !== null) ||
                  (state.background !== null && state.background.src === el.src))
              ) {
                return null;
              }

              const element_key = el.isBackground
                ? `slide-bg-${layer_keys.slideBg}-${el.src ?? el.id}-${slide_bg_occurrence++}`
                : `content-${layer_keys.content}-${el.id}`;

              return (
                <div
                  key={element_key}
                  style={{
                    position: 'absolute',
                    left: el.x * STAGE_WIDTH,
                    top: el.y * STAGE_HEIGHT,
                    width: el.w * STAGE_WIDTH,
                    height: el.h * STAGE_HEIGHT,
                    zIndex: el.z,
                    opacity: el.opacity ?? 1,
                    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                    ...layer_transition_style
                  }}
                >
                  {renderLayoutElement(el, state, is_thumbnail, mute_media)}
                </div>
              );
            })}
        </div>

        {/* Layer 3: Message */}
        <div
          data-layer="message"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            pointerEvents: 'none'
          }}
        >
          {is_program && !state.cleared.message && state.message?.visible && (
            <div
              key={`message-${layer_keys.message}`}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                ...(state.message.position === 'top' ? { top: 0 } : { bottom: 0 }),
                padding: '20px 48px',
                backgroundColor: 'rgba(13, 11, 8, 0.86)',
                color: '#FAFAF9',
                fontSize: 40,
                fontWeight: 600,
                textAlign: 'center',
                ...layer_transition_style
              }}
            >
              {state.message.text}
            </div>
          )}
        </div>

        {/* Layer 4: Overlays */}
        <div
          data-layer="overlays"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 3,
            pointerEvents: 'none'
          }}
        >
          {is_program && !state.cleared.overlay && (
            <div
              key={`overlays-${layer_keys.overlays}`}
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                ...layer_transition_style
              }}
            >
              {state.alert?.visible && (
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
                  {state.alert.text}
                </div>
              )}

              {visible_timers.length > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: 36,
                    right: 48,
                    display: 'flex',
                    gap: 16
                  }}
                >
                  {visible_timers.map((timer) => (
                    <div
                      key={timer.id}
                      style={{
                        padding: '12px 24px',
                        borderRadius: 10,
                        backgroundColor: 'rgba(13, 11, 8, 0.78)',
                        color: '#FAFAF9',
                        fontFamily: 'monospace',
                        fontSize: 44,
                        fontWeight: 700
                      }}
                    >
                      {formatTimerLabel(timer)}
                    </div>
                  ))}
                </div>
              )}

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
            </div>
          )}
        </div>

        {/* Logo Show State Override */}
        {state.showState === 'logo' && (
          <div
            data-testid="output-logo-layer"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#0D0B08'
            }}
          >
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
          </div>
        )}
      </div>
    </div>
  );
}
