/**
 * renderer/views/confidence/ConfidenceRoot -- Dedicated musician Confidence Display window root matching FigCraft #4080.
 * Layer: renderer/views/confidence  Rank: 5  (composes render/stage-helpers, render/group-colors, model/data/*; NEVER imports stores)
 * Invariant: Pure render sink — mirrors OutputState (newest rev wins), loads confidencelayouts/default.json, dims lyrics in Clear mode.
 */
import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIDENCE_LAYOUT } from '../../../shared/types';
import type { ConfidenceLayout, OutputState, SlideContent } from '../../../shared/types';
import { fetchConfidenceLayout } from '../../model/data/confidence-layouts';
import { fetchOutputState, subscribeOutputState } from '../../model/data/output';
import { getSectionColorVar } from '../../render/group-colors';
import { formatLocaleClock, formatStageTimer } from '../../render/stage-helpers';

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;

export interface ConfidenceRootProps {
  layoutOverride?: ConfidenceLayout;
  /** Optional locale override for deterministic clock testing when no stage countdown is active. */
  locale?: string;
}

const ROOT_BASE_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#FFFFFF',
  cursor: 'none',
  overflow: 'hidden',
  userSelect: 'none',
  WebkitAppRegion: 'drag'
} as CSSProperties;

function computeCanvasScale(width: number, height: number): number {
  if (width <= 0) {
    return 1;
  }
  if (height <= 0) {
    return width / CANVAS_WIDTH;
  }
  return Math.min(width / CANVAS_WIDTH, height / CANVAS_HEIGHT);
}

function extractLines(content: SlideContent | undefined): string[] {
  if (!content) {
    return [];
  }
  if (content.verseSpans && content.verseSpans.length > 0) {
    return content.verseSpans.map((span) =>
      span.verseNumber !== undefined ? `${span.verseNumber} ${span.text}` : span.text
    );
  }
  return content.lines;
}

/**
 * Mount the Confidence Display window: loads `confidencelayouts/default.json`, fetches the OutputState
 * mirror once, subscribes to `output:state` pushes (newest `rev` wins), and renders the FigCraft `#4080`
 * high-contrast musician layout with Clear-mode dimming and a local 1s timer tick.
 */
export function ConfidenceRoot({ layoutOverride, locale }: ConfidenceRootProps) {
  const [layout, setLayout] = useState<ConfidenceLayout>(
    () => layoutOverride ?? DEFAULT_CONFIDENCE_LAYOUT
  );
  const [output_state, setOutputState] = useState<OutputState | null>(null);
  const [now_epoch_ms, setNowEpochMs] = useState<number>(() => Date.now());
  const container_ref = useRef<HTMLDivElement | null>(null);
  const [canvas_scale, setCanvasScale] = useState<number>(1);

  useEffect(() => {
    if (layoutOverride) {
      setLayout(layoutOverride);
      return;
    }
    let is_active = true;
    void fetchConfidenceLayout().then((loaded) => {
      if (is_active) {
        setLayout(loaded);
      }
    });
    return () => {
      is_active = false;
    };
  }, [layoutOverride]);

  useEffect(() => {
    let is_active = true;
    const accept = (next_state: OutputState): void => {
      setOutputState((prev) => (prev && prev.rev > next_state.rev ? prev : next_state));
    };
    const unsubscribe = subscribeOutputState(accept);
    void fetchOutputState().then((mirror) => {
      if (is_active && mirror) {
        accept(mirror);
      }
    });
    return () => {
      is_active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const tick = setInterval(() => {
      setNowEpochMs(Date.now());
    }, 1000);
    return () => {
      clearInterval(tick);
    };
  }, []);

  useEffect(() => {
    const host = container_ref.current;
    if (!host) {
      return;
    }
    const updateScale = (): void => {
      const rect = host.getBoundingClientRect();
      setCanvasScale(computeCanvasScale(rect.width, rect.height));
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
      setCanvasScale(computeCanvasScale(entry.contentRect.width, entry.contentRect.height));
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
    };
  }, []);

  const content = output_state?.content;
  const is_override_hidden = Boolean(
    output_state && (output_state.showState === 'black' || output_state.showState === 'logo')
  );
  const is_clear_mode = Boolean(
    output_state &&
      !is_override_hidden &&
      (output_state.showState === 'clear' || output_state.cleared.content)
  );
  const current_lines = output_state && !is_override_hidden ? extractLines(content) : [];
  const next_preview = output_state?.nextPreview;
  const next_lines = extractLines(next_preview);

  const song_meta_parts: string[] = [];
  if (content?.title?.trim()) {
    song_meta_parts.push(content.title.trim());
  }
  if (content?.songKey?.trim()) {
    song_meta_parts.push(`Key of ${content.songKey.trim()}`);
  }
  if (is_clear_mode) {
    song_meta_parts.push('CLEARED');
  } else if (is_override_hidden && output_state) {
    song_meta_parts.push(output_state.showState.toUpperCase());
  }
  const song_meta_text = song_meta_parts.join(' · ');

  const slide_counter_text =
    content?.slideNumber && content?.totalSlides
      ? `Slide ${content.slideNumber} / ${content.totalSlides}`
      : '';

  const stage_countdown = output_state?.timers.find(
    (timer) => (timer.kind === 'countdown' || timer.kind === 'countdownTo') && timer.showOnStage
  );
  const formatted_countdown = stage_countdown
    ? formatStageTimer(stage_countdown, now_epoch_ms)
    : null;
  const clock_timer = output_state?.timers.find((timer) => timer.kind === 'clock');
  const timer_text = formatted_countdown
    ? formatted_countdown.text
    : formatLocaleClock(new Date(now_epoch_ms), locale, clock_timer?.clockFormat);
  const timer_color = formatted_countdown?.isOverrun ? '#F37676' : '#F59E0B';

  const section_badge_color = content?.sectionType
    ? getSectionColorVar(content.sectionType)
    : '#474339';
  const next_heading = next_preview?.sectionLabel
    ? `NEXT · ${next_preview.sectionLabel.toUpperCase()}`
    : 'NEXT';

  return (
    <div
      ref={container_ref}
      data-testid="confidence-root"
      style={{ ...ROOT_BASE_STYLE, backgroundColor: layout.backgroundColor }}
    >
      <div
        style={{
          width: 'min(100vw, calc(100vh * 16 / 9))',
          aspectRatio: '16 / 9',
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: layout.backgroundColor
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            transform: `scale(${canvas_scale})`,
            transformOrigin: 'top left',
            boxSizing: 'border-box',
            padding: '60px 64px 56px',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, system-ui, sans-serif',
            backgroundColor: layout.backgroundColor
          }}
        >
          {layout.showHeader && (
            <header
              data-testid="confidence-header"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 32,
                minHeight: 64,
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 28, minWidth: 0 }}>
                {content?.sectionLabel && (
                  <span
                    data-testid="confidence-section-badge"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '12px 26px',
                      borderRadius: 12,
                      backgroundColor: section_badge_color,
                      color: '#FFFFFF',
                      fontSize: 28,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      flexShrink: 0,
                      opacity: is_clear_mode ? 0.45 : 1,
                      filter: is_clear_mode ? 'grayscale(0.75)' : undefined
                    }}
                  >
                    {content.sectionLabel}
                  </span>
                )}
                {layout.showSongMeta && song_meta_text && (
                  <span
                    data-testid="confidence-song-meta"
                    style={{
                      fontSize: 30,
                      fontWeight: 500,
                      color: '#9A9286',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {song_meta_text}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 32, flexShrink: 0 }}>
                {layout.showSlideCounter && slide_counter_text && (
                  <span
                    data-testid="confidence-slide-counter"
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: 30,
                      fontWeight: 500,
                      color: '#9A9286'
                    }}
                  >
                    {slide_counter_text}
                  </span>
                )}
                {layout.showTimer && (
                  <span
                    data-testid="confidence-timer"
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: 34,
                      fontWeight: 700,
                      color: timer_color
                    }}
                  >
                    {timer_text}
                  </span>
                )}
              </div>
            </header>
          )}

          <main
            data-testid="confidence-current"
            data-cleared={String(is_clear_mode)}
            style={{
              flex: '1 1 auto',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 18,
              padding: '32px 0',
              fontSize: layout.currentFontSize,
              fontWeight: 700,
              lineHeight: 1.24,
              color: is_clear_mode ? '#736E66' : '#FFFFFF',
              opacity: is_clear_mode ? 0.6 : 1,
              overflow: 'hidden'
            }}
          >
            {current_lines.length > 0 ? (
              current_lines.map((line, idx) => <div key={idx}>{line}</div>)
            ) : (
              <div style={{ color: '#5B574A', fontWeight: 500, fontSize: 56 }}>
                {output_state?.showState === 'black'
                  ? 'Output Black'
                  : output_state?.showState === 'logo'
                    ? 'Output Logo'
                    : is_clear_mode
                      ? 'Lyrics Cleared'
                      : 'Waiting for slide…'}
              </div>
            )}
            {content?.reference && current_lines.length > 0 && (
              <div
                style={{
                  fontSize: 36,
                  fontWeight: 500,
                  color: is_clear_mode ? '#5B574A' : '#ACA59A',
                  marginTop: 12
                }}
              >
                {content.reference}
              </div>
            )}
          </main>

          {layout.showNext && (
            <>
              <div
                aria-hidden="true"
                style={{
                  width: '100%',
                  height: 2,
                  backgroundColor: '#2B2622',
                  flexShrink: 0,
                  marginBottom: 34
                }}
              />
              <section
                data-testid="confidence-next"
                style={{
                  flex: '0 0 248px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                  overflow: 'hidden'
                }}
              >
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: '#6E695E',
                    textTransform: 'uppercase'
                  }}
                >
                  {next_heading}
                </span>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    fontSize: layout.nextFontSize,
                    fontWeight: 500,
                    lineHeight: 1.32,
                    color: next_preview?.isNextItemPreview ? '#D99B26' : '#7C756A'
                  }}
                >
                  {next_lines.length > 0 ? (
                    next_lines.map((line, idx) => <div key={idx}>{line}</div>)
                  ) : (
                    <div style={{ color: '#474339', fontSize: 36 }}>End of deck</div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
