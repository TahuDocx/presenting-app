/**
 * tests/main/infra/close-guard -- Unit tests for expected (user-confirmed) vs unexpected app close state machine.
 * Layer: tests/main  Rank: test  (verifies pure Rank 1 main/infra/close-guard.ts)
 * Invariant: Only an explicit user confirmation clears crash recovery and runs auto close-backup.
 */
import { describe, expect, it } from 'vitest';
import { createCloseGuard } from '../../../src/main/infra/close-guard';

describe('main/infra/close-guard', () => {
  it('prompts_on_user_window_close_and_allows_expected_close_only_after_confirmation', () => {
    const guard = createCloseGuard();

    expect(guard.isExpectedClose()).toBe(false);
    expect(guard.shouldClearRecoveryOnExit()).toBe(false);
    expect(guard.shouldRunAutoBackupOnExit()).toBe(false);
    expect(guard.shouldIgnoreRecoverySave()).toBe(false);

    // User clicks X / Alt+F4 -> blocked with prompt.
    expect(guard.handleWindowClose(true)).toBe('prompt');
    expect(guard.isExpectedClose()).toBe(false);

    // User clicks Close App -> expected close confirmed, window allowed to close.
    guard.confirmExpectedClose();
    expect(guard.handleWindowClose(true)).toBe('allow');
    expect(guard.isExpectedClose()).toBe(true);
    expect(guard.shouldClearRecoveryOnExit()).toBe(true);
    expect(guard.shouldRunAutoBackupOnExit()).toBe(true);
    expect(guard.shouldIgnoreRecoverySave()).toBe(true);
  });

  it('preserves_recovery_when_renderer_crashes_or_unexpected_exit_occurs', () => {
    const crashed_guard = createCloseGuard();
    // Dead renderer cannot show a prompt -> allow close, but mark as unexpected (keep recovery).
    expect(crashed_guard.handleWindowClose(false)).toBe('allow');
    expect(crashed_guard.isExpectedClose()).toBe(false);
    expect(crashed_guard.shouldClearRecoveryOnExit()).toBe(false);
    expect(crashed_guard.shouldRunAutoBackupOnExit()).toBe(false);

    const os_shutdown_guard = createCloseGuard();
    os_shutdown_guard.markUnexpectedExit();
    expect(os_shutdown_guard.handleWindowClose(true)).toBe('allow');
    expect(os_shutdown_guard.isExpectedClose()).toBe(false);
    expect(os_shutdown_guard.shouldClearRecoveryOnExit()).toBe(false);
  });

  it('allows_programmatic_quit_without_hanging_while_keeping_recovery_unless_confirmed', () => {
    const guard = createCloseGuard();
    guard.markProgrammaticQuit();
    expect(guard.handleWindowClose(true)).toBe('allow');
    expect(guard.isExpectedClose()).toBe(false);
    expect(guard.shouldClearRecoveryOnExit()).toBe(false);

    // Confirming first, then before-quit firing as Electron shuts down, stays expected.
    const confirmed_guard = createCloseGuard();
    confirmed_guard.confirmExpectedClose();
    confirmed_guard.markProgrammaticQuit();
    confirmed_guard.markUnexpectedExit();
    expect(confirmed_guard.isExpectedClose()).toBe(true);
    expect(confirmed_guard.shouldClearRecoveryOnExit()).toBe(true);
  });
});
