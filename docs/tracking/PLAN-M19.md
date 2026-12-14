# Plan: M19 — Remote Service Plan, Add Song/Bible & Countdown
Date: 2026-12-14. Status: done (`M19-1` signed off 2026-12-14)

Goal: run a whole service from the phone remote: browse/trigger the service plan, add a song or Bible
passage after the live item, start/pause/reset the countdown, with monitor + Prev/Next + Sections
always visible.
Done when: `npm run typecheck && npm run lint && npm run check:deps && npm test` green, then
`npm run build && npx playwright test tests/e2e/m19-remote-service.spec.ts tests/e2e/m18-wireless-remote.spec.ts`
passes, then operator signs off `M19-1`.
Constraints: layout follows the implemented M18 remote (not the FigCraft frames, operator 2026-12-14);
presentations dropped from M19; `src/remote/` imports only `shared/*` + react; `src/main/server/` has
no electron imports; 2-space indent; JSDoc on exported functions; snake_case locals.

Facts:
- Phone gets only `OutputState` today (`type: 'state'`): verified `src/main/server/index.ts:211`.
- `OutputState.timers` carries all control timers: verified `control-store.ts:961`, `types.ts:897`.
- Existing store actions: `addSongToService(song, insert_index)` `control-store.ts:1719`,
  `queueBibleToService(verses, abbr, id, insert_index)` `:2120`, `selectServiceItem(id, {presentFirst})`
  `:1799`, `toggleTimerStartPause(id)` `:2926`, `resetTimerById(id)`; remote routing `:3889`.
- Main services usable by the server: `listSongs(paths)` `storage.ts:221`, `listBibleTranslations(paths)`
  `bible.ts:317`, `lookupBibleReference(paths, id, query)` `bible.ts:465`.
- Renderer passage lookup: `lookupBibleReferenceViaIpc` `renderer/model/data/scripture.ts:203`.
- Remote SPA cannot import `renderer/render/timers.ts` (eslint `src/remote/**` restriction).
- Tablet (>=700px) controls column is a 76–84px icon rail: `remote.css:579,741`.

Decisions:
- Reads (song search, translations, passage preview) answered in main over WS request/response
  (`{type:'query', id, query}` → `{type:'queryResult', id, ok, data|error}`) via injected handlers;
  writes stay `RemoteCommand`s routed to `control-store`. Why: reads need no store, writes must be undoable.
- `addPassage` carries `{translationId, reference}`; renderer resolves verses via existing IPC and
  rejects unknown references (toast, nothing inserted). Phone preview catches errors first.
- Service plan reaches the phone by Control pushing a `RemoteServiceSnapshot` over new one-way IPC
  `remote:publishService` whenever `activePlaylist`/`activeServiceItemId` change; server caches + broadcasts
  `{type:'service'}` and sends it on connect.
- Insert slot = index after `activeServiceItemId`, else end; computed in Control (pure
  `resolveRemoteInsertIndex`), label on phone (`AFTER 02` / `AT END`).
- Tabs: `Control | Service | Song | Bible`. Phone (<700px): tab bar under Sections; Control tab = show
  states + layers + countdown. Tablet (>=700px): rail stays (Control content), tab bar hides `Control`,
  deck spans full width below, default `Service`. Keeps M18 tablet layout and tests.
- Tap Service item = `selectServiceItem(id, {presentFirst: true})` (go live slide 1).

Left out:
- Presentations search/add: operator dropped it.
- Ticker toggle (M14), FTS5 lyric search (M15).
- FigCraft frame sync: operator said follow implemented UI.

## Steps
- [x] 1. Record scope: PLAN.md M19, PHASES.md M19, TEST_CASES.md M19 section (`M19-1` manual), STATUS.md.
- [x] 2. Types/IPC contract: `src/shared/types.ts` (RemoteCommand + `triggerServiceItem`, `addSong`,
      `addPassage`, `timerStartPause`, `timerReset`; `RemoteServiceItem`, `RemoteServiceSnapshot`,
      `RemoteQuery`, `RemoteQueryResult`, ws messages), `src/shared/ipc.ts` (`REMOTE_PUBLISH_SERVICE`,
      `publishRemoteService`).
- [x] 3. Failing tests (run, see red): `tests/main/server/server.test.ts` (parse new commands/queries,
      snapshot push, query round-trip), `tests/main/server/library-query.test.ts` (song search),
      `tests/renderer/lib/remote-service.test.ts` (snapshot, insert index), `tests/renderer/stores/remote-routing.test.ts`
      (add-song/add-passage/trigger/timer routing, rejections), `tests/renderer/remote/remote-app.test.tsx`
      (tabs, add sheet, countdown), `tests/e2e/m19-remote-service.spec.ts`.
- [x] 4. Implement main: `src/main/server/library-query.ts`, `src/main/server/index.ts`, `src/main/ipc/remote.ts`,
      `src/main/index.ts`, `src/preload/index.ts`.
- [x] 5. Implement renderer: `src/renderer/model/data/remote.ts`, `control-store.ts`, `ControlRoot.tsx`.
- [x] 6. Implement phone: `src/remote/remote-model.ts`, `src/remote/App.tsx`, `src/remote/remote.css`.
- [x] 7. Verify: typecheck, lint, check:deps, test, build (+ `grep -c "class AppFailure" out/main/index.js` = 1), e2e m18+m19.
- [x] 8. Trackers: TEST_CASES auto rows, STATUS, WORKLOG (`date` first).

Stop and ask if: a check fails twice for the same cause; M18 e2e layout assertions must change; a file
changed underneath.
