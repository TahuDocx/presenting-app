# PLAN-m11 — Quick-Edit, Song Arrangements, Settings Modal & Library Lock

Execution plan for `M11` (pulled forward in Phase 2 on 2026-12-13 after `M9.1` sign-off).
- Spec: [PLAN.md](../specs/PLAN.md#L398-L402)
- FigCraft reference: `design/presenting-app.figcraft` `04 Screens` `#4095` (`Settings Modal` `900×620`)

## Scope & Module Split (Strict DAG Ranks)

1. **Shared Contracts & Pure Logic (`src/shared/`, Rank 0–1)**
   - `src/shared/types.ts` (Rank 0):
     - `SongMeta.slideBackgrounds?: Record<string, BackgroundSpec>`
     - `Slide.background?: BackgroundSpec` & `SlideContent.background?: BackgroundSpec`
     - `extractSlideBackground` checks `content.background` before `isBackground: true` elements (preserves template foreground text elements!).
     - `ClickerRejectionSettings` (`{ enabled: boolean; keys: string[] }`) on `LibrarySettings`.
     - `LibraryLockInfo`, `LibraryLockStatus`, `FontCatalog` (`{ bundled: string[]; system: string[] }`), `RelocateLibraryResult`.
   - `src/shared/ipc.ts` (Rank 1):
     - Add channels & `PresenterBridge` methods: `SONGS_SET_ARRANGEMENT`, `SONGS_SET_SLIDE_BACKGROUND`, `FONTS_LIST`, `LIBRARY_GET_LOCK_STATUS`, `LIBRARY_OVERRIDE_LOCK`, `LIBRARY_PICK_FOLDER`, `LIBRARY_RELOCATE`, `LIBRARY_LOCK_CHANGED`.
   - `src/shared/lyrics.ts` (Rank 1):
     - `serializeLyrics(input)` round-tripping `Title/Author/Key/CCLI/Copyright`, `[Section]`, blank-line splits, `@note:`, `@dwell:`, and `\@` escape.
     - `slideBackgroundKey(section_label, slide_index_in_section)` (`"<label>#<1-based>"`).
     - `formatDeckCopyright({ copyright, author, ccli })` for `copyright` layout elements.
     - `songToDeckItem` attaches `slide.background` from `song.slideBackgrounds` per slide key (survives section reorder and repeated arrangement entries).
   - `src/shared/shortcuts.ts` (Rank 1):
     - `normalizeClickerKeys`, `isClickerRejectedEvent`, `findClickerShortcutConflicts`.

2. **Main Process (`src/main/`, Rank 1–7)**
   - `src/main/infra/fonts.ts` (Rank 1): offline system font enumeration (Win registry / macOS dirs / Linux `fc-list`) + `mergeFontFamilies` (bundled first, deduped).
   - `src/main/infra/lock.ts` (Rank 2): advisory `library.lock` state machine (`acquireLibraryLock`, `refreshLibraryLock`, `releaseLibraryLock`, `isLockStale`, `inspectLibraryLock`).
   - `src/main/infra/config.ts` (Rank 3): default `clickerRejection: { enabled: false, keys: [] }` + merge/clone support.
   - `src/main/infra/state.ts` (Rank 4): `lockStatus: LibraryLockStatus` on `AppState` + `assertLibraryWritable(app_state)`.
   - `src/main/services/settings.ts` (Rank 4): validate `clickerRejection`, `backupKeepN`, `backgroundPriority`, `emptyBackground`, `initialOutput`, `endOfDeckAction`, `crossItemNext`.
   - `src/main/services/storage.ts` (Rank 4): preserve `slideBackgrounds` & `arrangement` across reads/saves/duplication/updates; add `updateSongArrangement`, `setSongSlideBackground`.
   - `src/main/ipc/{songs,settings,library,fonts,templates,playlists,media,shortcuts,section-types}.ts` (Rank 6): new IPC handlers + read-only `assertLibraryWritable` guards on library mutations; `library:relocate` swaps lock, watcher, Bible provisioning, and settings cleanly.
   - `src/main/index.ts` (Rank 7): acquire lock on startup, periodic heartbeat, release on `will-quit`, wire `registerLibraryIpc` & `registerFontsIpc`, dynamic watcher restart on relocate.
   - `src/preload/index.ts` (Rank 0): expose new typed `PresenterBridge` methods.

3. **Renderer Data, Render & Stores (`src/renderer/`, Rank 1–4)**
   - `src/renderer/render/group-colors.ts` (Rank 1): copy `slide.background` & formatted `copyright` onto `FlatDeckSlide.content`; expose `resolveOrderedSections` for arrangement jump pills.
   - `src/renderer/model/data/{songs,fonts,library}.ts` (Rank 2): IPC wrappers for arrangement, slide background, font catalog, lock status/override, folder picker, relocate.
   - `src/renderer/model/stores/settings-store.ts` (Rank 3): `DEFAULT_LIBRARY_FALLBACK.clickerRejection` + merge/clone; sync `output-store` defaults (`backgroundPriority`, `emptyBackground`, `safeAreaPct`, `logoMedia`).
   - `src/renderer/model/stores/control-store.ts` (Rank 4): `quickEditSongTarget`, `settingsModalOpen`, `settingsInitialTab`, `libraryLock`, `fontCatalog`, `clickerIgnoredCount` / `clickerIgnoredVisible`, `clickerDetectActive`, actions for quick-edit (with `history-store` undo), arrangement (with undo), slide backgrounds, lock override, library relocate, and settings modal.

4. **Renderer UI (`src/renderer/views/control/`, Rank 5–6)**
   - `QuickEditModal.tsx`: canonical `lyrics.txt` editor + Re-format (`serializeLyrics`) + live section/slide badge + Save/Cancel.
   - `ArrangementEditor.tsx`: visual color-coded chip sequence in `InspectorPanel ▸ Groups` (reorder left/right/drag, remove, `+ <Section>`, `Reset Order`).
   - `FontPicker.tsx`: bundled + system font selector integrated into `ElementProps.tsx` (preserving non-bundled system fonts).
   - `ShortcutEditorBody.tsx`: extracted shared shortcut preset + multi-binding recorder used by both `ShortcutsModal` and `SettingsModal ▸ Shortcuts`.
   - `SettingsModal.tsx`: FigCraft `#4095` (`900×620`) tabbed modal (`General · Display / Output · Media · Bible · Audio · Remote · Reliability · Shortcuts · Presenter Clicker`) with machine vs portable scope badge/footer, folder pickers, clicker Detect recorder & conflict warning.
   - `SlidesGrid.tsx` & `SlidesPanel.tsx`: duplicate-key-safe arrangement rendering, arrangement jump pills honoring repeated sections, Media card drop target on song slides, `Set Slide Background ▸` / `Clear Slide Background` / `Quick Edit Lyrics…` menus, background indicator badge on cards.
   - `SongsTab.tsx`: `Quick Edit Lyrics…` in song row `<ContextMenu>`.
   - `TitleBar.tsx` & `ControlRoot.tsx`: `File ▸ Settings…` (`Ctrl/Cmd+,`), capture-phase clicker key rejection + `"Clicker ignored"` titlebar flash indicator, non-blocking read-only `library.lock` banner with `Override Lock`.

## TDD Verification Matrix
- `[auto]` `tests/renderer/lib/lyrics.test.ts` — `serializeLyrics` round-trip (`@note`, `@dwell`, `\@`, headers, blank-line splits) + `slideBackgroundKey` + `songToDeckItem` slide backgrounds surviving reorder & repeated arrangement sections.
- `[auto]` `tests/renderer/lib/shortcuts.test.ts` — `isClickerRejectedEvent` & `findClickerShortcutConflicts`.
- `[auto]` `tests/renderer/render/group-colors.test.ts` — arrangement deck expansion with repeated sections + `slide.background` & `copyright` propagation.
- `[auto]` `tests/renderer/stores/output-store.test.ts` — D22 `slide` vs `media` priority with song `slide.background` and active Media Bin background.
- `[auto]` `tests/main/infra/lock.test.ts` — `library.lock` acquire, busy read-only detection, stale PID/heartbeat detection, force override, owner-safe release.
- `[auto]` `tests/main/infra/fonts.test.ts` — Windows registry font parsing + `mergeFontFamilies` (bundled pinned first, case-insensitive dedupe).
- `[auto]` `tests/main/services/storage.test.ts` — `updateSongArrangement`, `setSongSlideBackground`, `slideBackgrounds` preservation across saves/renames/duplication.
- `[auto]` `tests/main/services/settings.test.ts` — `clickerRejection` & new validation rules.
- `[auto]` `tests/renderer/views/m11-features.test.tsx` — `QuickEditModal`, `ArrangementEditor`, `FontPicker`, `SettingsModal` (all tabs + machine/portable save + clicker Detect/conflict), read-only lock banner, clicker key rejection in `ControlRoot` + titlebar indicator, Media drop & context menu slide background assignment.
- `[auto-e2e]` `tests/e2e/m11-quick-edit-settings-lock.spec.ts` — real Electron: Quick Edit round-trip across restart, Arrangement repeat & jump, Settings modal machine/library persistence, pre-existing `library.lock` read-only banner + Override Lock, and per-slide background with `backgroundPriority` toggle.
