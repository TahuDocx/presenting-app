/**
 * tests/renderer/views/stage-root -- Component tests for StageRoot pure render-sink window.
 * Layer: tests/renderer  Rank: test  (verifies views/stage/StageRoot Rank 5)
 * Invariant: StageRoot fetches mirror + follows newest-rev pushes, renders all 7 StageItem kinds, and never mutates stores.
 */
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import {
  DEFAULT_STAGE_LAYOUT,
  createInitialOutputState
} from '../../../src/shared/types';
import type { OutputState, StageLayout } from '../../../src/shared/types';
import { StageRoot } from '../../../src/renderer/views/stage/StageRoot';

describe('StageRoot', () => {
  afterEach(() => {
    delete (window as unknown as { presenter?: unknown }).presenter;
  });

  it('renders_all_stage_items_enforces_newest_rev_wins_and_shows_speaker_cue_and_timers', async () => {
    let pushState: ((state: OutputState) => void) | null = null;
    const mirror_state: OutputState = {
      ...createInitialOutputState(),
      rev: 1,
      content: {
        id: 's1',
        sectionLabel: 'Verse 1',
        sectionType: 'verse',
        slideNumber: 2,
        totalSlides: 12,
        lines: ['I once was lost, but now am found', 'Was blind, but now I see'],
        notes: 'Pastor Mike — Mic 2 is live'
      },
      nextPreview: {
        id: 's2',
        sectionLabel: 'Chorus',
        sectionType: 'chorus',
        lines: ['My chains are gone']
      },
      nextItemTitle: 'Sermon Notes',
      timers: [
        {
          id: 'cd-1',
          kind: 'countdown',
          status: 'paused',
          pausedRemainingMs: 270_000,
          showOnOutput: false,
          showOnStage: true
        },
        {
          id: 'el-1',
          kind: 'elapsed',
          status: 'paused',
          pausedRemainingMs: 78_000,
          showOnOutput: false,
          showOnStage: true
        }
      ]
    };

    const bridge: Partial<PresenterBridge> = {
      getOutputState: vi.fn(async () => ({ ok: true as const, data: mirror_state })),
      onOutputState: vi.fn((listener) => {
        pushState = listener;
        return () => {
          pushState = null;
        };
      })
    };
    Object.defineProperty(window, 'presenter', { value: bridge, configurable: true, writable: true });

    const custom_layout: StageLayout = {
      ...DEFAULT_STAGE_LAYOUT,
      items: [
        ...DEFAULT_STAGE_LAYOUT.items,
        {
          id: 'stage-static-note',
          kind: 'text',
          x: 0.7,
          y: 0.01,
          w: 0.25,
          h: 0.03,
          text: 'MAIN SANCTUARY'
        }
      ]
    };

    render(<StageRoot layout={custom_layout} locale="en-GB" />);

    expect(await screen.findByTestId('stage-item-current')).toHaveTextContent(
      'I once was lost, but now am found'
    );
    expect(screen.getByTestId('stage-item-current')).toHaveTextContent('SLIDE 2 OF 12');
    expect(screen.getByTestId('stage-item-next')).toHaveTextContent('My chains are gone');
    expect(screen.getByTestId('stage-item-next')).toHaveTextContent('Next item: Sermon Notes');
    expect(screen.getByTestId('stage-item-clock')).toHaveTextContent(/\d{2}:\d{2}:\d{2}/);
    expect(screen.getByTestId('stage-item-countdown')).toHaveTextContent('04:30');
    expect(screen.getByTestId('stage-item-timer')).toHaveTextContent('01:18');
    expect(screen.getByTestId('stage-item-message')).toHaveTextContent('Pastor Mike — Mic 2 is live');
    expect(screen.getByTestId('stage-item-text')).toHaveTextContent('MAIN SANCTUARY');

    // Newer push wins; stale lower-rev push is ignored.
    act(() => {
      pushState?.({
        ...mirror_state,
        rev: 3,
        content: { id: 's3', sectionLabel: 'Bridge', sectionType: 'bridge', lines: ['Fresh slide'] },
        message: { text: 'Transition now', position: 'bottom', mode: 'static', visible: true }
      });
    });
    expect(screen.getByTestId('stage-item-current')).toHaveTextContent('Fresh slide');
    expect(screen.getByTestId('stage-item-message')).toHaveTextContent('Transition now');

    act(() => {
      pushState?.({
        ...mirror_state,
        rev: 2,
        content: { id: 's-stale', lines: ['Stale slide'] }
      });
    });
    expect(screen.getByTestId('stage-item-current')).toHaveTextContent('Fresh slide');
  });

  it('keeps_current_lyrics_visible_but_grayed_out_during_clear_mode', async () => {
    let pushState: ((state: OutputState) => void) | null = null;
    const base_state: OutputState = {
      ...createInitialOutputState(),
      rev: 1,
      showState: 'program',
      content: {
        id: 's1',
        sectionLabel: 'Verse 1',
        sectionType: 'verse',
        slideNumber: 1,
        totalSlides: 4,
        lines: ['Amazing grace how sweet the sound', 'That saved a wretch like me']
      }
    };

    const bridge: Partial<PresenterBridge> = {
      getOutputState: vi.fn(async () => ({ ok: true as const, data: base_state })),
      onOutputState: vi.fn((listener) => {
        pushState = listener;
        return () => {
          pushState = null;
        };
      })
    };
    Object.defineProperty(window, 'presenter', { value: bridge, configurable: true, writable: true });

    render(<StageRoot locale="en-GB" />);

    const current_card = await screen.findByTestId('stage-item-current');
    expect(current_card).toHaveTextContent('Amazing grace how sweet the sound');
    expect(current_card).toHaveAttribute('data-cleared', 'false');

    // Show-state Clear keeps the lyrics readable but grayed out on Stage.
    act(() => {
      pushState?.({
        ...base_state,
        rev: 2,
        showState: 'clear',
        clearHeld: true
      });
    });
    expect(current_card).toHaveAttribute('data-cleared', 'true');
    expect(current_card).toHaveTextContent('Amazing grace how sweet the sound');
    expect(current_card).toHaveTextContent('CLEARED');
    expect(current_card).not.toHaveTextContent('Lyrics Cleared');

    // Layer Clear Content while in program also grays out lyrics instead of blanking them.
    act(() => {
      pushState?.({
        ...base_state,
        rev: 3,
        showState: 'program',
        clearHeld: false,
        cleared: { ...base_state.cleared, content: true }
      });
    });
    expect(current_card).toHaveAttribute('data-cleared', 'true');
    expect(current_card).toHaveTextContent('Amazing grace how sweet the sound');

    // Black override still hides lyrics and reports Output Black.
    act(() => {
      pushState?.({
        ...base_state,
        rev: 4,
        showState: 'black',
        cleared: { ...base_state.cleared, content: false }
      });
    });
    expect(current_card).toHaveAttribute('data-cleared', 'false');
    expect(current_card).toHaveTextContent('Output Black');
    expect(current_card).not.toHaveTextContent('Amazing grace how sweet the sound');
  });
});
