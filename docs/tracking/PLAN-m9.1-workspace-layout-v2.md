# Plan: M9.1 Workspace Layout v2
Date: 2026-12-12. Status: done — automated green, manual checks pending (branch `feat/m9.1-workspace-layout-v2`)

Goal: Implement PLAN.md `M9.1` — Service Plan full-height top-left, full-width BottomBin, separate Songs and
Presentations Bottom Bin tabs — matching FigCraft `04 Screens` `#4441`, `#4887`, `#5333`.
Done when: `npm run typecheck`, `lint`, `check:deps`, `test`, `build` + `test:e2e` all pass; new M9.1 unit and E2E
tests (listed below) fail before and pass after.

Facts:
- Old layout: Left column = `library` (top) + `service` (bottom) split by `libraryTopPct`; BottomBin inside the center
  column: verified `src/renderer/views/control/WorkspaceLayout.tsx:279-339`.
- BottomBin tabs `media · bible · audio · templates · timers`: verified `BottomBin.tsx:22-28`, `types.ts:36`.
- No main-process validation of `activeBottomTab` (merged as-is): verified `src/main/infra/config.ts:71-131`.
- Presentation storage does not exist yet (M23.2): verified `LibraryPanel.tsx:267-274` empty state.
- `SongSummary.lastPresentedAt?: string` exists for the LAST USED column: verified `types.ts:525`.

Decisions:
- Rename `LibraryPanel` -> `SongsTab` (panel id `songs`), add `PresentationsTab` (id `presentations`, M23.2 empty
  state). Drop panel id `library`. Why: the panel is no longer a "library" of both kinds.
- Default `activeBottomTab` = `songs` over `media`. Why: songs was always visible before; fresh profiles keep the
  primary entry point on screen. Switch if operator prefers Media first.
- Keep `libraryTopPct` in `WorkspaceLayoutState` (unused) over removing it. Why: avoids a settings migrator for a
  harmless key. Switch if a machine-settings schema bump happens anyway.
- Remove `libraryFilter` / `setLibraryFilter` / `LibraryFilterKind` (All/Songs/Presentations chips). Why: replaced
  by the two tabs; dead state otherwise.
- Songs tab: collections sidebar (All Songs + Recent/Flagged smart filters + collections), search, tag pills,
  table `TITLE · AUTHOR · KEY · TAGS · SLIDES · LAST USED · ACTION`, `+ New Song`; keeps drag-to-service, OS `.txt`
  drop, ContextMenu, modals and inner test ids (`library-search-input`, `library-song-*`, `library-collection-*`).
- Root test id `bottom-panel-songs` (matches sibling tabs) replaces `panel-library`.

Left out:
- Presentations deck grid, `+ Quick Slide`, `+ New Presentation`: need M23.2 storage.
- `LIVE` / `In Service` markers in the Songs table: need cross-store lookups not in the M9.1 Verify list.

## Steps
- [x] 1. Failing tests: `formatLastUsed` (pure), registry ids, layout DOM (bin outside top row, service in left
  column, no Library/Service splitter), tab order, default Songs tab, table headers + `+ Service`, Presentations empty
  state; E2E `m9-1-workspace-layout-v2.spec.ts` bounding boxes at 1440x900 and 1280x720.
- [x] 2. Implement types, registry, BottomBin, WorkspaceLayout, SongsTab, PresentationsTab, CSS, store cleanup.
- [x] 3. Re-point old tests (`panel-library`, `LibraryPanel`, m4 bin-in-center assertion, default tab).
- [x] 4. Full verify; update TEST_CASES, STATUS, WORKLOG, AGENTS/DESIGN panel lists.

Stop and ask if: a check fails twice for an unknown reason; another session edits these files.
