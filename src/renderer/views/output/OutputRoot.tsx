/**
 * renderer/views/output/OutputRoot -- Audience Output window root: full-window 16:9 <OutputView /> of the live state.
 * Layer: renderer/views/output  Rank: 5  (composes render/OutputView and model/data/output; NEVER imports stores)
 * Invariant: Pure render sink — reads the main mirror and `output:state` pushes, never sends state back.
 */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { OutputState } from '../../../shared/types';
import { fetchOutputState, subscribeOutputState } from '../../model/data/output';
import { OutputView } from '../../render/OutputView';

const ROOT_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#000000',
  cursor: 'none',
  overflow: 'hidden',
  // Frameless windowed mode (single monitor): the whole surface drags the window.
  WebkitAppRegion: 'drag'
} as CSSProperties;

const STAGE_STYLE: CSSProperties = {
  width: 'min(100vw, calc(100vh * 16 / 9))',
  aspectRatio: '16 / 9',
  position: 'relative'
};

/**
 * Mount the Audience Output: fetch the OutputState mirror once, then follow pushes (newest `rev` wins).
 * Side effect: subscribes to `output:state` IPC for the window's lifetime.
 */
export function OutputRoot() {
  const [output_state, setOutputState] = useState<OutputState | null>(null);

  useEffect(() => {
    let is_active = true;
    // Newest rev wins: a slow mirror reply must not overwrite a newer push.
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

  return (
    <div data-testid="output-root" style={ROOT_STYLE}>
      {output_state && (
        <div style={STAGE_STYLE}>
          <OutputView state={output_state} muteMedia />
        </div>
      )}
    </div>
  );
}
