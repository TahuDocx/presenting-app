# Plan: M9 — Template Layout Model & Edit Mode
Date: 2026-12-11. Status: implemented (automated gates green; awaiting operator manual M9-1..M9-2)

Goal: Build persistent `templates/*.json` with schema migration, pure fractional geometry & snapping math, deterministic binary-search text auto-shrink-to-fit, title-safe inset (`safeAreaPct`), TopBar `Edit` mode (`EditMode.tsx` + `ElementProps.tsx` matching FigCraft frame `#3140`), and Bottom Bin `TemplatesTab.tsx` CRUD + per-content-type defaults (`song`, `scripture`, `presentation`, `mediaText`) so editing & saving a template matches pixel-for-pixel across inline preview and Audience Output.

Done when: `typecheck`, `lint`, `check:deps` clean; `test:renderer`, `test:main`, `test:e2e` green (incl. geometry, auto-shrink, template migration/CRUD, EditMode/TemplatesTab component tests, and M9 E2E); operator confirms `[manual]` `M9-1`..`M9-2`.

Constraints:
- `DEPENDENCIES.md` ranks strictly enforced: `geometry.ts` and `autofit.ts` in `renderer/render/` (Rank 1, zero stores); `OutputView.tsx` stays prop-driven (Rank 2, zero stores); `services/templates.ts` in `main/services/` (Rank 4, zero `electron`).
- All feature UI composes `views/ui/*` primitives (`Button`, `IconButton`, `Select`, `NumberInput`, `Toggle`, `TextInput`, `ContextMenu`, `Modal`, `Card`) — no raw HTML controls.
- Preview == Output: `EditMode` renders the exact `<OutputView />` 1920×1080 stage underneath the interactive handles/guides overlay.
- TDD-first for all pure logic (`geometry.ts`, `autofit.ts`, `services/templates.ts`, store actions) and component/E2E tests.

## Facts (verified)
- Zero technical dependency on `M8` (Stage) or `M8.1` (Confidence): `M9` depends only on `M0`–`M7` (`OutputView`, `OutputState.template`, Audience Output window, `DataPaths.templatesDir`, `MachineSettings.safeAreaPct`, `LibrarySettings.autoShrinkMinPt`).
- Reordering `M9` ahead of `M8`/`M8.1` updates the Phase 2 order (`M7 → M9 → M8 → M8.1 ...`); will record in `PHASES.md` and `STATUS.md` upon approval.
- FigCraft design checked (`design/presenting-app.figcraft`, `04 Screens` `#3140` `Control — Rich Slide Editor (M23)`): 3-column dark studio layout — Left layers/templates column, Center toolbar (`+ Text`, `+ Shape`, `+ Copyright`, `+ Timer`, `Snap ON`, `Safe Area`, `1920×1080`) + 16:9 stage with amber selection box, 8 resize handles, dashed amber snap guides, dashed safe-area rectangle, and Right `ELEMENT INSPECTOR` (`Position & Size`, `Typography & Auto-Fit`, `Fill · Stroke · Shadow`, primary `Save` button).

## Proposed Defaults (confirm or adjust)
1. **Seed templates** (materialized into `templates/*.json` on first run if empty): `default-song` (Default Center), `default-scripture` (Scripture Centered), `lower-third` (Lower-Third Bar), `title-card` (Title + Subtitle).
2. **`settings.library.defaultTemplates`**: `{ song, scripture, presentation, mediaText }` (optional/backfilled in `config.ts`, validated in `services/settings.ts`); presenting a song or scripture automatically uses its default template unless overridden.
3. **Title-safe inset (`safeAreaPct`)**: `OutputState.safeAreaPct` (seeded from `settings.machine.safeAreaPct`, `0..15%`) insets foreground content/message/overlay layers while backgrounds stay full-bleed; `EditMode` shows the dashed safe-area guide and lets the operator adjust `Safe Area %` right in the toolbar (reused in `M11` Settings).
4. **Live-edit safety**: Dragging/editing in `EditMode` edits a draft without flickering Audience Output; clicking `Save Template` writes atomically and updates live Output immediately if that template is currently on air.

## Steps
1. **Shared types & settings**: Add `TemplateContentType` (`'song' | 'scripture' | 'presentation' | 'mediaText'`), `DefaultTemplatesMap`, `LibrarySettings.defaultTemplates`, `OutputState.safeAreaPct`, `TemplateListResult`, IPC channels (`templates:list/read/save/duplicate/delete`) in `src/shared/types.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`; backfill `defaultTemplates` in `main/infra/config.ts`, `main/services/settings.ts`, `renderer/model/stores/settings-store.ts`.
2. **Main templates service & IPC (TDD)**: `src/main/services/templates.ts` (seed 4 built-in templates if dir empty, `listTemplates` skipping/flagging corrupt JSON, `readTemplate`, `saveTemplate` atomic + `schemaVersion` migrator `0 -> 1`, `duplicateTemplate`, `deleteTemplate` preventing deletion of last template) + `src/main/ipc/templates.ts` wired in `src/main/index.ts`. Tests in `tests/main/services/templates.test.ts`.
3. **Pure geometry & auto-shrink (TDD)**:
   - `src/renderer/render/geometry.ts` (Rank 1): 8-handle resize math (`nw|n|ne|e|se|s|sw|w`), drag-move clamping, snapping to canvas center / safe-area inset / sibling edges & centers (returning snapped rect + active guide lines), alignment helpers (`left|centerH|right|top|centerV|bottom`), z-order helpers (`bringUp`, `sendDown`). Tests in `tests/renderer/render/geometry.test.ts`.
   - `src/renderer/render/autofit.ts` (Rank 1): deterministic binary-search `computeAutoFitFontSize` (clamped `[minSize, maxSize]`, wrapped line measurement) + canvas/fallback text width measurer. Tests in `tests/renderer/render/autofit.test.ts`.
4. **OutputView integration (TDD)**: Wire `autofit.ts` into `OutputView.tsx` for `content`/`text`/`copyright` elements when `style.autoShrink` is enabled (honoring `minSize`), and apply `safeAreaPct` inset to foreground layers while keeping backgrounds full-bleed. Tests in `tests/renderer/render/OutputView.test.tsx`.
5. **Data + Store wiring (TDD)**: `src/renderer/model/data/templates.ts` (IPC wrappers), `output-store.ts` (`setTemplate`, `setSafeAreaPct`), `control-store.ts` (`templates`, `editingTemplateId`, `loadTemplates`, `saveTemplate`, `duplicateTemplate`, `deleteTemplate`, `applyTemplateToLive`, `setDefaultTemplate`, `openTemplateInEditMode`, `setSafeAreaPct`, auto-applying content-type default template on `presentSlideAt` + `library:changed` reload for `'templates'`). Tests in `tests/renderer/stores/control-store.test.ts`.
6. **UI — `TemplatesTab.tsx`, `EditMode.tsx`, `ElementProps.tsx` (TDD)**:
   - `src/renderer/views/control/TemplatesTab.tsx`: Bottom Bin `Templates` panel (16:9 `<OutputView isThumbnail />` cards, `+ New`, `Default for` badges, dark `<ContextMenu>` with `Apply to Live`, `Edit Template`, `Duplicate`, `Set as Default for ▸`, `Delete…` with `confirmOnDelete` guard).
   - `src/renderer/views/control/EditMode.tsx` + `ElementProps.tsx`: TopBar `Edit` mode 3-column studio matching FigCraft `#3140` — template switcher + layers list, interactive 16:9 `<OutputView />` canvas with pointer drag-move, 8-handle resize, snap guides, dashed safe-area overlay + `Safe Area %` control, and full `ElementProps` inspector (Position/Size/Align, bundled 7-font Typography & Auto-Shrink, Fill/Stroke/Shadow/Radius/Opacity, Transition, Save).
   - Wire into `ControlRoot.tsx` (`mode === 'edit'` + `templates` panel registry). Component tests in `tests/renderer/views/templates-edit-mode.test.tsx`.
7. **E2E + Full Gates + Trackers**: `tests/e2e/m9-templates-edit-mode.spec.ts` (open Edit mode, modify template, save, open Output window, confirm pixel-identical template & auto-shrink rendering, persist across restart). Run `typecheck`, `lint`, `check:deps`, `test:renderer`, `test:main`, `build`, `test:e2e`; update `PHASES.md`, `DEPENDENCIES.md`, `TEST_CASES.md`, `STATUS.md`, `WORKLOG.md`.

## Left out
- Per-slide overrides, slide strip, and song-to-presentation conversion (`M23`).
- System OS font enumeration (`M11` — `M9` uses the 7 bundled offline font families).
- Stage (`M8`) and Confidence (`M8.1`) display windows (resumed right after `M9`).
