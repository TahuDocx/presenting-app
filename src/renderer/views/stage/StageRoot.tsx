/**
 * renderer/views/stage/StageRoot -- Stage Display window root rendering a StageLayout (current, next, clock, countdown, timer, message, text).
 * Layer: renderer/views/stage  Rank: 5  (composes render/stage-helpers, render/group-colors, model/data/output; NEVER imports stores)
 * Invariant: Pure render sink — mirrors OutputState via IPC pushes (newest rev wins), computes clock/timers locally with zero per-second IPC.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_STAGE_LAYOUT } from '../../../shared/types';
import type { OutputState, SlideContent, StageItem, StageLayout } from '../../../shared/types';
import { fetchOutputState, subscribeOutputState } from '../../model/data/output';
import { getSectionColorVar } from '../../render/group-colors';
import { formatLocaleClock, formatStageTimer } from '../../render/stage-helpers';

const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;

export interface StageRootProps {
  layout?: StageLayout;
  /** Optional locale override for deterministic clock testing (defaults to OS locale). */
  locale?: string;
}

const ROOT_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#000000',
  color: '#FFFFFF',
  cursor: 'none',
  overflow: 'hidden',
  userSelect: 'none',
  WebkitAppRegion: 'drag'
} as CSSProperties;

const CARD_BASE_STYLE: CSSProperties = {
  position: 'absolute',
  boxSizing: 'border-box',
  borderRadius: 20,
  backgroundColor: '#13110D',
  border: '2px solid #2B2622',
  padding: '28px 36px',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  fontFamily: 'Inter, system-ui, sans-serif'
};

function computeStageScale(width: number, height: number): number {
  if (width <= 0) {
    return 1;
  }
  if (height <= 0) {
    return width / STAGE_WIDTH;
  }
  return Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT);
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

function renderSectionBadge(label?: string, section_type?: string, dimmed = false): ReactNode {
  if (!label) {
    return null;
  }
  const color = section_type ? getSectionColorVar(section_type) : '#474339';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '8px 18px',
        borderRadius: 10,
        backgroundColor: color,
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        flexShrink: 0,
        opacity: dimmed ? 0.45 : 1,
        filter: dimmed ? 'grayscale(0.75)' : undefined
      }}
    >
      {label}
    </span>
  );
}

function renderStageItem(
  item: StageItem,
  output_state: OutputState | null,
  now_epoch_ms: number,
  locale?: string
): ReactNode {
  const box_style: CSSProperties = {
    ...CARD_BASE_STYLE,
    left: item.x * STAGE_WIDTH,
    top: item.y * STAGE_HEIGHT,
    width: item.w * STAGE_WIDTH,
    height: item.h * STAGE_HEIGHT,
    ...(item.fill ? { backgroundColor: item.fill } : {}),
    ...(item.borderColor ? { border: `2px solid ${item.borderColor}` } : {}),
    ...(item.radius !== undefined ? { borderRadius: item.radius } : {})
  };

  switch (item.kind) {
    case 'current': {
      const content = output_state?.content;
      const is_override_hidden = Boolean(
        output_state && (output_state.showState === 'black' || output_state.showState === 'logo')
      );
      const is_clear_mode = Boolean(
        output_state &&
          !is_override_hidden &&
          (output_state.showState === 'clear' || output_state.cleared.content)
      );
      // In Clear mode, keep current lyrics visible but grayed out so leaders stay oriented while
      // seeing clearly that audience text is off-air.
      const lines = output_state && !is_override_hidden ? extractLines(content) : [];
      const base_counter =
        content?.slideNumber && content?.totalSlides
          ? `CURRENT · SLIDE ${content.slideNumber} OF ${content.totalSlides}`
          : 'CURRENT';
      const slide_counter = is_override_hidden
        ? `CURRENT · ${output_state!.showState.toUpperCase()}`
        : is_clear_mode
          ? `${base_counter} · CLEARED`
          : base_counter;

      return (
        <section
          key={item.id}
          data-testid="stage-item-current"
          data-cleared={String(is_clear_mode)}
          style={{
            ...box_style,
            border: is_clear_mode || is_override_hidden ? '3px solid #3B362F' : '3px solid #EC9C14',
            gap: 24
          }}
        >
          <header
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16
            }}
          >
            <span
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: is_clear_mode || is_override_hidden ? '#81796A' : '#F2BB2D',
                textTransform: 'uppercase'
              }}
            >
              {slide_counter}
            </span>
            {renderSectionBadge(content?.sectionLabel, content?.sectionType, is_clear_mode)}
          </header>
          <div
            style={{
              flex: '1 1 auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              fontSize: item.style?.fontSize ?? 64,
              fontWeight: item.style?.fontWeight ?? 700,
              lineHeight: item.style?.lineHeight ?? 1.24,
              color: is_clear_mode ? '#736E66' : (item.style?.color ?? '#FFFFFF'),
              opacity: is_clear_mode ? 0.6 : 1,
              textAlign: item.style?.align ?? 'left'
            }}
          >
            {lines.length > 0 ? (
              lines.map((line, idx) => <div key={idx}>{line}</div>)
            ) : (
              <div style={{ color: '#5B574A', fontWeight: 500, fontSize: 40 }}>
                {output_state?.showState === 'black'
                  ? 'Output Black'
                  : output_state?.showState === 'logo'
                    ? 'Output Logo'
                    : is_clear_mode
                      ? 'Lyrics Cleared'
                      : 'Waiting for slide…'}
              </div>
            )}
            {content?.reference && lines.length > 0 && (
              <div
                style={{
                  fontSize: 32,
                  color: is_clear_mode ? '#5B574A' : '#ACA59A',
                  fontWeight: 500,
                  marginTop: 12
                }}
              >
                {content.reference}
              </div>
            )}
          </div>
        </section>
      );
    }

    case 'next': {
      const next_preview = output_state?.nextPreview;
      const next_lines = extractLines(next_preview);
      const next_item_title = output_state?.nextItemTitle;
      return (
        <section
          key={item.id}
          data-testid="stage-item-next"
          style={{
            ...box_style,
            justifyContent: 'space-between',
            gap: 20
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, minHeight: 0, flex: 1 }}>
            <header
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: '#ACA59A',
                  textTransform: 'uppercase'
                }}
              >
                {item.label ?? 'NEXT'}
              </span>
              {renderSectionBadge(next_preview?.sectionLabel, next_preview?.sectionType)}
            </header>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: item.style?.fontSize ?? 40,
                fontWeight: item.style?.fontWeight ?? 500,
                lineHeight: item.style?.lineHeight ?? 1.32,
                color: next_preview?.isNextItemPreview ? '#F2BB2D' : '#D8D5CF'
              }}
            >
              {next_lines.length > 0 ? (
                next_lines.map((line, idx) => <div key={idx}>{line}</div>)
              ) : (
                <div style={{ color: '#5B574A', fontSize: 30 }}>End of deck</div>
              )}
            </div>
          </div>

          {next_item_title && !next_preview?.isNextItemPreview && (
            <div
              style={{
                padding: '18px 22px',
                borderRadius: 14,
                backgroundColor: '#1E1B15',
                border: '1px solid #2B2622',
                color: '#EC9C14',
                fontSize: 24,
                fontWeight: 600
              }}
            >
              {`Next item: ${next_item_title}`}
            </div>
          )}
        </section>
      );
    }

    case 'clock': {
      const clock_timer = output_state?.timers.find((timer) => timer.kind === 'clock');
      const clock_text = formatLocaleClock(
        new Date(now_epoch_ms),
        locale,
        clock_timer?.clockFormat
      );
      return (
        <section
          key={item.id}
          data-testid="stage-item-clock"
          style={{ ...box_style, justifyContent: 'space-between' }}
        >
          <span
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: '#81796A',
              textTransform: 'uppercase'
            }}
          >
            {item.label ?? 'CLOCK'}
          </span>
          <div
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontVariantNumeric: 'tabular-nums',
              fontSize: item.style?.fontSize ?? 62,
              fontWeight: 700,
              color: '#FFFFFF',
              lineHeight: 1.05,
              whiteSpace: 'nowrap'
            }}
          >
            {clock_text}
          </div>
        </section>
      );
    }

    case 'countdown': {
      const stage_countdowns =
        output_state?.timers.filter(
          (timer) => (timer.kind === 'countdown' || timer.kind === 'countdownTo') && timer.showOnStage
        ) ?? [];
      const countdown_timer =
        stage_countdowns.find((t) => t.status === 'running') ?? stage_countdowns[0];
      const formatted = formatStageTimer(countdown_timer, now_epoch_ms);
      return (
        <section
          key={item.id}
          data-testid="stage-item-countdown"
          style={{
            ...box_style,
            border: formatted.isOverrun ? '2px solid #E84B4B' : '2px solid #92400E',
            justifyContent: 'space-between'
          }}
        >
          <span
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: formatted.isOverrun ? '#F37676' : '#EC9C14',
              textTransform: 'uppercase'
            }}
          >
            {item.label ?? 'COUNTDOWN'}
          </span>
          <div
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontVariantNumeric: 'tabular-nums',
              fontSize: item.style?.fontSize ?? 78,
              fontWeight: 700,
              color: formatted.isOverrun ? '#F37676' : '#F59E0B',
              lineHeight: 1.05
            }}
          >
            {formatted.text}
          </div>
        </section>
      );
    }

    case 'timer': {
      const elapsed_timer = output_state?.timers.find(
        (timer) => timer.kind === 'elapsed' && timer.showOnStage
      );
      const formatted = formatStageTimer(elapsed_timer, now_epoch_ms);
      const is_blinking = formatted.isOverrun && formatted.isRunning;
      return (
        <section
          key={item.id}
          data-testid="stage-item-timer"
          data-overrun={String(formatted.isOverrun)}
          data-blinking={String(is_blinking)}
          style={{
            ...box_style,
            ...(formatted.isOverrun ? { border: '2px solid #E84B4B' } : {}),
            justifyContent: 'space-between'
          }}
        >
          <span
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: formatted.isOverrun ? '#F37676' : '#81796A',
              textTransform: 'uppercase'
            }}
          >
            {item.label ?? 'ELAPSED TIMER'}
          </span>
          <div
            className={is_blinking ? 'timer-alert-blinking' : undefined}
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontVariantNumeric: 'tabular-nums',
              fontSize: item.style?.fontSize ?? 78,
              fontWeight: 700,
              color: formatted.isOverrun ? '#F37676' : '#29BE60',
              lineHeight: 1.05
            }}
          >
            {formatted.text}
          </div>
        </section>
      );
    }

    case 'message': {
      const live_msg =
        output_state?.message?.visible && !output_state.cleared.message
          ? output_state.message.text
          : output_state?.content.notes?.trim() || '';
      return (
        <section
          key={item.id}
          data-testid="stage-item-message"
          style={{
            ...box_style,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 24,
            padding: '18px 28px',
            backgroundColor: '#3A1E08',
            border: '2px solid #B45309'
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '10px 18px',
              borderRadius: 10,
              backgroundColor: '#F59E0B',
              color: '#0D0B08',
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              flexShrink: 0
            }}
          >
            {item.label ?? 'SPEAKER CUE'}
          </span>
          <span
            style={{
              fontSize: item.style?.fontSize ?? 30,
              fontWeight: 600,
              color: live_msg ? '#FAFAF9' : '#ACA59A',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {live_msg || 'No speaker cue'}
          </span>
        </section>
      );
    }

    case 'text':
      return (
        <section
          key={item.id}
          data-testid="stage-item-text"
          style={{
            ...box_style,
            justifyContent: 'center',
            padding: '12px 24px',
            fontSize: item.style?.fontSize ?? 28,
            fontWeight: item.style?.fontWeight ?? 600,
            color: item.style?.color ?? '#D8D5CF',
            textAlign: item.style?.align ?? 'left'
          }}
        >
          {item.text ?? item.label ?? ''}
        </section>
      );
  }
}

/**
 * Mount the Stage Display window: fetches the OutputState mirror once, subscribes to `output:state` pushes
 * (newest `rev` wins), and ticks a local 1s interval for OS-locale clock and anchor-timestamp timers.
 */
export function StageRoot({ layout = DEFAULT_STAGE_LAYOUT, locale }: StageRootProps) {
  const [output_state, setOutputState] = useState<OutputState | null>(null);
  const [now_epoch_ms, setNowEpochMs] = useState<number>(() => Date.now());
  const container_ref = useRef<HTMLDivElement | null>(null);
  const [stage_scale, setStageScale] = useState<number>(1);

  useEffect(() => {
    let is_active = true;
    const accept = (next_state: OutputState): void => {
      setOutputState((prev) => (prev && prev.rev > next_state.rev ? prev : next_state));
      setNowEpochMs(Date.now());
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

  const active_layout = output_state?.stageLayout ?? layout;

  return (
    <div ref={container_ref} data-testid="stage-root" style={ROOT_STYLE}>
      <div
        style={{
          width: 'min(100vw, calc(100vh * 16 / 9))',
          aspectRatio: '16 / 9',
          position: 'relative',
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
          {active_layout.items.map((item) =>
            renderStageItem(item, output_state, now_epoch_ms, locale)
          )}
        </div>
      </div>
    </div>
  );
}
