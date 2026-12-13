# PLAN-m8 — Stage Display Window

Execution plan for `M8` (Stage Display Window — presenter info screen).
- Spec: [PLAN.md](../specs/PLAN.md#L366-L368)
- FigCraft reference: `design/presenting-app.figcraft` `04 Screens` `#4051` (`Stage Display` `960×540`)

## Scope & Module Split (Strict DAG Ranks)

1. **Shared Contracts (`src/shared/`, Rank 0–1)**
   - `src/shared/types.ts` (Rank 0):
     - `StageItemKind = 'current' | 'next' | 'clock' | 'countdown' | 'timer' | 'message' | 'text'`
     - `StageItem`, `StageLayout`, `DEFAULT_STAGE_LAYOUT` matching FigCraft `#4051`
     - Optional Stage metadata on `SlideContent` (`sectionType`, `slideNumber`, `totalSlides`, `notes`, `isNextItemPreview`) and `OutputState.nextItemTitle`
   - `src/shared/ipc.ts` (Rank 1):
     - `WINDOWS_SET_STAGE_DISPLAY: 'windows:setStageDisplay'` + `PresenterBridge.setStageDisplay`

2. **Pure Stage Helpers (`src/renderer/render/`, Rank 1)**
   - `src/renderer/render/stage-helpers.ts`:
     - `formatLocaleClock(date, locale?)` & `detectLocaleUses12Hour(locale?)` (OS-locale 12h/24h formatting)
     - `computeTimerDisplayMs(timer, now_epoch_ms)` & `formatStageTimer(timer, now_epoch_ms)` (local anchor-timestamp math, zero per-second IPC)
     - `buildCrossItemNextPreview({ flatSlides, currentIndex, crossItemNext, nextServiceItem })`
   - `src/renderer/render/group-colors.ts`:
     - Populate `sectionType`, `slideNumber`, `totalSlides`, and `notes` on `FlatDeckSlide.content`.

3. **Main Process Multi-Window (`src/main/`, Rank 0–7) & Preload**
   - `src/main/infra/displays.ts` (Rank 0): optional `excluded_ids` on `pickOutputDisplay` so Stage automatically takes the next free non-primary display; optional cascade `offset_px` on `computeWindowedOutputBounds`.
   - `src/main/infra/output-window.ts` (Rank 4): manage both `output` (`output-1`) and `stage` (`stage`) frameless sandboxed render-sink windows, registered as `OutputSink`s, display-change tracking, non-focus-stealing `showInactive()`.
   - `src/main/ipc/windows.ts` (Rank 6): handle `windows:toggle('stage')` and `windows:setStageDisplay`.
   - `src/main/index.ts` (Rank 7): forward `Partial<WindowsOpenState>` on open/close.
   - `src/preload/index.ts`: expose `setStageDisplay`.

4. **Renderer Stage Window & Control Wiring (`src/renderer/`, Rank 2–7)**
   - `src/renderer/views/stage/StageRoot.tsx` (Rank 5 — pure render sink, never imports stores): renders `StageLayout` (`current`, `next`, `clock`, `countdown`, `timer`, `message`, `text`) matching FigCraft `#4051` with local 1s clock/timer tick and newest-`rev`-wins `OutputState` mirror + push subscription.
   - `src/renderer/main.tsx` (Rank 7): route `?window=stage` to `<StageRoot />`.
   - `src/renderer/model/data/windows.ts` (Rank 2): `setStageDisplayViaIpc`.
   - `src/renderer/model/stores/output-store.ts` (Rank 3): carry `nextItemTitle` in `presentSlide`.
   - `src/renderer/model/stores/control-store.ts` (Rank 4): route `toggleOutputWindow('stage')` to IPC, add `setStageDisplay`, wire `buildCrossItemNextPreview` into `presentSlideAt`.
   - `src/renderer/views/control/TitleBar.tsx` & `SettingsModal.tsx` (Rank 5): `Window ▸ Stage Display ▸` radio submenu + `Settings ▸ Display / Output ▸ Stage Display` selector.

## Verification
- `[auto]` `tests/renderer/render/stage-helpers.test.ts` — locale 12h/24h clock formatter, anchor-based timer math, and `crossItemNext` (`nextItem` vs `blank`) builder.
- `[auto]` `tests/main/infra/displays.test.ts` — next-free-monitor selection excluding active Output display + windowed cascade offset.
- `[auto]` `tests/renderer/views/stage-root.test.tsx` — `StageRoot` renders all 7 `StageItem` kinds, mirrors newest-`rev` `OutputState`, updates clock locally.
- `[auto-e2e]` `tests/e2e/m8-stage-window.spec.ts` — `F3` / `Stage` toggle spawns real `?window=stage` window mirroring live current/next slides & `crossItemNext` preview, closing resets titlebar toggle.
