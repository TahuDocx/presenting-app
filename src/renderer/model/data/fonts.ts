/**
 * renderer/model/data/fonts -- Typed IPC wrapper for offline bundled + OS system font catalog discovery.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Falls back cleanly to BUNDLED_FONT_FAMILIES when running outside Electron.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import { BUNDLED_FONT_FAMILIES } from '../../../shared/types';
import type { AppError, FontCatalog, IpcResult } from '../../../shared/types';

export const DEFAULT_FONT_CATALOG: FontCatalog = {
  bundled: [...BUNDLED_FONT_FAMILIES],
  system: []
};

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function toInternalError(err: unknown, fallback_message: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback_message
  };
}

/**
 * Fetch the bundled offline fonts and installed OS system fonts via preload IPC.
 */
export async function fetchFontCatalog(): Promise<IpcResult<FontCatalog>> {
  const bridge = getPresenterBridge();
  if (!bridge?.listFonts) {
    return { ok: true, data: { bundled: [...BUNDLED_FONT_FAMILIES], system: [] } };
  }
  try {
    return await bridge.listFonts();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list fonts') };
  }
}
