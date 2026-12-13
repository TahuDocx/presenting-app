/**
 * tests/renderer/lib/shortcuts -- Unit tests for the pure keymap helpers and the focus-suppression guard.
 * Layer: tests/renderer  Rank: test  (verifies shared/shortcuts Rank 1 and renderer/model/data/shortcuts Rank 2)
 * Invariant: Pure keymap logic never touches stores; suppression never lets typing hijack slide/show-state actions.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyArrowPresetToShortcuts,
  assignShortcutBinding,
  createDefaultShortcutsConfig,
  findClickerShortcutConflicts,
  formatShortcutLabel,
  isClickerRejectedEvent,
  matchesShortcutBinding,
  normalizeClickerKeys,
  normalizeShortcutBinding,
  parseKeyboardEventToShortcut,
  removeShortcutBinding,
  resolveShortcutAction,
  SHORTCUT_ACTION_IDS
} from '../../../src/shared/shortcuts';
import type { ShortcutEventLike } from '../../../src/shared/shortcuts';
import { shouldSuppressShortcut } from '../../../src/renderer/model/data/shortcuts';

function keyEvent(init: Partial<ShortcutEventLike> & { key: string }): ShortcutEventLike {
  return {
    code: init.code ?? '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    target: null,
    ...init
  };
}

describe('createDefaultShortcutsConfig', () => {
  it('builds_leftRight_defaults_matching_PLAN_keymap', () => {
    const config = createDefaultShortcutsConfig('leftRight');
    expect(config.schemaVersion).toBe(1);
    expect(config.arrowPreset).toBe('leftRight');
    expect(config.bindings.nextSlide).toEqual(['Space', 'ArrowRight']);
    expect(config.bindings.prevSlide).toEqual(['ArrowLeft']);
    expect(config.bindings.nextGroup).toEqual(['ArrowDown']);
    expect(config.bindings.prevGroup).toEqual(['ArrowUp']);
    expect(config.bindings.toggleBlack).toEqual(['Mod+B']);
    expect(config.bindings.toggleLogo).toEqual(['Mod+L']);
    expect(config.bindings.clearAll).toEqual(['Mod+K']);
    expect(config.bindings.toggleBottomBin).toEqual(['Mod+J']);
    expect(config.bindings.toggleCountdownOverlay).toEqual(['F1']);
    expect(config.bindings.toggleOutputWindow).toEqual(['F2']);
    expect(config.bindings.toggleStageWindow).toEqual(['F3']);
    expect(config.bindings.toggleConfidenceWindow).toEqual(['F4']);
    expect(config.bindings.countdownStartPause).toEqual(['Mod+F5']);
    expect(config.bindings.countdownReset).toEqual(['Mod+Shift+F5']);
    expect(config.bindings.quickTextSlide).toEqual(['Mod+Shift+T']);
    expect(config.bindings.jumpSection1).toEqual(['1']);
    expect(config.bindings.jumpSection9).toEqual(['9']);
    for (const action_id of SHORTCUT_ACTION_IDS) {
      expect(Array.isArray(config.bindings[action_id])).toBe(true);
    }
  });

  it('builds_upDown_preset_swapping_directional_arrows', () => {
    const config = createDefaultShortcutsConfig('upDown');
    expect(config.arrowPreset).toBe('upDown');
    expect(config.bindings.nextSlide).toEqual(['Space', 'ArrowDown']);
    expect(config.bindings.prevSlide).toEqual(['ArrowUp']);
    expect(config.bindings.nextGroup).toEqual(['ArrowRight']);
    expect(config.bindings.prevGroup).toEqual(['ArrowLeft']);
  });
});

describe('applyArrowPresetToShortcuts', () => {
  it('swaps_arrows_but_keeps_custom_non_arrow_bindings', () => {
    const base = createDefaultShortcutsConfig('leftRight');
    const custom = {
      ...base,
      bindings: { ...base.bindings, nextSlide: ['Space', 'ArrowRight', 'PageDown'] }
    };
    const swapped = applyArrowPresetToShortcuts(custom, 'upDown');
    expect(swapped.arrowPreset).toBe('upDown');
    expect(swapped.bindings.nextSlide).toContain('Space');
    expect(swapped.bindings.nextSlide).toContain('PageDown');
    expect(swapped.bindings.nextSlide).toContain('ArrowDown');
    expect(swapped.bindings.nextSlide).not.toContain('ArrowRight');
    expect(swapped.bindings.prevSlide).toEqual(['ArrowUp']);
    expect(swapped.bindings.nextGroup).toEqual(['ArrowRight']);
    expect(swapped.bindings.prevGroup).toEqual(['ArrowLeft']);
    expect(swapped.bindings.toggleBlack).toEqual(['Mod+B']);
  });
});

describe('normalizeShortcutBinding', () => {
  it('canonicalizes_modifier_order_aliases_and_key_names', () => {
    expect(normalizeShortcutBinding('ctrl+b')).toBe('Mod+B');
    expect(normalizeShortcutBinding('Cmd+Shift+t')).toBe('Mod+Shift+T');
    expect(normalizeShortcutBinding('shift+ctrl+t')).toBe('Mod+Shift+T');
    expect(normalizeShortcutBinding('alt+b')).toBe('Alt+B');
    expect(normalizeShortcutBinding(' space ')).toBe('Space');
    expect(normalizeShortcutBinding('arrowright')).toBe('ArrowRight');
    expect(normalizeShortcutBinding('shift+f5')).toBe('Shift+F5');
    expect(normalizeShortcutBinding('f1')).toBe('F1');
    expect(normalizeShortcutBinding('1')).toBe('1');
  });

  it('rejects_empty_modifier_only_and_unknown_keys', () => {
    expect(normalizeShortcutBinding('')).toBeNull();
    expect(normalizeShortcutBinding('   ')).toBeNull();
    expect(normalizeShortcutBinding('Ctrl')).toBeNull();
    expect(normalizeShortcutBinding('Ctrl+Shift')).toBeNull();
    expect(normalizeShortcutBinding('Mod+Banana')).toBeNull();
    expect(normalizeShortcutBinding('Ctrl+B+C')).toBeNull();
  });
});

describe('parseKeyboardEventToShortcut', () => {
  it('maps_ctrl_to_Mod_on_windows_and_meta_to_Mod_on_mac', () => {
    expect(parseKeyboardEventToShortcut(keyEvent({ key: 'b', ctrlKey: true }), false)).toBe(
      'Mod+B'
    );
    expect(parseKeyboardEventToShortcut(keyEvent({ key: 'b', metaKey: true }), true)).toBe('Mod+B');
    expect(parseKeyboardEventToShortcut(keyEvent({ key: 'b', metaKey: true }), false)).toBeNull();
    expect(parseKeyboardEventToShortcut(keyEvent({ key: 'b', ctrlKey: true }), true)).toBeNull();
  });

  it('handles_space_digits_function_keys_arrows_and_shift_combos', () => {
    expect(parseKeyboardEventToShortcut(keyEvent({ key: ' ', code: 'Space' }), false)).toBe(
      'Space'
    );
    expect(
      parseKeyboardEventToShortcut(keyEvent({ key: '!', code: 'Digit1', shiftKey: true }), false)
    ).toBe('Shift+1');
    expect(parseKeyboardEventToShortcut(keyEvent({ key: '1', code: 'Digit1' }), false)).toBe('1');
    expect(
      parseKeyboardEventToShortcut(keyEvent({ key: 'F5', code: 'F5', shiftKey: true }), false)
    ).toBe('Shift+F5');
    expect(parseKeyboardEventToShortcut(keyEvent({ key: 'ArrowRight' }), false)).toBe('ArrowRight');
    expect(
      parseKeyboardEventToShortcut(keyEvent({ key: 'T', ctrlKey: true, shiftKey: true }), false)
    ).toBe('Mod+Shift+T');
  });

  it('ignores_bare_modifier_presses', () => {
    for (const modifier of ['Control', 'Shift', 'Alt', 'Meta']) {
      expect(parseKeyboardEventToShortcut(keyEvent({ key: modifier }), false)).toBeNull();
    }
  });
});

describe('matchesShortcutBinding and resolveShortcutAction', () => {
  it('matches_exact_binding_only', () => {
    expect(matchesShortcutBinding('Mod+B', keyEvent({ key: 'b', ctrlKey: true }), false)).toBe(
      true
    );
    expect(matchesShortcutBinding('Mod+B', keyEvent({ key: 'b' }), false)).toBe(false);
    expect(
      matchesShortcutBinding('F5', keyEvent({ key: 'F5', code: 'F5', shiftKey: true }), false)
    ).toBe(false);
    expect(
      matchesShortcutBinding('Shift+F5', keyEvent({ key: 'F5', code: 'F5', shiftKey: true }), false)
    ).toBe(true);
  });

  it('resolves_multiple_bindings_per_action_and_keeps_bare_F5_clicker_keys_unbound', () => {
    const config = createDefaultShortcutsConfig('leftRight');
    expect(resolveShortcutAction(config, keyEvent({ key: ' ', code: 'Space' }), false)).toBe(
      'nextSlide'
    );
    expect(resolveShortcutAction(config, keyEvent({ key: 'ArrowRight' }), false)).toBe('nextSlide');
    expect(resolveShortcutAction(config, keyEvent({ key: 'ArrowLeft' }), false)).toBe('prevSlide');
    expect(
      resolveShortcutAction(config, keyEvent({ key: 'F5', code: 'F5', ctrlKey: true }), false)
    ).toBe('countdownStartPause');
    expect(
      resolveShortcutAction(
        config,
        keyEvent({ key: 'F5', code: 'F5', ctrlKey: true, shiftKey: true }),
        false
      )
    ).toBe('countdownReset');
    // Presenter clickers send bare F5 / Shift+F5 from their "start slideshow" button: never bound by default.
    expect(resolveShortcutAction(config, keyEvent({ key: 'F5', code: 'F5' }), false)).toBeNull();
    expect(
      resolveShortcutAction(config, keyEvent({ key: 'F5', code: 'F5', shiftKey: true }), false)
    ).toBeNull();
    expect(resolveShortcutAction(config, keyEvent({ key: '3', code: 'Digit3' }), false)).toBe(
      'jumpSection3'
    );
    expect(resolveShortcutAction(config, keyEvent({ key: 'q' }), false)).toBeNull();

    const extra = {
      ...config,
      bindings: { ...config.bindings, toggleBlack: ['Mod+B', 'Alt+B'] }
    };
    expect(resolveShortcutAction(extra, keyEvent({ key: 'b', altKey: true }), false)).toBe(
      'toggleBlack'
    );
  });
});

describe('formatShortcutLabel', () => {
  it('renders_platform_modifier_and_arrow_glyphs', () => {
    expect(formatShortcutLabel('Mod+B', false)).toBe('Ctrl+B');
    expect(formatShortcutLabel('Mod+B', true)).toBe('Cmd+B');
    expect(formatShortcutLabel('ArrowRight', false)).toBe('\u2192');
    expect(formatShortcutLabel('ArrowLeft', false)).toBe('\u2190');
    expect(formatShortcutLabel('ArrowUp', false)).toBe('\u2191');
    expect(formatShortcutLabel('ArrowDown', false)).toBe('\u2193');
    expect(formatShortcutLabel('Shift+F5', false)).toBe('Shift+F5');
    expect(formatShortcutLabel('Mod+Shift+T', true)).toBe('Cmd+Shift+T');
  });
});

describe('shouldSuppressShortcut', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function mount(html: string): HTMLElement {
    document.body.innerHTML = html;
    return document.body.firstElementChild as HTMLElement;
  }

  it('suppresses_key_repeat_and_editable_targets', () => {
    const input = mount('<input id="a" />');
    expect(shouldSuppressShortcut(keyEvent({ key: '1', target: input }))).toBe(true);
    expect(shouldSuppressShortcut(keyEvent({ key: 'b', ctrlKey: true, target: input }))).toBe(true);

    const area = mount('<textarea></textarea>');
    expect(shouldSuppressShortcut(keyEvent({ key: ' ', target: area }))).toBe(true);

    const editable = mount('<div contenteditable="true"></div>');
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    expect(shouldSuppressShortcut(keyEvent({ key: 'a', target: editable }))).toBe(true);

    expect(
      shouldSuppressShortcut(keyEvent({ key: 'ArrowRight', repeat: true, target: document.body }))
    ).toBe(true);
  });

  it('suppresses_arrows_inside_arrow_navigable_widgets_but_not_modified_keys', () => {
    const tablist = mount('<div role="tablist"><button role="tab" id="t">T</button></div>');
    const tab = tablist.querySelector('#t') as HTMLElement;
    expect(shouldSuppressShortcut(keyEvent({ key: 'ArrowRight', target: tab }))).toBe(true);
    expect(shouldSuppressShortcut(keyEvent({ key: 'b', ctrlKey: true, target: tab }))).toBe(false);

    const slider = mount('<div role="slider" tabindex="0"></div>');
    expect(shouldSuppressShortcut(keyEvent({ key: 'ArrowLeft', target: slider }))).toBe(true);
  });

  it('suppresses_space_on_activation_targets_only', () => {
    const button = mount('<button>Go</button>');
    expect(shouldSuppressShortcut(keyEvent({ key: ' ', code: 'Space', target: button }))).toBe(
      true
    );
    expect(shouldSuppressShortcut(keyEvent({ key: 'ArrowRight', target: button }))).toBe(false);
    expect(
      shouldSuppressShortcut(keyEvent({ key: ' ', code: 'Space', target: document.body }))
    ).toBe(false);
  });

  it('assignShortcutBinding_adds_normalized_binding_and_steals_it_from_other_actions', () => {
    const base = createDefaultShortcutsConfig('leftRight');
    const next = assignShortcutBinding(base, 'toggleClear', 'ctrl+b');
    expect(next.bindings.toggleClear).toEqual(['Mod+B']);
    expect(next.bindings.toggleBlack).toEqual([]);
    expect(base.bindings.toggleBlack).toEqual(['Mod+B']);

    const again = assignShortcutBinding(next, 'toggleClear', 'Mod+B');
    expect(again.bindings.toggleClear).toEqual(['Mod+B']);
    expect(assignShortcutBinding(base, 'toggleClear', 'Mod+')).toBe(base);
  });

  it('removeShortcutBinding_drops_only_the_named_binding', () => {
    const base = createDefaultShortcutsConfig('leftRight');
    const next = removeShortcutBinding(base, 'nextSlide', 'Space');
    expect(next.bindings.nextSlide).toEqual(['ArrowRight']);
    expect(base.bindings.nextSlide).toEqual(['Space', 'ArrowRight']);
  });

  it('suppresses_everything_while_recording_or_when_a_dialog_is_open', () => {
    mount('<div data-shortcut-recording="true"></div>');
    expect(
      shouldSuppressShortcut(keyEvent({ key: 'b', ctrlKey: true, target: document.body }))
    ).toBe(true);

    document.body.innerHTML = '<div role="dialog"></div>';
    expect(shouldSuppressShortcut(keyEvent({ key: 'F2', code: 'F2', target: document.body }))).toBe(
      true
    );

    document.body.innerHTML = '';
    expect(shouldSuppressShortcut(keyEvent({ key: 'F2', code: 'F2', target: document.body }))).toBe(
      false
    );
  });
});

describe('presenter clicker rejection tier 1', () => {
  it('filters_clicker_rejected_keys_only_when_enabled_and_detects_shortcut_conflicts', () => {
    expect(normalizeClickerKeys(['pagedown', 'PageDown', '  ', 'arrowright', 'f5'])).toEqual([
      'PageDown',
      'ArrowRight',
      'F5'
    ]);

    const disabled_cfg = { enabled: false, keys: ['PageDown', 'ArrowRight'] };
    expect(
      isClickerRejectedEvent(disabled_cfg, keyEvent({ key: 'PageDown', code: 'PageDown' }), false)
    ).toBe(false);

    const enabled_cfg = { enabled: true, keys: ['PageDown', 'ArrowRight', 'F5'] };
    expect(
      isClickerRejectedEvent(enabled_cfg, keyEvent({ key: 'PageDown', code: 'PageDown' }), false)
    ).toBe(true);
    expect(
      isClickerRejectedEvent(enabled_cfg, keyEvent({ key: 'ArrowRight' }), false)
    ).toBe(true);
    expect(
      isClickerRejectedEvent(enabled_cfg, keyEvent({ key: 'ArrowLeft' }), false)
    ).toBe(false);

    const config = createDefaultShortcutsConfig('leftRight');
    const conflicts = findClickerShortcutConflicts(enabled_cfg.keys, config);
    expect(conflicts).toEqual([
      {
        binding: 'ArrowRight',
        actionId: 'nextSlide',
        actionLabel: 'Next Slide'
      }
    ]);
  });
});
