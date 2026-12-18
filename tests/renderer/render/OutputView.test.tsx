/**
 * tests/renderer/render/OutputView -- Component tests for OutputView layers, D21/D22 rules, and D6 media/thumbnail safety.
 * Layer: tests/renderer  Rank: test  (renders OutputView with jsdom + React Testing Library)
 * Invariant: Verifies OutputView strictly obeys OutputState props without store imports.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialOutputState } from '../../../src/shared/types';
import type { LayoutElement, OutputState } from '../../../src/shared/types';
import { OutputView } from '../../../src/renderer/render/OutputView';

/** Same state with transitions disabled so layer swaps are synchronous (used by non-transition tests). */
function instant(state: OutputState): OutputState {
  return { ...state, template: { ...state.template, transition: { type: 'none', durationMs: 0 } } };
}

function makeSlideState(id: string, lines: string[], rev: number, base?: OutputState): OutputState {
  return {
    ...(base ?? createInitialOutputState()),
    content: { id, lines, elements: [makeContentEl()] },
    rev
  };
}

function roleStyle(container: HTMLElement, selector: string): CSSStyleDeclaration {
  const found = container.querySelector(selector);
  expect(found, `missing ${selector}`).not.toBeNull();
  return (found as HTMLElement).style;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function makeSlideMediaBg(src: string): LayoutElement {
  return {
    id: 'slide-bg-el',
    type: 'media',
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    z: 0,
    src,
    isBackground: true,
    style: {}
  };
}

function makeContentEl(): LayoutElement {
  return {
    id: 'slide-content-el',
    type: 'content',
    x: 0.1,
    y: 0.2,
    w: 0.8,
    h: 0.6,
    z: 2,
    style: {
      fontSize: 64,
      color: '#FFFFFF',
      align: 'center'
    }
  };
}

describe('OutputView', () => {
  it('renders_initial_null_background_and_hides_slide_bg_while_keeping_lyrics_on_clear_bg_D21', () => {
    const initial = instant(createInitialOutputState());
    expect(initial.background).toBeNull();
    expect(initial.cleared.bg).toBe(false);

    const { container, rerender } = render(<OutputView state={initial} />);
    const root = screen.getByTestId('output-view');
    expect(root).toHaveAttribute('data-show-state', 'program');
    expect(root).toHaveAttribute('data-thumbnail', 'false');

    const bg_layer = container.querySelector('[data-layer="background"]');
    expect(bg_layer).not.toBeNull();
    expect(bg_layer?.querySelector('img, video')).toBeNull();

    // Slide with its own isBackground element shows it before Clear Background
    const with_slide_bg_state: OutputState = {
      ...initial,
      background: { kind: 'image', src: 'media://played-bg.jpg' },
      content: {
        id: 'song-1',
        lines: ['Holy, holy, holy'],
        elements: [makeSlideMediaBg('media://slide-owned-bg.mp4'), makeContentEl()]
      }
    };
    rerender(<OutputView state={with_slide_bg_state} />);
    expect(container.querySelector('[data-layer="content"] video')).toHaveAttribute(
      'src',
      'media://slide-owned-bg.mp4'
    );

    // Clear Background sets background = null AND cleared.bg = true -> hides both played & slide-owned bg, keeping lyrics!
    const cleared_bg_state: OutputState = {
      ...with_slide_bg_state,
      background: null,
      cleared: { ...with_slide_bg_state.cleared, bg: true }
    };
    rerender(<OutputView state={cleared_bg_state} />);

    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('Holy, holy, holy');
    expect(
      container.querySelector('[data-layer="background"] img, [data-layer="background"] video')
    ).toBeNull();
    expect(container.querySelector('[data-layer="content"] video')).toBeNull();
  });

  it('enforces_D22_backgroundPriority_media_vs_slide_rules', () => {
    const base_content = {
      id: 'slide-d22',
      lines: ['Praise God'],
      elements: [makeSlideMediaBg('media://slide-bg.mp4'), makeContentEl()]
    };

    // 1) backgroundPriority === 'media' AND background !== null => skip isBackground element
    const media_priority_with_bg: OutputState = {
      ...createInitialOutputState('media'),
      background: { kind: 'image', src: 'media://played-bg.jpg' },
      content: base_content
    };
    const { container, rerender } = render(<OutputView state={media_priority_with_bg} />);
    expect(container.querySelector('[data-layer="background"] img')).toHaveAttribute(
      'src',
      'media://played-bg.jpg'
    );
    expect(container.querySelector('[data-layer="content"] video')).toBeNull();

    // 2) backgroundPriority === 'media' AND background === null => render isBackground element
    const media_priority_no_bg: OutputState = {
      ...media_priority_with_bg,
      background: null
    };
    rerender(<OutputView state={media_priority_no_bg} />);
    expect(container.querySelector('[data-layer="content"] video')).toHaveAttribute(
      'src',
      'media://slide-bg.mp4'
    );

    // 3) backgroundPriority === 'slide' AND background !== null => render isBackground element
    const slide_priority_with_bg: OutputState = {
      ...media_priority_with_bg,
      backgroundPriority: 'slide'
    };
    rerender(<OutputView state={slide_priority_with_bg} />);
    expect(container.querySelector('[data-layer="content"] video')).toHaveAttribute(
      'src',
      'media://slide-bg.mp4'
    );
  });

  it('defaults_muteMedia_to_true_and_renders_poster_when_isThumbnail_D6', () => {
    const state: OutputState = {
      ...createInitialOutputState(),
      background: { kind: 'video', src: 'media://loop.mp4', loop: true },
      content: {
        id: 's-media',
        lines: ['Chorus'],
        elements: [makeSlideMediaBg('media://slide-loop.mp4'), makeContentEl()]
      }
    };

    const { container, rerender } = render(<OutputView state={state} />);
    const videos = Array.from(container.querySelectorAll('video'));
    expect(videos).toHaveLength(2);
    for (const video of videos) {
      expect(video.muted).toBe(true);
      expect(video.autoplay).toBe(true);
    }

    rerender(<OutputView state={state} muteMedia={false} />);
    for (const video of Array.from(container.querySelectorAll('video'))) {
      expect(video.muted).toBe(false);
    }

    rerender(<OutputView state={state} isThumbnail />);
    expect(screen.getByTestId('output-view')).toHaveAttribute('data-thumbnail', 'true');
    // D6: a thumbnail shows a static first frame of the video (paused, never autoplaying), not a text placeholder.
    const posters = screen.getAllByTestId('thumbnail-video-poster');
    expect(posters.length).toBeGreaterThanOrEqual(2);
    const frames = Array.from(container.querySelectorAll('video'));
    expect(frames.length).toBeGreaterThanOrEqual(2);
    for (const frame of frames) {
      expect(frame.autoplay).toBe(false);
      expect(frame.muted).toBe(true);
      expect(frame.getAttribute('preload')).toBe('metadata');
      expect(frame.getAttribute('src')).toMatch(/#t=0\.1$/);
    }
    expect(container.querySelector('video')?.getAttribute('src')).toBe('media://loop.mp4#t=0.1');
  });

  it('preserves_background_and_shared_slide_background_dom_nodes_when_only_lyrics_change', () => {
    const state_1: OutputState = {
      ...createInitialOutputState(),
      background: { kind: 'video', src: 'media://global-bg.mp4' },
      content: {
        id: 'slide-1',
        lines: ['Verse 1 Line 1'],
        elements: [makeSlideMediaBg('media://shared-slide-bg.mp4'), makeContentEl()]
      },
      rev: 1
    };

    const { container, rerender } = render(<OutputView state={state_1} />);
    const bg_video_before = container.querySelector('[data-layer="background"] video');
    const slide_bg_video_before = container.querySelector('[data-layer="content"] video');
    expect(bg_video_before).not.toBeNull();
    expect(slide_bg_video_before).not.toBeNull();

    const state_2: OutputState = {
      ...state_1,
      content: {
        id: 'slide-2',
        lines: ['Verse 2 Line 1'],
        elements: [
          { ...makeSlideMediaBg('media://shared-slide-bg.mp4'), id: 'slide-bg-el-2' },
          makeContentEl()
        ]
      },
      rev: 2
    };

    rerender(<OutputView state={state_2} />);
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('Verse 2 Line 1');

    const bg_video_after = container.querySelector('[data-layer="background"] video');
    const slide_bg_video_after = container.querySelector('[data-layer="content"] video');
    expect(bg_video_after).toBe(bg_video_before);
    expect(slide_bg_video_after).toBe(slide_bg_video_before);
  });

  it('handles_showStates_message_overlays_and_all_element_types', () => {
    const state: OutputState = instant({
      ...createInitialOutputState(),
      background: { kind: 'image', src: 'media://sky.png' },
      content: {
        id: 'rich-slide',
        lines: ['Line A'],
        copyright: 'CCLI #12345',
        elements: [
          {
            id: 'shape-1',
            type: 'shape',
            x: 0.05,
            y: 0.05,
            w: 0.2,
            h: 0.1,
            z: 1,
            fill: '#112233',
            stroke: '#FFFFFF',
            radius: 8,
            style: {}
          },
          {
            id: 'text-1',
            type: 'text',
            x: 0.1,
            y: 0.1,
            w: 0.4,
            h: 0.1,
            z: 2,
            text: 'Song Title',
            style: {}
          },
          {
            id: 'img-1',
            type: 'image',
            x: 0.6,
            y: 0.1,
            w: 0.2,
            h: 0.2,
            z: 3,
            src: 'media://badge.png',
            style: {}
          },
          makeContentEl(),
          {
            id: 'copy-1',
            type: 'copyright',
            x: 0.1,
            y: 0.9,
            w: 0.8,
            h: 0.05,
            z: 4,
            style: {}
          }
        ]
      },
      message: {
        text: 'Welcome to church',
        position: 'bottom',
        mode: 'static',
        visible: true
      },
      alert: {
        text: 'Parent needed in Room 2',
        visible: true
      },
      timers: [
        {
          id: 'timer-1',
          kind: 'countdown',
          status: 'running',
          showOnOutput: true,
          showOnStage: true,
          endMessage: '05:00'
        }
      ],
      props: [
        {
          id: 'prop-1',
          label: 'Lower third',
          text: 'Pastor Jane',
          visible: true
        }
      ]
    });

    const { container, rerender } = render(<OutputView state={state} />);
    expect(container.querySelector('[data-layer="content"]')).toHaveTextContent('Song Title');
    expect(container.querySelector('[data-layer="content"]')).toHaveTextContent('CCLI #12345');
    expect(container.querySelector('[data-layer="content"] img')).toHaveAttribute(
      'src',
      'media://badge.png'
    );
    expect(container.querySelector('[data-layer="message"]')).toHaveTextContent(
      'Welcome to church'
    );
    expect(container.querySelector('[data-layer="overlays"]')).toHaveTextContent(
      'Parent needed in Room 2'
    );
    expect(container.querySelector('[data-layer="overlays"]')).toHaveTextContent('Pastor Jane');

    // Clear hides only the slide text (content layer); message and overlays stay on screen
    rerender(<OutputView state={{ ...state, showState: 'clear' }} />);
    expect(screen.getByTestId('output-view')).toHaveAttribute('data-show-state', 'clear');
    expect(screen.queryByTestId('output-content-lines')).toBeNull();
    expect(container.querySelector('[data-layer="message"]')).toHaveTextContent(
      'Welcome to church'
    );
    expect(container.querySelector('[data-layer="overlays"]')).toHaveTextContent('Pastor Jane');

    // Black state
    rerender(<OutputView state={{ ...state, showState: 'black' }} />);
    expect(screen.getByTestId('output-view')).toHaveAttribute('data-show-state', 'black');
    expect(container.querySelector('[data-layer="background"] img')).toBeNull();

    // Logo state
    rerender(<OutputView state={{ ...state, showState: 'logo' }} />);
    expect(screen.getByTestId('output-view')).toHaveAttribute('data-show-state', 'logo');
    expect(screen.getByTestId('output-logo-layer')).toBeInTheDocument();
  });

  it('renders_emptyBackground_fallback_only_when_background_is_null_and_never_suppresses_slide_bg_D23', () => {
    const empty_fallback = {
      kind: 'image' as const,
      src: 'media://logos/church-logo.png',
      fit: 'contain' as const
    };

    const fallback_state: OutputState = instant({
      ...createInitialOutputState('media', empty_fallback),
      content: {
        id: 'slide-d23',
        lines: ['Soli Deo Gloria'],
        elements: [makeSlideMediaBg('media://slide-own-bg.mp4'), makeContentEl()]
      }
    });

    const { container, rerender } = render(<OutputView state={fallback_state} />);
    const bg_wrap = container.querySelector('[data-layer="background"] [data-bg-source]');
    expect(bg_wrap).toHaveAttribute('data-bg-source', 'empty-fallback');
    expect(container.querySelector('[data-layer="background"] img')).toHaveAttribute(
      'src',
      'media://logos/church-logo.png'
    );
    // D22 + D23: emptyBackground never suppresses slide's own isBackground element even with backgroundPriority === 'media'
    expect(container.querySelector('[data-layer="content"] video')).toHaveAttribute(
      'src',
      'media://slide-own-bg.mp4'
    );

    // Played background overrides emptyBackground and suppresses slide-owned isBackground under 'media' priority
    rerender(
      <OutputView
        state={{
          ...fallback_state,
          background: { kind: 'image', src: 'media://played-sky.jpg', fit: 'cover' }
        }}
      />
    );
    expect(container.querySelector('[data-layer="background"] [data-bg-source]')).toHaveAttribute(
      'data-bg-source',
      'played'
    );
    expect(container.querySelector('[data-layer="background"] img')).toHaveAttribute(
      'src',
      'media://played-sky.jpg'
    );
    expect(container.querySelector('[data-layer="content"] video')).toBeNull();

    // showState: 'black' hides emptyBackground too
    rerender(<OutputView state={{ ...fallback_state, showState: 'black' }} />);
    expect(container.querySelector('[data-layer="background"] img')).toBeNull();
  });

  it('avoids_duplicate_video_when_slide_background_is_promoted_to_background_layer', () => {
    const promoted_state: OutputState = {
      ...createInitialOutputState(),
      background: {
        kind: 'video',
        src: 'media://promoted-bg.mp4',
        fit: 'cover',
        muted: true,
        loop: true
      },
      backgroundSource: 'slide',
      content: {
        id: 'slide-promoted',
        lines: ['Soli Deo Gloria'],
        elements: [makeSlideMediaBg('media://promoted-bg.mp4'), makeContentEl()]
      }
    };

    const { container } = render(<OutputView state={promoted_state} />);
    expect(container.querySelectorAll('video')).toHaveLength(1);
    expect(container.querySelector('[data-layer="background"] video')).toHaveAttribute(
      'src',
      'media://promoted-bg.mp4'
    );
    expect(container.querySelector('[data-layer="content"] video')).toBeNull();
  });

  it('holds_previous_background_underneath_during_background_transition_until_incoming_is_ready', () => {
    vi.useFakeTimers();
    try {
      const state_a: OutputState = {
        ...createInitialOutputState(),
        background: {
          kind: 'video',
          src: 'media://bg-a.mp4',
          fit: 'cover',
          muted: true,
          loop: true
        },
        backgroundSource: 'media',
        rev: 1
      };
      const state_b: OutputState = {
        ...state_a,
        background: {
          kind: 'video',
          src: 'media://bg-b.mp4',
          fit: 'cover',
          muted: true,
          loop: true
        },
        rev: 2
      };

      const { container, rerender } = render(<OutputView state={state_a} />);
      const initial_video = container.querySelector('[data-layer="background"] video');
      expect(initial_video).toHaveAttribute('src', 'media://bg-a.mp4');
      if (initial_video) {
        fireEvent.loadedData(initial_video);
      }

      // Switching bg A -> bg B keeps A mounted underneath (outgoing opacity 1) while B decodes at opacity 0
      rerender(<OutputView state={state_b} />);

      const active_wrap = container.querySelector(
        '[data-layer="background"] [data-bg-role="active"]'
      );
      const outgoing_wrap = container.querySelector(
        '[data-layer="background"] [data-bg-role="outgoing"]'
      );
      expect(active_wrap).not.toBeNull();
      expect(outgoing_wrap).not.toBeNull();
      expect((active_wrap as HTMLElement).style.opacity).toBe('0');
      expect((outgoing_wrap as HTMLElement).style.opacity).toBe('1');
      expect(outgoing_wrap?.querySelector('video')).toHaveAttribute('src', 'media://bg-a.mp4');
      // Same DOM node: a remounted <video> reloads from scratch and paints blank frames (visible blink).
      expect(outgoing_wrap?.querySelector('video')).toBe(initial_video);
      expect(active_wrap?.querySelector('video')).toHaveAttribute('src', 'media://bg-b.mp4');

      // Once incoming B decodes & fires loadedData, B fades in cleanly to opacity 1
      const incoming_video = active_wrap?.querySelector('video');
      expect(incoming_video).not.toBeNull();
      act(() => {
        if (incoming_video) {
          fireEvent.loadedData(incoming_video);
        }
        vi.advanceTimersByTime(40);
      });

      expect((active_wrap as HTMLElement).style.opacity).toBe('1');
      // Solid-then-remove: outgoing A stays fully opaque underneath while B fades in on top
      expect((outgoing_wrap as HTMLElement).style.opacity).toBe('1');
      expect((active_wrap as HTMLElement).style.zIndex).toBe('1');
      expect((outgoing_wrap as HTMLElement).style.zIndex).toBe('0');
      expect((active_wrap as HTMLElement).style.transitionDuration).toBe('300ms');

      // After transition duration elapses, outgoing A unmounts cleanly leaving only B
      act(() => {
        vi.advanceTimersByTime(350);
      });
      expect(
        container.querySelector('[data-layer="background"] [data-bg-role="outgoing"]')
      ).toBeNull();
      expect(
        container.querySelector('[data-layer="background"] [data-bg-role="active"] video')
      ).toHaveAttribute('src', 'media://bg-b.mp4');

      // Clearing background fades the previous background out (1 -> 0) instead of snapping, then unmounts
      const live_b_video = container.querySelector('[data-layer="background"] video');
      rerender(<OutputView state={{ ...state_b, background: null, rev: 3 }} />);
      const fading = container.querySelector(
        '[data-layer="background"] [data-bg-role="fading-out"]'
      );
      expect(fading).not.toBeNull();
      expect(fading?.querySelector('video')).toBe(live_b_video);
      expect((fading as HTMLElement).style.opacity).toBe('1');
      act(() => {
        vi.advanceTimersByTime(40);
      });
      expect((fading as HTMLElement).style.opacity).toBe('0');
      act(() => {
        vi.advanceTimersByTime(350);
      });
      expect(container.querySelector('[data-layer="background"] video')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('fades_a_background_in_from_empty_black_after_it_is_decoded_and_painted', () => {
    vi.useFakeTimers();
    const empty = createInitialOutputState();
    const { container, rerender } = render(<OutputView state={empty} />);
    expect(container.querySelector('[data-layer="background"] img')).toBeNull();

    rerender(
      <OutputView
        state={{ ...empty, background: { kind: 'image', src: 'media://sunrise.jpg' }, rev: 1 }}
      />
    );
    const active = container.querySelector('[data-layer="background"] [data-bg-role="active"]');
    expect(active).not.toBeNull();
    expect((active as HTMLElement).style.opacity).toBe('0');
    expect(container.querySelector('[data-bg-role="outgoing"]')).toBeNull();

    act(() => {
      fireEvent.load(active?.querySelector('img') as HTMLImageElement);
      vi.advanceTimersByTime(40);
    });
    expect((active as HTMLElement).style.opacity).toBe('1');
  });

  it('cross_dissolves_text_content_simultaneously_while_unchanged_backgrounds_stay_mounted', () => {
    vi.useFakeTimers();
    const base: OutputState = {
      ...createInitialOutputState(),
      background: { kind: 'video', src: 'media://global-bg.mp4' },
      backgroundSource: 'media'
    };
    const state_1 = makeSlideState('slide-1', ['Verse 1 Line'], 1, base);
    const { container, rerender } = render(<OutputView state={state_1} />);
    const bg_before = container.querySelector('[data-layer="background"] video');
    expect(bg_before).not.toBeNull();
    expect(container.querySelector('[data-content-role="outgoing"]')).toBeNull();
    expect(roleStyle(container, '[data-content-role="active"]').opacity).toBe('1');

    rerender(<OutputView state={makeSlideState('slide-2', ['Verse 2 Line'], 2, base)} />);
    const outgoing = '[data-content-role="outgoing"]';
    const active = '[data-content-role="active"]';
    expect(container.querySelector(outgoing)).toHaveTextContent('Verse 1 Line');
    expect(container.querySelector(active)).toHaveTextContent('Verse 2 Line');
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('Verse 2 Line');
    expect(roleStyle(container, outgoing).opacity).toBe('1');
    expect(roleStyle(container, active).opacity).toBe('0');
    expect(roleStyle(container, outgoing).transitionDuration).toBe('300ms');
    expect(roleStyle(container, active).transitionDuration).toBe('300ms');

    act(() => {
      vi.advanceTimersByTime(40);
    });
    // Same period: incoming 0 -> 1 while outgoing 1 -> 0
    expect(roleStyle(container, outgoing).opacity).toBe('0');
    expect(roleStyle(container, active).opacity).toBe('1');

    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(container.querySelector(outgoing)).toBeNull();
    expect(container.querySelector('[data-layer="background"] video')).toBe(bg_before);
  });

  it('keeps_played_and_slide_owned_backgrounds_visible_while_clear_hides_text', () => {
    const live: OutputState = {
      ...makeSlideState('slide-1', ['Amazing grace'], 1),
      background: { kind: 'image', src: 'media://played-bg.png', fit: 'cover' },
      backgroundSource: 'media'
    };
    const { container, rerender } = render(<OutputView state={instant(live)} />);
    rerender(<OutputView state={instant({ ...live, showState: 'clear', rev: 2 })} />);

    const bg_img = container.querySelector('[data-layer="background"] [data-bg-role="active"] img');
    expect(bg_img).toHaveAttribute('src', 'media://played-bg.png');
    expect((bg_img?.parentElement as HTMLElement).style.opacity).toBe('1');
    expect(screen.queryByTestId('output-content-lines')).toBeNull();
  });

  it('fades_content_out_on_clear_and_back_in_when_programmed_again', () => {
    vi.useFakeTimers();
    const live = makeSlideState('slide-1', ['Amazing grace'], 1);
    const { container, rerender } = render(<OutputView state={live} />);

    rerender(<OutputView state={{ ...live, showState: 'clear', rev: 2 }} />);
    expect(roleStyle(container, '[data-content-role="outgoing"]').opacity).toBe('1');
    expect(container.querySelector('[data-content-role="active"]')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(40);
    });
    expect(roleStyle(container, '[data-content-role="outgoing"]').opacity).toBe('0');
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(container.querySelector('[data-content-role]')).toBeNull();

    rerender(<OutputView state={{ ...live, showState: 'program', rev: 3 }} />);
    expect(roleStyle(container, '[data-content-role="active"]').opacity).toBe('0');
    act(() => {
      vi.advanceTimersByTime(40);
    });
    expect(roleStyle(container, '[data-content-role="active"]').opacity).toBe('1');
  });

  it('fades_black_over_held_layers_then_reveals_instantly_under_the_fading_black_overlay', () => {
    vi.useFakeTimers();
    const live = makeSlideState('slide-1', ['Holy holy holy'], 1);
    const { container, rerender } = render(<OutputView state={live} />);

    rerender(<OutputView state={{ ...live, showState: 'black', rev: 2 }} />);
    expect(roleStyle(container, '[data-black-role="active"]').opacity).toBe('0');
    // Held: lyrics stay fully opaque beneath the fading black so there is no brightness dip
    expect(roleStyle(container, '[data-content-role="outgoing"]').opacity).toBe('1');
    act(() => {
      vi.advanceTimersByTime(40);
    });
    expect(screen.getByTestId('output-black-layer').style.opacity).toBe('1');
    expect(roleStyle(container, '[data-content-role="outgoing"]').opacity).toBe('1');
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(container.querySelector('[data-content-role]')).toBeNull();

    // Leaving black: lyrics appear immediately underneath while the black overlay fades 1 -> 0
    rerender(<OutputView state={{ ...live, showState: 'program', rev: 3 }} />);
    expect(roleStyle(container, '[data-content-role="active"]').opacity).toBe('1');
    expect(roleStyle(container, '[data-black-role="outgoing"]').opacity).toBe('1');
    act(() => {
      vi.advanceTimersByTime(40);
    });
    expect(roleStyle(container, '[data-black-role="outgoing"]').opacity).toBe('0');
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(container.querySelector('[data-black-role]')).toBeNull();
  });

  it('renders_configured_logoMedia_or_fallback_badge_with_a_logo_fade', () => {
    vi.useFakeTimers();
    const live = makeSlideState('slide-1', ['Hello'], 1);
    const { container, rerender } = render(<OutputView state={live} />);

    rerender(<OutputView state={{ ...live, showState: 'logo', rev: 2 }} />);
    const badge_layer = screen.getByTestId('output-logo-layer');
    expect(badge_layer).toHaveTextContent('LOGO');
    expect(badge_layer.style.opacity).toBe('0');
    act(() => {
      vi.advanceTimersByTime(40);
    });
    expect(screen.getByTestId('output-logo-layer').style.opacity).toBe('1');

    rerender(
      <OutputView
        state={{
          ...live,
          showState: 'logo',
          logoMedia: { kind: 'image', src: 'media://church-logo.png', fit: 'contain' },
          rev: 3
        }}
      />
    );
    act(() => {
      vi.advanceTimersByTime(400);
    });
    const logo_img = container.querySelector('[data-testid="output-logo-layer"] img');
    expect(logo_img).toHaveAttribute('src', 'media://church-logo.png');
    expect((logo_img as HTMLImageElement).style.objectFit).toBe('contain');
  });

  it('skips_all_fades_for_transition_none_reduced_motion_and_thumbnails', () => {
    const slide_a = makeSlideState('slide-a', ['A line'], 1);
    const slide_b = makeSlideState('slide-b', ['B line'], 2);

    // transition type none
    const none_view = render(<OutputView state={instant(slide_a)} />);
    none_view.rerender(<OutputView state={instant(slide_b)} />);
    expect(none_view.container.querySelector('[data-content-role="outgoing"]')).toBeNull();
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('B line');
    none_view.unmount();

    // thumbnails never animate
    const thumb_view = render(<OutputView state={slide_a} isThumbnail />);
    thumb_view.rerender(<OutputView state={slide_b} isThumbnail />);
    expect(thumb_view.container.querySelector('[data-content-role="outgoing"]')).toBeNull();
    thumb_view.unmount();

    // prefers-reduced-motion
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {}
    }));
    const reduced_view = render(<OutputView state={slide_a} />);
    reduced_view.rerender(<OutputView state={slide_b} />);
    expect(reduced_view.container.querySelector('[data-content-role="outgoing"]')).toBeNull();
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('B line');
  });

  it('renders_logo_layer_while_idleOutput_is_logo_and_clears_when_live', () => {
    const idle_logo = instant(
      createInitialOutputState(
        'slide',
        null,
        { kind: 'image', src: 'media://startup-logo.png', fit: 'contain' },
        'logo'
      )
    );
    const { container, rerender } = render(<OutputView state={idle_logo} />);
    const logo_layer = screen.getByTestId('output-logo-layer');
    expect(logo_layer.querySelector('img')).toHaveAttribute('src', 'media://startup-logo.png');

    // Black override still takes precedence over idleOutput='logo'.
    rerender(<OutputView state={{ ...idle_logo, showState: 'black', rev: 1 }} />);
    expect(screen.getByTestId('output-black-layer')).toBeInTheDocument();
    expect(container.querySelector('[data-testid="output-logo-layer"]')).toBeNull();

    // Presenting content clears idleOutput -> logo disappears and slide text renders.
    rerender(
      <OutputView
        state={{
          ...idle_logo,
          idleOutput: null,
          content: { id: 's-live', lines: ['First Slide'], elements: [makeContentEl()] },
          rev: 2
        }}
      />
    );
    expect(container.querySelector('[data-testid="output-logo-layer"]')).toBeNull();
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('First Slide');

    // Thumbnails never show the startup idle logo overlay.
    const thumb = render(<OutputView state={idle_logo} isThumbnail />);
    expect(thumb.container.querySelector('[data-testid="output-logo-layer"]')).toBeNull();
  });

  it('auto_shrinks_overflowing_content_down_to_minSize_and_insets_foreground_by_safeAreaPct', () => {
    const base = instant(createInitialOutputState('slide', null, null, null, 5));
    const long_lines = Array.from(
      { length: 8 },
      () => 'For God so loved the world that He gave His only begotten Son'
    );
    const state: OutputState = {
      ...base,
      background: { kind: 'image', src: 'media://full-bleed.jpg', fit: 'cover' },
      content: {
        id: 'long-slide',
        lines: long_lines,
        elements: [
          {
            id: 'small-box',
            type: 'content',
            x: 0.1,
            y: 0.2,
            w: 0.4,
            h: 0.25,
            z: 1,
            style: {
              fontFamily: 'Inter, sans-serif',
              fontSize: 64,
              lineHeight: 1.25,
              autoShrink: true,
              minSize: 16
            }
          }
        ]
      }
    };

    const { container } = render(<OutputView state={state} />);
    const content_lines = screen.getByTestId('output-content-lines');
    const rendered_size = Number.parseFloat(content_lines.style.fontSize);
    expect(rendered_size).toBeGreaterThanOrEqual(16);
    expect(rendered_size).toBeLessThan(64);

    // Safe area 5% insets content layer (left: 96px, top: 54px) while background remains full-bleed (inset: 0).
    const content_layer = container.querySelector('[data-layer="content"]') as HTMLElement;
    const bg_layer = container.querySelector('[data-layer="background"]') as HTMLElement;
    expect(content_layer.getAttribute('data-safe-area-pct')).toBe('5');
    expect(content_layer.style.left).toBe('96px');
    expect(content_layer.style.top).toBe('54px');
    expect(bg_layer.style.left).toBe('0px');
  });

  it('skips_hidden_elements_and_renders_shape_and_image_shadow_radius_and_stroke_M23', () => {
    const base = instant(createInitialOutputState());
    const state: OutputState = {
      ...base,
      content: {
        id: 'rich-slide',
        lines: ['Sermon Title'],
        elements: [
          {
            id: 'backdrop-shape',
            type: 'shape',
            x: 0.1,
            y: 0.2,
            w: 0.8,
            h: 0.6,
            z: 1,
            fill: 'rgba(13, 11, 8, 0.72)',
            stroke: '#F59E0B',
            shadow: '0 12px 32px rgba(0, 0, 0, 0.5)',
            radius: 18,
            style: {}
          },
          {
            id: 'accent-image',
            type: 'image',
            x: 0.15,
            y: 0.25,
            w: 0.3,
            h: 0.4,
            z: 2,
            src: 'media:///sermon-art.png',
            radius: 12,
            shadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
            style: {}
          },
          {
            id: 'hidden-badge',
            type: 'text',
            x: 0.15,
            y: 0.08,
            w: 0.5,
            h: 0.1,
            z: 3,
            hidden: true,
            text: 'SECRET HIDDEN BADGE',
            style: { fontSize: 32, color: '#FFFFFF' }
          },
          {
            id: 'visible-text',
            type: 'text',
            x: 0.5,
            y: 0.3,
            w: 0.35,
            h: 0.3,
            z: 4,
            text: 'Line A\nLine B',
            style: { fontSize: 40, color: '#FFFFFF' }
          }
        ]
      }
    };

    const { container } = render(<OutputView state={state} />);
    expect(screen.queryByText('SECRET HIDDEN BADGE')).toBeNull();
    expect(container.querySelector('[data-element-id="hidden-badge"]')).toBeNull();

    const shape_wrap = container.querySelector('[data-element-id="backdrop-shape"]') as HTMLElement;
    expect(shape_wrap).not.toBeNull();
    const shape_node = shape_wrap.firstElementChild as HTMLElement;
    expect(shape_node.style.boxShadow).toBe('0 12px 32px rgba(0, 0, 0, 0.5)');
    expect(shape_node.style.borderRadius).toBe('18px');

    const img_wrap = container.querySelector('[data-element-id="accent-image"]') as HTMLElement;
    expect(img_wrap).not.toBeNull();
    const img_node = img_wrap.querySelector('img') as HTMLImageElement;
    expect(img_node).toHaveAttribute('src', 'media:///sermon-art.png');
    expect(img_node.style.borderRadius).toBe('12px');
    expect(img_node.style.boxShadow).toBe('0 8px 24px rgba(0, 0, 0, 0.4)');
  });
});
