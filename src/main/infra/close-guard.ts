/**
 * main/infra/close-guard -- Pure state machine distinguishing expected (user-confirmed) vs unexpected app closes.
 * Layer: main/infra  Rank: 1  (zero external imports)
 * Invariant: Only an explicit user confirmation via the close prompt marks a close as expected and clears crash recovery.
 */

export type WindowCloseAction = 'prompt' | 'allow';

export interface CloseGuard {
  /** Decide whether a Control window `close` event should prompt the user or proceed immediately. */
  handleWindowClose: (renderer_alive: boolean) => WindowCloseAction;
  /** Record that the user explicitly confirmed closing via the in-app prompt. */
  confirmExpectedClose: () => void;
  /** Allow programmatic `app.quit()` (`before-quit`) to close windows without marking an expected close. */
  markProgrammaticQuit: () => void;
  /** Record an unexpected termination (OS shutdown, crash, signal) so recovery is preserved. */
  markUnexpectedExit: () => void;
  /** True only when the user explicitly confirmed closing via the prompt. */
  isExpectedClose: () => boolean;
  /** True when `session.recovery.json` should be deleted on exit (expected close only). */
  shouldClearRecoveryOnExit: () => boolean;
  /** True when auto close-backup should run on exit (expected close only). */
  shouldRunAutoBackupOnExit: () => boolean;
  /** True when late `recovery:save` IPC writes must be ignored because an expected close is underway. */
  shouldIgnoreRecoverySave: () => boolean;
}

/**
 * Create a per-session close guard tracking expected vs unexpected exit transitions.
 */
export function createCloseGuard(): CloseGuard {
  let expected_close = false;
  let programmatic_quit = false;
  let unexpected_exit = false;

  return {
    handleWindowClose: (renderer_alive: boolean): WindowCloseAction => {
      if (expected_close || programmatic_quit || unexpected_exit || !renderer_alive) {
        return 'allow';
      }
      return 'prompt';
    },
    confirmExpectedClose: () => {
      expected_close = true;
    },
    markProgrammaticQuit: () => {
      programmatic_quit = true;
    },
    markUnexpectedExit: () => {
      unexpected_exit = true;
    },
    isExpectedClose: () => expected_close,
    shouldClearRecoveryOnExit: () => expected_close,
    shouldRunAutoBackupOnExit: () => expected_close,
    shouldIgnoreRecoverySave: () => expected_close
  };
}
