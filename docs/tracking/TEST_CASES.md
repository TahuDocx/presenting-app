# TEST_CASES.md

Living test status tracker for [PLAN.md](../specs/PLAN.md).
Each milestone's `Verify` items are tagged:
- `[auto]` — Vitest unit/integration/component tests (`tests/main/**` via `scripts/test-main.mjs` under `ELECTRON_RUN_AS_NODE` + `tests/renderer/**` in jsdom with `@testing-library/react`).
- `[auto-e2e]` — Playwright Electron multi-window tests (`tests/e2e/**` via `_electron`).
- `[manual]` — Human operator verification across Windows (primary), macOS, and Linux.

Legend:
- ✅ **Automated — verified green** (`npm run test` + `npm run test:e2e`)
- 🔲 **Manual — operator runs & checks** (never pre-checked by an agent!)
- ⬜ **Not built yet**

Last run: *2026-12-05 — `typecheck`, `lint`, `check:deps`, `build` green; `48` renderer Vitest + `26` main Vitest + `6` Electron E2E passing (`M0`–`M0.2` + persistent slide-bg `D21`/`D22`/`D23` automated gates green).*

---

## How to Maintain This File

1. **Automated tests (`[auto]` / `[auto-e2e]`)**: Add a table row under `✅ Automated` with sequential ID (`A1`, `A2` for backend/infra/data; `B1`… for `views/ui/` primitives; `C1`… for stores/features; `E1`… for Playwright Electron E2E), test name, clickable file link, and what it asserts. List only tests that executed green.
2. **Manual checks (`[manual]`)**: Add unchecked `- [ ] **Mx-n** <observable behavior>` items under `🔲 Manual`. **Agents must never pre-check `[manual]` boxes (`[ ]`)** — before opening any next Phase Gate Review, agents must gatekeep by listing every unchecked `[manual]` item by ID and asking the operator to verify each one, marking `- [x]` only after explicit operator confirmation.
3. **`Last run:` header**: Refresh date and exact pass counts every time the test suites run.

## Commands

| Suite | Command |
|---|---|
| Type check (`tsc --noEmit`) | `npm run typecheck` |
| Lint (`eslint` incl. rank boundaries) | `npm run lint` |
| All unit & component tests (Vitest) | `npm run test` |
| Main-process tests only (Electron ABI via `ELECTRON_RUN_AS_NODE`) | `npm run test:main` |
| Single Vitest file (renderer; for `tests/main/**` use `npm run test:main -- <file>`) | `npx vitest run tests/path/to/file.test.ts` |
| Electron multi-window E2E (Playwright) — run when the milestone has `[auto-e2e]` items or touches windows/IPC, and always at Phase Gates | `npm run test:e2e` |
| Dependency cycle check | `npm run check:deps` |
| UI Primitive Gallery (manual) | `npm run dev` → `#ui` |

---

## ✅ Automated — Verified Green

| ID | Suite / Test | File | Verifies |
|---|---|---|---|
| A1 | `sqlite-smoke` (1) | [sqlite-smoke.test.ts](../../tests/main/infra/sqlite-smoke.test.ts) | `better-sqlite3` loads under Electron ABI (`ELECTRON_RUN_AS_NODE=1`) + FTS5 `unicode61 remove_diacritics 2` folds diacritics |
| A2 | `paths` & `error` (5) | [paths.test.ts](../../tests/main/infra/paths.test.ts) | Two-phase `DataPaths` resolution (default vs custom `libraryFolder`) + `handleIpc` `IpcResult<T>` error wrapping |
| A3 | `json` & `migrate` (8) | [json.test.ts](../../tests/main/infra/json.test.ts) | Atomic JSON writes, `schemaVersion` migrators, `SCHEMA_TOO_NEW` / `CORRUPT_DATA`, self-write TTL map |
| A4 | `logging` (2) | [logging.test.ts](../../tests/main/infra/logging.test.ts) | Timestamped file logging under `logs/` + size-based rotation keeping bounded backups |
| A5 | `config` (5) | [config.test.ts](../../tests/main/infra/config.test.ts) | Machine vs portable library settings defaults, persistence, and `schemaVersion` migration |
| A6 | `state` (5) | [state.test.ts](../../tests/main/infra/state.test.ts) | `AppState` mirror, D21/D22/D23 defaults & `emptyBackground` resolution, multi-sink fan-out, destroyed sink pruning |
| C1 | `output-diff` (7) | [output-diff.test.ts](../../tests/renderer/render/output-diff.test.ts) | Per-layer slice diffing, D21 same-`src` & `cleared.bg` stability, D23 `emptyBackground` effective diffing |
| C2 | `OutputView` (7) | [OutputView.test.tsx](../../tests/renderer/render/OutputView.test.tsx) | D21 null default & `cleared.bg` hides slide-owned bg, no duplicate video on promoted bg, D22 `backgroundPriority`, D23 `emptyBackground` fallback, D6 `muteMedia` & `isThumbnail` |
| C3 | `output-store` (5) | [output-store.test.ts](../../tests/renderer/stores/output-store.test.ts) | Persistent slide-triggered backgrounds, `clearLayer('bg')` keeps following plain slides empty, D22 `backgroundPriority='media'`, `rev` & IPC broadcast |
| B1 | `ui/atoms` (18) | [atoms.test.tsx](../../tests/renderer/ui/atoms.test.tsx) | All 12 Atom & Control primitives (`Button`, `IconButton`, `Toggle`, `Checkbox`, `Radio`, `Spinner`, `Divider`, `Badge`, `Chip`, `Card`, `NumberInput`, `Slider`) |
| B2 | `ui/overlays` (11) | [overlays.test.tsx](../../tests/renderer/ui/overlays.test.tsx) | All 10 Overlay, Menu & Input primitives + 7-item dark portaled `<ContextMenu>` on `TextInput` & `Textarea` |
| E1 | `launches_with_presenter_bridge_sandboxed_and_writes_startup_log` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | Control window launches sandboxed (`contextIsolation`), exposes `window.presenter`, writes startup log |
| E2 | `second_instance_exits_quickly_while_first_stays_open` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | `app.requestSingleInstanceLock()` prevents duplicate window |
| E3 | `right_click_suppresses_native_context_menu` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | Native Chromium right-click `contextmenu` is suppressed |
| E4 | `ctrl_r_and_ctrl_shift_r_do_not_reload_window` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | `Ctrl/Cmd+R` and `Ctrl/Cmd+Shift+R` do not reload the renderer |
| E5 | `f5_and_ctrl_f_reach_renderer_without_reloading` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | `F5` and `Ctrl/Cmd+F` reach renderer shortcut listener without page reload |
| E6 | `opens_ui_gallery_toggles_theme_and_opens_dark_context_menu_on_text_input` | [m02-ui-gallery.spec.ts](../../tests/e2e/m02-ui-gallery.spec.ts) | `#ui` gallery mounts, Dark/Light theme toggles, right-clicking `TextInput` opens dark portaled `ContextMenu` with `Paste as Plain Text` |

---

## 🔲 Manual — Operator Checklist

### M0 — Scaffold & Anti-Website Desktop Lockdown `[manual]`
- [x] **M0-1** `npm run dev` opens the Control window with custom dark window chrome (no white OS browser bar).
- [x] **M0-2** Startup writes a rotating log file under `appData/logs/`.
- [x] **M0-3** Launching a second instance focuses the existing Control window instead of opening a second copy.
- [x] **M0-4** Right-clicking anywhere in the window **never** opens Chromium's native `Back / Reload / Inspect / Copy` popup; pressing `Ctrl/Cmd+R` or `Ctrl/Cmd+Shift+R` does not refresh the window (`F5` reaches the app as Countdown Start/Pause, never a refresh); dragging across UI chrome does not highlight text.

### M0.1 — Present-Loop Primitives & IPC Mirror `[manual]`
- [x] **M0.1-1** Dev harness (`npm run dev`) updates inline `<OutputView />` cleanly with independent background/content fades, `Clear Background`, `Clear Slide`, `backgroundPriority` toggle, and `emptyBackground` (`black` / `logo` / `custom`) fallback cycling.

### M0.2 — FigCraft Tokens, Offline Fonts & UI Primitives `[manual]`
- [x] **M0.2-1** Navigating to `#ui` in `npm run dev` renders all 22 primitives and the 7 bundled offline font specimens cleanly with no missing glyphs.
- [x] **M0.2-2** Toggling Dark / Light mode in `#ui` updates UI surfaces while preserving clear contrast and visible 2px focus rings on keyboard navigation (`Tab`).
- [x] **M0.2-3** Right-clicking `TextInput`, `Textarea`, and the sample Slide `Card` in `#ui` opens dark portaled `<ContextMenu>` overlays with zero native Chromium popup.

---

## ⬜ Not Built Yet

- **Phase 1**: `M1` (ProPresenter-style studio shell + integrated titlebar/menubar + collapsible bottom bin), `M2` (SlidesGrid + PreviewPanel + context menus), `M3` (Songs + lyrics parser), `M3.1` (New song + Song Properties), `M4` (Pre-built SQLite Bibles), `M5` (Media + bundled FFmpeg transcode + Service Playlists), `M6` (Show states + shortcuts), `M6.1` (Tags/smart filters + folder watcher).
- **Phase 2 (MVP)**: `M7` (Output window), `M8` (Stage window), `M8.1` (Confidence window), `M9` (Template Edit mode + auto-shrink), `M23` (Rich Slide Editor), `M23.2` (Generic Presentations + Quick Text Slide), `M10` (Stage editor + countdown), `M11` (Quick-edit + arrangements + Settings modal + `library.lock`), `M33` (Undo/Redo + Autosave + Backup/Restore + Crash Recovery).
- **Phase 3 (MVP)**: `M12` (Multi-screen output), `M13` (Countdown overlay), `M14` (Running-message ticker), `M15` (SQLite FTS5 Search), `M18–M19` (LAN Wireless Phone Remote), `M42` (Windows + macOS + Linux packaging & verification).
- **Post-MVP (Phases 4–10)**: `M16–M17.2`, `M20–M22`, `M23.1`, `M24–M32.1`, `M33.1–M41`, `M43–M44` (including `M38.2` OBS/Adobe-style dockable & floating workspace panels).
