# AGENTS.md

Open-source (`GPL-3.0`), offline-first, cross-platform (**Windows, macOS, Linux**) ProPresenter/FreeShow-class **church presentation studio**.

**Stack**: **Electron + React 19 + TypeScript + Vite** (single-language TypeScript across Main, Preload, Desktop Renderers, and LAN Remote SPA; Zustand stores; Radix UI primitives; `better-sqlite3` FTS5; bundled `ffmpeg-static`/`ffprobe-static`; **FigCraft** offline design system).

---

## Read Before Writing Any Code

1. [STATUS.md](docs/tracking/STATUS.md) — what's done and which milestone is next.
2. [PLAN.md](docs/specs/PLAN.md) — authoritative build plan (`M0`–`M44`). **Build strictly in milestone order**; read the target milestone's full spec before coding.
3. [PHASES.md](docs/specs/PHASES.md) — phase-by-phase goals, verification gates, non-focus boundaries, and **Phase Gate Review** log.
4. [DESIGN.md](docs/specs/DESIGN.md) — visual design tokens, ProPresenter-style studio layout, anti-website context-menu rules, and **FigCraft** (`design/presenting-app.figcraft`) workflow.
5. [CONVENTION.md](docs/specs/CONVENTION.md) — TypeScript/React naming, 3-layer comments, IPC error envelopes, TDD workflow, Conventional Commits.
6. [DEPENDENCIES.md](docs/specs/DEPENDENCIES.md) — per-file dependency ranks (provable DAG; imports point strictly downward).
7. [PRODUCT.md](docs/specs/PRODUCT.md) — operator + volunteer personas & studio UX principles · [TEST_CASES.md](docs/tracking/TEST_CASES.md) — living `[auto]`, `[auto-e2e]`, and `[manual]` test tracker.
8. [WORKLOG.md](docs/tracking/WORKLOG.md) — detailed append-only audit log of every decision, edit, addition, and fix.

---

## Commands (Valid from `M0` Onward)

- **Dev (launches Electron Control studio)**: `npm run dev`
- **Build & Package**: `npm run build` · `npm run package:win` · `npm run package:mac` · `npm run package:linux`
- **Verify before claiming any work done (all must pass with 0 warnings/errors)**:
  - `npm run typecheck` (`tsc --noEmit` across main, preload, renderer, remote)
  - `npm run lint` (`eslint` incl. `import/no-cycle` & rank boundary rules)
  - `npm run check:deps` (`madge --circular src`)
  - `npm run test` (`vitest run` — main + renderer unit/component suites)
  - `npm run test:main` (main-process suite only, under Electron's ABI via `scripts/test-main.mjs`)
  - `npm run test:e2e` (`playwright test` — Electron multi-window E2E)
- **FigCraft CLI / MCP (`figcraft-cli` on PATH, or `.tools/figcraft-cli.exe` — gitignored; download the release binary into `.tools/` once)**:
  - Inspect design file: `figcraft-cli info design/presenting-app.figcraft`
  - Headless MCP server: `figcraft-cli mcp --automation-read-root . --automation-write-root design`
  - Publish Code Connect mappings: `figcraft-cli connect publish design/presenting-app.figcraft --mappings figcraft.connect.json`

---

## Phase Gate Rule (Mandatory Before Starting Any Phase)

Before starting Phase 0 or transitioning from Phase *N* to Phase *N+1*, pause before writing code and run a **Phase Gate Review**:

0. **Manual Check Gatekeep (hard stop before Phase *N+1* review)**: Before opening a Phase *N+1* Gate Review, inspect [TEST_CASES.md](docs/tracking/TEST_CASES.md) for any unchecked (`- [ ]`) `[manual]` item from Phase *N*. If any remain unchecked, **stop**: list every remaining `[manual]` item by ID and ask the user to run and verify each one. Mark `- [x]` only after the user explicitly confirms each item (or explicitly waives/defers it).
1. **Review the current phase against what was decided**: Audit completed milestones against [PHASES.md](docs/specs/PHASES.md), [PLAN.md](docs/specs/PLAN.md), [STATUS.md](docs/tracking/STATUS.md), and [TEST_CASES.md](docs/tracking/TEST_CASES.md) — confirm all agreed deliverables, `[auto]`/`[auto-e2e]` suites, and `[manual]` operator checklists are accounted for, and explicitly surface any gaps, deviations, or deferred decisions.
2. **Review the next phase**: Present and confirm four items with the user:
   - **Goal**: What completing the phase unlocks.
   - **What should be done**: Ordered milestones and deliverables.
   - **What needs checking**: Required `[auto]`, `[auto-e2e]`, and `[manual]` verification gates.
   - **Not the main focus**: Explicit boundaries and deferred work that must stay out of scope.
3. **Confirm & record**: Wait for user confirmation before writing code for the next phase, and record any approved scope or decision updates in [PHASES.md](docs/specs/PHASES.md) (and [PLAN.md](docs/specs/PLAN.md) if milestone specs change).

---

## Detailed Worklog Rule (Mandatory)

Before ending any task or turn that makes a **decision**, **adds** or **edits** files, or applies a **fix**, append a structured entry to [WORKLOG.md](docs/tracking/WORKLOG.md) so nothing is missed even if omitted from a commit message. Every entry must include:

- **Date & Time** (`YYYY-MM-DD HH:mm +TZ`)
- **Category** (`Decision | Add | Edit | Fix | Feature | Refactor | Docs | Test | Chore`)
- **Feature / Function** (milestone, module, feature, or function name)
- **Problem / Request** (what triggered the work)
- **Goal** (intended outcome)
- **Details** (what was decided, added, edited, or fixed, plus exact files touched)
- **Gaps Still Existing** (remaining gaps, unverified items, known caveats, or `None`)
- **Why the Gap** (root cause of any remaining gap or deviation, or `N/A`)
- **Positives / What Went Well** (what worked cleanly and should be sustained)
- **Next Steps** (what should be done next)

---

## Milestone Ritual

1. **Design check first**: For any milestone with a UI surface, verify & sync its frame/components from the existing `design/presenting-app.figcraft` (the single source; never re-create it) via FigCraft (`figcraft-cli` / `figcraft-cli mcp`) before writing React views. Sync tokens to `src/renderer/tokens.css` if variables changed.
2. **TDD first (`[auto]` / `[auto-e2e]`)**: Write failing Vitest / Playwright tests for every `[auto]` and `[auto-e2e]` Verify item in [PLAN.md](docs/specs/PLAN.md) before implementing the production code.
3. **Update trackers continuously**: Update [TEST_CASES.md](docs/tracking/TEST_CASES.md), [STATUS.md](docs/tracking/STATUS.md), and [WORKLOG.md](docs/tracking/WORKLOG.md) after every unit of progress. Never pre-check `[manual]` checkboxes (`- [ ]`) — mark `[x]` only after the human operator explicitly confirms each item during manual check gatekeeping.
4. **Verify cleanly**: Run `typecheck`, `lint`, `check:deps`, and `test` (plus `test:e2e` when the milestone has `[auto-e2e]` items or touches windows/IPC, and always at Phase Gates) before handing off for manual verification. Commit only when instructed, using Conventional Commits (`feat(M3): ...`).

---

## Core Architecture Invariants

- **Multi-window, single source of truth**: Electron routes windows by query/hash (`control` / `output-N` / `stage` / `confidence`). Control starts alone and owns all Zustand stores (`control-store`, `output-store`, `settings-store`, `toasts-store`, `history-store`) plus the single Web Audio graph.
- **Strict one-way dataflow**: Control broadcasts serializable `OutputState` over `window.presenter.broadcastOutput` → Main process updates its `OutputState` mirror → pushes `output:state` to open Output/Stage/Confidence windows and connected LAN remotes. Secondary windows are pure render sinks (never emit state back). Remote commands travel `Remote WS → Main Server → Control Event (remote:command) → Control Store Action → OutputState Broadcast`. Per-screen differences ride in `OutputState.screenOverrides` (resolved by Control, merged by each `output-N` window); timers ride as `OutputState.timers` anchors and every window computes display time locally (no per-second tick).
- **Preview == Output**: Fixed `1920×1080` fractional `(0..1)` stage rendered by the prop-driven `<OutputView muteMedia? isThumbnail? />` component (`src/renderer/render/OutputView.tsx`; `muteMedia` defaults to `true`; `isThumbnail` = static poster frame; live audio plays only through Control's single Web Audio host). Control inline preview, slide thumbnails, and Audience Output windows all render through `<OutputView />`. Each z-ordered layer (`background · content · message · overlays`) diffs its own slice so lyric changes never re-trigger background transitions.
- **Never like a website**: Integrated dark titlebar + in-app `Menubar`; the default Electron menu is removed (`Menu.setApplicationMenu(null)`; minimal macOS menu with no reload/devtools/zoom roles), `before-input-event` blocks only unused browser keys (`Ctrl/Cmd+R`, `Ctrl/Cmd+Shift+R`, `Ctrl/Cmd+P`, zoom keys) while `F5` and `Ctrl/Cmd+F5` (Countdown Start/Pause) reach the renderer, native `context-menu` is blocked, `user-select: none` on UI chrome, and a portaled dark FigCraft-token `<ContextMenu>` on every interactive item **and** every text input (`Undo · Redo · Cut · Copy · Paste · Paste as Plain Text · Select All`).
- **Security baseline (M0)**: every `BrowserWindow` uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, a strict CSP, blocked `will-navigate`, and `setWindowOpenHandler` → deny. Local media loads only through `protocol.handle('media', …)` with HTTP `206` Range support and allow-listed roots (library + media folders).
- **Modular Panel Registry**: Leaf workspace panels (`Service`, `Slides`, `Preview`, `Inspector`, `Songs`, `Presentations`, `Media`, `Bible`, `Audio`, `Templates`, `Timers`) register via `PanelRegistry`; `BottomBin` composes `Songs · Presentations · Media · Bible · Audio · Templates · Timers` as tabs, so the `M9.1` v2 layout (full-height Service Plan top-left, Slides center, Preview + Inspector right, full-width collapsible bottom bin) upgrades cleanly into `M38.2` OBS/Adobe-style dockable & floating windows.
- **No lightweight compromises**: Bundled `ffmpeg-static` + `ffprobe-static` handle non-Chromium codecs (MOV/ProRes/MKV/HEVC) offline in `M5` (packaged via `asarUnpack`; `infra/ffmpeg.ts` rewrites `app.asar` → `app.asar.unpacked`; `postinstall` runs `electron-builder install-app-deps` for the Electron-ABI `better-sqlite3`); full presentation font families and pre-built SQLite FTS5 Bibles (`kjv.sqlite`, `web.sqlite`) ship in `resources/`.
- **Canonical plain files + rebuildable SQLite index**: Songs (`songs/<slug>/lyrics.txt` + `song.json`) and Presentations (`presentations/<slug>/presentation.json`) are canonical on disk; `library.sqlite` (FTS5) is always rebuildable; the automatic close-backup is a `.zip` of canonical text/JSON only (no `media/`, `bibles/`, or `library.sqlite`). Every JSON file carries `schemaVersion` + ordered migrators; settings split into per-machine `settings.machine.json` and portable `settings.library.json`.

---

## Lessons

- 2026-12-11: Always set `flex-shrink: 0` (plus `min-height`) on scrollable vertical list items inside flex-column containers, and always inspect the full-window FigCraft screen frame alongside isolated component frames before coding a workspace panel. Why: `.studio-bible-item` defaulted to `flex-shrink: 1` inside `.studio-bible-col`, squashing rows to slivers, and exporting only the panel frame placed `BottomBin` full-width instead of inside the center column between Left and Right panels.
- 2026-12-11: Keep `[draggable='true'] { -webkit-user-drag: element; }` in `src/renderer/app.css` whenever using a global `* { -webkit-user-drag: none; }` reset, and populate `event.dataTransfer.setData(...)` on `dragStart`. Why: the global reset suppressed Chromium HTML5 drag initiation on every element (blocking drag-to-service and drag-reorder until tested manually).
- 2026-12-11: Never measure a `width: 100%` or `flex: 1` container's rendered width (`getBoundingClientRect` / `scrollWidth`) to compute a splitter drag minimum floor; sum intrinsic child/content widths instead. Why: `measureRightColumnMinWidth()` measured the full-width `preview-transport-group` (including stretched `Next`), ratcheting the minimum width upward on every mouse move and blocking rightward shrinking.
- 2026-12-13: Use synchronous filesystem cleanup (`releaseLibraryLockSync` via `node:fs`) inside Electron `will-quit` / Node `exit` hooks; never fire-and-forget async `fs/promises` cleanup on exit. Why: async `void releaseLibraryLock()` was killed mid-flight before unlinking `library.lock`, leaving a stale lock that opened the next relaunch read-only (caught by `m3-songs-library.spec.ts` E2E).
- 2026-12-14: Verify every CSS class referenced by a new or edited React panel actually exists in `studio.css`, and inspect a real Electron screenshot before handoff. Why: `PresentationsTab.tsx` reused 5 nonexistent `.studio-songs-*` classes and omitted `.studio-media-layout`, stacking the sidebar above an unstyled toolbar without breaking jsdom unit tests.
- 2026-12-14: Run both `tsc -p tsconfig.node.json --noEmit` and `tsc -p tsconfig.web.json --noEmit` (`npm run typecheck`), never bare `tsc --noEmit`, and verify CSS variables against `tokens.css` (e.g. `--accent-default`, `--family-ui`, `--family-mono`). Why: bare `tsc --noEmit` skipped split project configs, `edit-mode.css` used nonexistent `--accent-primary`, and `remote.css` used nonexistent `--font-sans`/`--font-mono` (caught by screenshot).
- 2026-12-14: Latch startup-only files like `session.recovery.json` once in Main before opening the renderer, and gate renderer recovery writes on `hasCheckedRecovery`. Why: `ControlRoot`'s 350ms save timer (plus React `<StrictMode>` double-init in dev) wrote `session.recovery.json` before `initializeStudio()` finished and read back its own boot file as a fake crash.
