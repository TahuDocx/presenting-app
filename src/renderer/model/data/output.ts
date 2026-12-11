/**
 * renderer/model/data/output -- Typed preload callers for the main-process OutputState mirror (render-sink windows).
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Read-only for sinks: fetch the mirror and subscribe to `output:state`; never broadcast.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type { OutputState } from '../../../shared/types';

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

/**
 * Fetch the main-process OutputState mirror; resolves null when unavailable.
 * Side effect: invokes `window.presenter.getOutputState()` over Electron IPC.
 */
export async function fetchOutputState(): Promise<OutputState | null> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.getOutputState !== 'function') {
    return null;
  }
  try {
    const res = await bridge.getOutputState();
    return res.ok ? res.data : null;
  } catch {
    return null;
  }
}

/**
 * Subscribe to `output:state` pushes from the main process. Returns an unsubscribe function.
 */
export function subscribeOutputState(listener: (state: OutputState) => void): () => void {
  const bridge = getPresenterBridge();
  if (typeof bridge?.onOutputState !== 'function') {
    return () => {};
  }
  return bridge.onOutputState(listener);
}
