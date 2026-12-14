/**
 * main/server/auth -- PIN generation, constant-time verification, session tokens, lockout rate-limiting, and LAN IP guard.
 * Layer: main/server  Rank: 4  (imports node:crypto only; zero electron/UI dependencies)
 * Invariant: Remote sessions are short-lived, revocable, PIN-gated, rate-limited per IP, and restricted to LAN/loopback peers.
 */
import * as crypto from 'node:crypto';

export const DEFAULT_MAX_FAILED_ATTEMPTS = 5;
export const DEFAULT_LOCKOUT_MS = 60_000;
export const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const MIN_PIN_LENGTH = 4;
export const MAX_PIN_LENGTH = 8;

export interface RemoteAuthOptions {
  pinLength?: number;
  initialPin?: string;
  maxFailedAttempts?: number;
  lockoutMs?: number;
  sessionTtlMs?: number;
  now?: () => number;
}

export type PinAuthResult =
  | {
      ok: true;
      token: string;
      clientId: string;
      expiresAtMs: number;
    }
  | {
      ok: false;
      code: 'INVALID_PIN' | 'LOCKED_OUT';
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    };

export type TokenValidationResult =
  | {
      valid: true;
      clientId: string;
      ip: string;
      label: string;
    }
  | {
      valid: false;
    };

interface SessionRecord {
  clientId: string;
  ip: string;
  label: string;
  expiresAtMs: number;
}

interface FailureRecord {
  count: number;
  lockedUntilMs: number;
}

export interface RemoteAuthManager {
  getPin: () => string;
  getPinLength: () => number;
  setPinLength: (length: number) => string;
  regeneratePin: () => string;
  verifyPinAndIssueToken: (
    client_ip: string,
    pin_attempt: string,
    device_label?: string
  ) => PinAuthResult;
  validateToken: (token: string | null | undefined) => TokenValidationResult;
  revokeAllSessions: () => number;
  getLockoutConfig: () => { maxFailedAttempts: number; lockoutSeconds: number };
}

/**
 * Clamp requested PIN digit count to the supported 4..8 range.
 */
export function clampPinLength(length: number): number {
  if (!Number.isFinite(length)) {
    return 6;
  }
  return Math.max(MIN_PIN_LENGTH, Math.min(MAX_PIN_LENGTH, Math.round(length)));
}

/**
 * Generate a cryptographically random numeric PIN preserving leading zeros.
 */
export function generateNumericPin(length: number): string {
  const clamped = clampPinLength(length);
  let digits = '';
  for (let i = 0; i < clamped; i += 1) {
    digits += String(crypto.randomInt(0, 10));
  }
  return digits;
}

/**
 * Normalize socket remote addresses (strip IPv4-mapped IPv6 `::ffff:` prefix).
 */
export function normalizeClientIp(raw_ip: string | undefined | null): string {
  if (!raw_ip) {
    return '';
  }
  const trimmed = raw_ip.trim().toLowerCase();
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice('::ffff:'.length);
  }
  return trimmed;
}

/**
 * Check whether an IPv4 dotted-quad string is a loopback, RFC 1918 private LAN, or link-local address.
 */
function isPrivateOrLoopbackIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return false;
  }
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return false;
    }
    const num = Number(part);
    if (num < 0 || num > 255) {
      return false;
    }
    octets.push(num);
  }
  const [a, b] = octets;
  if (a === 127) {
    return true;
  }
  if (a === 10) {
    return true;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  if (a === 169 && b === 254) {
    return true;
  }
  return false;
}

/**
 * Enforce the LAN-only trust boundary: allow only loopback, RFC 1918 IPv4, link-local, and IPv6 ULA/link-local peers.
 */
export function isAllowedLanAddress(raw_ip: string | undefined | null): boolean {
  const ip = normalizeClientIp(raw_ip);
  if (!ip) {
    return false;
  }
  if (ip === '::1') {
    return true;
  }
  if (ip.includes('.')) {
    return isPrivateOrLoopbackIpv4(ip);
  }
  // IPv6 ULA (fc00::/7 -> fc.. or fd..) or link-local (fe80::/10 -> fe80..febf).
  const first_hextet = ip.split(':')[0] ?? '';
  if (/^[0-9a-f]{1,4}$/.test(first_hextet)) {
    const val = parseInt(first_hextet, 16);
    if ((val & 0xfe00) === 0xfc00) {
      return true;
    }
    if ((val & 0xffc0) === 0xfe80) {
      return true;
    }
  }
  return false;
}

/**
 * Constant-time UTF-8 string equality check to prevent timing leaks during PIN verification.
 */
function timingSafeStringEqual(a: string, b: string): boolean {
  const buf_a = Buffer.from(a, 'utf8');
  const buf_b = Buffer.from(b, 'utf8');
  if (buf_a.length !== buf_b.length) {
    // Still run a fixed-size comparison so length mismatches do not short-circuit noticeably.
    crypto.timingSafeEqual(buf_a, buf_a);
    return false;
  }
  return crypto.timingSafeEqual(buf_a, buf_b);
}

/**
 * Create an in-memory PIN and session manager for the LAN wireless remote server.
 */
export function createRemoteAuthManager(options: RemoteAuthOptions = {}): RemoteAuthManager {
  let pin_length = clampPinLength(options.pinLength ?? 6);
  let active_pin =
    options.initialPin && /^\d{4,8}$/.test(options.initialPin)
      ? options.initialPin
      : generateNumericPin(pin_length);
  const max_failed = Math.max(1, Math.round(options.maxFailedAttempts ?? DEFAULT_MAX_FAILED_ATTEMPTS));
  const lockout_ms = Math.max(1_000, Math.round(options.lockoutMs ?? DEFAULT_LOCKOUT_MS));
  const session_ttl_ms = Math.max(1_000, Math.round(options.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS));
  const now = options.now ?? (() => Date.now());

  const sessions = new Map<string, SessionRecord>();
  const failures = new Map<string, FailureRecord>();

  const pruneExpiredSessions = (): void => {
    const current_ms = now();
    for (const [token, record] of sessions.entries()) {
      if (record.expiresAtMs <= current_ms) {
        sessions.delete(token);
      }
    }
  };

  return {
    getPin: () => active_pin,
    getPinLength: () => pin_length,
    setPinLength: (next_length: number) => {
      const clamped = clampPinLength(next_length);
      if (clamped !== pin_length) {
        pin_length = clamped;
        active_pin = generateNumericPin(pin_length);
      }
      return active_pin;
    },
    regeneratePin: () => {
      active_pin = generateNumericPin(pin_length);
      return active_pin;
    },
    verifyPinAndIssueToken: (
      client_ip: string,
      pin_attempt: string,
      device_label?: string
    ): PinAuthResult => {
      const normalized_ip = normalizeClientIp(client_ip) || 'unknown';
      const current_ms = now();

      const existing_failure = failures.get(normalized_ip);
      if (existing_failure && existing_failure.lockedUntilMs > current_ms) {
        const retry_after_seconds = Math.max(
          1,
          Math.ceil((existing_failure.lockedUntilMs - current_ms) / 1000)
        );
        return {
          ok: false,
          code: 'LOCKED_OUT',
          retryAfterSeconds: retry_after_seconds
        };
      }
      if (existing_failure && existing_failure.lockedUntilMs > 0 && existing_failure.lockedUntilMs <= current_ms) {
        failures.delete(normalized_ip);
      }

      const trimmed_pin = pin_attempt.trim();
      if (!timingSafeStringEqual(trimmed_pin, active_pin)) {
        const next_count = (failures.get(normalized_ip)?.count ?? 0) + 1;
        if (next_count >= max_failed) {
          failures.set(normalized_ip, {
            count: next_count,
            lockedUntilMs: current_ms + lockout_ms
          });
          return {
            ok: false,
            code: 'LOCKED_OUT',
            retryAfterSeconds: Math.ceil(lockout_ms / 1000)
          };
        }
        failures.set(normalized_ip, {
          count: next_count,
          lockedUntilMs: 0
        });
        return {
          ok: false,
          code: 'INVALID_PIN',
          remainingAttempts: max_failed - next_count
        };
      }

      failures.delete(normalized_ip);
      pruneExpiredSessions();

      const token = crypto.randomBytes(24).toString('base64url');
      const client_id = crypto.randomBytes(8).toString('hex');
      const expires_at_ms = current_ms + session_ttl_ms;

      sessions.set(token, {
        clientId: client_id,
        ip: normalized_ip,
        label: device_label?.trim() || normalized_ip,
        expiresAtMs: expires_at_ms
      });

      return {
        ok: true,
        token,
        clientId: client_id,
        expiresAtMs: expires_at_ms
      };
    },
    validateToken: (token: string | null | undefined): TokenValidationResult => {
      if (!token) {
        return { valid: false };
      }
      const record = sessions.get(token);
      if (!record) {
        return { valid: false };
      }
      if (record.expiresAtMs <= now()) {
        sessions.delete(token);
        return { valid: false };
      }
      return {
        valid: true,
        clientId: record.clientId,
        ip: record.ip,
        label: record.label
      };
    },
    revokeAllSessions: () => {
      const count = sessions.size;
      sessions.clear();
      return count;
    },
    getLockoutConfig: () => ({
      maxFailedAttempts: max_failed,
      lockoutSeconds: Math.ceil(lockout_ms / 1000)
    })
  };
}
