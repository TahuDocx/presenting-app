/**
 * renderer/model/data/errors -- Pure AppError type guard and operator-friendly error formatter.
 * Layer: renderer/model/data  Rank: 2  (imports shared/types only; NEVER imports model/stores)
 * Invariant: Error formatting never throws on malformed or unknown error values.
 */
import type { AppError, AppErrorCode } from '../../../shared/types';

export interface FormattedError {
  title: string;
  detail?: string;
}

const APP_ERROR_CODES = new Set<AppErrorCode>([
  'IO_ERROR',
  'NOT_FOUND',
  'CORRUPT_DATA',
  'SCHEMA_TOO_NEW',
  'LIBRARY_LOCKED',
  'FFMPEG_FAILED',
  'INVALID_INPUT',
  'UNAUTHORIZED',
  'RATE_LIMITED',
  'PORT_IN_USE',
  'INTERNAL'
]);

/**
 * Type guard verifying whether an unknown value conforms to `AppError`.
 */
export function isAppError(value: unknown): value is AppError {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.code !== 'string' || !APP_ERROR_CODES.has(candidate.code as AppErrorCode)) {
    return false;
  }
  if (typeof candidate.message !== 'string') {
    return false;
  }
  return candidate.detail === undefined || typeof candidate.detail === 'string';
}

/**
 * Format an `AppError`, `Error`, string, or unknown thrown value into toast-ready `{ title, detail }`.
 */
export function formatAppError(err: unknown, fallback_title = 'Unexpected error'): FormattedError {
  if (isAppError(err)) {
    const title = err.message.trim() || fallback_title;
    const trimmed_detail = err.detail?.trim();
    return {
      title,
      detail: trimmed_detail ? `[${err.code}] ${trimmed_detail}` : `[${err.code}]`
    };
  }

  if (err instanceof Error) {
    const trimmed = err.message.trim();
    return { title: trimmed || fallback_title };
  }

  if (typeof err === 'string') {
    const trimmed = err.trim();
    return { title: trimmed || fallback_title };
  }

  return { title: fallback_title };
}
