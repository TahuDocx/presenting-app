/**
 * tests/renderer/stores/toasts-store -- Unit tests for errors.ts formatting and useToastsStore.
 * Layer: tests/renderer  Rank: test  (verifies toast queue cap, dismissal, and reportError IPC logging)
 * Invariant: reportError never throws and caps active toasts at 5 and errorLog at 100.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresenterBridge } from '../../../src/shared/ipc';
import { formatAppError, isAppError } from '../../../src/renderer/model/data/errors';
import { useToastsStore } from '../../../src/renderer/model/stores/toasts-store';

function installMockLogError(): ReturnType<typeof vi.fn<(message: string, detail?: string) => Promise<{ ok: true; data: undefined }>>> {
  const logError = vi.fn(async () => ({ ok: true as const, data: undefined }));
  const mock_bridge: Partial<PresenterBridge> = { logError };
  Object.defineProperty(window, 'presenter', {
    value: mock_bridge,
    configurable: true,
    writable: true
  });
  return logError;
}

describe('errors helper', () => {
  it('identifies_AppError_and_formats_various_error_shapes', () => {
    const app_err = { code: 'IO_ERROR', message: 'Disk full', detail: '/tmp/song.json' };
    expect(isAppError(app_err)).toBe(true);
    expect(isAppError({ code: 'UNKNOWN_CODE', message: 'nope' })).toBe(false);
    expect(isAppError(new Error('boom'))).toBe(false);

    expect(formatAppError(app_err)).toEqual({
      title: 'Disk full',
      detail: '[IO_ERROR] /tmp/song.json'
    });
    expect(formatAppError({ code: 'NOT_FOUND', message: '' }, 'Missing item')).toEqual({
      title: 'Missing item',
      detail: '[NOT_FOUND]'
    });
    expect(formatAppError(new Error('Network down'))).toEqual({
      title: 'Network down'
    });
    expect(formatAppError('Plain string error')).toEqual({
      title: 'Plain string error'
    });
    expect(formatAppError(null, 'Fallback title')).toEqual({
      title: 'Fallback title'
    });
  });
});

describe('useToastsStore', () => {
  let logErrorSpy: ReturnType<typeof installMockLogError>;

  beforeEach(() => {
    logErrorSpy = installMockLogError();
    useToastsStore.getState().reset();
  });

  it('pushes_dismisses_clears_and_caps_visible_toasts_at_5', () => {
    const ids: string[] = [];
    for (let idx = 1; idx <= 7; idx += 1) {
      ids.push(
        useToastsStore.getState().pushToast({
          tone: 'info',
          title: `Toast ${idx}`
        })
      );
    }

    const { toasts } = useToastsStore.getState();
    expect(toasts).toHaveLength(5);
    expect(toasts.map((item) => item.title)).toEqual([
      'Toast 3',
      'Toast 4',
      'Toast 5',
      'Toast 6',
      'Toast 7'
    ]);

    useToastsStore.getState().dismissToast(ids[3]);
    expect(useToastsStore.getState().toasts.map((item) => item.title)).toEqual([
      'Toast 3',
      'Toast 5',
      'Toast 6',
      'Toast 7'
    ]);

    useToastsStore.getState().clearToasts();
    expect(useToastsStore.getState().toasts).toEqual([]);
  });

  it('reportError_formats_appends_log_and_forwards_to_window_presenter_logError', () => {
    const toast_id = useToastsStore
      .getState()
      .reportError({ code: 'CORRUPT_DATA', message: 'Invalid JSON', detail: 'line 4' });

    const { toasts, errorLog } = useToastsStore.getState();
    expect(toast_id).toBeTruthy();
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toMatchObject({
      id: toast_id,
      tone: 'error',
      title: 'Invalid JSON',
      detail: '[CORRUPT_DATA] line 4'
    });
    expect(errorLog).toHaveLength(1);
    expect(errorLog[0]).toMatchObject({
      title: 'Invalid JSON',
      detail: '[CORRUPT_DATA] line 4'
    });
    expect(logErrorSpy).toHaveBeenCalledTimes(1);
    expect(logErrorSpy).toHaveBeenCalledWith('Invalid JSON', '[CORRUPT_DATA] line 4');
  });

  it('caps_errorLog_at_100_entries_and_swallows_logError_failures', () => {
    logErrorSpy.mockImplementation(() => {
      throw new Error('IPC bridge broken');
    });

    for (let idx = 1; idx <= 105; idx += 1) {
      expect(() =>
        useToastsStore.getState().reportError(new Error(`Error ${idx}`))
      ).not.toThrow();
    }

    const { errorLog, toasts } = useToastsStore.getState();
    expect(errorLog).toHaveLength(100);
    expect(errorLog[0].title).toBe('Error 6');
    expect(errorLog[99].title).toBe('Error 105');
    expect(toasts).toHaveLength(5);
  });
});
