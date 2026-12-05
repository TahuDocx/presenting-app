# STATUS.md

Milestone progress log for `presenting-app`. Append a done-summary per landed milestone and keep the `Next` pointer current.
- Authoritative spec: [PLAN.md](../specs/PLAN.md)
- Design system (FigCraft): [DESIGN.md](../specs/DESIGN.md)
- Test tracker: [TEST_CASES.md](TEST_CASES.md)

## Next: M0

**Electron + React + TypeScript Scaffold & Native Desktop Lockdown**:
- Initialize `electron-vite` + React 19 + TypeScript + Zustand + Radix UI + Vitest + Playwright `_electron`.
- Verify & sync from the existing `design/presenting-app.figcraft` (single source) via FigCraft CLI/MCP: base token collections (`Primitives`, `Scale`, `Theme` Dark/Light, `Typography`).
- Implement `src/shared/` (`types.ts`, `ipc.ts`, `migrate.ts`) and `src/main/infra/` (`error.ts`, `paths.ts` two-phase resolve, `json.ts` atomic IO + `schemaVersion` migrators, `config.ts`, `logging.ts` rotating file logs).
- Wire single-instance lock (`app.requestSingleInstanceLock()`) and **anti-website desktop hardening** in `infra/windows.ts` (custom dark titlebar frame, default Electron menu removed, global Chromium `context-menu` suppression, `before-input-event` blocking only unused browser keys (`Ctrl/Cmd+R`, `Ctrl/Cmd+Shift+R`, `Ctrl/Cmd+P`, zoom; never `F5` or `Ctrl/Cmd+F`), `user-select: none` on UI chrome).

## Done

- **FigCraft Offline Design System (`design/presenting-app.figcraft` + `figcraft.connect.json`)** — Built and visually verified across all 4 pages (**4,309 nodes**, **152 variables**, **22 linked React component sets**):
  - `01 Tokens & Typography`: `Primitives`, `Theme` (Dark default + Light mode parity with `display/*` isolation), `Scale`, and `Typography` variable collections + visual swatch/font boards.
  - `02 Primitives`: All 22 `views/ui/` component sets (`02a` atoms/inputs + `02b` navigation/menus/overlays, including dark portaled `ContextMenu` and `Menubar`) mapped via `figcraft.connect.json`.
  - `03 Workspace Panels`: Modular `PanelRegistry` frames (`TitleBar` Win/Linux + macOS, `LibraryPanel`, `ServicePanel`, `SlidesGrid` + `SlidesList` + `QuickSlideBar`, `PreviewPanel` + `Inspector`, `BottomBin` `BibleTab`/`MediaTab`/`TimersTab` with FFmpeg transcode progress, and `Live-Critical States`).
  - `04 Screens`: `readyForDev` frames for Control Show Mode (Dark, Light, List View, Timers Bin), Rich Slide Editor (`M23`), Stage Layout Mode, 1920×1080 Audience Output, Stage Display, Confidence Display, Settings Modal (LAN QR pairing), and Wireless Phone Remote.

- **Architecture & v3 Plan Established** — Adapted the `Presenter-App` specification into `presenting-app` (`GPL-3.0`, offline-first, cross-platform Windows/macOS/Linux in MVP):
  - Unified onto a **100% TypeScript** stack (**Electron + React 19 + Vite + Zustand + Radix UI**), eliminating the Rust/TS two-language boundary and OS-webview inconsistencies.
  - Dropped the ~10 MB lightweight constraint: added early bundled **FFmpeg/FFprobe (`M5`)**, a **full offline presentation font suite (`M0.2`/`M11`)**, and **pre-built SQLite FTS5 Bibles (`M4`)**.
  - Switched design source of truth from cloud Figma to offline git-tracked **FigCraft** (`design/presenting-app.figcraft` + `figcraft.connect.json`).
  - Redesigned workspace to a **ProPresenter 7 studio layout** with integrated dark titlebar/menubar and dark portaled context menus everywhere (with **OBS/Adobe/VS Code dockable & floating panels** planned at `M38.2`).
  - Pulled **`M23` (Rich Slide Editor)**, **`M23.2` (Generic Presentations & Quick Text Slide)**, **`M33` (Undo/Redo, Autosave, Backup/Restore & Crash Recovery)**, and **`M42` (Windows + macOS + Linux Cross-Platform Pass)** into MVP.
