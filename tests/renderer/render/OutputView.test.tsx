/**
 * tests/renderer/render/OutputView -- Component tests for OutputView layers, D21/D22 rules, and D6 media/thumbnail safety.
 * Layer: tests/renderer  Rank: test  (renders OutputView with jsdom + React Testing Library)
 * Invariant: Verifies OutputView strictly obeys OutputState props without store imports.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createInitialOutputState } from '../../../src/shared/types';
import type { LayoutElement, OutputState } from '../../../src/shared/types';
import { OutputView } from '../../../src/renderer/render/OutputView';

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
    const initial = createInitialOutputState();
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
    expect(container.querySelector('[data-layer="background"] img, [data-layer="background"] video')).toBeNull();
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
    expect(container.querySelectorAll('video')).toHaveLength(0);
    expect(screen.getAllByTestId('thumbnail-video-poster').length).toBeGreaterThanOrEqual(2);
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
    const state: OutputState = {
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
    };

    const { container, rerender } = render(<OutputView state={state} />);
    expect(container.querySelector('[data-layer="content"]')).toHaveTextContent('Song Title');
    expect(container.querySelector('[data-layer="content"]')).toHaveTextContent('CCLI #12345');
    expect(container.querySelector('[data-layer="content"] img')).toHaveAttribute(
      'src',
      'media://badge.png'
    );
    expect(container.querySelector('[data-layer="message"]')).toHaveTextContent('Welcome to church');
    expect(container.querySelector('[data-layer="overlays"]')).toHaveTextContent(
      'Parent needed in Room 2'
    );
    expect(container.querySelector('[data-layer="overlays"]')).toHaveTextContent('Pastor Jane');

    // Clear state hides foreground/message/overlays and background
    rerender(<OutputView state={{ ...state, showState: 'clear' }} />);
    expect(screen.getByTestId('output-view')).toHaveAttribute('data-show-state', 'clear');
    expect(screen.queryByTestId('output-content-lines')).toBeNull();
    expect(container.querySelector('[data-layer="message"]')?.textContent).toBe('');
    expect(container.querySelector('[data-layer="overlays"]')?.textContent).toBe('');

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

    const fallback_state: OutputState = {
      ...createInitialOutputState('media', empty_fallback),
      content: {
        id: 'slide-d23',
        lines: ['Soli Deo Gloria'],
        elements: [makeSlideMediaBg('media://slide-own-bg.mp4'), makeContentEl()]
      }
    };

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
      background: { kind: 'video', src: 'media://promoted-bg.mp4', fit: 'cover', muted: true, loop: true },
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
        background: { kind: 'video', src: 'media://bg-a.mp4', fit: 'cover', muted: true, loop: true },
        backgroundSource: 'media',
        rev: 1
      };
      const state_b: OutputState = {
        ...state_a,
        background: { kind: 'video', src: 'media://bg-b.mp4', fit: 'cover', muted: true, loop: true },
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

      const active_wrap = container.querySelector('[data-layer="background"] [data-bg-role="active"]');
      const outgoing_wrap = container.querySelector('[data-layer="background"] [data-bg-role="outgoing"]');
      expect(active_wrap).not.toBeNull();
      expect(outgoing_wrap).not.toBeNull();
      expect((active_wrap as HTMLElement).style.opacity).toBe('0');
      expect((outgoing_wrap as HTMLElement).style.opacity).toBe('1');
      expect(outgoing_wrap?.querySelector('video')).toHaveAttribute('src', 'media://bg-a.mp4');
      expect(active_wrap?.querySelector('video')).toHaveAttribute('src', 'media://bg-b.mp4');

      // Once incoming B decodes & fires loadedData, B fades in cleanly to opacity 1
      const incoming_video = active_wrap?.querySelector('video');
      expect(incoming_video).not.toBeNull();
      act(() => {
        if (incoming_video) {
          fireEvent.loadedData(incoming_video);
        }
        vi.advanceTimersByTime(20);
      });

      expect((active_wrap as HTMLElement).style.opacity).toBe('1');

      // After transition duration elapses, outgoing A unmounts cleanly leaving only B
      act(() => {
        vi.advanceTimersByTime(350);
      });
      expect(container.querySelector('[data-layer="background"] [data-bg-role="outgoing"]')).toBeNull();
      expect(container.querySelector('[data-layer="background"] [data-bg-role="active"] video')).toHaveAttribute(
        'src',
        'media://bg-b.mp4'
      );

      // Clearing background clears immediately without holding outgoing layer
      rerender(<OutputView state={{ ...state_b, background: null, rev: 3 }} />);
      expect(container.querySelector('[data-layer="background"] [data-bg-role="outgoing"]')).toBeNull();
      expect(container.querySelector('[data-layer="background"] video')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
