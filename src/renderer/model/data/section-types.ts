/**
 * renderer/model/data/section-types -- Typed preload IPC caller for section-type registry persistence.
 * Layer: renderer/model/data  Rank: 2  (imports shared/types and shared/ipc only; NEVER imports model/stores)
 * Invariant: IPC calls never throw; missing bridge resolves cleanly to built-in default section types.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import type { AppError, IpcResult, SectionTypeDef } from '../../../shared/types';

const BUILTIN_SECTION_TYPES: readonly SectionTypeDef[] = [
  { id: 'verse', label: 'Verse', colorToken: '--section-verse' },
  { id: 'chorus', label: 'Chorus', colorToken: '--section-chorus' },
  { id: 'bridge', label: 'Bridge', colorToken: '--section-bridge' },
  { id: 'pre-chorus', label: 'Pre-Chorus', colorToken: '--section-pre-chorus' },
  { id: 'tag', label: 'Tag', colorToken: '--section-tag' },
  { id: 'intro', label: 'Intro', colorToken: '--section-intro' },
  { id: 'outro', label: 'Outro', colorToken: '--section-outro' },
  { id: 'other', label: 'Other', colorToken: '--section-other' }
];

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

function cloneBuiltinSectionTypes(): SectionTypeDef[] {
  return BUILTIN_SECTION_TYPES.map((item) => ({ ...item }));
}

function toInternalError(err: unknown, fallback_message: string): AppError {
  return {
    code: 'INTERNAL',
    message: err instanceof Error && err.message ? err.message : fallback_message
  };
}

/**
 * Fetch the persisted section-type registry via preload IPC, falling back to built-in defaults
 * when no preload bridge is present.
 * Side effect: invokes `window.presenter.getSectionTypes()` over Electron IPC.
 */
export async function fetchSectionTypes(): Promise<IpcResult<SectionTypeDef[]>> {
  const bridge = getPresenterBridge();
  if (!bridge?.getSectionTypes) {
    return { ok: true, data: cloneBuiltinSectionTypes() };
  }

  try {
    return await bridge.getSectionTypes();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to load section types') };
  }
}

/**
 * Persist updated section-type registry entries via preload IPC.
 * Side effect: invokes `window.presenter.saveSectionTypes()` over Electron IPC.
 */
export async function persistSectionTypes(
  types: SectionTypeDef[]
): Promise<IpcResult<SectionTypeDef[]>> {
  const bridge = getPresenterBridge();
  if (!bridge?.saveSectionTypes) {
    return { ok: true, data: types.map((item) => ({ ...item })) };
  }

  try {
    return await bridge.saveSectionTypes(types);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save section types') };
  }
}
