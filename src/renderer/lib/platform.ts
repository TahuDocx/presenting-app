/**
 * renderer/lib/platform -- Cross-platform OS detection helpers for renderer shortcuts and chrome.
 * Layer: renderer/lib  Rank: 0  (pure leaf helper; zero imports)
 * Invariant: Pure function; never touches Node or Electron APIs.
 */

/**
 * Return true when running on macOS/Darwin, using `platform_override` when supplied.
 */
export function isMacPlatform(platform_override?: string): boolean {
  const raw_platform =
    platform_override ??
    (typeof navigator !== 'undefined' ? `${navigator.platform} ${navigator.userAgent}` : '');
  return /mac|darwin/i.test(raw_platform);
}
