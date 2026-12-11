# Plan: M7 — Real Audience Output Window & Monitor Routing
Date: 2026-12-11. Status: implemented (automated gates green; awaiting operator manual M7-1..M7-2)

Goal: `F2` / the titlebar `Output` toggle opens a real Audience Output window that renders the live `OutputState`
fullscreen on the chosen display (movable 16:9 window when only one display exists), and closes it again.
Done when: `typecheck`, `lint`, `check:deps` clean; `test:renderer`, `test:main`, `test:e2e` green incl. new tests;
operator confirms `[manual]` `M7-1`..`M7-2`.
Constraints: one-way dataflow (Output is a pure render sink, never sends state back); security baseline on every
`BrowserWindow`; `DEPENDENCIES.md` ranks (pure display math has no `electron` import); TDD for pure logic and the
E2E written before the window code.

## Decisions (operator, 2026-12-11)
- Display choice now: `Window ▸ Output Display ▸` radio list (`Automatic` = first non-primary display, then each
  connected display). Persists `settings.machine.outputMonitor` (display id string or `null`); M11 Settings reuses it.
- Display unplugged while Output is open: fall back to a movable 16:9 window on the remaining display; go fullscreen
  again when a matching display returns.
- `settings.library.initialOutput` (`black` | `logo`) shows until content is first presented (spec): modelled as
  `OutputState.idleOutput` set at startup, cleared by the first `presentSlide` / `setBackground`.

## Facts (verified)
- Main already keeps the `OutputState` mirror and fans out to `OutputSink`s (`src/main/infra/state.ts`); `output:state`
  push + `onOutputState` exist (`src/shared/ipc.ts`, `src/preload/index.ts`); `output:get` returns the mirror.
- Route spec: `?window=output&id=output-1` (`PLAN.md` §Windows). Control loads with `query: { window: 'control' }`.
- `toggleOutputWindow` only flips `outputsOpen` in `control-store` today; F2 already dispatches it.
- `MachineSettings.outputMonitor: string | null` and `LibrarySettings.initialOutput` exist with defaults.
- FigCraft `Audience Output (1920x1080)` (#3533) = full-bleed `<OutputView />`; no extra chrome.

## Steps
1. Pure display math `src/main/infra/displays.ts` (no electron): `pickOutputDisplay(displays, output_monitor)` →
   display or `null` (single monitor), `computeWindowedOutputBounds(work_area)` → centered 16:9 (960×540 or smaller).
   Tests `tests/main/infra/displays.test.ts`.
2. E2E first `tests/e2e/m7-output-window.spec.ts`: F2 opens a second window (`?window=output`), presenting a slide
   shows its text there, F2 closes it and the titlebar toggle follows; closing the Output window itself also resets
   the toggle.
3. Main: `src/main/infra/output-window.ts` (create frameless output window with the security baseline, place it via
   step 1, register an `OutputSink`, follow `screen` display-added/removed/metrics events, notify open/closed);
   `src/main/ipc/windows.ts` (`windows:toggle`, `windows:listDisplays`, `windows:setOutputDisplay`, push
   `windows:state`); shared types `DisplayInfo`, `WindowsOpenState`; preload bridge.
4. Renderer: `src/renderer/views/output/OutputRoot.tsx` (initial `getOutputState`, subscribe `onOutputState`,
   full-viewport `<OutputView>`, `cursor: none`, black); `main.tsx` routes `?window=output`. Test
   `tests/renderer/views/output-root.test.tsx`.
5. Store + UI: `toggleOutputWindow('output')` calls `windows:toggle`; `windows:state` keeps `outputsOpen` in sync;
   `displays` + `setOutputDisplay`; `TitleBar` `Window ▸ Output Display ▸` radio submenu. Tests in
   `control-store.test.ts` / `workspace-shell` view test.
6. `idleOutput`: `OutputState.idleOutput?: 'black' | 'logo' | null`; `createInitialOutputState` / `initializeStudio`
   seed it from `initialOutput`; `presentSlide` / `setBackground` clear it; `OutputView` renders the logo layer while
   `idleOutput === 'logo'`. Tests in `output-store.test.ts`, `OutputView.test.tsx`.
7. Gates + trackers (`TEST_CASES.md`, `STATUS.md`, `WORKLOG.md`, `DEPENDENCIES.md` new files).

## Left out
- Stage / Confidence windows (`M8`, `M8.1`) — only the Output toggle becomes real; their toggles stay flags.
- Multiple Audience outputs and per-screen looks (`M12`).

## Stop conditions
- Electron cannot place a frameless window fullscreen on a non-primary display in E2E/CI → test placement via pure
  functions only and ask before working around it.
- Any check fails twice for the same reason → stop and report.
