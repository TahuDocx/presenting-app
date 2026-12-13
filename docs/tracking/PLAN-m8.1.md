# PLAN-m8.1 — Confidence Display Window

Execution plan for `M8.1` (Confidence Display Window — dedicated musician display).
- Spec: [PLAN.md](../specs/PLAN.md#L370-L372)
- FigCraft reference: `design/presenting-app.figcraft` `04 Screens` `#4080` (`Confidence Display` `960×540`)

## Scope & Module Split (Strict DAG Ranks)

1. **Shared Contracts (`src/shared/`, Rank 0–1)**
   - `src/shared/types.ts` (Rank 0):
     - `ConfidenceLayout` (`schemaVersion`, `id`, `name`, `backgroundColor`, `showHeader`, `showSongMeta`, `showSlideCounter`, `showTimer`, `showNext`, `currentFontSize`, `nextFontSize`, `chordsPlaceholder`) + `DEFAULT_CONFIDENCE_LAYOUT` matching FigCraft `#4080`.
     - Optional `songKey?: string` on `SlideContent` (populated from `deck.key` in `group-colors.ts` so Confidence displays `<Title> · Key of <Key>`).
   - `src/shared/ipc.ts` (Rank 1):
     - `WINDOWS_SET_CONFIDENCE_DISPLAY: 'windows:setConfidenceDisplay'`
     - `CONFIDENCE_LAYOUTS_GET_DEFAULT: 'confidenceLayouts:getDefault'`
     - Matching `PresenterBridge` methods (`setConfidenceDisplay`, `getConfidenceLayout`).

2. **Main Confidence Layouts Service, Multi-Window & Preload (`src/main/`, Rank 4–7)**
   - `src/main/services/confidence-layouts.ts` (Rank 4): seed/load `confidencelayouts/default.json` with `schemaVersion` v0→v1 migration, corrupt-file safe fallback, read-only guard (`readOnly` returns in-memory default without disk write), and `saveConfidenceLayout` with ID sanitization (ready for `M23.1`).
   - `src/main/ipc/confidence-layouts.ts` (Rank 6): register `confidenceLayouts:getDefault`.
   - `src/main/infra/output-window.ts` (Rank 4): extend `ManagedDisplayKind` to `'output' | 'stage' | 'confidence'` (`sinkId: 'confidence'`, `?window=confidence`, `windowedOffsetPx: 72`, `Automatic` excludes active Output + Stage displays, `showInactive()`).
   - `src/main/ipc/windows.ts` (Rank 6): handle `windows:toggle('confidence')` and `windows:setConfidenceDisplay`.
   - `src/main/index.ts` (Rank 7): register `registerConfidenceLayoutsIpc`.
   - `src/preload/index.ts`: expose `setConfidenceDisplay` and `getConfidenceLayout`.

3. **Renderer Confidence Window & Control Wiring (`src/renderer/`, Rank 1–7)**
   - `src/renderer/render/group-colors.ts` (Rank 1): populate `songKey: deck.key` on `FlatDeckSlide.content`.
   - `src/renderer/model/data/windows.ts` (Rank 2): add `setConfidenceDisplayViaIpc`.
   - `src/renderer/model/data/confidence-layouts.ts` (Rank 2): `fetchConfidenceLayout` (IPC with safe `DEFAULT_CONFIDENCE_LAYOUT` fallback).
   - `src/renderer/views/confidence/ConfidenceRoot.tsx` (Rank 5 — pure render sink, never imports stores): renders `#4080` musician layout (color-coded section badge, `<Title> · Key of <Key>`, `Slide N / M`, amber mono countdown/clock, large bold white current lyrics, hairline divider, muted `NEXT · <SECTION>` + next lyrics; Clear mode grays out current lyrics with `· CLEARED`), newest-`rev`-wins mirror + push subscription, local 1s timer tick.
   - `src/renderer/main.tsx` (Rank 7): route `?window=confidence` to `<ConfidenceRoot />`.
   - `src/renderer/model/stores/control-store.ts` (Rank 4): route `toggleOutputWindow('confidence')` via IPC, add `setConfidenceDisplay`, apply `confidenceMonitor` in `applySettingsUpdate`.
   - `src/renderer/views/control/{TitleBar,SettingsModal,ControlRoot}.tsx` (Rank 5–6): `Window ▸ Confidence Display ▸` radio submenu, `Settings ▸ Display / Output ▸ Confidence Display` selector, refresh displays on Confidence open.

## Verification
- `[auto]` `tests/main/services/confidence-layouts.test.ts` — seeding `confidencelayouts/default.json`, readOnly no-write, v0→v1 migration, corrupt fallback, save + traversal rejection.
- `[auto]` `tests/main/infra/displays.test.ts` — `pickOutputDisplay` excludes both Output and Stage displays for Confidence.
- `[auto]` `tests/renderer/views/confidence-root.test.tsx` — `#4080` layout, section badge + song key + counter + timer + current/next lyrics, newest-`rev`-wins, Clear gray-out vs Black/Logo.
- `[auto]` `tests/renderer/stores/control-store.test.ts` — `toggleOutputWindow('confidence')` IPC + `setConfidenceDisplay`.
- `[auto-e2e]` `tests/e2e/m8-1-confidence-window.spec.ts` — `F4` opens `?window=confidence`, tracks live slides + Clear gray-out, `F4` and OS close reset TitleBar toggle.
