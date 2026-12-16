# Plan: Startup Last-Item Restore & Blank Service Plan Option
Date: 2026-12-16. Status: proposed

Goal: On clean startup with `reopenLastOnStartup` enabled, automatically open the last Service Plan and show the last active item in Slides (without going live); skip auto-show on unexpected close (crash recovery handles it); when `reopenLastOnStartup` is off, open a blank Service Plan.
Done when: `npm run typecheck && npm run lint && npm run check:deps && npm test` green, then `npm run build` + targeted E2E passes, and operator verifies clean restart vs crash recovery vs blank startup in `npm run dev`.
Constraints: `MachineSettings` (`settings.machine.json`) holds per-machine `lastPlaylistId` / `lastServiceItemId`; `LibrarySettings` (`settings.library.json`) holds `reopenLastOnStartup`; never go live automatically on startup (`idleOutput` stays respected, `presentFirst: false`); 2-space indent; JSDoc on exported functions; `snake_case` locals.

Facts:
- `MachineSettings.lastPlaylistId` (`src/shared/types.ts:114`) is already persisted on `openPlaylist` / `createPlaylist` / `deletePlaylist` (`control-store.ts:1700,1719,1764`).
- `LibrarySettings.reopenLastOnStartup` (`src/shared/types.ts:182`, default `true`) is already in `SettingsModal.tsx:694` (`Reopen last Service Plan on startup`).
- `loadPlaylists()` (`control-store.ts:1675`) currently runs BEFORE `getRecoverySession()` (`control-store.ts:993`), so `loadPlaylists()` opens `lastPlaylistId` even if a crash recovery snapshot exists, and `openPlaylist()` always resets `activeServiceItemId: null`.
- `selectServiceItem(id, { presentFirst: false })` (`control-store.ts`) loads the item's deck into `activeDeck` / `SlidesPanel` without broadcasting live to Output.
- `activeDeck` currently initializes to `DEFAULT_DEMO_DECK` in `control-store.ts`, so a blank Service Plan still shows demo slides unless cleared.

Decisions:
- Add `lastServiceItemId?: string | null` (and optional `lastSongSlug?: string | null` if a song was opened outside a playlist, or scope to `lastServiceItemId` inside the active Service Plan) to `MachineSettings` (`src/shared/types.ts`, `src/main/infra/config.ts`). Persist it via `updateMachineSettings` when `selectServiceItem` runs (and clear to `null` when playlist changes or item is removed).
- Check `getRecoverySession()` BEFORE auto-reopening in `initializeStudio()` (`control-store.ts`):
  - **Unexpected close (`recoverySnapshot !== null`)**: Do NOT auto-show `lastServiceItemId` (keep M33 crash recovery banner in charge; only open `recoverySnapshot.activePlaylistId` if present).
  - **Clean close + `reopenLastOnStartup === true`**: Open `lastPlaylistId` (or first valid playlist), then if `lastServiceItemId` exists in that playlist, call `selectServiceItem(lastServiceItemId, { presentFirst: false })` so the Slides grid shows the last item immediately (with its resolved template, never going live).
  - **Clean close + `reopenLastOnStartup === false` (Blank Service Plan)**: Keep `activePlaylist: null`, `activeServiceItemId: null`, and `activeDeck: null` (blank Service Plan + empty Slides panel).
- Keep `Settings ▸ General ▸ Reopen last Service Plan on startup` toggle (clarify label/subtext if helpful: "When off, starts with a blank Service Plan").

Left out:
- Auto-presenting live on startup (explicitly forbidden by `idleOutput` safety).
- Per-slide scroll position or unsaved editor buffer restore beyond M33 `session.recovery.json`.

## Steps
- [ ] 1. Types & defaults: add `lastServiceItemId?: string | null` to `MachineSettings` (`src/shared/types.ts`, `src/main/infra/config.ts`, `settings-store.ts`, `settings.ts` if needed).
- [ ] 2. Failing tests (run, see red): `tests/renderer/stores/control-store.test.ts` (or new `startup-restore.test.ts`) covering:
      - Clean startup + `reopenLastOnStartup: true` → opens `lastPlaylistId` and selects `lastServiceItemId` (`presentFirst: false`, `activeSlideIndex: null`).
      - Unexpected close (`recoverySnapshot !== null`) → skips clean `lastServiceItemId` auto-show, surfaces recovery banner.
      - Clean startup + `reopenLastOnStartup: false` → `activePlaylist: null`, `activeDeck: null` (blank Service Plan).
- [ ] 3. Implement `control-store.ts`: check `getRecoverySession()` before `loadPlaylists()` auto-reopen; persist `lastServiceItemId` on `selectServiceItem` / `openPlaylist` / `deletePlaylist` / item removal; restore `lastServiceItemId` with `{ presentFirst: false }` on clean startup; set `activeDeck: null` when `reopenLastOnStartup` is `false`.
- [ ] 4. Verify: `typecheck`, `lint`, `check:deps`, `test:renderer`, `test:main`, `build`.
- [ ] 5. Update `WORKLOG.md` and `TEST_CASES.md`.

Stop and ask if: `selectServiceItem` without `presentFirst` mutates `OutputState` unexpectedly; any existing E2E test relies on `DEFAULT_DEMO_DECK` when `reopenLastOnStartup` is `false`.
