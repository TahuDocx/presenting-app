/**
 * tests/renderer/render/output-diff -- Unit tests for per-layer OutputState diffing and D21 slide background identity.
 * Layer: tests/renderer  Rank: test  (imports shared/types and renderer/render/output-diff)
 * Invariant: Lyric changes never trigger background or shared slide-background diffs.
 */
import { describe, expect, it } from 'vitest';
import { createInitialOutputState } from '../../../src/shared/types';
import type { LayoutElement, OutputState } from '../../../src/shared/types';
import { diffOutputState, getSlideBackgroundSrcs } from '../../../src/renderer/render/output-diff';

function makeSlideBgElement(id: string, src: string): LayoutElement {
  return {
    id,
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

describe('output-diff', () => {
  it('diffs_initial_null_prev_accurately', () => {
    const initial = createInitialOutputState();
    expect(diffOutputState(null, initial)).toEqual({
      showStateChanged: true,
      backgroundChanged: false,
      slideBackgroundChanged: false,
      contentChanged: true,
      messageChanged: true,
      overlaysChanged: true
    });

    const with_media: OutputState = {
      ...initial,
      background: { kind: 'video', src: 'media://bg.mp4' },
      content: {
        id: 's1',
        lines: ['Hello'],
        elements: [makeSlideBgElement('slide-bg', 'media://slide-bg.mp4')]
      }
    };
    expect(diffOutputState(null, with_media)).toEqual({
      showStateChanged: true,
      backgroundChanged: true,
      slideBackgroundChanged: true,
      contentChanged: true,
      messageChanged: true,
      overlaysChanged: true
    });
  });

  it('sets_only_contentChanged_when_only_lyrics_change', () => {
    const base: OutputState = {
      ...createInitialOutputState(),
      background: { kind: 'video', src: 'media://worship-loop.mp4', fit: 'cover', muted: true, loop: true },
      content: {
        id: 'verse-1',
        lines: ['Line 1', 'Line 2']
      }
    };

    const next: OutputState = {
      ...base,
      content: {
        id: 'verse-2',
        lines: ['Line 3', 'Line 4']
      },
      rev: base.rev + 1
    };

    expect(diffOutputState(base, next)).toEqual({
      showStateChanged: false,
      backgroundChanged: false,
      slideBackgroundChanged: false,
      contentChanged: true,
      messageChanged: false,
      overlaysChanged: false
    });
  });

  it('keeps_slideBackgroundChanged_false_when_consecutive_slides_share_isBackground_src_D21', () => {
    const slide_1_state: OutputState = {
      ...createInitialOutputState(),
      content: {
        id: 'slide-1',
        lines: ['Amazing grace'],
        elements: [
          makeSlideBgElement('bg-1', 'media://shared-motion.mp4'),
          {
            id: 'fg-1',
            type: 'content',
            x: 0.1,
            y: 0.2,
            w: 0.8,
            h: 0.6,
            z: 2,
            style: {}
          }
        ]
      }
    };

    const slide_2_state: OutputState = {
      ...slide_1_state,
      content: {
        id: 'slide-2',
        lines: ['How sweet the sound'],
        elements: [
          makeSlideBgElement('bg-2', 'media://shared-motion.mp4'),
          {
            id: 'fg-1',
            type: 'content',
            x: 0.1,
            y: 0.2,
            w: 0.8,
            h: 0.6,
            z: 2,
            style: {}
          }
        ]
      },
      rev: 1
    };

    expect(getSlideBackgroundSrcs(slide_1_state)).toEqual(['media://shared-motion.mp4']);
    expect(getSlideBackgroundSrcs(slide_2_state)).toEqual(['media://shared-motion.mp4']);

    const diff = diffOutputState(slide_1_state, slide_2_state);
    expect(diff.slideBackgroundChanged).toBe(false);
    expect(diff.contentChanged).toBe(true);
    expect(diff.backgroundChanged).toBe(false);
  });

  it('detects_slideBackgroundChanged_when_slide_background_src_changes', () => {
    const prev: OutputState = {
      ...createInitialOutputState(),
      content: {
        id: 'slide-1',
        lines: ['Verse 1'],
        elements: [makeSlideBgElement('bg-1', 'media://motion-a.mp4')]
      }
    };

    const next: OutputState = {
      ...prev,
      content: {
        id: 'slide-2',
        lines: ['Verse 1'],
        elements: [makeSlideBgElement('bg-1', 'media://motion-b.mp4')]
      }
    };

    expect(diffOutputState(prev, next).slideBackgroundChanged).toBe(true);
  });

  it('detects_background_message_overlays_and_showState_changes_independently', () => {
    const prev = createInitialOutputState();

    const with_bg: OutputState = {
      ...prev,
      background: { kind: 'image', src: 'media://still.jpg', fit: 'cover' }
    };
    expect(diffOutputState(prev, with_bg)).toMatchObject({
      backgroundChanged: true,
      contentChanged: false,
      messageChanged: false,
      overlaysChanged: false
    });

    const with_show_state: OutputState = {
      ...prev,
      showState: 'black'
    };
    expect(diffOutputState(prev, with_show_state)).toMatchObject({
      showStateChanged: true,
      backgroundChanged: false,
      contentChanged: false
    });

    const with_message: OutputState = {
      ...prev,
      message: { text: 'Nursery alert', position: 'bottom', mode: 'static', visible: true }
    };
    expect(diffOutputState(prev, with_message)).toMatchObject({
      messageChanged: true,
      contentChanged: false,
      overlaysChanged: false
    });

    const with_overlays: OutputState = {
      ...prev,
      timers: [{ id: 't1', kind: 'countdown', status: 'running', showOnOutput: true, showOnStage: true }]
    };
    expect(diffOutputState(prev, with_overlays)).toMatchObject({
      overlaysChanged: true,
      contentChanged: false,
      messageChanged: false
    });
  });

  it('diffs_effective_background_with_emptyBackground_fallback_D23', () => {
    const prev = createInitialOutputState();
    const with_empty_fallback: OutputState = {
      ...prev,
      emptyBackground: { kind: 'image', src: 'media://church-logo.png', fit: 'contain' }
    };
    expect(diffOutputState(prev, with_empty_fallback).backgroundChanged).toBe(true);

    const with_played_bg: OutputState = {
      ...prev,
      background: { kind: 'video', src: 'media://active.mp4' },
      emptyBackground: { kind: 'image', src: 'media://logo-a.png', fit: 'contain' }
    };
    const changed_unused_fallback: OutputState = {
      ...with_played_bg,
      emptyBackground: { kind: 'image', src: 'media://logo-b.png', fit: 'contain' }
    };
    expect(diffOutputState(with_played_bg, changed_unused_fallback).backgroundChanged).toBe(false);
  });

  it('clears_slide_background_srcs_and_flags_slideBackgroundChanged_when_cleared_bg_is_true', () => {
    const with_slide_bg: OutputState = {
      ...createInitialOutputState(),
      content: {
        id: 'slide-1',
        lines: ['Verse 1'],
        elements: [makeSlideBgElement('bg-1', 'media://slide-bg.mp4')]
      }
    };
    const cleared_bg: OutputState = {
      ...with_slide_bg,
      cleared: { ...with_slide_bg.cleared, bg: true }
    };

    expect(getSlideBackgroundSrcs(cleared_bg)).toEqual([]);
    expect(diffOutputState(with_slide_bg, cleared_bg).slideBackgroundChanged).toBe(true);
  });

  it('flags_contentChanged_and_slideBackgroundChanged_on_element_hidden_and_shadow_changes', () => {
    const base_el: LayoutElement = {
      id: 'card-bg',
      type: 'shape',
      x: 0.1,
      y: 0.2,
      w: 0.8,
      h: 0.5,
      z: 1,
      fill: '#111111',
      shadow: '0 4px 12px rgba(0,0,0,0.4)',
      style: {}
    };
    const prev: OutputState = {
      ...createInitialOutputState(),
      content: { id: 'slide-1', lines: ['Hello'], elements: [base_el] }
    };
    const shadow_changed: OutputState = {
      ...prev,
      content: {
        ...prev.content,
        elements: [{ ...base_el, shadow: '0 12px 32px rgba(0,0,0,0.8)' }]
      }
    };
    expect(diffOutputState(prev, shadow_changed).contentChanged).toBe(true);

    const hidden_changed: OutputState = {
      ...prev,
      content: {
        ...prev.content,
        elements: [{ ...base_el, hidden: true }]
      }
    };
    expect(diffOutputState(prev, hidden_changed).contentChanged).toBe(true);

    const bg_visible: OutputState = {
      ...createInitialOutputState(),
      content: {
        id: 'slide-bg',
        lines: [],
        elements: [makeSlideBgElement('bg-1', 'media://dusk.mp4')]
      }
    };
    const bg_hidden: OutputState = {
      ...bg_visible,
      content: {
        ...bg_visible.content,
        elements: [{ ...makeSlideBgElement('bg-1', 'media://dusk.mp4'), hidden: true }]
      }
    };
    expect(getSlideBackgroundSrcs(bg_hidden)).toEqual([]);
    expect(diffOutputState(bg_visible, bg_hidden).slideBackgroundChanged).toBe(true);
  });
});
