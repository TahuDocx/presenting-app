# PLAN-m23.2 — Generic Presentations & Quick Text Slide

Execution plan for `M23.2` (Generic Presentations & Quick Text Slide, approved ahead of `M23` on 2026-12-13).
- Spec: [PLAN.md](../specs/PLAN.md#L389-L393)
- FigCraft reference: `design/presenting-app.figcraft` `04 Screens` `#5333` (`Control — Show Mode v2 (Presentations Tab)`)

## Scope & Module Split (Strict DAG Ranks)

1. **Shared Contracts (`src/shared/`, Rank 0–1)**
   - `src/shared/types.ts` (Rank 0): `Presentation`, `PresentationSummary`, `PresentationListResult`, `CreatePresentationInput`, `SavePresentationInput`, plus `ServiceItem.presentationSlug?: string`.
   - `src/shared/ipc.ts` (Rank 1): `presentations:{list,read,create,save,duplicate,delete,setCollections,convertSong,reveal}` channels + `PresenterBridge` methods.

2. **Pure Renderer Data Helpers (`src/renderer/model/data/`, Rank 2)**
   - `src/renderer/model/data/presentations.ts`: `presentationToDeckItem`, `buildQuickSlideContent`, `collectPresentationTags`, `collectPresentationCollections`, `filterPresentations`, plus typed IPC callers.
   - `src/renderer/model/data/playlists.ts`: add `{ source: 'presentation'; slug: string }` to `ServiceDragPayload`.

3. **Main Presentations Service, IPC & Preload (`src/main/`, Rank 4–7)**
   - `src/main/services/presentations.ts` (Rank 4): canonical `presentations/<slug>/presentation.json` CRUD, ASCII slug collision suffixing (`-2`/`-3`), `schemaVersion: 1` migration, corrupt skip + flagged summary, `duplicatePresentation`, `setPresentationCollections`, `convertSongToPresentation` (reads song via `storage.ts` and writes a clean Presentation preserving sections, slides, backgrounds, tags, collections), and path traversal guards.
   - `src/main/ipc/presentations.ts` (Rank 6): register handlers with `assertLibraryWritable` on all write actions.
   - `src/main/index.ts` (Rank 7) & `src/preload/index.ts`: wire IPC & preload bridge.

4. **Control Store & Studio Views (`src/renderer/`, Rank 4–6)**
   - `src/renderer/model/stores/control-store.ts` (Rank 4): presentations library state, CRUD, `selectPresentation`, `convertSongToPresentation`, `addPresentationToService`, `selectServiceItem` handling `kind === 'presentation'`, `handleLibraryChanged` refreshing presentations, `quickSlideOpen`, `presentQuickSlide`, `saveQuickSlideAsPresentation`, `newPresentationModalOpen`.
   - `src/renderer/views/control/PresentationsTab.tsx` (Rank 5): FigCraft `#5333` Bottom Bin tab (`COLLECTIONS` sidebar, search, tag pills, `Grid | List`, 16:9 deck cards with first-slide preview & `+ Service`, `+ Quick Slide`, `+ New Presentation`, dark `<ContextMenu>`, HTML5 drag-to-service, `confirmOnDelete` guard).
   - `src/renderer/views/control/NewPresentationModal.tsx` (Rank 5): create multi-slide presentation deck (Title, Tags, Collections, slide cards with `+ Add Slide`).
   - `src/renderer/views/control/QuickSlideBar.tsx` (Rank 5): fast modal (`Ctrl/Cmd+Shift+T` / `+ Quick Slide`) — Title + Body + Template picker → `Present Live` immediately or `Save as Presentation`.
   - `src/renderer/views/control/{SongsTab,SlidesPanel,ServicePanel,TitleBar,ControlRoot}.tsx` & `studio.css`: Song `"Convert to Presentation…"`, `+ Quick Slide` button in `SlidesPanel`, `ServicePanel` drop handler for presentations, `File ▸ New Presentation` (`Ctrl/Cmd+Shift+N`), mount modals.

## Verification
- `[auto]` `tests/main/services/presentations.test.ts` — CRUD, slug stability/collisions, corrupt skip, duplicate, collections, convert-from-song, path traversal.
- `[auto]` `tests/renderer/lib/presentations.test.ts` — `presentationToDeckItem`, `buildQuickSlideContent`, tag/collection aggregation & filtering.
- `[auto]` `tests/renderer/views/presentations-quick-slide.test.tsx` — `PresentationsTab` create/filter/context-menu/add-to-service, `QuickSlideBar` live fire & Save as Presentation, Song Convert to Presentation.
- `[auto-e2e]` `tests/e2e/m23-2-presentations-quick-slide.spec.ts` — create sermon deck, drag/add to Service Plan, persist across restart, fire `Ctrl+Shift+T` Quick Text Slide & save as Presentation.
