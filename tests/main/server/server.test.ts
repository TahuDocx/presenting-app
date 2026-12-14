/**
 * Integration tests for M18 LAN HTTP + WebSocket remote server (static SPA, PIN auth, WS mirror push, commands, revoke).
 */
import * as fs from 'node:fs/promises';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type {
  RemoteCommand,
  RemoteServiceSnapshot,
  RemoteWsServerMessage
} from '../../../src/shared/types';
import { DEFAULT_LIBRARY_SETTINGS, DEFAULT_MACHINE_SETTINGS } from '../../../src/main/infra/config';
import { resolveDataPaths } from '../../../src/main/infra/paths';
import { broadcastOutputState, createAppState } from '../../../src/main/infra/state';
import {
  createRemoteServer,
  parseRemoteCommand,
  parseRemoteQuery
} from '../../../src/main/server/index';

function waitUntil(predicate: () => boolean, timeout_ms = 3000): Promise<void> {
  const started = Date.now();
  return new Promise((resolve_promise, reject_promise) => {
    const check = (): void => {
      if (predicate()) {
        resolve_promise();
      } else if (Date.now() - started > timeout_ms) {
        reject_promise(new Error('waitUntil timed out'));
      } else {
        setTimeout(check, 15);
      }
    };
    check();
  });
}

function requestJson(
  url: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<{ status: number; text: string }> {
  return new Promise((resolve_promise, reject_promise) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const req = http.request(
      url,
      {
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload)
            }
          : undefined
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve_promise({
            status: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );
    req.on('error', reject_promise);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

describe('main/server/index', () => {
  let tmp_dir = '';
  let static_dir = '';

  beforeEach(async () => {
    tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'presenting-remote-'));
    static_dir = path.join(tmp_dir, 'remote-dist');
    await fs.mkdir(static_dir, { recursive: true });
    await fs.writeFile(
      path.join(static_dir, 'index.html'),
      '<!doctype html><html><body>Presenting Remote SPA</body></html>',
      'utf8'
    );
  });

  afterEach(async () => {
    if (tmp_dir) {
      await fs.rm(tmp_dir, { recursive: true, force: true });
    }
  });

  it('validates_remote_commands_and_rejects_malformed_payloads', () => {
    expect(parseRemoteCommand({ type: 'nextSlide' })).toEqual({ type: 'nextSlide' });
    expect(parseRemoteCommand({ type: 'jumpToSection', index: 3 })).toEqual({
      type: 'jumpToSection',
      index: 3
    });
    expect(parseRemoteCommand({ type: 'jumpToSection', index: -1 })).toBeNull();
    expect(parseRemoteCommand({ type: 'jumpToSection', index: 1.5 })).toBeNull();
    expect(parseRemoteCommand({ type: 'setShowState', showState: 'black' })).toEqual({
      type: 'setShowState',
      showState: 'black'
    });
    expect(parseRemoteCommand({ type: 'clearLayer', layer: 'bg' })).toEqual({
      type: 'clearLayer',
      layer: 'bg'
    });
    expect(parseRemoteCommand({ type: 'setShowState', showState: 'invalid' })).toBeNull();
    expect(parseRemoteCommand({ type: 'clearLayer', layer: 'bogus' })).toBeNull();
    expect(parseRemoteCommand({ type: 'dropDatabase' })).toBeNull();
  });

  it('validates_M19_service_add_and_timer_commands', () => {
    expect(parseRemoteCommand({ type: 'triggerServiceItem', itemId: 'item-1' })).toEqual({
      type: 'triggerServiceItem',
      itemId: 'item-1'
    });
    expect(parseRemoteCommand({ type: 'addSong', slug: 'amazing-grace' })).toEqual({
      type: 'addSong',
      slug: 'amazing-grace'
    });
    expect(
      parseRemoteCommand({ type: 'addPassage', translationId: 'kjv', reference: ' John 3:16-18 ' })
    ).toEqual({ type: 'addPassage', translationId: 'kjv', reference: 'John 3:16-18' });
    expect(parseRemoteCommand({ type: 'timerStartPause', timerId: 'timer-countdown' })).toEqual({
      type: 'timerStartPause',
      timerId: 'timer-countdown'
    });
    expect(parseRemoteCommand({ type: 'timerReset', timerId: 'timer-countdown' })).toEqual({
      type: 'timerReset',
      timerId: 'timer-countdown'
    });

    // Missing, empty, oversized, or wrongly typed fields are rejected.
    expect(parseRemoteCommand({ type: 'triggerServiceItem' })).toBeNull();
    expect(parseRemoteCommand({ type: 'addSong', slug: '' })).toBeNull();
    expect(parseRemoteCommand({ type: 'addSong', slug: 42 })).toBeNull();
    expect(parseRemoteCommand({ type: 'addSong', slug: 'x'.repeat(201) })).toBeNull();
    expect(parseRemoteCommand({ type: 'addPassage', translationId: 'kjv', reference: '   ' })).toBeNull();
    expect(
      parseRemoteCommand({ type: 'addPassage', translationId: 'kjv', reference: 'J'.repeat(81) })
    ).toBeNull();
    expect(
      parseRemoteCommand({ type: 'addPassage', translationId: '../kjv', reference: 'John 3:16' })
    ).toBeNull();
    expect(parseRemoteCommand({ type: 'timerReset', timerId: '' })).toBeNull();
  });

  it('validates_setSongArrangement_remote_command', () => {
    expect(
      parseRemoteCommand({
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: [' Chorus ', 'Verse 1', 'Chorus']
      })
    ).toEqual({
      type: 'setSongArrangement',
      slug: 'amazing-grace',
      arrangement: ['Chorus', 'Verse 1', 'Chorus']
    });
    expect(
      parseRemoteCommand({
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: null
      })
    ).toEqual({
      type: 'setSongArrangement',
      slug: 'amazing-grace',
      arrangement: null
    });

    expect(parseRemoteCommand({ type: 'setSongArrangement', slug: '', arrangement: null })).toBeNull();
    expect(parseRemoteCommand({ type: 'setSongArrangement', slug: 'amazing-grace', arrangement: [] })).toBeNull();
    expect(parseRemoteCommand({ type: 'setSongArrangement', slug: 'amazing-grace', arrangement: 'Chorus' })).toBeNull();
    expect(parseRemoteCommand({ type: 'setSongArrangement', slug: 'amazing-grace', arrangement: ['   '] })).toBeNull();
    expect(
      parseRemoteCommand({
        type: 'setSongArrangement',
        slug: 'amazing-grace',
        arrangement: Array.from({ length: 101 }, () => 'Chorus')
      })
    ).toBeNull();
  });

  it('validates_M19_read_only_queries', () => {
    expect(parseRemoteQuery({ kind: 'searchSongs', text: ' grace ' })).toEqual({
      kind: 'searchSongs',
      text: 'grace'
    });
    expect(parseRemoteQuery({ kind: 'searchSongs', text: '' })).toEqual({
      kind: 'searchSongs',
      text: ''
    });
    expect(parseRemoteQuery({ kind: 'listTranslations' })).toEqual({ kind: 'listTranslations' });
    expect(
      parseRemoteQuery({ kind: 'lookupPassage', translationId: 'kjv', reference: 'John 3:16' })
    ).toEqual({ kind: 'lookupPassage', translationId: 'kjv', reference: 'John 3:16' });
    expect(parseRemoteQuery({ kind: 'searchSongs', text: 'g'.repeat(81) })).toBeNull();
    expect(parseRemoteQuery({ kind: 'lookupPassage', translationId: 'kjv', reference: '' })).toBeNull();
    expect(parseRemoteQuery({ kind: 'deleteSongs' })).toBeNull();
    expect(parseRemoteQuery(null)).toBeNull();
  });

  it('pushes_service_snapshot_and_answers_queries_over_WebSocket', async () => {
    const paths = resolveDataPaths(tmp_dir, null);
    const app_state = createAppState(paths, {
      machine: { ...DEFAULT_MACHINE_SETTINGS },
      library: { ...DEFAULT_LIBRARY_SETTINGS }
    });
    const server = createRemoteServer(app_state, {
      staticDir: static_dir,
      onCommand: () => {},
      queries: {
        searchSongs: async (text) =>
          text === 'grace' ? [{ slug: 'amazing-grace', title: 'Amazing Grace' }] : [],
        listTranslations: async () => [
          { id: 'kjv', name: 'King James Version', abbreviation: 'KJV', language: 'en', bookCount: 66 }
        ],
        lookupPassage: async (_translation_id, reference) => {
          throw new Error(`Bible reference not recognized: "${reference}".`);
        }
      }
    });

    const first_snapshot: RemoteServiceSnapshot = {
      playlistName: 'Sunday Service',
      items: [{ id: 'item-1', kind: 'song', title: 'Amazing Grace' }],
      activeItemId: null,
      insertIndex: 1
    };
    server.setServiceSnapshot(first_snapshot);

    try {
      const status = await server.start(0, 6);
      const port = server.getBoundPort();
      const good_pin = await requestJson(`http://127.0.0.1:${port}/api/auth/pin`, 'POST', {
        pin: status.pin
      });
      const auth_body = JSON.parse(good_pin.text) as { token: string };

      const messages: RemoteWsServerMessage[] = [];
      const ws = new WebSocket(
        `ws://127.0.0.1:${port}/ws?token=${encodeURIComponent(auth_body.token)}`
      );
      ws.on('message', (data) => {
        messages.push(JSON.parse(data.toString('utf8')) as RemoteWsServerMessage);
      });
      await new Promise<void>((resolve_promise, reject_promise) => {
        ws.once('open', () => resolve_promise());
        ws.once('error', reject_promise);
      });

      // Cached snapshot arrives on connect.
      await waitUntil(() => messages.some((msg) => msg.type === 'service'));
      expect(messages.find((msg) => msg.type === 'service')).toEqual({
        type: 'service',
        service: first_snapshot
      });

      // Later snapshots fan out to connected phones.
      const second_snapshot: RemoteServiceSnapshot = {
        ...first_snapshot,
        activeItemId: 'item-1',
        insertIndex: 1
      };
      server.setServiceSnapshot(second_snapshot);
      await waitUntil(() =>
        messages.some((msg) => msg.type === 'service' && msg.service.activeItemId === 'item-1')
      );

      // Query round-trips: success, handler failure, and invalid query.
      ws.send(JSON.stringify({ type: 'query', id: 1, query: { kind: 'searchSongs', text: 'grace' } }));
      ws.send(JSON.stringify({ type: 'query', id: 2, query: { kind: 'listTranslations' } }));
      ws.send(
        JSON.stringify({
          type: 'query',
          id: 3,
          query: { kind: 'lookupPassage', translationId: 'kjv', reference: 'Nope 99:99' }
        })
      );
      ws.send(JSON.stringify({ type: 'query', id: 4, query: { kind: 'dropTables' } }));
      await waitUntil(
        () => messages.filter((msg) => msg.type === 'queryResult').length >= 4
      );

      const results = messages.filter((msg) => msg.type === 'queryResult');
      expect(results.find((msg) => msg.id === 1)).toEqual({
        type: 'queryResult',
        id: 1,
        ok: true,
        data: { kind: 'searchSongs', songs: [{ slug: 'amazing-grace', title: 'Amazing Grace' }] }
      });
      expect(results.find((msg) => msg.id === 2)).toMatchObject({
        ok: true,
        data: { kind: 'listTranslations', translations: [{ id: 'kjv' }] }
      });
      expect(results.find((msg) => msg.id === 3)).toEqual({
        type: 'queryResult',
        id: 3,
        ok: false,
        error: 'Bible reference not recognized: "Nope 99:99".'
      });
      expect(results.find((msg) => msg.id === 4)).toEqual({
        type: 'queryResult',
        id: 4,
        ok: false,
        error: 'Unsupported remote query'
      });
      ws.close();
    } finally {
      await server.stop();
    }
  });

  it('serves_SPA_gates_WebSocket_by_PIN_token_pushes_OutputState_forwards_commands_and_revokes', async () => {
    const paths = resolveDataPaths(tmp_dir, null);
    const app_state = createAppState(paths, {
      machine: { ...DEFAULT_MACHINE_SETTINGS },
      library: { ...DEFAULT_LIBRARY_SETTINGS }
    });
    const received_commands: RemoteCommand[] = [];

    const server = createRemoteServer(app_state, {
      staticDir: static_dir,
      onCommand: (cmd) => {
        received_commands.push(cmd);
      }
    });

    try {
      const status = await server.start(0, 6);
      const port = server.getBoundPort();
      expect(status.running).toBe(true);
      expect(port).toBeGreaterThan(0);
      expect(status.pin).toMatch(/^\d{6}$/);
      expect(status.qrSvg).toContain('<svg');

      // 1. Serves static SPA HTML cleanly.
      const index_res = await requestJson(`http://127.0.0.1:${port}/`, 'GET');
      expect(index_res.status).toBe(200);
      expect(index_res.text).toContain('Presenting Remote SPA');

      // 2. Rejects unauthenticated WebSocket upgrade with 401.
      const rejected_status = await new Promise<number>((resolve_promise) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
        ws.on('unexpected-response', (_req, res) => {
          resolve_promise(res.statusCode ?? 0);
        });
        ws.on('open', () => {
          ws.close();
          resolve_promise(200);
        });
      });
      expect(rejected_status).toBe(401);

      // 3. Rejects wrong PIN and accepts valid PIN.
      const bad_pin = await requestJson(`http://127.0.0.1:${port}/api/auth/pin`, 'POST', {
        pin: '000000' === status.pin ? '111111' : '000000'
      });
      expect(bad_pin.status).toBe(401);

      const good_pin = await requestJson(`http://127.0.0.1:${port}/api/auth/pin`, 'POST', {
        pin: status.pin
      });
      expect(good_pin.status).toBe(200);
      const auth_body = JSON.parse(good_pin.text) as { token: string };
      expect(auth_body.token.length).toBeGreaterThan(20);

      // 4. Authenticated WS receives initial OutputState + subsequent broadcasts + forwards commands.
      const messages: RemoteWsServerMessage[] = [];
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${encodeURIComponent(auth_body.token)}`);
      ws.on('message', (data) => {
        messages.push(JSON.parse(data.toString('utf8')) as RemoteWsServerMessage);
      });
      await new Promise<void>((resolve_promise, reject_promise) => {
        ws.once('open', () => resolve_promise());
        ws.once('error', reject_promise);
      });

      // Wait for initial state push.
      await new Promise<void>((resolve_promise) => {
        const check = (): void => {
          if (messages.some((msg) => msg.type === 'state')) {
            resolve_promise();
          } else {
            setTimeout(check, 15);
          }
        };
        check();
      });

      // Broadcast an OutputState change and verify phone receives updated rev.
      broadcastOutputState(app_state, {
        ...app_state.outputState,
        content: {
          id: 'slide-1',
          lines: ['Amazing grace how sweet the sound'],
          sectionLabel: 'Verse 1'
        },
        rev: app_state.outputState.rev + 1
      });

      await new Promise<void>((resolve_promise) => {
        const check = (): void => {
          if (
            messages.some(
              (msg) =>
                msg.type === 'state' &&
                msg.outputState.content.lines[0] === 'Amazing grace how sweet the sound'
            )
          ) {
            resolve_promise();
          } else {
            setTimeout(check, 15);
          }
        };
        check();
      });

      // Send remote command and verify Control callback fires.
      ws.send(JSON.stringify({ type: 'command', command: { type: 'nextSlide' } }));
      await new Promise<void>((resolve_promise) => {
        const check = (): void => {
          if (received_commands.length > 0) {
            resolve_promise();
          } else {
            setTimeout(check, 15);
          }
        };
        check();
      });
      expect(received_commands).toEqual([{ type: 'nextSlide' }]);

      // 5. Revoke all sessions disconnects socket immediately with revoked message.
      const close_promise = new Promise<void>((resolve_promise) => {
        ws.once('close', () => resolve_promise());
      });
      await server.revokeAllSessions();
      await close_promise;
      expect(messages.some((msg) => msg.type === 'revoked')).toBe(true);
    } finally {
      await server.stop();
    }
  });
});
