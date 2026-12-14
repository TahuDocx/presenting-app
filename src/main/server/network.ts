/**
 * main/server/network -- LAN IPv4 interface discovery, QR SVG generation, and user-agent device labeling.
 * Layer: main/server  Rank: 4  (imports node:os, qrcode, shared/types; zero electron imports)
 * Invariant: Only IPv4 LAN addresses are surfaced for pairing QR codes; PINs are never embedded into pairing URLs.
 */
import * as os from 'node:os';
import QRCode from 'qrcode';
import type { RemoteInterfaceInfo } from '../../shared/types';

/**
 * Score IPv4 addresses so standard RFC 1918 LAN interfaces sort ahead of link-local addresses.
 */
function scoreLanAddress(address: string): number {
  if (address.startsWith('192.168.')) {
    return 0;
  }
  if (address.startsWith('10.')) {
    return 1;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) {
    return 2;
  }
  if (address.startsWith('169.254.')) {
    return 3;
  }
  return 4;
}

/**
 * Enumerate external IPv4 network interfaces for LAN remote pairing, falling back to loopback when offline.
 */
export function listLanInterfaces(
  port: number,
  raw_interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces()
): RemoteInterfaceInfo[] {
  const found: RemoteInterfaceInfo[] = [];
  const seen_addresses = new Set<string>();

  for (const [iface_name, entries] of Object.entries(raw_interfaces)) {
    if (!entries) {
      continue;
    }
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) {
        continue;
      }
      if (seen_addresses.has(entry.address)) {
        continue;
      }
      seen_addresses.add(entry.address);
      found.push({
        name: iface_name,
        address: entry.address,
        url: `http://${entry.address}:${port}`
      });
    }
  }

  found.sort((a, b) => {
    const score_diff = scoreLanAddress(a.address) - scoreLanAddress(b.address);
    if (score_diff !== 0) {
      return score_diff;
    }
    return a.name.localeCompare(b.name);
  });

  if (found.length === 0) {
    return [
      {
        name: 'Loopback',
        address: '127.0.0.1',
        url: `http://127.0.0.1:${port}`
      }
    ];
  }

  return found;
}

/**
 * Generate a crisp black-on-white inline SVG QR code for the LAN pairing URL.
 */
export async function generateRemoteQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0d0b08',
      light: '#ffffff'
    }
  });
}

/**
 * Extract a compact human-readable device label from an HTTP User-Agent header.
 */
export function parseClientDeviceLabel(user_agent: string | undefined, fallback_ip: string): string {
  const ua = user_agent ?? '';
  if (/iphone/i.test(ua)) {
    return 'iPhone';
  }
  if (/ipad/i.test(ua)) {
    return 'iPad';
  }
  if (/android/i.test(ua)) {
    return 'Android';
  }
  if (/macintosh|mac os x/i.test(ua)) {
    return 'Mac Browser';
  }
  if (/windows/i.test(ua)) {
    return 'Windows Browser';
  }
  if (/linux/i.test(ua)) {
    return 'Linux Browser';
  }
  return fallback_ip;
}
