/**
 * main/infra/windows -- BrowserWindow factory, anti-website hardening, app menu, and media:// protocol.
 * Layer: main/infra  Rank: 2  (imports error, shared/*, electron, node:fs, node:path, node:stream)
 * Invariant: No native Chromium menu or context menu; strict navigation, popup, shortcut, and media-root lockdown.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { app, BrowserWindow, Menu, protocol } from 'electron';

export interface ControlWindowOptions {
  devUrl?: string;
  htmlPath: string;
}

const BLOCKED_ACCEL_KEYS = new Set(['r', 'p', '=', '+', '-', '_', '0']);

const MIME_TYPES: Record<string, string> = {
  '.aac': 'audio/aac',
  '.avi': 'video/x-msvideo',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.flac': 'audio/flac',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.wmv': 'video/x-ms-wmv'
};

/**
 * Configure the platform application menu without browser reload, devtools, zoom, or find roles.
 * Side effect: mutates Electron's application menu.
 */
export function setupApplicationMenu(on_request_close?: () => void): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }

  const mac_template: Electron.MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        {
          label: `Quit ${app.name}`,
          accelerator: 'Command+Q',
          click: () => {
            if (on_request_close) {
              on_request_close();
            } else {
              app.quit();
            }
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'close' }]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(mac_template));
}

function getMimeType(file_path: string): string {
  const ext = path.extname(file_path).toLowerCase();
  return MIME_TYPES[ext] ?? 'application/octet-stream';
}

function isPathInsideRoot(candidate_path: string, root_path: string): boolean {
  const normalized_root = path.resolve(root_path);
  const normalized_candidate = path.resolve(candidate_path);
  const compare_root = process.platform === 'win32' ? normalized_root.toLowerCase() : normalized_root;
  const compare_candidate =
    process.platform === 'win32' ? normalized_candidate.toLowerCase() : normalized_candidate;
  const relative_path = path.relative(compare_root, compare_candidate);
  return relative_path === '' || (!relative_path.startsWith('..') && !path.isAbsolute(relative_path));
}

function resolveMediaRequestPath(request_url: string): string | null {
  let parsed_url: URL;
  try {
    parsed_url = new URL(request_url);
  } catch {
    return null;
  }

  if (parsed_url.protocol !== 'media:') {
    return null;
  }

  if (parsed_url.hostname !== '' && !['local', 'file', 'media'].includes(parsed_url.hostname)) {
    return null;
  }

  let decoded_pathname: string;
  try {
    decoded_pathname = decodeURIComponent(parsed_url.pathname);
  } catch {
    return null;
  }

  if (!decoded_pathname || decoded_pathname.includes('\0')) {
    return null;
  }

  if (decoded_pathname.split(/[\\/]/).includes('..')) {
    return null;
  }

  const fs_path =
    process.platform === 'win32' && /^\/[A-Za-z]:/.test(decoded_pathname)
      ? decoded_pathname.slice(1)
      : decoded_pathname;

  return path.resolve(fs_path);
}

function parseByteRange(
  range_header: string,
  file_size: number
): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range_header.trim());
  if (!match) {
    return null;
  }

  const [, raw_start, raw_end] = match;
  if (raw_start === '' && raw_end === '') {
    return null;
  }

  if (file_size <= 0) {
    return null;
  }

  let start: number;
  let end: number;
  if (raw_start === '') {
    const suffix_length = Number(raw_end);
    if (!Number.isFinite(suffix_length) || suffix_length <= 0) {
      return null;
    }
    start = Math.max(0, file_size - suffix_length);
    end = file_size - 1;
  } else {
    start = Number(raw_start);
    end = raw_end === '' ? file_size - 1 : Math.min(Number(raw_end), file_size - 1);
  }

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    start >= file_size ||
    end < start
  ) {
    return null;
  }

  return { start, end };
}

function isSameNormalizedPath(left_path: string, right_path: string): boolean {
  const resolved_left = path.resolve(left_path);
  const resolved_right = path.resolve(right_path);
  return process.platform === 'win32'
    ? resolved_left.toLowerCase() === resolved_right.toLowerCase()
    : resolved_left === resolved_right;
}

/**
 * Register the custom `media://` protocol handler with root & registered-file allow-list enforcement and HTTP 206 Range support.
 * Side effect: binds `protocol.handle('media', ...)` on Electron's default session.
 */
export function registerMediaProtocol(
  get_allowed_roots: () => string[],
  get_allowed_files?: () => Iterable<string>
): void {
  protocol.handle('media', async (request) => {
    const resolved_file = resolveMediaRequestPath(request.url);
    if (!resolved_file) {
      return new Response('Forbidden', { status: 403 });
    }

    const allowed_roots = get_allowed_roots().filter((root_dir) => root_dir.trim().length > 0);
    const allowed_files = get_allowed_files
      ? Array.from(get_allowed_files()).filter((file_path) => file_path.trim().length > 0)
      : [];

    const is_lexically_in_root = allowed_roots.some((root_dir) =>
      isPathInsideRoot(resolved_file, root_dir)
    );
    const is_lexically_registered = allowed_files.some((allowed_file) =>
      isSameNormalizedPath(resolved_file, allowed_file)
    );
    if (!is_lexically_in_root && !is_lexically_registered) {
      return new Response('Forbidden', { status: 403 });
    }

    let real_file: string;
    let stats: fs.Stats;
    try {
      real_file = await fs.promises.realpath(resolved_file);
      stats = await fs.promises.stat(real_file);
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        return new Response('Not Found', { status: 404 });
      }
      return new Response('Forbidden', { status: 403 });
    }

    if (!stats.isFile()) {
      return new Response('Not Found', { status: 404 });
    }

    const real_roots = (
      await Promise.all(
        allowed_roots.map(async (root_dir) => {
          try {
            return await fs.promises.realpath(root_dir);
          } catch {
            return null;
          }
        })
      )
    ).filter((root_dir): root_dir is string => root_dir !== null);

    const real_registered_files = (
      await Promise.all(
        allowed_files.map(async (file_path) => {
          try {
            return await fs.promises.realpath(file_path);
          } catch {
            return null;
          }
        })
      )
    ).filter((file_path): file_path is string => file_path !== null);

    const is_real_in_root = real_roots.some((root_dir) => isPathInsideRoot(real_file, root_dir));
    const is_real_registered = real_registered_files.some((allowed_file) =>
      isSameNormalizedPath(real_file, allowed_file)
    );

    if (!is_real_in_root && !is_real_registered) {
      return new Response('Forbidden', { status: 403 });
    }

    const content_type = getMimeType(real_file);
    const file_size = stats.size;
    const range_header = request.headers.get('range');

    if (range_header) {
      const parsed_range = parseByteRange(range_header, file_size);
      if (!parsed_range) {
        return new Response('Range Not Satisfiable', {
          status: 416,
          headers: { 'Content-Range': `bytes */${file_size}` }
        });
      }

      const { start, end } = parsed_range;
      const node_stream = fs.createReadStream(real_file, { start, end });
      const web_stream = Readable.toWeb(node_stream) as ReadableStream<Uint8Array>;
      return new Response(web_stream, {
        status: 206,
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${start}-${end}/${file_size}`,
          'Content-Length': String(end - start + 1),
          'Content-Type': content_type
        }
      });
    }

    if (file_size === 0) {
      return new Response(new Uint8Array(0), {
        status: 200,
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Length': '0',
          'Content-Type': content_type
        }
      });
    }

    const node_stream = fs.createReadStream(real_file);
    const web_stream = Readable.toWeb(node_stream) as ReadableStream<Uint8Array>;
    return new Response(web_stream, {
      status: 200,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Length': String(file_size),
        'Content-Type': content_type
      }
    });
  });
}

function decodeFileUrlPath(parsed_url: URL): string {
  const decoded = decodeURIComponent(parsed_url.pathname);
  return process.platform === 'win32' && /^\/[A-Za-z]:/.test(decoded) ? decoded.slice(1) : decoded;
}

function isAllowedNavigationUrl(
  target_url: string,
  options: ControlWindowOptions | undefined,
  current_url: string
): boolean {
  let target: URL;
  try {
    target = new URL(target_url);
  } catch {
    return false;
  }

  if (options?.devUrl) {
    try {
      const dev = new URL(options.devUrl);
      if (target.origin === dev.origin) {
        return true;
      }
    } catch {
      return false;
    }
  }

  if (options?.htmlPath && target.protocol === 'file:') {
    try {
      return path.resolve(decodeFileUrlPath(target)) === path.resolve(options.htmlPath);
    } catch {
      return false;
    }
  }

  if (current_url) {
    try {
      const current = new URL(current_url);
      if (current.protocol === 'file:' && target.protocol === 'file:') {
        return target.pathname === current.pathname;
      }
      if (
        (current.protocol === 'http:' || current.protocol === 'https:') &&
        target.origin === current.origin
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Apply anti-website desktop lockdown and browser security rules to a BrowserWindow.
 * Side effect: attaches webContents listeners and locks visual zoom limits to 1:1.
 */
export function applyWindowHardening(
  win: BrowserWindow,
  options?: ControlWindowOptions
): void {
  win.webContents.on('context-menu', (event) => {
    event.preventDefault();
  });

  win.webContents.on('will-navigate', (event, target_url) => {
    if (!isAllowedNavigationUrl(target_url, options, win.webContents.getURL())) {
      event.preventDefault();
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') {
      return;
    }
    const has_accel = input.control || input.meta;
    const normalized_key = input.key.toLowerCase();
    // Block unused browser reload/print/zoom keys; never block F5 or Ctrl/Cmd+F app shortcuts.
    if (has_accel && BLOCKED_ACCEL_KEYS.has(normalized_key)) {
      event.preventDefault();
    }
  });

  void win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
}

/**
 * Create and harden the primary Control studio BrowserWindow.
 * Side effect: opens an Electron BrowserWindow and loads either devUrl or htmlPath.
 */
export function createControlWindow(
  preload_path: string,
  options: ControlWindowOptions
): BrowserWindow {
  const is_darwin = process.platform === 'darwin';
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#0D0B08',
    frame: is_darwin,
    ...(is_darwin ? { titleBarStyle: 'hidden' as const } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: preload_path
    }
  });

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
    }
  });

  applyWindowHardening(win, options);

  if (options.devUrl) {
    void win.loadURL(options.devUrl);
  } else {
    void win.loadFile(options.htmlPath, { query: { window: 'control' } });
  }

  return win;
}
