/**
 * main/infra/error -- Typed AppError builders, AppFailure exception, and IPC handler wrapper.
 * Layer: main/infra  Rank: 0  (imports shared/types only)
 * Invariant: Unhandled exceptions never cross ipcMain.handle; all errors normalize into IpcResult.
 */
import type { AppError, AppErrorCode, IpcResult } from '../../shared/types';

/**
 * Construct a structured AppError payload.
 */
export function createAppError(code: AppErrorCode, message: string, detail?: string): AppError {
  return detail !== undefined ? { code, message, detail } : { code, message };
}

/**
 * Domain error wrapper carrying a structured AppError across internal main-process boundaries.
 */
export class AppFailure extends Error {
  readonly appError: AppError;

  constructor(app_error: AppError, cause?: unknown) {
    super(app_error.message, cause !== undefined ? { cause } : undefined);
    this.name = 'AppFailure';
    this.appError = app_error;
  }
}

/**
 * Convert an unknown thrown value into an AppError.
 */
function normalizeError(err: unknown): AppError {
  if (err instanceof AppFailure) {
    return err.appError;
  }
  if (err instanceof Error) {
    return createAppError('INTERNAL', err.message, err.stack);
  }
  return createAppError('INTERNAL', String(err));
}

/**
 * Execute an IPC handler and wrap success or failure into a typed IpcResult<T> envelope.
 * Side effect: invokes `on_error` callback if `fn` throws.
 */
export async function handleIpc<T>(
  fn: () => Promise<T> | T,
  on_error?: (err: AppError) => void
): Promise<IpcResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err) {
    const app_error = normalizeError(err);
    if (on_error) {
      // Guard against logger failures masking the structured IPC error envelope.
      try {
        on_error(app_error);
      } catch {
        // Ignore secondary logging failure inside IPC error handler.
      }
    }
    return { ok: false, error: app_error };
  }
}
