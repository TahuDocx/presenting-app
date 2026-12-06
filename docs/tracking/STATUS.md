# STATUS.md

Milestone progress log for `presenting-app`. Append a done-summary per landed milestone and keep the `Next` pointer current.
- Authoritative spec: [PLAN.md](../specs/PLAN.md)
- Design system (FigCraft): [DESIGN.md](../specs/DESIGN.md)
- Test tracker: [TEST_CASES.md](TEST_CASES.md)

## Next: M2

**Slides Grid, Live Preview, Transport & Context Menus**:
- Build `SlidesGrid.tsx` (16:9 live `<OutputView isThumbnail />` cards, thin 3–4px top group-color bars + dark header, slide numbers, `Grid ⇄ List` switch, full Slide Card right-click `ContextMenu`).
- Implement `group-colors.ts` + `sectiontypes.json` IPC persistence.
- Wire `PreviewPanel.tsx` transport (`‹ Prev` · `Next ›` · `Next Group »` · `Lock`), per-layer clear buttons + distinct `Clear All`, `endOfDeckAction`, and `Groups` / `Metadata` inspector editing.

## Done

- **M1 — Studio Shell, Integrated Titlebar/Menubar & Panel Architecture** — Built integrated 36px `TitleBar.tsx` (`File · Edit · View · Presentation · Window · Help` `Menubar`, neutral `Show | Edit | Stage` pill `Tabs`, Output/Stage/Confidence toggles, Dark/Light theme toggle, macOS traffic-light inset vs Win/Linux window buttons), ProPresenter 7 `WorkspaceLayout.tsx` (Left `LibraryPanel` + `ServicePanel`, Center `SlidesPanel`, Right `PreviewPanel` + switched `Groups | Metadata | Overlays` `InspectorPanel`, collapsible `BottomBin` composing `Media · Bible · Audio · Templates · Timers` via 10-panel `PanelRegistry`), pointer/keyboard splitters (`lib/resize.ts`, persisted in `settings.machine.json`), `services/settings.ts` + `ipc/settings.ts` (`app:forceErrorTest` non-blocking error toast + disk log), `toasts-store`, `settings-store`, `control-store`, and serialized per-path queue + monotonic temp suffix in `main/infra/json.ts`. Verified `typecheck`, `lint`, `check:deps` (66 files, 0 cycles), `test:renderer` (`79/79`), `test:main` (`32/32`), `build`, and `test:e2e` (`9/9`); `[manual]` items `M1-1`..`M1-4` await operator verification.

- **M0.2 — FigCraft Design Tokens, Offline Fonts & React/Radix UI Library** — Synced all 152 variables from `design/presenting-app.figcraft` into `src/renderer/tokens.css` (Dark default, Light parity, theme-independent `display/*`, scales, typography, `prefers-reduced-motion`). Bundled 25 `.woff2` files across 7 offline font families (`Inter`, `Noto Sans`, `Lora`, `Playfair Display`, `Montserrat`, `Bebas Neue`, `JetBrains Mono`) into `resources/fonts/` (`scripts/sync-fonts.mjs`, `src/renderer/fonts.css`). Built & TDD-tested all 22 Rank 1 `src/renderer/views/ui/` primitives (`atoms.css` + `overlays.css`, neutral `select/*` tabs/selection, dark portaled `<ContextMenu>` on `TextInput`/`Textarea`), built `#ui` gallery (`UiGalleryRoot.tsx`), published all 22 mappings via `figcraft-cli connect publish` (4,309 nodes, 152 variables verified), and verified `typecheck`, `lint`, `check:deps` (47 files, 0 cycles), `test:renderer` (`42/42`), `test:main` (`25/25`), `build`, and `test:e2e` (`6/6`).

- **M0.1 — Present-Loop Primitives & IPC Mirror** — Added `OutputState`, `SlideContent`, `BackgroundSpec`, `TimerState`, `LayerClearedFlags`, and `createInitialOutputState` in `src/shared/types.ts`, plus `output:broadcast` / `output:get` / `output:state` IPC in `src/shared/ipc.ts` and `src/preload/index.ts`. Implemented `src/main/infra/state.ts` (`AppState` mirror + sink fan-out), `src/main/ipc/output.ts`, `src/renderer/render/output-diff.ts` (per-layer diff + D21 same-`src` background stability), prop-driven 1920×1080 `<OutputView muteMedia? isThumbnail? />` (`D21`/`D22`), `useOutputStore`, and `DevHarnessRoot.tsx`. Verified `typecheck`, `lint`, `check:deps` (19 files, 0 cycles), `test:renderer` (`13/13`), `test:main` (`25/25`), `build`, and `test:e2e` (`5/5`).

- **M0 — Electron + React + TypeScript Scaffold & Native Desktop Lockdown** — Scaffolded `electron-vite` + React 19 + TypeScript + Zustand + Radix UI + ESLint (`import-x/no-cycle`, process/rank boundaries, `snake_case` naming) + Vitest (`renderer` + `main` under `ELECTRON_RUN_AS_NODE=1` via `scripts/test-main.mjs`) + Playwright `_electron`. Implemented `src/shared/{types,ipc,migrate}.ts`, `src/main/infra/{error,paths,json,logging,config,windows}.ts`, `src/main/index.ts`, `src/preload/index.ts`, and `src/renderer/{index.html,app.css,main.tsx}` with single-instance lock, `media://` HTTP `206` Range protocol, strict security baseline, and anti-website lockdown. Verified `typecheck`, `lint`, `check:deps` (13 files, 0 cycles), `test:main` (21/21 incl. D4 `better-sqlite3` FTS5 smoke test), `build`, and `test:e2e` (5/5).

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
