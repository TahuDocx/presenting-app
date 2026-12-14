/**
 * main/server/index -- LAN plaintext HTTP + WebSocket remote server with PIN auth, OutputSink fan-out, and command forwarding.
 * Layer: main/server  Rank: 5  (imports infra/state, infra/error, shared/types, ws, auth, network; zero electron imports)
 * Invariant: Remote clients are read-only mirrors of OutputState and emit validated RemoteCommands; never mutate disk/stores directly.
 */
import * as fs from 'node:fs/promises';
import * as http from 'node:http';
import * as path from 'node:path';
import type { Duplex } from 'node:stream';
import { WebSocketServer } from 'ws';
import type WebSocket from 'ws';
import type {
  AppError,
  LayerClearedFlags,
  OutputState,
  RemoteCommand,
  RemoteConnectedClient,
  RemoteServerStatus,
  RemoteWsClientMessage,
  RemoteWsServerMessage,
  ShowState,
  WindowsOpenState
} from '../../shared/types';
import { createAppError } from '../infra/error';
import { getOutputState, registerOutputSink } from '../infra/state';
import type { AppState } from '../infra/state';
import {
  createRemoteAuthManager,
  isAllowedLanAddress,
  normalizeClientIp
} from './auth';
import {
  generateRemoteQrSvg,
  listLanInterfaces,
  parseClientDeviceLabel
} from './network';

const MAX_AUTH_BODY_BYTES = 4096;
const VALID_SHOW_STATES = new Set<ShowState>(['program', 'black', 'clear', 'logo']);
const VALID_LAYERS = new Set<keyof LayerClearedFlags>([
  'bg',
  'content',
  'message',
  'overlay',
  'audio'
]);

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

interface ActiveSocketEntry {
  socket: WebSocket;
  info: RemoteConnectedClient;
}

export interface RemoteServerOptions {
  staticDir: string;
  getOutputsOpen?: () => Partial<WindowsOpenState>;
  onCommand: (command: RemoteCommand) => void;
  onStatusChange?: (status: RemoteServerStatus) => void;
  onError?: (err: AppError) => void;
  now?: () => number;
  maxFailedAttempts?: number;
  lockoutMs?: number;
  sessionTtlMs?: number;
}

export interface RemoteServerController {
  getStatus: () => Promise<RemoteServerStatus>;
  start: (port: number, pin_length: number) => Promise<RemoteServerStatus>;
  stop: () => Promise<RemoteServerStatus>;
  syncConfig: (enabled: boolean, port: number, pin_length: number) => Promise<RemoteServerStatus>;
  regeneratePin: () => Promise<RemoteServerStatus>;
  revokeAllSessions: () => Promise<RemoteServerStatus>;
  selectInterface: (address: string) => Promise<RemoteServerStatus>;
  notifyOutputsOpenChanged: () => void;
  getBoundPort: () => number | null;
  dispose: () => void;
}

/**
 * Strictly validate an untrusted WebSocket payload into a typed RemoteCommand.
 */
export function parseRemoteCommand(raw: unknown): RemoteCommand | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  switch (candidate.type) {
    case 'nextSlide':
      return { type: 'nextSlide' };
    case 'prevSlide':
      return { type: 'prevSlide' };
    case 'nextGroup':
      return { type: 'nextGroup' };
    case 'jumpToSection':
      if (
        typeof candidate.index === 'number' &&
        Number.isInteger(candidate.index) &&
        candidate.index >= 0 &&
        candidate.index < 10_000
      ) {
        return { type: 'jumpToSection', index: candidate.index };
      }
      return null;
    case 'clearAll':
      return { type: 'clearAll' };
    case 'setShowState':
      if (
        typeof candidate.showState === 'string' &&
        VALID_SHOW_STATES.has(candidate.showState as ShowState)
      ) {
        return { type: 'setShowState', showState: candidate.showState as ShowState };
      }
      return null;
    case 'clearLayer':
      if (
        typeof candidate.layer === 'string' &&
        VALID_LAYERS.has(candidate.layer as keyof LayerClearedFlags)
      ) {
        return { type: 'clearLayer', layer: candidate.layer as keyof LayerClearedFlags };
      }
      return null;
    default:
      return null;
  }
}

/**
 * Read a bounded UTF-8 request body to avoid memory abuse on auth endpoints.
 */
function readRequestBody(req: http.IncomingMessage, max_bytes: number): Promise<string> {
  return new Promise((resolve_promise, reject_promise) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > max_bytes) {
        reject_promise(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve_promise(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject_promise);
  });
}

function sendJson(res: http.ServerResponse, status_code: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status_code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

/**
 * Reject raw TCP upgrade sockets with a minimal HTTP status line before destroying them.
 */
function rejectUpgradeSocket(socket: Duplex, status_code: number, reason: string): void {
  socket.write(
    `HTTP/1.1 ${status_code} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`
  );
  socket.destroy();
}

/**
 * Create the LAN HTTP + WebSocket remote server controller.
 */
export function createRemoteServer(
  app_state: AppState,
  options: RemoteServerOptions
): RemoteServerController {
  const auth = createRemoteAuthManager({
    pinLength: app_state.settings.machine.pinLength,
    maxFailedAttempts: options.maxFailedAttempts,
    lockoutMs: options.lockoutMs,
    sessionTtlMs: options.sessionTtlMs,
    now: options.now
  });

  const static_root = path.resolve(options.staticDir);
  let http_server: http.Server | null = null;
  let ws_server: WebSocketServer | null = null;
  let unregisterSink: (() => void) | null = null;
  let running = false;
  let enabled_flag = app_state.settings.machine.remote.enabled;
  let configured_port = app_state.settings.machine.remote.port;
  let bound_port: number | null = null;
  let selected_address: string | null = null;
  let last_error: string | null = null;
  const active_clients = new Map<string, ActiveSocketEntry>();

  const sendWsMessage = (socket: WebSocket, message: RemoteWsServerMessage): void => {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  };

  const broadcastStateToClients = (output_state: OutputState): void => {
    if (active_clients.size === 0) {
      return;
    }
    const payload: RemoteWsServerMessage = {
      type: 'state',
      outputState: output_state,
      outputsOpen: options.getOutputsOpen?.()
    };
    const serialized = JSON.stringify(payload);
    for (const entry of active_clients.values()) {
      if (entry.socket.readyState === entry.socket.OPEN) {
        try {
          entry.socket.send(serialized);
        } catch {
          // Ignore sockets closing mid-broadcast; close listener prunes them.
        }
      }
    }
  };

  const buildStatus = async (): Promise<RemoteServerStatus> => {
    const effective_port = bound_port ?? configured_port;
    const interfaces = listLanInterfaces(effective_port);
    const chosen =
      (selected_address ? interfaces.find((item) => item.address === selected_address) : null) ??
      interfaces[0] ??
      null;
    selected_address = chosen?.address ?? null;

    const url = chosen ? chosen.url : null;
    let qr_svg: string | null = null;
    if (url) {
      try {
        qr_svg = await generateRemoteQrSvg(url);
      } catch {
        qr_svg = null;
      }
    }

    const lockout = auth.getLockoutConfig();
    return {
      enabled: enabled_flag,
      running,
      port: effective_port,
      pin: auth.getPin(),
      pinLength: auth.getPinLength(),
      selectedAddress: selected_address,
      url,
      qrSvg: qr_svg,
      interfaces,
      connectedClients: Array.from(active_clients.values()).map((entry) => entry.info),
      maxFailedAttempts: lockout.maxFailedAttempts,
      lockoutSeconds: lockout.lockoutSeconds,
      error: last_error
    };
  };

  const emitStatus = async (): Promise<RemoteServerStatus> => {
    const status = await buildStatus();
    options.onStatusChange?.(status);
    return status;
  };

  const serveStaticAsset = async (url_path: string, res: http.ServerResponse): Promise<void> => {
    let decoded_path = '/';
    try {
      decoded_path = decodeURIComponent(url_path);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const relative_path = decoded_path === '/' ? 'index.html' : decoded_path.replace(/^\/+/, '');
    const candidate_path = path.resolve(static_root, relative_path);
    const root_prefix = static_root.endsWith(path.sep) ? static_root : `${static_root}${path.sep}`;
    if (candidate_path !== static_root && !candidate_path.startsWith(root_prefix)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let target_file = candidate_path;
    try {
      const stat = await fs.stat(target_file);
      if (stat.isDirectory()) {
        target_file = path.join(static_root, 'index.html');
      }
    } catch {
      // SPA fallback only for non-file routes (paths without a file extension).
      if (path.extname(relative_path)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      target_file = path.join(static_root, 'index.html');
    }

    try {
      const content = await fs.readFile(target_file);
      const ext = path.extname(target_file).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_BY_EXT[ext] ?? 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300'
      });
      res.end(content);
    } catch {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Remote SPA bundle not built. Run npm run build:remote.');
    }
  };

  const handleHttpRequest = async (
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<void> => {
    const remote_ip = normalizeClientIp(req.socket.remoteAddress);
    if (!isAllowedLanAddress(remote_ip)) {
      sendJson(res, 403, { code: 'FORBIDDEN_SUBNET', message: 'LAN access only.' });
      return;
    }

    const parsed_url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const method = (req.method ?? 'GET').toUpperCase();

    if (method === 'GET' && parsed_url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, pinLength: auth.getPinLength() });
      return;
    }

    if (method === 'POST' && parsed_url.pathname === '/api/auth/pin') {
      let body_raw = '';
      try {
        body_raw = await readRequestBody(req, MAX_AUTH_BODY_BYTES);
      } catch {
        sendJson(res, 413, { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large.' });
        return;
      }

      let pin_attempt = '';
      try {
        const parsed = JSON.parse(body_raw) as { pin?: unknown };
        if (typeof parsed.pin === 'string') {
          pin_attempt = parsed.pin;
        }
      } catch {
        sendJson(res, 400, { code: 'INVALID_JSON', message: 'Expected JSON body with pin.' });
        return;
      }

      const device_label = parseClientDeviceLabel(req.headers['user-agent'], remote_ip);
      const auth_result = auth.verifyPinAndIssueToken(remote_ip, pin_attempt, device_label);
      if (!auth_result.ok) {
        const status_code = auth_result.code === 'LOCKED_OUT' ? 429 : 401;
        sendJson(res, status_code, auth_result);
        return;
      }

      sendJson(res, 200, {
        token: auth_result.token,
        clientId: auth_result.clientId,
        expiresAtMs: auth_result.expiresAtMs
      });
      return;
    }

    if (method === 'GET') {
      await serveStaticAsset(parsed_url.pathname, res);
      return;
    }

    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' });
  };

  const closeAllSockets = (reason?: string): void => {
    for (const entry of active_clients.values()) {
      if (reason && entry.socket.readyState === entry.socket.OPEN) {
        sendWsMessage(entry.socket, { type: 'revoked', reason });
      }
      try {
        entry.socket.close(4001, reason ?? 'Closed');
      } catch {
        entry.socket.terminate();
      }
    }
    active_clients.clear();
  };

  const stopInternal = async (): Promise<void> => {
    unregisterSink?.();
    unregisterSink = null;
    closeAllSockets('Remote server stopped');

    const prev_wss = ws_server;
    const prev_http = http_server;
    ws_server = null;
    http_server = null;
    running = false;
    bound_port = null;

    if (prev_wss) {
      await new Promise<void>((resolve_promise) => {
        prev_wss.close(() => resolve_promise());
      });
    }
    if (prev_http) {
      await new Promise<void>((resolve_promise) => {
        prev_http.close(() => resolve_promise());
        prev_http.closeAllConnections?.();
      });
    }
  };

  const startInternal = async (port: number, pin_length: number): Promise<RemoteServerStatus> => {
    auth.setPinLength(pin_length);
    configured_port = port;
    enabled_flag = true;
    last_error = null;

    if (running) {
      await stopInternal();
    }

    const next_wss = new WebSocketServer({ noServer: true });
    const next_http = http.createServer((req, res) => {
      void handleHttpRequest(req, res).catch((err: unknown) => {
        options.onError?.(
          createAppError(
            'INTERNAL',
            'Remote HTTP request failed',
            err instanceof Error ? err.message : String(err)
          )
        );
        if (!res.headersSent) {
          sendJson(res, 500, { code: 'INTERNAL', message: 'Internal server error' });
        }
      });
    });

    next_http.on('upgrade', (req, socket, head) => {
      const remote_ip = normalizeClientIp(req.socket.remoteAddress);
      if (!isAllowedLanAddress(remote_ip)) {
        rejectUpgradeSocket(socket, 403, 'Forbidden');
        return;
      }

      const parsed_url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (parsed_url.pathname !== '/ws') {
        rejectUpgradeSocket(socket, 404, 'Not Found');
        return;
      }

      const token = parsed_url.searchParams.get('token');
      const verified = auth.validateToken(token);
      if (!verified.valid) {
        rejectUpgradeSocket(socket, 401, 'Unauthorized');
        return;
      }

      next_wss.handleUpgrade(req, socket, head, (ws) => {
        const client_info: RemoteConnectedClient = {
          id: verified.clientId,
          ip: verified.ip,
          label: verified.label,
          connectedAt: new Date().toISOString()
        };
        active_clients.set(verified.clientId, { socket: ws, info: client_info });

        sendWsMessage(ws, {
          type: 'state',
          outputState: getOutputState(app_state),
          outputsOpen: options.getOutputsOpen?.()
        });
        void emitStatus();

        ws.on('message', (raw_data) => {
          let parsed_msg: RemoteWsClientMessage | null = null;
          try {
            parsed_msg = JSON.parse(raw_data.toString('utf8')) as RemoteWsClientMessage;
          } catch {
            sendWsMessage(ws, { type: 'error', message: 'Malformed JSON payload' });
            return;
          }

          if (!parsed_msg || typeof parsed_msg !== 'object') {
            return;
          }
          if (parsed_msg.type === 'ping') {
            return;
          }
          if (parsed_msg.type === 'command') {
            const validated = parseRemoteCommand(parsed_msg.command);
            if (!validated) {
              sendWsMessage(ws, { type: 'error', message: 'Unsupported remote command' });
              return;
            }
            options.onCommand(validated);
          }
        });

        ws.on('close', () => {
          if (active_clients.get(verified.clientId)?.socket === ws) {
            active_clients.delete(verified.clientId);
            void emitStatus();
          }
        });

        ws.on('error', () => {
          if (active_clients.get(verified.clientId)?.socket === ws) {
            active_clients.delete(verified.clientId);
            void emitStatus();
          }
        });
      });
    });

    try {
      await new Promise<void>((resolve_promise, reject_promise) => {
        const onListenError = (err: Error): void => {
          next_http.removeListener('listening', onListening);
          reject_promise(err);
        };
        const onListening = (): void => {
          next_http.removeListener('error', onListenError);
          resolve_promise();
        };
        next_http.once('error', onListenError);
        next_http.once('listening', onListening);
        next_http.listen(port, '0.0.0.0');
      });
    } catch (err) {
      next_wss.close();
      next_http.close();
      last_error = err instanceof Error ? err.message : String(err);
      running = false;
      bound_port = null;
      const err_code =
        err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'EADDRINUSE'
          ? 'PORT_IN_USE'
          : 'INTERNAL';
      options.onError?.(
        createAppError(
          err_code,
          `Could not start LAN Remote server on port ${port}`,
          last_error
        )
      );
      return emitStatus();
    }

    const address_info = next_http.address();
    bound_port =
      address_info && typeof address_info === 'object' ? address_info.port : port;
    http_server = next_http;
    ws_server = next_wss;
    running = true;

    unregisterSink = registerOutputSink(app_state, {
      id: 'remote-server',
      isDestroyed: () => !running,
      send: (next_output_state) => {
        broadcastStateToClients(next_output_state);
      }
    });

    return emitStatus();
  };

  return {
    getStatus: () => buildStatus(),
    start: (port: number, pin_length: number) => startInternal(port, pin_length),
    stop: async () => {
      enabled_flag = false;
      last_error = null;
      await stopInternal();
      return emitStatus();
    },
    syncConfig: async (enabled: boolean, port: number, pin_length: number) => {
      enabled_flag = enabled;
      const pin_changed = auth.getPinLength() !== pin_length;
      if (pin_changed) {
        auth.setPinLength(pin_length);
      }

      if (!enabled) {
        configured_port = port;
        last_error = null;
        if (running) {
          await stopInternal();
        }
        return emitStatus();
      }

      if (!running || configured_port !== port) {
        return startInternal(port, pin_length);
      }

      return emitStatus();
    },
    regeneratePin: async () => {
      auth.regeneratePin();
      return emitStatus();
    },
    revokeAllSessions: async () => {
      auth.revokeAllSessions();
      closeAllSockets('Session revoked by operator');
      return emitStatus();
    },
    selectInterface: async (address: string) => {
      selected_address = address;
      return emitStatus();
    },
    notifyOutputsOpenChanged: () => {
      if (!running) {
        return;
      }
      broadcastStateToClients(getOutputState(app_state));
    },
    getBoundPort: () => bound_port,
    dispose: () => {
      unregisterSink?.();
      unregisterSink = null;
      for (const entry of active_clients.values()) {
        try {
          entry.socket.terminate();
        } catch {
          // Ignore shutdown errors.
        }
      }
      active_clients.clear();
      ws_server?.close();
      http_server?.close();
      ws_server = null;
      http_server = null;
      running = false;
      bound_port = null;
    }
  };
}
