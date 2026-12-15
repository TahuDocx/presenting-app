/**
 * tests/renderer/lib/timer-names -- Pure timer-name normalization and override map.
 * Layer: tests/renderer  Rank: test
 */
import { describe, expect, it } from 'vitest';
import { applyTimerNames, normalizeTimerName, withTimerName } from '../../../src/shared/timer-names';
import { createDefaultTimers } from '../../../src/renderer/render/timers';

describe('timer names', () => {
  it('trims_and_caps_a_name_at_40_characters', () => {
    expect(normalizeTimerName('  Offering  ')).toBe('Offering');
    expect(normalizeTimerName('x'.repeat(41))).toHaveLength(40);
    expect(normalizeTimerName('   ')).toBe('');
  });

  it('adds_an_override_and_removes_it_when_the_name_is_empty', () => {
    const names = withTimerName({}, 'timer-elapsed', ' Message ');
    expect(names).toEqual({ 'timer-elapsed': 'Message' });
    expect(withTimerName(names, 'timer-elapsed', '  ')).toEqual({});
  });

  it('applies_saved_names_and_restores_defaults_for_the_rest', () => {
    const timers = applyTimerNames(createDefaultTimers(), createDefaultTimers(), {
      'timer-elapsed': 'Message'
    });
    expect(timers.map((t) => t.label)).toEqual([
      'Pre-Service',
      'Start 10:00',
      'Message',
      'System Clock'
    ]);
  });
});
