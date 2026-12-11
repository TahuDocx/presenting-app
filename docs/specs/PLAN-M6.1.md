# Plan: M6.1 — Library Organization & Folder Watcher
Date: 2026-12-11. Status: done (committed 2026-12-11; manual checks M6.1-1..M6.1-2 confirmed)

Goal: Songs can be organized and found by tag, collection, Recent and Flagged in `LibraryPanel`, and edits made
outside the app to the library folder reload the library (and the open deck) live.
Done when: `typecheck`, `lint`, `check:deps` clean; `test:renderer`, `test:main`, `test:e2e` all green (new tests
included); operator confirms `[manual]` `M6.1-1`..`M6.1-2`.
Constraints: `CONVENTION.md` (snake_case locals, JSDoc + file banners), `DEPENDENCIES.md` ranks (watcher is
`main/infra` rank 3 and never calls services), TDD for pure logic, FigCraft `LibraryPanel` (`SmartFilters` #994
pill row, `Collections` #1795 list).

## Decisions (operator, 2026-12-11)
- Filter UI = merge: pill row `All · Recent · Flagged` + one pill per tag; `Collections` list (name + count) as in
  FigCraft. Songs get a `Collections ▸` right-click submenu (checkbox per collection + `New Collection…`), same
  pattern as `MediaTab`.
- Recent = recently presented: new optional `lastPresentedAt` (ISO string) in `song.json`, set when a song first
  goes live; Recent lists songs that have it, newest first (max 20).
- Watcher = Node built-in `fs.watch(root, { recursive: true })` instead of `chokidar` (no new dependency).
  Switch condition: missed or duplicate events on a platform that debounce cannot fix.

## Facts (verified)
- `SongMeta.tags` / `SongMeta.collections` and `SongSummary.tags` / `.collections` exist (`src/shared/types.ts`).
- `listSongs` already flags corrupt songs (`corrupt: true`) — Flagged = `corrupt === true` (`storage.ts:169`).
- `markSelfWrite` / `isSelfWrite` (~2 s TTL) exist in `src/main/infra/json.ts`; atomic writes call it.
- Main → renderer events use `event.sender.send` + preload `on*` subscription (`media:transcodeProgress`).
- `LibraryFilterKind` = `'all' | 'song' | 'presentation'` (type filter); smart filter is a new, separate axis.
- `chokidar` is not installed.
- Media already has collections (`media.json`, `MediaTab` sidebar) — no change there.

## Steps
1. Watcher (riskiest first). `src/main/infra/watcher.ts`: pure `createChangeAggregator({ debounceMs, isSelfWrite,
   onFlush })` (ignores `*.tmp` and self-writes, dedups paths, classifies `songs | presentations | templates |
   playlists | media | other` by first path segment, flushes once per quiet period) + thin
   `watchLibraryFolder(root, on_change)` around `fs.watch` recursive. Tests `tests/main/infra/watcher.test.ts`:
   aggregator with fake timers + one real temp-dir test (external write → one flush; self-write → none).
2. Wire watcher: `src/main/index.ts` starts it on the library dir and sends `library:changed` (`LibraryChange
   { kinds, paths }`) to the Control window; `src/shared/ipc.ts` + `src/preload/index.ts` `onLibraryChanged`;
   stop on quit.
3. `lastPresentedAt`: `SongMeta` + `SongSummary` field; `storage.markSongPresented(paths, slug)` + `songs:markPresented`
   IPC (+ `songs:setCollections` → `storage.setSongCollections`). Tests in `tests/main/services/storage.test.ts`.
4. Pure filters `src/renderer/model/data/library-filters.ts`: `collectSongTags`, `collectSongCollections` (name +
   count), `filterSongs(songs, { smart, collection, query, kind })`. Tests `tests/renderer/lib/library-filters.test.ts`.
5. Store: `librarySmartFilter`, `libraryCollection`, `setLibrarySmartFilter`, `setLibraryCollection`,
   `setSongCollections`, mark-presented once per song going live, `handleLibraryChanged` (reload songs; re-read the
   active song deck without touching Output). Tests in `tests/renderer/stores/control-store.test.ts`.
6. `LibraryPanel.tsx` + `studio.css`: pill row, Collections list, `Collections ▸` row submenu, `New Collection…`
   modal; `ControlRoot` subscribes to `onLibraryChanged`. Tests `tests/renderer/views/library-organization.test.tsx`.
7. E2E `tests/e2e/m6-1-library-organization.spec.ts`: tag pill + collection filter, Recent after presenting,
   external `lyrics.txt` edit reloads the list and deck. Trackers: `TEST_CASES.md`, `STATUS.md`, `WORKLOG.md`,
   `PLAN.md` M6.1 (decisions), `DEPENDENCIES.md` (watcher uses `fs`, not `chokidar`).

## Left out
- Tags/collections for Presentations (type arrives in `M23.2`); Bible/Media bottom-bin smart filters (Media already
  has collections; Bible has nothing to tag).
- Missing-media-file detection for Flagged (songs only today: corrupt files).

## Stop conditions
- `fs.watch` recursive fails or double-fires beyond debounce on Windows in step 1 → stop, ask about `chokidar`.
- Any check fails twice for the same reason → stop and report.
- A file I am editing changes on disk under me → stop and ask.
