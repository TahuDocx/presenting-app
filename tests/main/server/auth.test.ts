/**
 * Tests for M18 remote PIN auth, session token TTL, brute-force lockout, and LAN subnet allow-list.
 */
import { describe, expect, it } from 'vitest';
import {
  createRemoteAuthManager,
  generateNumericPin,
  isAllowedLanAddress,
  normalizeClientIp
} from '../../../src/main/server/auth';
import { listLanInterfaces, parseClientDeviceLabel } from '../../../src/main/server/network';

describe('main/server/auth', () => {
  it('generates_numeric_PINs_clamped_to_4_through_8_digits_and_verifies_constant_time', () => {
    const pin_4 = generateNumericPin(2);
    const pin_6 = generateNumericPin(6);
    const pin_8 = generateNumericPin(12);

    expect(pin_4).toMatch(/^\d{4}$/);
    expect(pin_6).toMatch(/^\d{6}$/);
    expect(pin_8).toMatch(/^\d{8}$/);

    const auth = createRemoteAuthManager({ initialPin: '048291', pinLength: 6 });
    expect(auth.getPin()).toBe('048291');

    const bad = auth.verifyPinAndIssueToken('192.168.1.50', '048290');
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.code).toBe('INVALID_PIN');
      expect(bad.remainingAttempts).toBe(4);
    }

    const ok = auth.verifyPinAndIssueToken('192.168.1.50', '048291', 'iPhone');
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.token.length).toBeGreaterThanOrEqual(32);
      const checked = auth.validateToken(ok.token);
      expect(checked.valid).toBe(true);
    }
  });

  it('locks_out_client_IP_after_5_failed_attempts_and_unlocks_after_window_expires', () => {
    let clock_ms = 1_000_000;
    const auth = createRemoteAuthManager({
      initialPin: '123456',
      maxFailedAttempts: 5,
      lockoutMs: 60_000,
      now: () => clock_ms
    });

    for (let i = 0; i < 4; i += 1) {
      const attempt = auth.verifyPinAndIssueToken('192.168.1.77', '000000');
      expect(attempt.ok).toBe(false);
      if (!attempt.ok) {
        expect(attempt.code).toBe('INVALID_PIN');
        expect(attempt.remainingAttempts).toBe(4 - i);
      }
    }

    const fifth = auth.verifyPinAndIssueToken('192.168.1.77', '000000');
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.code).toBe('LOCKED_OUT');
      expect(fifth.retryAfterSeconds).toBe(60);
    }

    // Even the correct PIN is rejected while locked out, but another LAN IP is unaffected.
    const blocked_valid = auth.verifyPinAndIssueToken('192.168.1.77', '123456');
    expect(blocked_valid.ok).toBe(false);
    if (!blocked_valid.ok) {
      expect(blocked_valid.code).toBe('LOCKED_OUT');
    }
    const other_ip = auth.verifyPinAndIssueToken('192.168.1.88', '123456');
    expect(other_ip.ok).toBe(true);

    // After 60 seconds, the locked IP can authenticate again.
    clock_ms += 60_001;
    const recovered = auth.verifyPinAndIssueToken('192.168.1.77', '123456');
    expect(recovered.ok).toBe(true);
  });

  it('expires_session_tokens_by_TTL_and_revokes_all_active_sessions_immediately', () => {
    let clock_ms = 5_000_000;
    const auth = createRemoteAuthManager({
      initialPin: '654321',
      sessionTtlMs: 10_000,
      now: () => clock_ms
    });

    const first = auth.verifyPinAndIssueToken('10.0.0.12', '654321');
    const second = auth.verifyPinAndIssueToken('10.0.0.13', '654321');
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) {
      return;
    }

    expect(auth.validateToken(first.token).valid).toBe(true);
    expect(auth.revokeAllSessions()).toBe(2);
    expect(auth.validateToken(first.token).valid).toBe(false);
    expect(auth.validateToken(second.token).valid).toBe(false);

    const third = auth.verifyPinAndIssueToken('10.0.0.14', '654321');
    expect(third.ok).toBe(true);
    if (!third.ok) {
      return;
    }
    clock_ms += 10_001;
    expect(auth.validateToken(third.token).valid).toBe(false);
  });

  it('enforces_private_LAN_and_loopback_subnet_allow_list', () => {
    expect(normalizeClientIp('::ffff:192.168.1.15')).toBe('192.168.1.15');
    expect(isAllowedLanAddress('127.0.0.1')).toBe(true);
    expect(isAllowedLanAddress('::1')).toBe(true);
    expect(isAllowedLanAddress('::ffff:10.12.34.56')).toBe(true);
    expect(isAllowedLanAddress('172.16.0.5')).toBe(true);
    expect(isAllowedLanAddress('172.31.255.254')).toBe(true);
    expect(isAllowedLanAddress('192.168.0.101')).toBe(true);
    expect(isAllowedLanAddress('169.254.10.20')).toBe(true);
    expect(isAllowedLanAddress('fe80::1')).toBe(true);
    expect(isAllowedLanAddress('fd12:3456:789a::1')).toBe(true);

    // Public internet & out-of-range addresses are rejected.
    expect(isAllowedLanAddress('8.8.8.8')).toBe(false);
    expect(isAllowedLanAddress('172.15.255.255')).toBe(false);
    expect(isAllowedLanAddress('172.32.0.1')).toBe(false);
    expect(isAllowedLanAddress('203.0.113.10')).toBe(false);
    expect(isAllowedLanAddress('2001:4860:4860::8888')).toBe(false);
    expect(isAllowedLanAddress('')).toBe(false);
    expect(isAllowedLanAddress(undefined)).toBe(false);
  });

  it('lists_LAN_IPv4_interfaces_with_private_subnets_first_and_formats_device_labels', () => {
    const interfaces = listLanInterfaces(7777, {
      Loopback: [
        {
          address: '127.0.0.1',
          netmask: '255.0.0.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: true,
          cidr: '127.0.0.1/8'
        }
      ],
      'Wi-Fi': [
        {
          address: '192.168.1.42',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: 'aa:bb:cc:dd:ee:ff',
          internal: false,
          cidr: '192.168.1.42/24'
        }
      ],
      LinkLocal: [
        {
          address: '169.254.8.4',
          netmask: '255.255.0.0',
          family: 'IPv4',
          mac: 'aa:bb:cc:dd:ee:00',
          internal: false,
          cidr: '169.254.8.4/16'
        }
      ]
    });

    expect(interfaces.map((item) => item.address)).toEqual(['192.168.1.42', '169.254.8.4']);
    expect(interfaces[0]?.url).toBe('http://192.168.1.42:7777');
    expect(parseClientDeviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', '192.168.1.9')).toBe(
      'iPhone'
    );
    expect(parseClientDeviceLabel('Mozilla/5.0 (Linux; Android 14; Pixel 8)', '192.168.1.9')).toBe(
      'Android'
    );
  });
});
