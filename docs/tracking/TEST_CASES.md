# TEST_CASES.md

Living test status tracker for [PLAN.md](../specs/PLAN.md).
Each milestone's `Verify` items are tagged:
- `[auto]` — Vitest unit/integration/component tests (`tests/main/**` via `scripts/test-main.mjs` under `ELECTRON_RUN_AS_NODE` + `tests/renderer/**` in jsdom with `@testing-library/react`).
- `[auto-e2e]` — Playwright Electron multi-window tests (`tests/e2e/**` via `_electron`).
- `[manual]` — Human operator verification across Windows (primary), macOS, and Linux.

Legend:
- ✅ **Automated — verified green** (`npm run test` + `npm run test:e2e`)
- 🔲 **Manual — operator runs & checks** (never pre-checked by an agent!)
- ⬜ **Not built yet**

Last run: *2026-12-12 — `typecheck`, `lint`, `check:deps` (115 files, 0 cycles), `build` green; `215` renderer Vitest + `78` main Vitest + `22` Electron E2E passing (`M0`–`M7`, `M9`, pulled-forward `M33` foundation, and `M9.1` automated green; `M9.1` manual checks pending).*

---

## How to Maintain This File

1. **Automated tests (`[auto]` / `[auto-e2e]`)**: Add a table row under `✅ Automated` with sequential ID (`A1`, `A2` for backend/infra/data; `B1`… for `views/ui/` primitives; `C1`… for stores/features; `E1`… for Playwright Electron E2E), test name, clickable file link, and what it asserts. List only tests that executed green.
2. **Manual checks (`[manual]`)**: Add unchecked `- [ ] **Mx-n** <observable behavior>` items under `🔲 Manual`. **Agents must never pre-check `[manual]` boxes (`[ ]`)** — before opening any next Phase Gate Review, agents must gatekeep by listing every unchecked `[manual]` item by ID and asking the operator to verify each one, marking `- [x]` only after explicit operator confirmation.
3. **`Last run:` header**: Refresh date and exact pass counts every time the test suites run.

## Commands

| Suite | Command |
|---|---|
| Type check (`tsc --noEmit`) | `npm run typecheck` |
| Lint (`eslint` incl. rank boundaries) | `npm run lint` |
| All unit & component tests (Vitest) | `npm run test` |
| Main-process tests only (Electron ABI via `ELECTRON_RUN_AS_NODE`) | `npm run test:main` |
| Single Vitest file (renderer; for `tests/main/**` use `npm run test:main -- <file>`) | `npx vitest run tests/path/to/file.test.ts` |
| Electron multi-window E2E (Playwright) — run when the milestone has `[auto-e2e]` items or touches windows/IPC, and always at Phase Gates | `npm run test:e2e` |
| Dependency cycle check | `npm run check:deps` |
| UI Primitive Gallery (manual) | `npm run dev` → `#ui` |

---

## ✅ Automated — Verified Green

| ID | Suite / Test | File | Verifies |
|---|---|---|---|
| A1 | `sqlite-smoke` (1) | [sqlite-smoke.test.ts](../../tests/main/infra/sqlite-smoke.test.ts) | `better-sqlite3` loads under Electron ABI (`ELECTRON_RUN_AS_NODE=1`) + FTS5 `unicode61 remove_diacritics 2` folds diacritics |
| A2 | `paths` & `error` (5) | [paths.test.ts](../../tests/main/infra/paths.test.ts) | Two-phase `DataPaths` resolution (default vs custom `libraryFolder`) + `handleIpc` `IpcResult<T>` error wrapping |
| A3 | `json` & `migrate` (9) | [json.test.ts](../../tests/main/infra/json.test.ts) | Atomic JSON writes, concurrent same-path write serialization without temp collision, `schemaVersion` migrators, `SCHEMA_TOO_NEW` / `CORRUPT_DATA`, self-write TTL map |
| A4 | `logging` (2) | [logging.test.ts](../../tests/main/infra/logging.test.ts) | Timestamped file logging under `logs/` + size-based rotation keeping bounded backups |
| A5 | `config` (5) | [config.test.ts](../../tests/main/infra/config.test.ts) | Machine vs portable library settings defaults, persistence, and `schemaVersion` migration |
| A6 | `state` (5) | [state.test.ts](../../tests/main/infra/state.test.ts) | `AppState` mirror, D21/D22/D23 defaults & `emptyBackground` resolution, multi-sink fan-out, destroyed sink pruning |
| A7 | `settings` service (5) | [settings.test.ts](../../tests/main/services/settings.test.ts) | Machine/library validation ranges, deep-merge `remote`/`workspaceLayout`, `libraryFolder` path updates, atomic disk persistence |
| A8 | `section-types` service (5) | [section-types.test.ts](../../tests/main/services/section-types.test.ts) | `sectiontypes.json` default materialization, v0 migration, unique/token/hex validation, atomic persistence |
| A9 | `storage` service (8) | [storage.test.ts](../../tests/main/services/storage.test.ts) | `songs/<slug>/lyrics.txt` + `song.json` CRUD, ASCII slug collisions (`-2`/`-3`), `createNewSong`, `updateSongProperties` immutable-slug rename + metadata/tags persistence, `maxLinesPerSlide` split, corrupt `song.json` skip & flag, persisted section-type updates, path-traversal guards |
| A10 | `bible` service (3) | [bible.test.ts](../../tests/main/services/bible.test.ts) | First-run bundled Bible copy (`kjv.sqlite`, `web.sqlite`) without overwriting, accent/case-insensitive `parseReference` (`Judges` != `Jude`, single-chapter `Jude 24`, numbered books, whole chapters, non-English accents), real KJV/WEB lookup & FTS5 queries, corrupt `.sqlite` skip & traversal guard |
| A11 | `ffmpeg` wrapper (6) | [ffmpeg.test.ts](../../tests/main/infra/ffmpeg.test.ts) | `asar.unpacked` path rewrite (Windows + POSIX), bundled `ffmpeg`/`ffprobe` binary resolution, native vs `needs-transcode` codec classification, H.264/AAC MP4 CLI builder, real synthetic `.mkv` probe + MP4 transcode with progress `100%`, `AbortController` cancel cleanup |
| A12 | `media` service (4) | [media.test.ts](../../tests/main/services/media.test.ts) | `media.json` default collections, reference-only import with `isOutsideMediaFolder` detection, collision-safe `copyMediaIntoFolder`, real FFmpeg `transcodeMediaItem` (`keepOriginal` true/false), collection management, non-destructive `removeMediaItem`, corrupt `media.json` rejection |
| A13 | `playlists` service (2) | [playlists.test.ts](../../tests/main/services/playlists.test.ts) | Service playlist CRUD under `playlists/*.json`, mixed items (`song`/`verse`/`media`/`note`) with notes & ordering round-trip, corrupt JSON flagging without blocking sibling playlists |
| A14 | `shortcuts` service (6) | [shortcuts.test.ts](../../tests/main/services/shortcuts.test.ts) | `shortcuts.json` first-load default materialization, multi-binding normalize/dedupe round-trip, missing-action backfill + v0 migration, invalid preset/binding rejection without writing, corrupt-file rejection, reset to the requested arrow preset |
| A15 | `watcher` (4) | [watcher.test.ts](../../tests/main/infra/watcher.test.ts) | Library path classification (either separator), one debounced deduplicated flush per burst, `*.tmp` and self-write suppression, dispose cancels pending, real `fs.watch` recursive: external edit reported once, self-write and Windows parent-folder echoes ignored |
| A16 | `displays` (5) | [displays.test.ts](../../tests/main/infra/displays.test.ts) | Pure Audience Output display routing (`pickOutputDisplay`: saved id, automatic non-primary, single-monitor fallback) and centered 16:9 windowed bounds (`computeWindowedOutputBounds`) |
| A17 | `templates` service (3) | [templates.test.ts](../../tests/main/services/templates.test.ts) | First-run seeding of 5 built-in templates (incl. `top-half` Top Half Centered), v0→v1 schema migration, corrupt/future file skip & flag, CRUD with path-traversal and last-template deletion guards |
| C1 | `output-diff` (7) | [output-diff.test.ts](../../tests/renderer/render/output-diff.test.ts) | Per-layer slice diffing, D21 same-`src` & `cleared.bg` stability, D23 `emptyBackground` effective diffing |
| C2 | `OutputView` (17) | [OutputView.test.tsx](../../tests/renderer/render/OutputView.test.tsx) | D21 null default & `cleared.bg` hides slide-owned bg, no duplicate video on promoted bg, D22 `backgroundPriority`, D23 `emptyBackground` fallback, D6 `muteMedia` & `isThumbnail`, dual-slot zero-flash background transition, `idleOutput='logo'` startup overlay cleared when live, `autoShrink` binary-search fit & `safeAreaPct` foreground inset |
| C3 | `output-store` (9) | [output-store.test.ts](../../tests/renderer/stores/output-store.test.ts) | Persistent slide-triggered backgrounds, `clearLayer('bg')` keeps following plain slides empty, D22 `backgroundPriority='media'`, `Black`/`Logo` mutually exclusive overrides, independent `Clear` hold (`clearHeld` + double-click release), `idleOutput` seeding & first-present/background clear, `rev` & IPC broadcast |
| C4 | `resize` math (10) | [resize.test.ts](../../tests/renderer/lib/resize.test.ts) | Horizontal column (incl. dynamic `min_override_px` lock), vertical split percentage with min top/bottom px bounds, BottomBin height bounds, NaN safety, and center/top workspace protection |
| C5 | `toasts-store` (4) | [toasts-store.test.ts](../../tests/renderer/stores/toasts-store.test.ts) | Visible toast cap, dismiss/clear, error log history, and non-blocking `reportError` bridge forwarding |
| C6 | `settings-store` (5) | [settings-store.test.ts](../../tests/renderer/stores/settings-store.test.ts) | Settings hydration, workspace layout clamping/saving, Dark/Light `data-theme` sync, IPC error preservation |
| C7 | `control-store` (28) | [control-store.test.ts](../../tests/renderer/stores/control-store.test.ts) | Studio initialization, output/mode/inspector switches, BottomBin toggle, forced IPC error toast, live deck transport, `presentSlideAt` hold/release rules, Output Lock, section recoloring, duplicate/delete slide, real Audience Output IPC toggle/OS close sync, display listing & `setOutputDisplay`, templates CRUD/live sync/defaults & `safeAreaPct` |
| C8 | `workspace-shell` (14) | [workspace-shell.test.tsx](../../tests/renderer/views/workspace-shell.test.tsx) | 10-panel `PanelRegistry`, integrated 6-menu `TitleBar`, macOS vs Win/Linux controls, switched Inspector tabs, BottomBin collapse, `F2–F4`/`Ctrl+J`/`ArrowLeft`/`ArrowRight`/`Space` shortcuts, key-repeat ignore, mouse-click button/tab blur, input/widget suppression, forced error toast, `windows:state` sync & `Window ▸ Output Display ▸` radio selection |
| C9 | `group-colors` (12) | [group-colors.test.ts](../../tests/renderer/render/group-colors.test.ts) | Built-in `--section-*` token resolution, arrangement flattening, `prev`/`next`/`next-group` transport & `endOfDeckAction` rules |
| C10 | `slides-preview` (8) | [slides-preview.test.tsx](../../tests/renderer/views/slides-preview.test.tsx) | 16:9 `SlidesGrid` + FigCraft grouped `SlidesList`, slide click-to-live & double-click `Clear` release, independent `Clear` hold vs mutually exclusive `Black`/`Logo`, Slide Card & Preview canvas `<ContextMenu>`, transport & Output Lock, per-layer clear, Inspector section/metadata/overlays tabs |
| C11 | `lyrics` parser (5) | [lyrics.test.ts](../../tests/renderer/lib/lyrics.test.ts) | ASCII slugification + collision suffixes, ChordPro `[G]`/`[D7sus4]`/`[N.C.]` stripping, `Title/Author/Key/CCLI/Copyright` headers, blank-line & `maxLinesPerSlide` splits, `@note:`/`@dwell:`/`\@` escape, English + Indonesian section name auto-recognition (`Bait`/`Reff`/`Korus`/`Jembatan` + `Pre-Chorus`) with explicit `sectionTypes` override precedence, `songToDeckItem` (`emptySlide: 'none' \| 'start' \| 'end' \| 'both'`) |
| C12 | `songs-library` (3) | [songs-library.test.tsx](../../tests/renderer/views/songs-library.test.tsx) | `LibraryPanel` list/filter/corrupt warning toast, single `+` button paste & OS `.txt` drop via unified `NewSongModal` with `maxLinesPerSlide` (default `2`), default start `Blank` slide + live `Inspector ▸ Metadata ▸ Empty Slide` switching, Song row `<ContextMenu>` (`Present`, `Duplicate`, `Reveal in File Manager`, `Delete…` with `confirmOnDelete` guard), persisted section-type `<Select>` |
| C13 | `song-properties` (3) | [song-properties.test.tsx](../../tests/renderer/views/song-properties.test.tsx) | Single `LibraryPanel` `+` button (FigCraft parity), unified single-modal `NewSongModal` (`+`, `File ▸ New Song`, `Ctrl+N`) creating lyrics + `author`/`key`/`ccli`/`copyright`/`tags` without chaining a second prompt, Song `<ContextMenu>` `Edit Properties…` (`SongPropertiesModal`) renaming title while keeping folder `slug` immutable, and `confirmOnDelete` modal guard |
| C14 | `scripture` & `OutputView` superscripts (4) | [scripture.test.ts](../../tests/renderer/lib/scripture.test.ts) | `formatVerseRangeRef`, `versesToSlides` (`versesPerSlide` & `showVerseNumbers`), `versesToDeckItem`, `formatCopyPassageText`, and `<OutputView />` `<sup data-testid="output-verse-number">` + `output-scripture-ref` rendering |
| C15 | `bible-tab` (2) | [bible-tab.test.tsx](../../tests/renderer/views/bible-tab.test.tsx) | Bottom Bin `BibleTab` translation `<Select>` & quick chip (`KJV`/`WEB`), typed reference bar + invalid reference toast, Book → Chapter → Verse Shift+click range select, live `Verses / slide` + `Superscript` toggles, dark verse `<ContextMenu>` |
| C16 | `media-playlists` (4) | [media-playlists.test.tsx](../../tests/renderer/views/media-playlists.test.tsx) | Bottom Bin `MediaTab` playlists sidebar & `Outside` counter, always-visible `PREVIEW · 1×` pane, 16:9 grid badges (`LIVE`/`PREVIEW`/`! outside`), `singlePreviewDoubleShow` vs `singleClickShow`, OS drop via `getPathForFile`, media `<ContextMenu>`, mixed `ServicePanel` CRUD/reorder/notes/HTML5 drag-to-service & drag-reorder, `LibraryPanel`/`BibleTab`/`MediaTab` `Add to Service` + draggable sources, `endOfDeckAction: 'advance'`, `reopenLastOnStartup` |
| C17 | `shortcuts` keymap & focus guard (17) | [shortcuts.test.ts](../../tests/renderer/lib/shortcuts.test.ts) | Default keymap, `leftRight`/`upDown` arrow preset swap, binding normalize/parse/match/resolve/format (`Mod` = Ctrl/Cmd), `assignShortcutBinding` steal-from-other-action, `removeShortcutBinding`, suppression in inputs/arrow widgets/Space targets/recording/dialogs/key repeat |
| C18 | `shortcuts-show-states` (6) | [shortcuts-show-states.test.tsx](../../tests/renderer/views/shortcuts-show-states.test.tsx) | `ControlRoot` dispatches the stored keymap (`Ctrl+B/L/K`, `1–9`, group arrows, custom bindings, `upDown` preset) never inside inputs, `ShortcutsModal` record/remove/preset/Reset Defaults, Escape cancels recording without closing, `Presentation` menu toggles Black with live binding badge, Preview `Clear Logo Media` |
| C19 | `library-filters` (5) | [library-filters.test.ts](../../tests/renderer/lib/library-filters.test.ts) | Case-insensitive tag and collection lists (with counts), `All`/`Recent` (newest first, capped at 20)/`Flagged`/tag filters, collection + search combined, input never mutated |
| C20 | `library-organization` (4) | [library-organization.test.tsx](../../tests/renderer/views/library-organization.test.tsx) | `LibraryPanel` smart pill row (`All · Recent · Flagged` + tags), Collections list with counts and toggle, row `Collections ▸` checkbox + `New Collection…` modal, `ControlRoot` reloads songs on `library:changed` |
| C21 | `output-root` (2) | [output-root.test.tsx](../../tests/renderer/views/output-root.test.tsx) | `OutputRoot` fetches mirror + subscribes to `output:state` pushes, enforces newest-`rev`-wins against stale mirror replies, hides cursor |
| C22 | `geometry` math (4) | [geometry.test.ts](../../tests/renderer/render/geometry.test.ts) | Normalized stage move clamping, 8-handle resize preserving opposite edges & min dimensions, center/safe-area/sibling snap guides, safe-area alignment, z-order reorder |
| C23 | `autofit` binary search (3) | [autofit.test.ts](../../tests/renderer/render/autofit.test.ts) | Word-boundary wrapping + unbroken long-word handling, binary-search largest fitting font size, clamp to `minFontSizePx` |
| C24 | `templates-edit-mode` (3) | [templates-edit-mode.test.tsx](../../tests/renderer/views/templates-edit-mode.test.tsx) | Bottom Bin `TemplatesTab` cards, apply-to-live, dark `<ContextMenu>` `Set as Default for ▸`, double-click into `EditMode`, 8 resize handles, add layer, Safe Area guide, Save Template pushing live, `Ctrl+Z` / `Ctrl+Shift+Z` & `Edit ▸ Undo` menubar history |
| C25 | `history-store` (2) | [history-store.test.ts](../../tests/renderer/stores/history-store.test.ts) | Bounded Undo/Redo command stack (`DEFAULT_MAX_HISTORY`), redo branch clear on new push, scope clear (`clearScope`), re-entrancy guard (`isApplying`) |
| C26 | `songs-tab` (3) + `library-filters` `formatLastUsed` (1) | [songs-tab.test.tsx](../../tests/renderer/views/songs-tab.test.tsx) · [library-filters.test.ts](../../tests/renderer/lib/library-filters.test.ts) | M9.1 Songs Bottom Bin tab: `COLLECTIONS` sidebar counts, `TITLE · AUTHOR · KEY · TAGS · SLIDES · LAST USED · ACTION` table, `+ Service` adds without selecting, sidebar collection filter; local-day `Today` / `Yesterday` / `N days ago` / short-date labels |
| C27 | `workspace-shell` v2 layout (2) | [workspace-shell.test.tsx](../../tests/renderer/views/workspace-shell.test.tsx) | M9.1 11-panel registry (`songs`, `presentations`, no `library`), Bottom Bin tab order `Songs · Presentations · Media · Bible · Audio · Templates · Timers` with default `Songs`, BottomBin as a workspace child outside the top row, Service Plan alone in the left column (no Library/Service splitter) |
| B1 | `ui/atoms` (18) | [atoms.test.tsx](../../tests/renderer/ui/atoms.test.tsx) | All 12 Atom & Control primitives (`Button`, `IconButton`, `Toggle`, `Checkbox`, `Radio`, `Spinner`, `Divider`, `Badge`, `Chip`, `Card`, `NumberInput`, `Slider`) |
| B2 | `ui/overlays` (11) | [overlays.test.tsx](../../tests/renderer/ui/overlays.test.tsx) | All 10 Overlay, Menu & Input primitives + 7-item dark portaled `<ContextMenu>` on `TextInput` & `Textarea` |
| E1 | `launches_with_presenter_bridge_sandboxed_and_writes_startup_log` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | Control window launches sandboxed (`contextIsolation`), exposes `window.presenter`, writes startup log |
| E2 | `second_instance_exits_quickly_while_first_stays_open` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | `app.requestSingleInstanceLock()` prevents duplicate window |
| E3 | `right_click_suppresses_native_context_menu` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | Native Chromium right-click `contextmenu` is suppressed |
| E4 | `ctrl_r_and_ctrl_shift_r_do_not_reload_window` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | `Ctrl/Cmd+R` and `Ctrl/Cmd+Shift+R` do not reload the renderer |
| E5 | `f5_and_ctrl_f_reach_renderer_without_reloading` | [m0-lockdown.spec.ts](../../tests/e2e/m0-lockdown.spec.ts) | `F5`, `Ctrl/Cmd+F`, and `Ctrl/Cmd+F5` (default countdown key since 2026-12-11) reach renderer shortcut listener without page reload |
| E6 | `opens_ui_gallery_toggles_theme_and_opens_dark_context_menu_on_text_input` | [m02-ui-gallery.spec.ts](../../tests/e2e/m02-ui-gallery.spec.ts) | `#ui` gallery mounts, Dark/Light theme toggles, right-clicking `TextInput` opens dark portaled `ContextMenu` with `Paste as Plain Text` |
| E7 | `renders_workspace_6_menubar_items_and_dark_textinput_context_menu` | [m1-studio-shell.spec.ts](../../tests/e2e/m1-studio-shell.spec.ts) | Control studio mounts all 6 Menubar items and opens 7-item dark `ContextMenu` on Library search `TextInput` |
| E8 | `persists_bottom_bin_tab_collapse_and_theme_across_app_restart` | [m1-studio-shell.spec.ts](../../tests/e2e/m1-studio-shell.spec.ts) | BottomBin active tab, collapsed state, and Dark/Light theme persist across Electron app restart |
| E9 | `help_force_ipc_error_test_shows_alert_toast_and_writes_disk_log` | [m1-studio-shell.spec.ts](../../tests/e2e/m1-studio-shell.spec.ts) | `Help -> Force IPC Error Test` renders non-blocking alert toast and writes entry to disk log |
| E10 | `clamps_preview_splitter_above_transport_and_triggers_F2_F4_Ctrl_J_shortcuts` | [m1-studio-shell.spec.ts](../../tests/e2e/m1-studio-shell.spec.ts) | `F2–F4` toggle Output/Stage/Confidence, `Ctrl+J` toggles Bottom Bin, dynamic right-column shrink locks when `Next Group` meets Preview edge, `Lock` aligns under `Clear All`, auto-hugging Preview keeps zero dead vertical space at narrow/wide widths |
| E11 | `presents_slide_on_click_drives_transport_and_enforces_Output_Lock` | [m2-slides-preview.spec.ts](../../tests/e2e/m2-slides-preview.spec.ts) | Clicking slide presents live with amber `LIVE` badge, `Next`/`Prev`/`Next Group` and `ArrowRight`/`ArrowLeft`/`Space` (incl. after mouse-clicking `Prev`) drive output, `Output Lock` blocks live changes while allowing slide selection |
| E12 | `toggles_Grid_List_recolors_via_Slide_ContextMenu_and_controls_Preview_ContextMenu_and_Layer_Clear` | [m2-slides-preview.spec.ts](../../tests/e2e/m2-slides-preview.spec.ts) | FigCraft grouped `List ⇄ Grid` switch, Slide Card right-click `Section Type` submenu recolors section, `Black`/`Logo` mutual exclusion holding across clicks, independent `Clear` hold holding on single-click and releasing on slide double-click, Preview canvas `<ContextMenu>` & Row 3 `Content` clear |
| E13 | `imports_song_strips_chords_persists_section_type_across_restart_duplicates_and_deletes` | [m3-songs-library.spec.ts](../../tests/e2e/m3-songs-library.spec.ts) | Paste-create via unified `NewSongModal` (`maxLinesPerSlide=2`), default start `Blank` slide + ChordPro stripping on live preview, automatic `[Bait 1]` -> `verse` & `[Reff]` -> `chorus` recognition, manual override (`Bridge`) persisted to `song.json` across Electron restart, Song `<ContextMenu>` `Duplicate` & confirmed `Delete…` |
| E14 | `creates_new_song_edits_properties_keeps_slug_immutable_across_restart_and_deletes` | [m3-1-song-properties.spec.ts](../../tests/e2e/m3-1-song-properties.spec.ts) | Single `+` button in `LibraryPanel` (no separate `Import Song` button), create song with lyrics/maxLinesPerSlide/author/key/ccli/tags in one `NewSongModal` without chaining a second modal, rename title via `Edit Properties…` (`SongPropertiesModal`) while keeping disk folder slug immutable (`songs/<slug>/`), restart Electron & verify metadata in `InspectorPanel`, confirmed `Delete…` cleanup |
| E15 | `provisions_KJV_and_WEB_on_first_run_looks_up_scripture_and_presents_superscripts_live` | [m4-bible-bin.spec.ts](../../tests/e2e/m4-bible-bin.spec.ts) | First-run copy of `kjv.sqlite` + `web.sqlite` into `<library>/bibles/`, `BottomBin` docked inside center column between Left/Right panels, non-squashed (`height >= 22px`) book/chapter/verse rows, typed `John 3:16-18` lookup, quick switch to `WEB`, `Verses / slide = 2` live superscripts + reference label, live `Superscript` toggle, dark verse `<ContextMenu>` |
| E16 | `imports_outside_media_previews_copies_transcodes_mkv_and_persists_mixed_service_playlist_across_relaunch` | [m5-media-playlists.spec.ts](../../tests/e2e/m5-media-playlists.spec.ts) | Outside PNG & synthetic `.mkv` import with `! outside` badges, `media://` HTTP 206 image background rendering (`naturalWidth > 0`), `singlePreviewDoubleShow`, `Copy into Media Folder`, real FFmpeg `Transcode to MP4…`, non-overlapping `PREVIEW · 1×` video scrub bar between timestamps, multi-line `ServicePanel` playlist `<Select>` containment with top-aligned header buttons, `-webkit-user-drag: element` check + HTML5 `dragTo` add & reorder in `ServicePanel`, mixed Service Playlist (`Song` + `Media` + `Bible`), `Edit Note…`, `Move Up`, `End of Deck = Advance to next item`, non-squashed rows (`>= 22px`), and `reopenLastOnStartup` across Electron restart |
| E17 | `toggles_show_states_by_keyboard_records_a_binding_and_persists_keymap_across_restart` | [m6-show-states-shortcuts.spec.ts](../../tests/e2e/m6-show-states-shortcuts.spec.ts) | `Ctrl+B` ignored inside the library search input, `Ctrl+B/L/K` Black/Logo/Clear All on `data-show-state`, `Edit ▸ Keyboard Shortcuts…` records `Ctrl+Shift+X` + `Up / Down` preset into `shortcuts.json`, and both survive an Electron restart (`ArrowDown` next, `ArrowRight` next group) |
| E18 | `filters_by_tag_and_collection_lists_recent_and_reloads_external_lyrics_edits` | [m6-1-library-organization.spec.ts](../../tests/e2e/m6-1-library-organization.spec.ts) | Seeded songs: `Hymn` tag pill and `Youth` collection narrow the list and toggle back, double-click present writes `lastPresentedAt` and lists the song under `Recent`, an external `lyrics.txt` edit reloads the open deck live |
| E19 | `f2_opens_an_output_window_that_mirrors_live_slides_and_closing_it_resets_the_toggle` | [m7-output-window.spec.ts](../../tests/e2e/m7-output-window.spec.ts) | `F2` spawns real Audience Output window (`?window=output`), Control slide present mirrors into Output window one-way, `F2` closes Output and resets toggle, OS close of Output window also resets titlebar toggle |
| E20 | `edits_and_saves_template_syncing_inline_preview_and_audience_output_across_restart` | [m9-templates-edit-mode.spec.ts](../../tests/e2e/m9-templates-edit-mode.spec.ts) | Built-in templates seed into `TemplatesTab`, editing & saving a template in `EditMode` (+ Text layer + 5% Safe Area) updates inline Preview and Audience Output identically and persists across Electron restart |
| E21 | `places_service_plan_top_left_and_bottom_bin_edge_to_edge_at_1440x900_and_1280x720` | [m9-1-workspace-layout-v2.spec.ts](../../tests/e2e/m9-1-workspace-layout-v2.spec.ts) | M9.1 bounding boxes at `1440×900` and `1280×720`: BottomBin spans the window edge to edge and ends at the bottom, Service Plan top-left down to the bin, Slides and Preview to its right, Inspector stays above the bin |
| E22 | `drags_a_song_from_the_songs_tab_into_the_service_plan` | [m9-1-workspace-layout-v2.spec.ts](../../tests/e2e/m9-1-workspace-layout-v2.spec.ts) | Fresh profile opens on the `Songs` tab; real HTML5 drag of a song row into the top-left Service Plan adds it |

---

## 🔲 Manual — Operator Checklist

### M0 — Scaffold & Anti-Website Desktop Lockdown `[manual]`
- [x] **M0-1** `npm run dev` opens the Control window with custom dark window chrome (no white OS browser bar).
- [x] **M0-2** Startup writes a rotating log file under `appData/logs/`.
- [x] **M0-3** Launching a second instance focuses the existing Control window instead of opening a second copy.
- [x] **M0-4** Right-clicking anywhere in the window **never** opens Chromium's native `Back / Reload / Inspect / Copy` popup; pressing `Ctrl/Cmd+R` or `Ctrl/Cmd+Shift+R` does not refresh the window (`F5` reaches the app as Countdown Start/Pause, never a refresh); dragging across UI chrome does not highlight text.

### M0.1 — Present-Loop Primitives & IPC Mirror `[manual]`
- [x] **M0.1-1** Dev harness (`npm run dev`) updates inline `<OutputView />` cleanly with independent background/content fades, `Clear Background`, `Clear Slide`, `backgroundPriority` toggle, and `emptyBackground` (`black` / `logo` / `custom`) fallback cycling.

### M0.2 — FigCraft Tokens, Offline Fonts & UI Primitives `[manual]`
- [x] **M0.2-1** Navigating to `#ui` in `npm run dev` renders all 22 primitives and the 7 bundled offline font specimens cleanly with no missing glyphs.
- [x] **M0.2-2** Toggling Dark / Light mode in `#ui` updates UI surfaces while preserving clear contrast and visible 2px focus rings on keyboard navigation (`Tab`).
- [x] **M0.2-3** Right-clicking `TextInput`, `Textarea`, and the sample Slide `Card` in `#ui` opens dark portaled `<ContextMenu>` overlays with zero native Chromium popup.

### M1 — Studio Shell, Integrated Titlebar/Menubar & Panel Architecture `[manual]`
- [x] **M1-1** Launching `npm run dev` renders the ProPresenter 7 studio layout cleanly (36px integrated dark TitleBar with 6-menu Menubar, Show/Edit/Stage switcher, Output/Stage/Confidence toggles, theme toggle, Left Library/Service column, Center Slides panel, Right Preview + switched `Groups | Metadata | Overlays` Inspector, and Collapsible Bottom Bin).
- [x] **M1-2** Dragging horizontal/vertical workspace splitters smoothly resizes panes without overflowing or trapping focus, and splitter sizes, theme choice, active bottom tab, and bottom-bin collapse state persist across restart.
- [x] **M1-3** Opening menus (`File · Edit · View · Presentation · Window · Help`), pressing `Ctrl/Cmd+J` to collapse/expand the Bottom Bin, pressing `F2`–`F4` to toggle Output/Stage/Confidence, and clicking window controls behave cleanly with dark portaled menus/context menus and no native Chromium chrome.
- [x] **M1-4** Clicking `Help → Force IPC Error Test` displays a non-blocking bottom-right error toast, updates the TitleBar error log badge (`Error Log` modal opens cleanly), and appends the error to `appData/logs/`.

### M2 — Slides Grid, Live Preview, Transport & Context Menus `[manual]`
- [x] **M2-1** Clicking a slide card, pressing `Next ›` / `‹ Prev` / `Next Group »`, or pressing `←` / `→` / `Space` presents live into `PreviewPanel` with the amber `LIVE` ring (with Preview auto-hugging its controls cleanly above Inspector); `Output Lock (M2)` freezes live output while allowing slide browsing/selection until unlocked.
- [x] **M2-2** Right-clicking any slide card opens the dark portaled `<ContextMenu>` with `Present Live`, `Duplicate Slide`, `Section Type ▸` submenu (recolors the thin top group bar live), and `Delete Slide`.
- [x] **M2-3** Right-clicking the `PreviewPanel` stage opens the dark canvas `<ContextMenu>` (`Clear Content`, `Clear Background`, `Clear All`, `Program / Clear / Black / Logo`, `Lock Output`), and the per-layer clear row (`Content`, `Bg`, `Msg`, `Overlay`, `Audio`) clears individual layers cleanly.
- [x] **M2-4** Switching `Grid ⇄ List` toggles card vs list layout cleanly, arrangement jump pills in `SlidesPanel` jump to sections, and switched Inspector tabs (`Groups | Metadata | Overlays`) edit section types, display deck metadata + `End of Deck` policy, and clear active overlays.

### M3 — Songs Library + Lyrics Parser `[manual]`
- [x] **M3-1** Clicking `+` in `Libraries` (or `File ▸ Import Song…`) or dropping an OS `.txt` lyrics file opens `Import Song`, prompts `Max lines per slide`, strips inline `[Chord]` markers from slides/output, and saves `songs/<slug>/lyrics.txt` + `song.json`.
- [x] **M3-2** Clicking a song row loads its slides cleanly into `SlidesPanel` (`Double-click` presents slide 1 live), and changing a section type in `InspectorPanel ▸ Groups` (or slide `Section Type ▸`) persists the section color across app restart.
- [x] **M3-3** Right-clicking a song row opens the dark `<ContextMenu>` (`Present`, `Duplicate`, `Reveal in File Manager`, `Delete…`) with confirmation dialog guard (`confirmOnDelete`), and a corrupt `song.json` is skipped & flagged without blocking startup.

### M3.1 — New Song + Song Properties Modal `[manual]`
- [x] **M3.1-1** Create a new song via `+` (`New Song`), `File ▸ New Song`, or `Ctrl/Cmd+N` (prompting `Max lines per slide`), edit properties/tags and rename title in `SongPropertiesModal` while keeping the disk folder `slug` immutable across restart, and delete with the confirmation modal guard.

### M4 — Bible Bin (Pre-Built SQLite FTS5 Bibles) `[manual]`
- [x] **M4-1** Open the Bottom Bin `Bible` tab in `npm run dev` to confirm `KJV` and `WEB` are ready immediately without a build step, type `John 3:16-18` / `Jude 24` / `Judges 6:12`, switch between `KJV` and `WEB`, and browse Book → Chapter → Verse columns (incl. `Shift+click` range select).
- [x] **M4-2** Present verses via `Present`, double-click, or right-click `<ContextMenu>` (`Present Verse(s)` · `Add to Service` · `Copy Reference & Text` · `Verses per Slide ▸`), and toggle `Verses / slide` and `Superscript` live in `SlidesPanel` and `PreviewPanel`.

### M5 — Media Bin, Bundled FFmpeg Pipeline & Service Playlists `[manual]`
- [x] **M5-1** Drop/import a `.mov`/`.mkv`/HEVC clip and an image/audio file outside the Media Folder into Bottom Bin `Media`: verify `! outside` warning badge, single-click scrubbable `PREVIEW · 1×` strip without pushing live, double-click live background behind lyrics, `Copy into Media Folder`, and `Transcode to MP4…` progress bar producing smooth playback.
- [x] **M5-2** Right-click media cards and service rows to verify dark `<ContextMenu>` actions (`Set as Background` / `Play Audio` / `Add to Service` / `Copy into Media Folder` / `Collections` / `Reveal in File Manager` / `Transcode to MP4…` / `Remove`; and `Present` / `Edit Note…` / `Move Up` / `Move Down` / `Duplicate Item` / `Remove from Service`).
- [x] **M5-3** Build a mixed Service Plan (Song + Bible passage + Media + Operator Note), drag or move items to reorder, set `Inspector ▸ Metadata ▸ End of Deck` = `Advance to next item` and step past the last slide to jump cleanly into the next item, then restart `npm run dev` to confirm `reopenLastOnStartup` restores the service plan and notes.

### M6 — Show States, Per-Layer Fade Transitions & Rebindable Keyboard Shortcuts `[manual]`
- [x] **M6-1** In `npm run dev`, present lyrics over a background, then toggle `Ctrl+B` Black, `Ctrl+L` Logo (after Media `Set as Logo` on an image), `Clear`, and `Ctrl+K` Clear All: each state switches and restores cleanly with fades and no black dip; Preview right-click `Clear Logo Media` falls back to the built-in LOGO badge.
- [x] **M6-2** Step slides and swap backgrounds: the background fades in on top of the old one (old removed only once the new is solid) while lyrics cross-dissolve independently; both look smooth and distinct.
- [x] **M6-3** Open `Edit ▸ Keyboard Shortcuts…`: record a second binding for an action, remove one, switch `Prev / Next arrows` to `Up / Down`, `Reset Defaults`, restart and confirm persistence; confirm shortcuts never fire while typing in search/text fields or while recording.

### M6.1 — Library Organization & Folder Watcher `[manual]`
- [x] **M6.1-1** In `npm run dev`: add tags (Song Properties) and collections (row right-click `Collections ▸`, `New Collection…`), then use the `All · Recent · Flagged · <tag>` pills and the Collections list; present a song and confirm it appears first under `Recent`, also after a restart.
- [x] **M6.1-2** With a song open (and live), edit its `lyrics.txt` in an external text editor and save: the library and the open deck update within about a second, Output keeps the projected slide until you present again, and saving inside the app does not trigger an extra reload.

### M7 — Real Audience Output Window & Monitor Routing `[manual]`
- [x] **M7-1** Press `F2` or click `Output` on a dual-monitor setup to open a frameless fullscreen Audience Output on the secondary display with no titlebar or cursor clutter (on single-monitor setups, confirm it opens as a movable 16:9 window); present slides and confirm live mirroring, then close via `F2` or OS close and confirm the titlebar toggle resets.
- [x] **M7-2** Open `Window ▸ Output Display ▸`, switch between `Automatic` and a connected display, restart to verify persistence, and unplug/disconnect the target display while Output is open to confirm fallback to a movable 16:9 window (and return to fullscreen when reconnected).

### M9 — Template Layout Model & Edit Mode `[manual]`
- [x] **M9-1** Open TopBar `Edit` mode in `npm run dev`: drag and 8-handle resize elements with snapping guides, toggle `Safe Area` and adjust `Safe %`, add/reorder/delete layers, tweak Typography / Auto-Shrink (`Auto-Shrink` shrinks long lyrics cleanly inside a narrow box), click `Save Template`, and verify inline Preview and the Audience Output window match pixel-for-pixel (also after restart).
- [x] **M9-2** Open Bottom Bin `Templates`: verify the 5 seeded templates render 16:9 thumbnails (incl. `Top Half Centered`), click a template card to apply live, double-click to edit, create/duplicate/delete (with `confirmOnDelete` guard), and use right-click `Set as Default for ▸` (`Song`, `Scripture`, `Presentation`, `Media Text`) to confirm Songs and Bible passages pick up their assigned default templates automatically.

### M9.1 — Workspace Layout v2 `[manual]`
- [ ] **M9.1-1** In `npm run dev` at `1440×900`: Service Plan fills the top-left column, Slides sit center, Live Preview + Inspector right, and the Bottom Bin spans the full window width; compare against FigCraft `04 Screens` `#4441` / `#4887` / `#5333`.
- [ ] **M9.1-2** Bottom Bin tabs read `Songs · Presentations · Media · Bible · Audio · Templates · Timers`; the `Songs` tab shows the `COLLECTIONS` sidebar (All Songs, collections, Recent, Flagged), search, tag pills, `+ New Song`, and the song table; `+ Service` and drag of a song row (and a Media card) into the Service Plan both add items; `Presentations` shows the M23.2 empty state.
- [ ] **M9.1-3** At `1280×720`: nothing clips; the Inspector scrolls inside the right column; the Bottom Bin and left/right splitters still resize and persist after restart.

### M33 (Foundation — Pulled Forward) — Undo/Redo Command Stack `[manual]`
- [x] **M33-1** In `EditMode` (`npm run dev`), drag/resize an element, add/delete/reorder a layer, and tweak inspector typography: press `Ctrl/Cmd+Z` to undo step-by-step (one entry per completed drag gesture), press `Ctrl/Cmd+Shift+Z` or `Ctrl+Y` to redo, and verify `Edit ▸ Undo <action>` / `Edit ▸ Redo <action>` in the TitleBar Menubar updates labels/enabled states and executes cleanly (while `Ctrl/Cmd+Z` inside text inputs keeps native text undo).

---

## ⬜ Not Built Yet

- **Phase 1**: none (complete; all automated and manual checks confirmed).
- **Phase 2 (MVP)**: `M8` (Stage window), `M8.1` (Confidence window), `M23` (Rich Slide Editor), `M23.2` (Generic Presentations + Quick Text Slide), `M10` (Stage editor + countdown), `M11` (Quick-edit + arrangements + Settings modal + `library.lock`), `M33` (remaining editor/playlist Undo/Redo wiring + Autosave + Backup/Restore + Crash Recovery).
- **Phase 3 (MVP)**: `M12` (Multi-screen output), `M13` (Countdown overlay), `M14` (Running-message ticker), `M15` (SQLite FTS5 Search), `M18–M19` (LAN Wireless Phone Remote), `M42` (Windows + macOS + Linux packaging & verification).
- **Post-MVP (Phases 4–10)**: `M16–M17.2`, `M20–M22`, `M23.1`, `M24–M32.1`, `M33.1–M41`, `M43–M44` (including `M38.2` OBS/Adobe-style dockable & floating workspace panels).
