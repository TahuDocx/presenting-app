/**
 * renderer/model/data/stage -- Typed IPC callers and pure StageLayout creation helper (M10).
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: Gracefully falls back to DEFAULT_STAGE_LAYOUT when preload bridge is unavailable in unit tests.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import { DEFAULT_STAGE_LAYOUT } from '../../../shared/types';
import type {
  AppError,
  IpcResult,
  StageLayout,
  StageLayoutListResult
} from '../../../shared/types';

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function toInternalError(err: unknown, fallback: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback
  };
}

function cloneDefaultStageLayout(): StageLayout {
  return {
    ...DEFAULT_STAGE_LAYOUT,
    items: DEFAULT_STAGE_LAYOUT.items.map((item) => ({
      ...item,
      ...(item.style ? { style: { ...item.style } } : {})
    }))
  };
}

/**
 * Create a fresh StageLayout based on DEFAULT_STAGE_LAYOUT with a unique slug id.
 */
export function createBlankStageLayout(name: string): StageLayout {
  const trimmed = name.trim() || 'Custom Stage';
  const base_slug =
    trimmed
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom-stage';
  return {
    ...cloneDefaultStageLayout(),
    id: `${base_slug}-${Date.now().toString(36).slice(-4)}`,
    name: trimmed
  };
}

/**
 * Fetch all Stage Display layouts via IPC (or return default layout when bridge absent).
 */
export async function fetchStageLayouts(): Promise<IpcResult<StageLayoutListResult>> {
  const bridge = getPresenterBridge();
  if (!bridge?.listStageLayouts) {
    return { ok: true, data: { layouts: [cloneDefaultStageLayout()], corrupt: [] } };
  }
  try {
    return await bridge.listStageLayouts();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to list stage layouts') };
  }
}

/**
 * Persist a Stage Display layout via IPC.
 */
export async function saveStageLayoutViaIpc(layout: StageLayout): Promise<IpcResult<StageLayout>> {
  const bridge = getPresenterBridge();
  if (!bridge?.saveStageLayout) {
    return { ok: true, data: layout };
  }
  try {
    return await bridge.saveStageLayout(layout);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save stage layout') };
  }
}

/**
 * Duplicate a Stage Display layout via IPC.
 */
export async function duplicateStageLayoutViaIpc(
  id: string
): Promise<IpcResult<StageLayout>> {
  const bridge = getPresenterBridge();
  if (!bridge?.duplicateStageLayout) {
    return {
      ok: true,
      data: createBlankStageLayout('Stage Layout (Copy)')
    };
  }
  try {
    return await bridge.duplicateStageLayout(id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to duplicate stage layout') };
  }
}

/**
 * Delete a Stage Display layout via IPC.
 */
export async function deleteStageLayoutViaIpc(id: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (!bridge?.deleteStageLayout) {
    return { ok: true, data: undefined };
  }
  try {
    return await bridge.deleteStageLayout(id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to delete stage layout') };
  }
}
