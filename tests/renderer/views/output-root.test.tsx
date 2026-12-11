/**
 * tests/renderer/views/output-root -- Component tests for the M7 Audience Output window root.
 * Layer: tests/renderer  Rank: test  (renderer/views/output/OutputRoot)
 * Invariant: Output renders the main-process OutputState mirror and live `output:state` pushes; it never sends state.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import type { IpcResult, OutputState } from '../../../src/shared/types';
import { createInitialOutputState } from '../../../src/shared/types';
import { OutputRoot } from '../../../src/renderer/views/output/OutputRoot';

function slideState(lines: string[], rev: number): OutputState {
  const base = createInitialOutputState();
  return {
    ...base,
    template: { ...base.template, transition: { type: 'none', durationMs: 0 } },
    content: { id: `slide-${rev}`, lines },
    rev
  };
}

describe('renderer/views/output/OutputRoot', () => {
  it('renders_the_mirror_then_follows_live_output_state_pushes_without_broadcasting', async () => {
    let push: (state: OutputState) => void = () => {};
    const broadcastOutput = vi.fn();
    const bridge: Partial<PresenterBridge> = {
      getOutputState: vi.fn(async (): Promise<IpcResult<OutputState>> => ({
        ok: true,
        data: slideState(['Amazing grace'], 1)
      })),
      onOutputState: (listener) => {
        push = listener;
        return () => {};
      },
      broadcastOutput
    };
    Object.defineProperty(window, 'presenter', {
      value: bridge,
      configurable: true,
      writable: true
    });

    render(<OutputRoot />);
    expect(screen.getByTestId('output-root')).toHaveStyle({ cursor: 'none' });
    await waitFor(() =>
      expect(screen.getByTestId('output-content-lines')).toHaveTextContent('Amazing grace')
    );

    act(() => push(slideState(['How sweet the sound'], 2)));
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('How sweet the sound');
    expect(broadcastOutput).not.toHaveBeenCalled();
  });

  it('ignores_a_stale_mirror_reply_that_arrives_after_a_newer_push', async () => {
    let push: (state: OutputState) => void = () => {};
    let resolveMirror: (value: IpcResult<OutputState>) => void = () => {};
    const bridge: Partial<PresenterBridge> = {
      getOutputState: () =>
        new Promise<IpcResult<OutputState>>((resolve) => {
          resolveMirror = resolve;
        }),
      onOutputState: (listener) => {
        push = listener;
        return () => {};
      }
    };
    Object.defineProperty(window, 'presenter', {
      value: bridge,
      configurable: true,
      writable: true
    });

    render(<OutputRoot />);
    act(() => push(slideState(['Newer slide'], 5)));
    await act(async () => resolveMirror({ ok: true, data: slideState(['Old slide'], 3) }));
    expect(screen.getByTestId('output-content-lines')).toHaveTextContent('Newer slide');
  });
});
