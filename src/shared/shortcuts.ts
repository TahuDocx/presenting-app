/**
 * shared/shortcuts -- Pure keymap model: defaults, arrow presets, binding normalization, and event matching.
 * Layer: shared  Rank: 1  (imports shared/types only; zero DOM, Node, or Electron imports)
 * Invariant: Bindings are canonical strings (`Mod+Alt+Shift+Key`); `Mod` = Ctrl on Windows/Linux, Cmd on macOS.
 */
import type {
  ClickerRejectionSettings,
  ShortcutActionId,
  ShortcutArrowPreset,
  ShortcutsConfig
} from './types';

export const CURRENT_SHORTCUTS_VERSION = 1;

export const SHORTCUT_ACTION_IDS: readonly ShortcutActionId[] = [
  'nextSlide',
  'prevSlide',
  'nextGroup',
  'prevGroup',
  'toggleBlack',
  'toggleLogo',
  'toggleClear',
  'clearAll',
  'toggleBottomBin',
  'newSong',
  'toggleCountdownOverlay',
  'toggleOutputWindow',
  'toggleStageWindow',
  'toggleConfidenceWindow',
  'countdownStartPause',
  'countdownReset',
  'quickTextSlide',
  'jumpSection1',
  'jumpSection2',
  'jumpSection3',
  'jumpSection4',
  'jumpSection5',
  'jumpSection6',
  'jumpSection7',
  'jumpSection8',
  'jumpSection9'
];

export interface ShortcutActionMeta {
  label: string;
  group: 'Navigation' | 'Show States' | 'Workspace' | 'Countdown' | 'Sections';
}

export const SHORTCUT_ACTION_META: Record<ShortcutActionId, ShortcutActionMeta> = {
  nextSlide: { label: 'Next Slide', group: 'Navigation' },
  prevSlide: { label: 'Previous Slide', group: 'Navigation' },
  nextGroup: { label: 'Next Group', group: 'Navigation' },
  prevGroup: { label: 'Previous Group', group: 'Navigation' },
  toggleBlack: { label: 'Toggle Black', group: 'Show States' },
  toggleLogo: { label: 'Toggle Logo', group: 'Show States' },
  toggleClear: { label: 'Toggle Clear', group: 'Show States' },
  clearAll: { label: 'Clear All', group: 'Show States' },
  toggleBottomBin: { label: 'Toggle Bottom Bin', group: 'Workspace' },
  newSong: { label: 'New Song', group: 'Workspace' },
  toggleCountdownOverlay: { label: 'Countdown Overlay', group: 'Countdown' },
  toggleOutputWindow: { label: 'Toggle Output Window', group: 'Workspace' },
  toggleStageWindow: { label: 'Toggle Stage Window', group: 'Workspace' },
  toggleConfidenceWindow: { label: 'Toggle Confidence Window', group: 'Workspace' },
  countdownStartPause: { label: 'Countdown Start / Pause', group: 'Countdown' },
  countdownReset: { label: 'Countdown Reset', group: 'Countdown' },
  quickTextSlide: { label: 'Quick Text Slide', group: 'Workspace' },
  jumpSection1: { label: 'Jump to Section 1', group: 'Sections' },
  jumpSection2: { label: 'Jump to Section 2', group: 'Sections' },
  jumpSection3: { label: 'Jump to Section 3', group: 'Sections' },
  jumpSection4: { label: 'Jump to Section 4', group: 'Sections' },
  jumpSection5: { label: 'Jump to Section 5', group: 'Sections' },
  jumpSection6: { label: 'Jump to Section 6', group: 'Sections' },
  jumpSection7: { label: 'Jump to Section 7', group: 'Sections' },
  jumpSection8: { label: 'Jump to Section 8', group: 'Sections' },
  jumpSection9: { label: 'Jump to Section 9', group: 'Sections' }
};

export interface ShortcutEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  target?: unknown;
}

const NAVIGATION_ARROWS: Record<
  ShortcutArrowPreset,
  Record<'nextSlide' | 'prevSlide' | 'nextGroup' | 'prevGroup', string>
> = {
  leftRight: {
    nextSlide: 'ArrowRight',
    prevSlide: 'ArrowLeft',
    nextGroup: 'ArrowDown',
    prevGroup: 'ArrowUp'
  },
  upDown: {
    nextSlide: 'ArrowDown',
    prevSlide: 'ArrowUp',
    nextGroup: 'ArrowRight',
    prevGroup: 'ArrowLeft'
  }
};

const NAVIGATION_ACTIONS = ['nextSlide', 'prevSlide', 'nextGroup', 'prevGroup'] as const;
const BARE_ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

const MODIFIER_ALIASES: Record<string, 'Mod' | 'Alt' | 'Shift'> = {
  mod: 'Mod',
  ctrl: 'Mod',
  control: 'Mod',
  cmd: 'Mod',
  command: 'Mod',
  meta: 'Mod',
  alt: 'Alt',
  option: 'Alt',
  shift: 'Shift'
};

const NAMED_KEYS: Record<string, string> = {
  space: 'Space',
  enter: 'Enter',
  return: 'Enter',
  escape: 'Escape',
  esc: 'Escape',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  insert: 'Insert',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown'
};

const IGNORED_EVENT_KEYS = new Set([
  'Control',
  'Shift',
  'Alt',
  'Meta',
  'AltGraph',
  'CapsLock',
  'Dead'
]);
const PUNCTUATION_KEYS = new Set([',', '.', '/', ';', "'", '[', ']', '\\', '-', '=', '`']);

function normalizeKeyToken(raw_key: string): string | null {
  const lowered = raw_key.toLowerCase();
  if (NAMED_KEYS[lowered]) {
    return NAMED_KEYS[lowered];
  }
  if (/^f([1-9]|1[0-2])$/.test(lowered)) {
    return lowered.toUpperCase();
  }
  if (raw_key.length === 1) {
    if (/[a-z]/i.test(raw_key)) {
      return raw_key.toUpperCase();
    }
    if (/[0-9]/.test(raw_key) || PUNCTUATION_KEYS.has(raw_key)) {
      return raw_key;
    }
  }
  return null;
}

/**
 * Normalize a user-typed or persisted binding into canonical `Mod+Alt+Shift+Key` form, or null if invalid.
 */
export function normalizeShortcutBinding(raw_binding: unknown): string | null {
  if (typeof raw_binding !== 'string') {
    return null;
  }
  const trimmed = raw_binding.trim();
  if (!trimmed) {
    return null;
  }
  const parts = trimmed.split('+').map((part) => part.trim());
  if (parts.some((part) => part.length === 0)) {
    return null;
  }

  const modifiers = new Set<'Mod' | 'Alt' | 'Shift'>();
  const key_parts: string[] = [];
  for (const part of parts) {
    const alias = MODIFIER_ALIASES[part.toLowerCase()];
    if (alias) {
      modifiers.add(alias);
    } else {
      key_parts.push(part);
    }
  }
  if (key_parts.length !== 1) {
    return null;
  }
  const key = normalizeKeyToken(key_parts[0]);
  if (!key) {
    return null;
  }

  const ordered: string[] = [];
  for (const modifier of ['Mod', 'Alt', 'Shift'] as const) {
    if (modifiers.has(modifier)) {
      ordered.push(modifier);
    }
  }
  ordered.push(key);
  return ordered.join('+');
}

/**
 * Convert a live keyboard event into a canonical binding, or null for bare modifiers / unsupported keys.
 */
export function parseKeyboardEventToShortcut(
  event: ShortcutEventLike,
  is_mac: boolean
): string | null {
  if (IGNORED_EVENT_KEYS.has(event.key)) {
    return null;
  }
  const has_ctrl = Boolean(event.ctrlKey);
  const has_meta = Boolean(event.metaKey);
  if (is_mac ? has_ctrl : has_meta) {
    return null;
  }

  const code = event.code ?? '';
  let key_token: string | null = null;
  if (/^Digit[0-9]$/.test(code)) {
    key_token = code.slice(5);
  } else if (/^Key[A-Z]$/.test(code)) {
    key_token = code.slice(3);
  } else if (event.key === ' ' || code === 'Space') {
    key_token = 'Space';
  } else {
    key_token = normalizeKeyToken(event.key);
  }
  if (!key_token) {
    return null;
  }

  const pieces: string[] = [];
  if (is_mac ? has_meta : has_ctrl) {
    pieces.push('Mod');
  }
  if (event.altKey) {
    pieces.push('Alt');
  }
  if (event.shiftKey) {
    pieces.push('Shift');
  }
  pieces.push(key_token);
  return normalizeShortcutBinding(pieces.join('+'));
}

/**
 * True when `binding` canonicalizes to exactly the shortcut produced by `event`.
 */
export function matchesShortcutBinding(
  binding: string,
  event: ShortcutEventLike,
  is_mac: boolean
): boolean {
  const normalized = normalizeShortcutBinding(binding);
  if (!normalized) {
    return false;
  }
  return parseKeyboardEventToShortcut(event, is_mac) === normalized;
}

/**
 * Resolve the first action whose bindings match `event`, or null.
 */
export function resolveShortcutAction(
  config: ShortcutsConfig,
  event: ShortcutEventLike,
  is_mac: boolean
): ShortcutActionId | null {
  const pressed = parseKeyboardEventToShortcut(event, is_mac);
  if (!pressed) {
    return null;
  }
  for (const action_id of SHORTCUT_ACTION_IDS) {
    const bindings = config.bindings[action_id] ?? [];
    for (const binding of bindings) {
      if (normalizeShortcutBinding(binding) === pressed) {
        return action_id;
      }
    }
  }
  return null;
}

const ARROW_GLYPHS: Record<string, string> = {
  ArrowLeft: '\u2190',
  ArrowRight: '\u2192',
  ArrowUp: '\u2191',
  ArrowDown: '\u2193'
};

/**
 * Render a canonical binding for menus and keycaps (`Mod` -> `Ctrl`/`Cmd`, arrow glyphs).
 */
export function formatShortcutLabel(binding: string, is_mac: boolean): string {
  return binding
    .split('+')
    .map((part) => {
      if (part === 'Mod') {
        return is_mac ? 'Cmd' : 'Ctrl';
      }
      return ARROW_GLYPHS[part] ?? part;
    })
    .join('+');
}

function buildBaseBindings(): Record<ShortcutActionId, string[]> {
  return {
    nextSlide: ['Space', 'ArrowRight'],
    prevSlide: ['ArrowLeft'],
    nextGroup: ['ArrowDown'],
    prevGroup: ['ArrowUp'],
    toggleBlack: ['Mod+B'],
    toggleLogo: ['Mod+L'],
    toggleClear: [],
    clearAll: ['Mod+K'],
    toggleBottomBin: ['Mod+J'],
    newSong: ['Mod+N'],
    toggleCountdownOverlay: ['F1'],
    toggleOutputWindow: ['F2'],
    toggleStageWindow: ['F3'],
    toggleConfidenceWindow: ['F4'],
    countdownStartPause: ['Mod+F5'],
    countdownReset: ['Mod+Shift+F5'],
    quickTextSlide: ['Mod+Shift+T'],
    jumpSection1: ['1'],
    jumpSection2: ['2'],
    jumpSection3: ['3'],
    jumpSection4: ['4'],
    jumpSection5: ['5'],
    jumpSection6: ['6'],
    jumpSection7: ['7'],
    jumpSection8: ['8'],
    jumpSection9: ['9']
  };
}

/**
 * Re-point the four navigation actions at the chosen arrow preset, keeping every non-arrow binding.
 */
export function applyArrowPresetToShortcuts(
  config: ShortcutsConfig,
  preset: ShortcutArrowPreset
): ShortcutsConfig {
  const bindings = { ...config.bindings };
  for (const action_id of NAVIGATION_ACTIONS) {
    const kept = (bindings[action_id] ?? []).filter((binding) => !BARE_ARROW_KEYS.has(binding));
    bindings[action_id] = [...kept, NAVIGATION_ARROWS[preset][action_id]];
  }
  return { ...config, arrowPreset: preset, bindings };
}

/**
 * Add `raw_binding` to `action_id`, removing it from every other action so one key never fires two actions.
 * Returns `config` unchanged when the binding is invalid; never mutates `config`.
 */
export function assignShortcutBinding(
  config: ShortcutsConfig,
  action_id: ShortcutActionId,
  raw_binding: string
): ShortcutsConfig {
  const binding = normalizeShortcutBinding(raw_binding);
  if (!binding) {
    return config;
  }
  const bindings = { ...config.bindings };
  for (const other_id of SHORTCUT_ACTION_IDS) {
    bindings[other_id] = (bindings[other_id] ?? []).filter((item) => item !== binding);
  }
  bindings[action_id] = [...bindings[action_id], binding];
  return { ...config, bindings };
}

/**
 * Remove one binding from `action_id`; never mutates `config`.
 */
export function removeShortcutBinding(
  config: ShortcutsConfig,
  action_id: ShortcutActionId,
  binding: string
): ShortcutsConfig {
  return {
    ...config,
    bindings: {
      ...config.bindings,
      [action_id]: (config.bindings[action_id] ?? []).filter((item) => item !== binding)
    }
  };
}

/**
 * Build the default keymap for the chosen Prev/Next arrow preset (`leftRight` default).
 */
export function createDefaultShortcutsConfig(
  preset: ShortcutArrowPreset = 'leftRight'
): ShortcutsConfig {
  return applyArrowPresetToShortcuts(
    {
      schemaVersion: CURRENT_SHORTCUTS_VERSION,
      arrowPreset: 'leftRight',
      bindings: buildBaseBindings()
    },
    preset
  );
}

export interface ClickerConflict {
  binding: string;
  actionId: ShortcutActionId;
  actionLabel: string;
}

/**
 * Normalize and deduplicate a list of clicker key bindings, dropping invalid/empty entries.
 */
export function normalizeClickerKeys(raw_keys: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw_key of raw_keys) {
    const normalized = normalizeShortcutBinding(raw_key);
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

/**
 * Return true when presenter clicker rejection is enabled and `event` matches one of the configured clicker keys.
 */
export function isClickerRejectedEvent(
  config: ClickerRejectionSettings | undefined,
  event: ShortcutEventLike,
  is_mac: boolean
): boolean {
  if (!config?.enabled || !Array.isArray(config.keys) || config.keys.length === 0) {
    return false;
  }
  const pressed = parseKeyboardEventToShortcut(event, is_mac);
  if (!pressed) {
    return false;
  }
  for (const raw_key of config.keys) {
    if (normalizeShortcutBinding(raw_key) === pressed) {
      return true;
    }
  }
  return false;
}

/**
 * List every app shortcut in `shortcuts` whose binding overlaps any configured presenter clicker key.
 */
export function findClickerShortcutConflicts(
  clicker_keys: readonly string[],
  shortcuts: ShortcutsConfig
): ClickerConflict[] {
  const rejected_set = new Set(normalizeClickerKeys(clicker_keys));
  if (rejected_set.size === 0) {
    return [];
  }
  const conflicts: ClickerConflict[] = [];
  for (const action_id of SHORTCUT_ACTION_IDS) {
    const bindings = shortcuts.bindings[action_id] ?? [];
    for (const raw_binding of bindings) {
      const normalized = normalizeShortcutBinding(raw_binding);
      if (normalized && rejected_set.has(normalized)) {
        conflicts.push({
          binding: normalized,
          actionId: action_id,
          actionLabel: SHORTCUT_ACTION_META[action_id].label
        });
      }
    }
  }
  return conflicts;
}
