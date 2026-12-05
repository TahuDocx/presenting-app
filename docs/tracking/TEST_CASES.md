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

Last run: *Pre-implementation (0 tests — build starts at `M0`).*

---

## How to Maintain This File

1. **Automated tests (`[auto]` / `[auto-e2e]`)**: Add a table row under `✅ Automated` with sequential ID (`A1`, `A2` for backend/infra/data; `B1`… for `views/ui/` primitives; `C1`… for stores/features; `E1`… for Playwright Electron E2E), test name, clickable file link, and what it asserts. List only tests that executed green.
2. **Manual checks (`[manual]`)**: Add unchecked `- [ ] **Mx-n** <observable behavior>` items under `🔲 Manual`. **Agents must always leave manual boxes unchecked (`[ ]`)** — only the user marks `[x]` after running the app.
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

*(None yet — starts at `M0`.)*

---

## 🔲 Manual — Operator Checklist

### M0 — Scaffold & Anti-Website Desktop Lockdown `[manual]`
- [ ] **M0-1** `npm run dev` opens the Control window with custom dark window chrome (no white OS browser bar).
- [ ] **M0-2** Startup writes a rotating log file under `appData/logs/`.
- [ ] **M0-3** Launching a second instance focuses the existing Control window instead of opening a second copy.
- [ ] **M0-4** Right-clicking anywhere in the window **never** opens Chromium's native `Back / Reload / Inspect / Copy` popup; pressing `Ctrl/Cmd+R` or `Ctrl/Cmd+Shift+R` does not refresh the window (`F5` reaches the app as Countdown Start/Pause, never a refresh); dragging across UI chrome does not highlight text.

---

## ⬜ Not Built Yet

- **Phase 0**: `M0` (Scaffold & desktop lockdown), `M0.1` (`OutputState` + `<OutputView />`), `M0.2` (FigCraft tokens + offline fonts + 22 React/Radix `views/ui/` primitives).
- **Phase 1**: `M1` (ProPresenter-style studio shell + integrated titlebar/menubar + collapsible bottom bin), `M2` (SlidesGrid + PreviewPanel + context menus), `M3` (Songs + lyrics parser), `M3.1` (New song + Song Properties), `M4` (Pre-built SQLite Bibles), `M5` (Media + bundled FFmpeg transcode + Service Playlists), `M6` (Show states + shortcuts), `M6.1` (Tags/smart filters + folder watcher).
- **Phase 2 (MVP)**: `M7` (Output window), `M8` (Stage window), `M8.1` (Confidence window), `M9` (Template Edit mode + auto-shrink), `M23` (Rich Slide Editor), `M23.2` (Generic Presentations + Quick Text Slide), `M10` (Stage editor + countdown), `M11` (Quick-edit + arrangements + Settings modal + `library.lock`), `M33` (Undo/Redo + Autosave + Backup/Restore + Crash Recovery).
- **Phase 3 (MVP)**: `M12` (Multi-screen output), `M13` (Countdown overlay), `M14` (Running-message ticker), `M15` (SQLite FTS5 Search), `M18–M19` (LAN Wireless Phone Remote), `M42` (Windows + macOS + Linux packaging & verification).
- **Post-MVP (Phases 4–10)**: `M16–M17.2`, `M20–M22`, `M23.1`, `M24–M32.1`, `M33.1–M41`, `M43–M44` (including `M38.2` OBS/Adobe-style dockable & floating workspace panels).
