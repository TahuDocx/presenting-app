/**
 * renderer/model/data/confidence-layouts -- Typed preload caller for loading the active Confidence Display layout.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Missing bridge or IPC failure resolves safely to DEFAULT_CONFIDENCE_LAYOUT so Confidence always renders.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import { DEFAULT_CONFIDENCE_LAYOUT } from '../../../shared/types';
import type { ConfidenceLayout } from '../../../shared/types';

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

/**
 * Fetch the active Confidence Display layout from `confidencelayouts/default.json` (fallback: `DEFAULT_CONFIDENCE_LAYOUT`).
 */
export async function fetchConfidenceLayout(): Promise<ConfidenceLayout> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.getConfidenceLayout !== 'function') {
    return DEFAULT_CONFIDENCE_LAYOUT;
  }
  try {
    const res = await bridge.getConfidenceLayout();
    return res.ok ? res.data : DEFAULT_CONFIDENCE_LAYOUT;
  } catch {
    return DEFAULT_CONFIDENCE_LAYOUT;
  }
}
