/**
 * renderer/model/data/templates -- Typed preload IPC wrappers and blank template factory.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: IPC calls return IpcResult<T> without throwing and degrade cleanly when window.presenter is absent.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import { DEFAULT_TEMPLATE } from '../../../shared/types';
import type { AppError, IpcResult, Template, TemplateListResult } from '../../../shared/types';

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
 * Create a fresh blank template draft cloned from `DEFAULT_TEMPLATE`.
 */
export function createBlankTemplate(name = 'New Template'): Template {
  return {
    schemaVersion: 1,
    id: '',
    name,
    transition: { type: 'fade', durationMs: 300 },
    elements: DEFAULT_TEMPLATE.elements.map((el) => ({
      ...el,
      style: { ...el.style }
    }))
  };
}

/**
 * Load all templates from `templates/*.json` via IPC (falls back to `[DEFAULT_TEMPLATE]` without a bridge).
 * Side effect: invokes `window.presenter.listTemplates()`.
 */
export async function fetchTemplates(): Promise<IpcResult<TemplateListResult>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.listTemplates !== 'function') {
    return {
      ok: true,
      data: {
        templates: [
          {
            ...DEFAULT_TEMPLATE,
            elements: DEFAULT_TEMPLATE.elements.map((el) => ({ ...el, style: { ...el.style } }))
          }
        ],
        corrupt: []
      }
    };
  }
  try {
    return await bridge.listTemplates();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to load templates') };
  }
}

/**
 * Persist a template atomically via IPC (echoes local copy if bridge is absent).
 * Side effect: invokes `window.presenter.saveTemplate()`.
 */
export async function saveTemplateViaIpc(template: Template): Promise<IpcResult<Template>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.saveTemplate !== 'function') {
    return {
      ok: true,
      data: {
        ...template,
        id: template.id || `template-${Date.now()}`
      }
    };
  }
  try {
    return await bridge.saveTemplate(template);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save template') };
  }
}

/**
 * Duplicate a template via IPC.
 * Side effect: invokes `window.presenter.duplicateTemplate()`.
 */
export async function duplicateTemplateViaIpc(template_id: string): Promise<IpcResult<Template>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.duplicateTemplate !== 'function') {
    return {
      ok: false,
      error: { code: 'INTERNAL', message: 'Templates bridge is not available.' }
    };
  }
  try {
    return await bridge.duplicateTemplate(template_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to duplicate template') };
  }
}

/**
 * Delete a template via IPC.
 * Side effect: invokes `window.presenter.deleteTemplate()`.
 */
export async function deleteTemplateViaIpc(template_id: string): Promise<IpcResult<void>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.deleteTemplate !== 'function') {
    return { ok: true, data: undefined };
  }
  try {
    return await bridge.deleteTemplate(template_id);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to delete template') };
  }
}
