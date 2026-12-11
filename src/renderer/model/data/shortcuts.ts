/**
 * renderer/model/data/shortcuts -- Typed preload IPC caller for shortcuts.json plus the keyboard focus-suppression guard.
 * Layer: renderer/model/data  Rank: 2  (imports shared/* only; NEVER imports model/stores)
 * Invariant: IPC calls never throw; missing bridge resolves to defaults; typing never triggers show-control actions.
 */
import type { PresenterBridge } from '../../../shared/ipc';
import { createDefaultShortcutsConfig } from '../../../shared/shortcuts';
import type { ShortcutEventLike } from '../../../shared/shortcuts';
import type {
  AppError,
  IpcResult,
  ShortcutArrowPreset,
  ShortcutsConfig
} from '../../../shared/types';

const ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

const ARROW_NAVIGATION_SELECTOR =
  '[role="tablist"], [role="menubar"], [role="menu"], [role="listbox"], [role="radiogroup"], [role="separator"], [role="slider"]';

const SPACE_ACTIVATION_SELECTOR =
  'button, a[href], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="checkbox"], [role="switch"], [role="radio"], [role="option"], [role="combobox"], [role="tab"]';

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
 * Fetch the persisted keymap via preload IPC, falling back to built-in defaults without a bridge.
 * Side effect: invokes `window.presenter.getShortcuts()` over Electron IPC.
 */
export async function fetchShortcuts(): Promise<IpcResult<ShortcutsConfig>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.getShortcuts !== 'function') {
    return { ok: true, data: createDefaultShortcutsConfig('leftRight') };
  }
  try {
    return await bridge.getShortcuts();
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to load shortcuts') };
  }
}

/**
 * Persist the keymap via preload IPC (echoes the config back when no bridge is present).
 * Side effect: invokes `window.presenter.saveShortcuts()` over Electron IPC.
 */
export async function persistShortcuts(config: ShortcutsConfig): Promise<IpcResult<ShortcutsConfig>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.saveShortcuts !== 'function') {
    return { ok: true, data: config };
  }
  try {
    return await bridge.saveShortcuts(config);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to save shortcuts') };
  }
}

/**
 * Reset the keymap to defaults for `preset` via preload IPC.
 * Side effect: invokes `window.presenter.resetShortcuts()` over Electron IPC.
 */
export async function resetShortcutsViaIpc(
  preset?: ShortcutArrowPreset
): Promise<IpcResult<ShortcutsConfig>> {
  const bridge = getPresenterBridge();
  if (typeof bridge?.resetShortcuts !== 'function') {
    return { ok: true, data: createDefaultShortcutsConfig(preset ?? 'leftRight') };
  }
  try {
    return await bridge.resetShortcuts(preset);
  } catch (err) {
    return { ok: false, error: toInternalError(err, 'Failed to reset shortcuts') };
  }
}

function asElement(target: unknown): HTMLElement | null {
  return typeof HTMLElement !== 'undefined' && target instanceof HTMLElement ? target : null;
}

/** True for text inputs, textareas, selects, and contenteditable hosts. */
export function isEditableTarget(target: unknown): boolean {
  const element = asElement(target);
  if (!element) {
    return false;
  }
  const tag_name = element.tagName.toLowerCase();
  return (
    tag_name === 'input' ||
    tag_name === 'textarea' ||
    tag_name === 'select' ||
    element.isContentEditable === true ||
    element.getAttribute('contenteditable') === 'true'
  );
}

/** True inside widgets that own arrow-key navigation (tabs, menus, listboxes, splitters, sliders). */
export function isArrowNavigationTarget(target: unknown): boolean {
  const element = asElement(target);
  return element !== null && element.closest(ARROW_NAVIGATION_SELECTOR) !== null;
}

/** True on controls that activate with Space (buttons, links, menu items, tabs, checkboxes). */
export function isSpaceActivationTarget(target: unknown): boolean {
  const element = asElement(target);
  return element !== null && element.closest(SPACE_ACTIVATION_SELECTOR) !== null;
}

/**
 * Decide whether a keydown must be ignored by the global shortcut dispatcher.
 * Suppresses key repeat, editable targets, active shortcut recording, open dialogs, bare arrows inside
 * arrow-navigable widgets, and bare Space on Space-activated controls.
 */
export function shouldSuppressShortcut(event: ShortcutEventLike): boolean {
  if (event.repeat) {
    return true;
  }
  if (isEditableTarget(event.target)) {
    return true;
  }
  if (typeof document !== 'undefined') {
    if (document.querySelector('[data-shortcut-recording="true"]') !== null) {
      return true;
    }
    if (document.querySelector('[role="dialog"]') !== null) {
      return true;
    }
  }

  const has_modifier = Boolean(event.ctrlKey || event.metaKey || event.altKey || event.shiftKey);
  if (!has_modifier && ARROW_KEYS.has(event.key) && isArrowNavigationTarget(event.target)) {
    return true;
  }
  if (
    !has_modifier &&
    (event.key === ' ' || event.code === 'Space') &&
    isSpaceActivationTarget(event.target)
  ) {
    return true;
  }
  return false;
}
