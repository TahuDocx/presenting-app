/**
 * tests/renderer/views/confidence-root -- Component tests for ConfidenceRoot musician display render sink.
 * Layer: tests/renderer  Rank: test  (verifies views/confidence/ConfidenceRoot Rank 5)
 * Invariant: ConfidenceRoot mirrors OutputState (newest rev wins), renders FigCraft #4080 musician layout, and dims lyrics during Clear.
 */
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import {
  DEFAULT_CONFIDENCE_LAYOUT,
  createInitialOutputState
} from '../../../src/shared/types';
import type { OutputState } from '../../../src/shared/types';
import { ConfidenceRoot } from '../../../src/renderer/views/confidence/ConfidenceRoot';

describe('ConfidenceRoot', () => {
  afterEach(() => {
    delete (window as unknown as { presenter?: unknown }).presenter;
  });

  it('renders_figcraft_4080_musician_layout_and_enforces_newest_rev_wins', async () => {
    let pushState: ((state: OutputState) => void) | null = null;
    const mirror_state: OutputState = {
      ...createInitialOutputState(),
      rev: 1,
      content: {
        id: 's1',
        title: 'Amazing Grace',
        songKey: 'G',
        sectionLabel: 'Verse 1',
        sectionType: 'verse',
        slideNumber: 2,
        totalSlides: 12,
        lines: ['I once was lost, but now am found', 'Was blind, but now I see']
      },
      nextPreview: {
        id: 's2',
        sectionLabel: 'Chorus',
        sectionType: 'chorus',
        lines: ["My chains are gone, I've been set free", 'My God, my Savior has ransomed me']
      },
      timers: [
        {
          id: 'cd-1',
          kind: 'countdown',
          status: 'paused',
          pausedRemainingMs: 270_000,
          showOnOutput: false,
          showOnStage: true
        }
      ]
    };

    const bridge: Partial<PresenterBridge> = {
      getConfidenceLayout: vi.fn(async () => ({
        ok: true as const,
        data: DEFAULT_CONFIDENCE_LAYOUT
      })),
      getOutputState: vi.fn(async () => ({ ok: true as const, data: mirror_state })),
      onOutputState: vi.fn((listener) => {
        pushState = listener;
        return () => {
          pushState = null;
        };
      })
    };
    Object.defineProperty(window, 'presenter', { value: bridge, configurable: true, writable: true });

    render(<ConfidenceRoot locale="en-GB" />);

    expect(await screen.findByTestId('confidence-current')).toHaveTextContent(
      'I once was lost, but now am found'
    );
    expect(screen.getByTestId('confidence-section-badge')).toHaveTextContent('Verse 1');
    expect(screen.getByTestId('confidence-song-meta')).toHaveTextContent('Amazing Grace · Key of G');
    expect(screen.getByTestId('confidence-slide-counter')).toHaveTextContent('Slide 2 / 12');
    expect(screen.getByTestId('confidence-timer')).toHaveTextContent('04:30');
    expect(screen.getByTestId('confidence-next')).toHaveTextContent('NEXT · CHORUS');
    expect(screen.getByTestId('confidence-next')).toHaveTextContent(
      "My chains are gone, I've been set free"
    );

    // Newer rev wins; lower rev is ignored.
    act(() => {
      pushState?.({
        ...mirror_state,
        rev: 4,
        content: {
          id: 's4',
          title: 'Amazing Grace',
          songKey: 'G',
          sectionLabel: 'Chorus',
          sectionType: 'chorus',
          slideNumber: 3,
          totalSlides: 12,
          lines: ["My chains are gone, I've been set free"]
        }
      });
    });
    expect(screen.getByTestId('confidence-current')).toHaveTextContent(
      "My chains are gone, I've been set free"
    );

    act(() => {
      pushState?.({
        ...mirror_state,
        rev: 2,
        content: { id: 's-stale', lines: ['Stale lyric'] }
      });
    });
    expect(screen.getByTestId('confidence-current')).toHaveTextContent(
      "My chains are gone, I've been set free"
    );
  });

  it('grays_out_current_lyrics_in_clear_mode_while_black_and_logo_hide_them', async () => {
    let pushState: ((state: OutputState) => void) | null = null;
    const base_state: OutputState = {
      ...createInitialOutputState(),
      rev: 1,
      showState: 'program',
      content: {
        id: 's1',
        title: 'Amazing Grace',
        sectionLabel: 'Verse 1',
        sectionType: 'verse',
        slideNumber: 1,
        totalSlides: 4,
        lines: ['Amazing grace how sweet the sound']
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

    render(<ConfidenceRoot locale="en-GB" />);

    const current = await screen.findByTestId('confidence-current');
    expect(current).toHaveAttribute('data-cleared', 'false');
    expect(current).toHaveTextContent('Amazing grace how sweet the sound');

    // Clear mode dims current lyrics instead of blanking them.
    act(() => {
      pushState?.({ ...base_state, rev: 2, showState: 'clear', clearHeld: true });
    });
    expect(current).toHaveAttribute('data-cleared', 'true');
    expect(current).toHaveTextContent('Amazing grace how sweet the sound');
    expect(screen.getByTestId('confidence-header')).toHaveTextContent('CLEARED');

    // Black override hides lyrics cleanly.
    act(() => {
      pushState?.({ ...base_state, rev: 3, showState: 'black' });
    });
    expect(current).toHaveAttribute('data-cleared', 'false');
    expect(current).toHaveTextContent('Output Black');
    expect(current).not.toHaveTextContent('Amazing grace how sweet the sound');
  });
});
