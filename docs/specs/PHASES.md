# PHASES.md

Authoritative phase-level contract and **Phase Gate Review** log for `presenting-app` (Phases 0–10).
- Detailed milestone specifications: [PLAN.md](PLAN.md)
- Live milestone progress: [STATUS.md](../tracking/STATUS.md)
- Automated & manual verification tracker: [TEST_CASES.md](../tracking/TEST_CASES.md)

---

## Phase Transition Review Checklist

Before starting Phase 0 or transitioning from Phase *N* to Phase *N+1*, pause before writing any code and complete this review with the user:

0. **Manual Check Gatekeep (hard stop before Phase *N+1* review)**:
   - Inspect [TEST_CASES.md](../tracking/TEST_CASES.md) for any unchecked (`- [ ]`) `[manual]` items from Phase *N*.
   - If any remain unchecked, **stop before reviewing Phase *N+1***: list every unchecked `[manual]` item by ID and prompt the user to test and confirm each one. Mark `- [x]` only after the user explicitly confirms each item (unless the user explicitly waives/defers it).
1. **Review the current phase against what was decided**:
   - Audit completed milestones against [PLAN.md](PLAN.md), [STATUS.md](../tracking/STATUS.md), and this document.
   - Verify `[auto]` and `[auto-e2e]` suites in [TEST_CASES.md](../tracking/TEST_CASES.md) are green (`typecheck`, `lint`, `check:deps`, `test`, `test:e2e`).
   - Account for `[manual]` operator checks and explicitly surface any open items, deviations, or deferred decisions.
2. **Review the next phase**:
   - **Goal**: Confirm what completing the phase unlocks.
   - **What should be done**: Confirm ordered milestones and deliverables.
   - **What needs checking**: Confirm required `[auto]`, `[auto-e2e]`, and `[manual]` verification gates.
   - **Not the main focus**: Confirm explicit boundaries and deferred work that stay out of scope.
3. **Confirm & record**:
   - Log any approved scope/decision updates in the **Phase Review Log** below (and in [PLAN.md](PLAN.md) if milestone specs change) and get user confirmation before coding.

---

## MVP Phases (Phases 0–3)

> **Recommended MVP Build Order:**
> `M0` → `M0.1` → `M0.2` → `M1` → `M2` → `M3` → `M3.1` → `M4` → `M5` → `M6` → `M6.1` → `M7` → `M9` → `M9.1` → `M11` → `M8` → `M8.1` → `M23.2` → `M23` → `M10` → `M33` → `M18` → `M19` → `M15` → `M12` → `M13` → `M14` → `M33.4` → `M42`

### Phase 0 — Foundation, Desktop Hardening & Design System (`M0`, `M0.1`, `M0.2`)

- **Goal:** Establish a locked-down Electron + React + TypeScript foundation, the one-way `OutputState` rendering pipeline (`Preview == Output`), and the complete offline token/font/UI primitive kit so feature work never fights browser quirks or ad-hoc styling.
- **What should be done:**
  - **`M0` — Electron + React + TypeScript Scaffold & Native Desktop Lockdown:** Init `electron-vite` + React 19 + TS + ESLint (`import/no-cycle`, rank rules) + Vitest + Playwright `_electron`; `src/main/infra/` (`error.ts`, `json.ts` atomic IO + `schemaVersion` migrators, two-phase `paths.ts`, `config.ts`, rotating `logging.ts`); single-instance lock (`app.requestSingleInstanceLock()`); anti-website lockdown + security baseline in `infra/windows.ts` (default menu removed, unused browser keys blocked, `F5`/`Ctrl/Cmd+F` reach the app; details in PLAN.md `M0`).
  - **`M0.1` — Present-Loop Primitives & IPC Mirror:** `OutputState` & `SlideContent` in `src/shared/types.ts` + typed `preload` bridge (`window.presenter`); `output-store.ts` → Main `infra/state.ts` mirror & secondary-window fan-out; prop-driven 1920×1080 `<OutputView />` with per-layer CSS fades keyed on `output-diff.ts`.
  - **`M0.2` — FigCraft Design Tokens, Offline Fonts & React/Radix UI Library:** Sync `design/presenting-app.figcraft` semantic tokens to `src/renderer/tokens.css`, bundle offline fonts in `resources/fonts/` (Inter, Noto Sans, Lora, Playfair Display, Montserrat, Bebas Neue, JetBrains Mono), build & TDD-test all 22 `views/ui/` Radix primitives (including dark portaled `ContextMenu` on inputs and `Menubar`), publish `figcraft.connect.json`, and build dev `#ui` gallery.
- **What needs checking:**
  - `[auto]` JSON migrators + two-phase `DataPaths`; `output-diff` per-layer slice comparison + D21/D22/D23 background default/clear/priority/fallback + IPC mirror tests; Vitest + Testing Library suite for all 22 `views/ui/` primitives (states, ARIA roles, keyboard nav, portaled context menu on inputs).
  - `[auto-e2e]` Electron launches cleanly, second instance focuses first, `F5` and right-click never trigger browser reload or native Chromium menu.
  - `[manual]` Custom dark frame + startup log (`M0-1`..`M0-4`); dev harness updates inline `<OutputView />` with independent bg/text fades; `#ui` gallery passes dark/light toggle, focus rings, reduced-motion, and right-click checks.
- **Not the main focus:**
  - Real studio workspace panels, content libraries (songs, Bibles, media, playlists), real secondary display windows, or production library persistence. Keep UI scoped to the dev harness and `#ui` gallery.

---

### Phase 1 — ProPresenter-Style Control Studio (`M1` → `M6.1`)

- **Goal:** Deliver a usable single-window Control studio where an operator can import/manage songs, Bibles, media (including non-Chromium video via bundled FFmpeg), and service playlists, and drive the inline live preview with keyboard shortcuts and dark portaled context menus.
- **What should be done:**
  - **`M1` — Studio Shell, Integrated Titlebar/Menubar & Panel Architecture:** Verify & sync Control Studio frames from the existing `design/presenting-app.figcraft`; build integrated dark `TitleBar.tsx` + `Menubar`, ProPresenter 7 `WorkspaceLayout.tsx` (Left `LibraryPanel` + `ServicePanel`, Center `SlidesGrid`, Right `PreviewPanel` + Inspector, collapsible Bottom Bin) with persisted drag-resizable splitters and `PanelRegistry`, plus `settings-store`, `toasts-store`, and `control-store`.
  - **`M2` — Slides Grid, Live Preview, Transport & Context Menus:** `SlidesGrid.tsx` (16:9 `<OutputView />` thumbnails, slide numbers, group-color headers, `Grid ⇄ List`, full Slide Card `ContextMenu`), `group-colors.ts` + `sectiontypes.json`, `PreviewPanel.tsx` (live canvas context menu, transport `Prev`/`Next`/`Next Group`/`Lock`, per-layer clear, `Clear All`, `Groups` & `Metadata` tabs, `endOfDeckAction`).
  - **`M3` — Songs Library + Lyrics Parser:** `lyrics.ts` structured parser (strip inline `[Chord]` on output), `services/storage.ts` (ASCII slugify with `-2`/`-3` collisions, corrupt-entry skip), `LibraryPanel` Songs view, paste/`.txt` drop import with `maxLinesPerSlide` prompt, Song row `ContextMenu`, per-section type picker.
  - **`M3.1` — New Song + Song Properties Modal:** `New Song` flow + `SongPropertiesModal` (`title / author / ccli / key / tags`), immutable slug on title renames, `confirmOnDelete` guard.
  - **`M4` — Bible Bin (Pre-Built SQLite FTS5 Bibles):** Copy pre-built `kjv.sqlite` + `web.sqlite` (built by `scripts/build-bibles.ts` from public-domain sources) from `resources/bibles/` on first run, `services/bible.ts` (translation-driven book tables, `parseReference`), Bottom Bin `BibleTab.tsx` (translation selector, reference bar, Book → Chapter → Verse columns, `versesPerSlide`, superscript `showVerseNumbers`, verse `ContextMenu`).
  - **`M5` — Media Bin, Bundled FFmpeg Pipeline & Service Playlists:** `services/media.ts` + `infra/ffmpeg.ts` (`ffmpeg-static`/`ffprobe-static` codec probing & background transcode to H.264 MP4/WebM), `MediaTab.tsx` (playlists sidebar, 16:9 thumbnails, scrubbable preview strip, OS drop, `ContextMenu`, `mediaClickBehavior`), `services/playlists.ts` + `ServicePanel.tsx` (mixed items, reorder, notes, `reopenLastOnStartup`).
  - **`M6` — Show States, Per-Layer Fade Transitions & Rebindable Keyboard Shortcuts:** `program / logo / black / clear` states (`settings.logoMedia`), per-layer fade transitions in `<OutputView />` (background fades `0% → 100%` on top of solid `100%` outgoing and removes outgoing only after solid; text/content simultaneously cross-dissolves `0% → 100%` incoming + `100% → 0%` outgoing over the same period; message/overlay & show-state fades), `shortcuts.json` (multiple bindings per action + Prev/Next `Left/Right` vs `Up/Down` arrow quick preset) + Shortcut Recorder UI, automatic suppression inside inputs/editors.
  - **`M6.1` — Library Organization & Folder Watcher:** Tags, collections/folders, smart filters (shipped as `All · Recent · Flagged` + one pill per tag, plus a Collections list; Library panel only — Media keeps its own collections, Bible has nothing to tag), and `infra/watcher.ts` (Node `fs.watch` recursive instead of `chokidar`, debounced `library:changed` reload) — deviations decided 2026-12-11.
- **What needs checking:**
  - `[auto]` Store tests + splitter math; group-color registry + clear/end-of-deck logic; lyrics parser + slugify + song storage round-trips + stable-slug rename; Bible reference parser + SQLite queries + `versesToSlides`; media path/codec detection + FFmpeg command builder + playlist CRUD; keymap parser + input-focus guard + action dispatch + `OutputView` background layer-over (`0→100%` on `100%` outgoing, unmount after solid) and text simultaneous (`0→100%` / `100→0%`) cross-dissolve tests; smart-filter predicates + watcher debounce/dedup.
  - `[manual]` ProPresenter shell, menubar accelerators, collapsible bottom bin, forced IPC error toast; click-to-live + dark context menus across slides/preview/songs/verses/media/playlists; paste & `.txt` song import + section-type recoloring; song create/edit/rename/delete; instant KJV/WEB lookup; `.mov`/HEVC transcode & playback behind lyrics; service playlist build/save/reopen; show states, smooth independent background layer-over & text cross-dissolve fades, & shortcut input-focus guard; live reload on external `lyrics.txt` edits.
- **Not the main focus:**
  - Real Audience/Stage/Confidence monitor windows (Phase 2), visual Template or Rich Slide editors (Phase 2), full-text SQLite library search (`M15`, Phase 3), Bible XML import/FTS search (Phase 4), live output video trim/transport (Phase 7), or dockable/floating panels (`M38.2`, Phase 8).

---

### Phase 2 — Multi-Window Outputs, Layout & Rich Slide Editor (`M7` → `M11`, plus `M23`, `M23.2`, `M33`)

- **Goal:** Upgrade the studio into a multi-window live presentation system with real Audience, Stage, and Confidence displays, visual Template & Rich Slide editing, generic sermon/announcement decks, full Settings, and crash-safe Undo/Redo + Backup reliability.
- **What should be done:**
  - **`M7` — Real Audience Output Window & Monitor Routing:** Spawn/close frameless fullscreen `output-1` on secondary display (or movable 16:9 window on single-monitor setups), `settings.outputMonitor`, `settings.initialOutput` (`black` or `logo`).
  - **`M9` — Template Layout Model & Edit Mode:** TopBar `Edit` mode (`EditMode.tsx`) 16:9 interactive canvas (drag-move, 8-handle resize, snapping guides, `ElementProps.tsx`), text auto-shrink (`autofit.ts` down to `autoShrinkMinPt`), `safeAreaPct`, `TemplatesTab` CRUD + per-content-type defaults (`song`, `scripture`, `presentation`, `mediaText`).
  - **`M9.1` — Workspace Layout v2 *(Complete 2026-12-13 — `13da270`, `[manual]` `M9.1-1`..`M9.1-3` signed off)*:** Move `Service Plan` to full-height Top-Left, span `BottomBin` (`Media` + all tabs) 100% left-to-right across the full window, and split `Songs` and `Presentations` into two separate Bottom Bin tabs (`Songs · Presentations · Media · Bible · Audio · Templates · Timers`) while keeping Right `Preview + Inspector` compact and scrollable (`design/presenting-app.figcraft` `04 Screens` `#4441`, `#4887`, `#5333`).
  - **`M11` — Quick-Edit, Song Arrangements, Settings Modal & Library Lock:** `serializeLyrics` round-trip, `QuickEditModal`, visual Song Arrangement chip editor, `copyright` element, bundled + system Font Picker, tabbed Settings Modal (machine vs portable JSON split), advisory `library.lock` (read-only fallback + stale-lock override), per-slide song backgrounds (`song.json` `slideBackgrounds`, drag a Media card onto a slide; D22 `backgroundPriority` decides slide vs played media when live), Presenter Clicker Rejection tier 1 (`Settings ▸ Presenter Clicker` toggle + Detect keys, ignored everywhere while on, conflict warning, "Clicker ignored" indicator).
  - **`M8` — Stage Display Window:** `StageRoot.tsx` (`current`, `next`, `clock`, `countdown`, `timer`, `message`, `text`), OS-locale 12h/24h clock formatting, `settings.crossItemNext`.
  - **`M8.1` — Confidence Display Window:** `ConfidenceRoot.tsx` musician display (`confidencelayouts/*.json`, large current/next lyrics + section badge).
  - **`M23.2` — Generic Presentations & Quick Text Slide *(Pulled into MVP; scheduled ahead of `M23` on 2026-12-13 so Rich Slide Editor persists to real `presentation.json` decks)*:** `services/presentations.ts` (`presentations/<slug>/presentation.json`), `PresentationsTab` (FigCraft `#5333`), Song `"Convert to Presentation…"`, and `QuickSlideBar.tsx` (instant live slide + optional "Save as Presentation"; `Ctrl/Cmd+Shift+T`).
  - **`M23` — Rich Slide Editor *(Pulled into MVP)*:** `SlideEditor.tsx` per-slide elements (`content | text | shape | image | media | timer | copyright`), z-order layers + right-click layer menu, custom fills/strokes/shadows/radii, per-slide overrides + reset to template, live edits commit on re-select.
  - **`M10` — Stage Layout Editor & Countdown Engine:** TopBar `Stage` mode and the built-in timer rows (anchor-timestamp `OutputState.timers`; details in PLAN.md `M10`).
  - **`M33` — Reliability *(Pulled into MVP)*:** `history-store.ts` bounded Undo/Redo stack *(core store + `EditMode`/`TitleBar`/`ControlRoot` pulled forward with `M9` on 2026-12-12; `SlideEditor` wired in `M23`; full Service Plan mutations — add, remove, reorder, duplicate, note edit, rename — wired here)*, debounced Autosave (`autosaveIntervalMs`), `services/backup.ts` rotating close-backups (text/JSON only, `backupKeepN`) + manual Backup/Restore, and `session.recovery.json` crash recovery.
- **What needs checking:**
  - `[auto]` Locale clock formatter + cross-item `nextPreview` builder; fractional geometry math + auto-shrink binary search + template migration; per-slide override merge + z-order operations; presentation CRUD + slug stability + quick-slide `OutputState` builder; countdown/timer state machine & zero-hold math; `parse → serialize → parse` round-trip + arrangement expansion + lockfile state machine; undo/redo command stack + backup rotation keep-N + crash-recovery detection.
  - `[auto-e2e]` Toggling Output spawns second Electron window receiving `OutputState`.
  - `[manual]` Fullscreen Output/Stage/Confidence on monitors; pixel-identical Template & Rich Slide output; sermon deck + ad-hoc Quick Text Slide mid-service; Stage layout rearrangement + target-time/duration countdowns; quick-edit, arrangement reorder, relocate `libraryFolder`, read-only prompt when locked; 10-step undo/redo, force-kill crash recovery, and backup/restore.
- **Not the main focus:**
  - Multi-screen Audience Outputs with per-screen looks (`M12`, Phase 3), Audience Countdown/Ticker overlays (`M13`–`M14`, Phase 3), Confidence Layout Editor (`M23.1`, Phase 6), speaker notes / auto-advance (`M24`/`M24.1`, Phase 6), chords/transpose (`M25`, Phase 6), or Preview→Take / Freeze modes (`M33.2`–`M33.3`, Phase 7).

---

### Phase 3 — Wireless Remote, Search, Multi-Screen, Overlays, Transfer & Cross-Platform MVP Sign-Off (`M18`–`M19`, `M15`, `M12`–`M14`, `M33.4`, `M42`)

- **Goal:** Complete the remaining MVP features (LAN phone remote first, multi-screen outputs, audience overlays, instant FTS5 search, seamless cross-machine library & service transfer) and verify/package native installers across Windows, macOS, and Linux.
- **What should be done:**
  - **`M18` — Wireless Server & PIN-Gated Remote *(Pulled into MVP; first in Phase 3, 2026-12-14)*:** `src/main/server/` LAN-bound plaintext HTTP + WebSocket server (trust boundary; `settings.remote.port`, default off), 4–8 digit PIN auth + session token + brute-force lockout, LAN URL + QR code modal/popover in Control, `src/remote/` SPA basics (next/prev, show states, layer clears).
  - **`M19` — Remote Library/Playlist Browse, Add & Overlay Control *(Pulled into MVP; second in Phase 3, 2026-12-14)*:** Extend `src/remote/` SPA with tabs `Control | Service | Song | Bible` under the always-visible monitor, transport, and sections: service playlist browse/trigger (tap = go live), add Song / Bible passage after the live item, song + Bible search *(upgrades to FTS5 in `M15`)*, countdown control *(ticker toggle wires in `M14`)*. Presentations dropped and layout follows the implemented M18 remote, not FigCraft *(M19 Gate Check, 2026-12-14)*.
  - **`M15` — Instant Full-Text Search (SQLite FTS5) *(Pulled into MVP; third in Phase 3, 2026-12-16)*:** `services/search.ts` (`library.sqlite` FTS5 index over Songs & Presentations with case/diacritic folding, incremental update, startup check, `Rebuild Search Index`, + Remote FTS5 search upgrade), `/` or `Ctrl/Cmd+F` search focus.
  - **`M12` — Multi-Screen Audience Outputs:** Spawn independent `output-1`, `output-2`, … windows with per-screen Settings overrides (`templateId`, `background`, `enabled`, `safeAreaPct`; `translation` slot ready for `M26`).
  - **`M13` — Global Countdown Overlay:** Top-most countdown overlay across Audience Outputs (`OutputState.timers` entries with `showOnOutput: true`), hold/blink `00:00` + optional `endMessage`.
  - **`M14` — Running-Message Ticker:** `TickerPanel.tsx` + `messages.json` saved presets; 60fps scrolling marquee or static banner (top/bottom, configurable speed/style) + Remote ticker control hook.
  - **`M33.4` — Portable Machine Transfer & Service Bundles *(Added 2026-12-14)*:** Relative library media paths for cross-OS cloud-sync safety, Full Library Transfer `.zip` (auto-bundling referenced media + optional custom Bibles, path/`media://` URL remapping, never touching target `settings.machine.json`, merge/overwrite/replace conflict preview), and Single Service Bundle export/import (laptop prep → sanctuary booth PC).
  - **`M42` — Cross-Platform MVP Pass & Packaging *(Pulled into MVP)*:** `electron-builder` + GitHub Actions CI matrix for Windows (`x64`/`arm64` NSIS), macOS (Universal `.dmg`, inset traffic lights, `Cmd` accelerators, notarization config), and Linux (`AppImage`/`.deb`, Wayland/X11 fullscreen & `ffmpeg-static` permissions).
- **What needs checking:**
  - `[auto]` Per-screen state resolution; overlay transition & hold-at-zero state tests; saved-messages CRUD + ticker diffing; FTS5 diacritic/case folding + ranking + incremental reindex; PIN auth, token expiry, lockout rate-limiter, and subnet binding; remote WS → `control-store` action routing; cross-OS relative path remapping, merge/overwrite/replace transfer logic & single-service dependency closure; platform shortcut/path helpers.
  - `[auto-e2e]` 2 output windows receive synchronized content with distinct templates; Playwright mobile viewport drives Electron Control → Output; export Full Transfer & Single Service Bundle from profile A and import cleanly into profile B with zero `missingOnDisk`.
  - `[manual]` Projector + livestream lower-third simultaneously; countdown overlay synced with Stage; 60fps marquee over live video; sub-50ms search across 1,000+ items; scan QR on phone + enter PIN + run full service over Wi-Fi; transfer a full library and a single service bundle from Computer A to Computer B with zero relinking; install & verify packaged builds on Windows, macOS, and Linux.
- **Not the main focus:**
  - Urgent/nursery alerts or lower-third props (`M28`–`M29`), Bible FTS text search/XML import (`M16`), internet/cloud remote access (remote stays LAN-only), auto-update (`M43`), or post-MVP broadcast/workspace features.

---

## Post-MVP Phases (Phases 4–10)

### Phase 4 — Extended Bible & Theme Ecosystem (`M16`, `M16.1`, `M17.1`, `M17.2`)

- **Goal:** Deepen scripture workflows, reusable global theming, and large-library maintenance.
- **What should be done:** Bible FTS5 text search & Zefania/OSIS/USFX XML import (`M16`); parallel translations, reading plans/verse-of-day, search history, red-letter styling (`M16.1`); global `themes/*.json` cascading inheritance (`M17.1`); duplicate song detection/merge, multi-select bulk tag/edit, usage stats (`M17.2`).
- **What needs checking:** `[auto]` XML parsers, Bible FTS query ranking, theme cascade/inheritance resolution, duplicate detection heuristics; `[manual]` import custom Bible XML, side-by-side translations, update theme token cascading across templates, bulk-tag and merge duplicates.
- **Not the main focus:** Online Bible catalog downloads (Phase 9) or song format imports like OpenLyrics/ProPresenter (Phase 6).

---

### Phase 5 — Live Capture, Full Audio & Shortcut Polish (`M20`, `M21`, `M22`)

- **Goal:** Upgrade live AV production with camera/HDMI feeds, full multi-track audio playback, and pro shortcut management.
- **What should be done:** Webcam/HDMI live video capture backgrounds via `enumerateDevices` + `getUserMedia` (`M20`); full `AudioTab` queue with Web Audio gain-ramp fades/crossfades, loop/shuffle, cue points (`M21`); shortcut conflict detection, categories, import/export keymaps, reset (`M22`).
- **What needs checking:** `[auto]` Audio queue/fade state machine, shortcut conflict detector & keymap serialization; `[manual]` live camera behind lyrics without bogging down Control preview, smooth crossfade audio transitions, resolve/export custom keymaps.
- **Not the main focus:** Desktop/window capture or web URL layers (`M37`), NDI/audio-device `setSinkId` routing (`M34`/`M34.1`), or video trim controls (`M32`).

---

### Phase 6 — Musician & Bilingual Pro Features + Legacy Imports (`M23.1`, `M24`, `M24.1`, `M25`, `M26`, `M27`, `M27.1`)

- **Goal:** Serve worship teams (chords/transpose/confidence layout), speakers (notes/auto-advance), bilingual congregations, and churches migrating from legacy apps.
- **What should be done:** Confidence Layout Editor (`M23.1`); per-slide speaker notes (`M24`); timed/auto-advance `dwellMs` sequences (`M24.1`); ChordPro `[G]` rendering on Stage/Confidence + key/semitone transpose & capo (`M25`); multi-translation lyrics per-screen & stacked bilingual (`M26`); open imports (`M27`: OpenLyrics, OpenSong, OpenLP XML, PPTX text, bulk `.txt`) and best-effort proprietary imports (`M27.1`: ProPresenter `.pro`/`.pro6`, EasyWorship).
- **What needs checking:** `[auto]` Chord parser & transpose math, multi-translation slide builder, dwell timer scheduler, format importer parsers; `[manual]` musician Confidence screen with live-transposed chords (never leaking to Audience), dual-language service across 2 screens, real-world church library import.
- **Not the main focus:** CCLI usage reporting (`M38`) or online SongSelect fetch (`M40`).

---

### Phase 7 — Broadcast Overlays, Geometry, Backgrounds & Show Control Extras (`M28`–`M32.1`, `M33.1`–`M33.3`)

- **Goal:** Add broadcast-grade overlays, projection mapping/warping, live video transport, procedural backgrounds, and advanced operator safety controls.
- **What should be done:** Urgent/Nursery Alerts (`M28`); Lower-Thirds/Props (`M29`); Pre-Service Announcement Loop (`M30`); Output Geometry/spanning/keystone/edge mask/color/rotation (`M31`); live video play/pause/seek & in/out trim (`M32`); solid/gradient/animated motion backgrounds (`M32.1`); playlist section headers & print/PDF export & service templates (`M33.1`); optional Preview → Take mode (`M33.2`); Freeze audience frame (`M33.3`).
- **What needs checking:** `[auto]` Alert auto-dismiss & prop toggle state, geometry transform math, trim-point bounds, Preview→Take bus & Freeze state isolation; `[manual]` nursery alert over ticker, keystone-align projector, scrub/trim live video, freeze audience while prepping next song, print setlist PDF.
- **Not the main focus:** Full non-linear timeline video editing (explicit non-goal), hardware triggers, or NDI streaming (Phase 8).

---

### Phase 8 — Broadcast I/O, Hardware Triggers & Dockable Studio Workspace (`M34`–`M38.2`)

- **Goal:** Integrate with broadcast/FOH ecosystems (NDI, OBS, MIDI, OSC, Stream Deck) and upgrade `WorkspaceLayout` (via `PanelRegistry`) to full Adobe/OBS/VS Code dockable & floating panels. *(First phase allowing optional Rust `napi-rs` native addons in Main.)*
- **What should be done:** NDI output (`M34`); OBS recording workflow & Web Audio `setSinkId` routing (`M34.1`); bi-directional MIDI & OSC triggers (`M35`); local HTTP/WS Presentation API + Stream Deck (`M36`/`M36.1`); `desktopCapturer` & sandboxed web/URL backgrounds (`M37`); Operator Profiles & CCLI reporting (`M38`); dockable split-tree, tab groups, and floating OS panel windows + workspace presets (`M38.2`).
- **What needs checking:** `[auto]` MIDI/OSC mapping dispatch, HTTP/WS API routes, CCLI log aggregation, dock-tree split/merge/serialize/restore state tests; `[manual]` capture Output in OBS via NDI, trigger slides from MIDI/Stream Deck, tear off Media Bin onto second monitor and switch workspace presets.
- **Not the main focus:** DMX lighting control (explicit non-goal) or cloud integrations (Phase 9).

---

### Phase 9 — Optional Online Integrations (`M39`, `M40`, `M41`)

- **Goal:** Provide convenient opt-in cloud imports while guaranteeing the core app remains 100% offline-capable.
- **What should be done:** Planning Center Online service order import (`M39`); SongSelect/CCLI online song import (`M40`); stock media search & download into `mediaFolder` (`M41`).
- **What needs checking:** `[auto]` API response parsers, offline-graceful error handling, local import mapping; `[manual]` import a live Planning Center plan, download SongSelect lyrics & stock video, then disconnect network and run the service offline.
- **Not the main focus:** Mandatory accounts, cloud-hosted libraries, telemetry, or online-only playback.

---

### Phase 10 — Release Engineering, Localization & Accessibility Polish (`M43`, `M44`, `M45`)

- **Goal:** Make public distribution seamless, trusted, accessible, and localized worldwide.
- **What should be done:** Offline-safe opt-in `electron-updater` + code signing/notarization across Windows, macOS, and Linux (`M43`); full UI i18n localization, high-contrast theme, and performance audit (`M44`); extended community Bible importers for Beblia XML (`<bible><testament><book number>` with localized English + Indonesian `Kejadian`–`Wahyu` book tables) and OpenLP `.sqlite` packages converting user-supplied files into `bibles/*.sqlite` (`M45`, Indonesian Bibles strictly user-imported, never bundled).
- **What needs checking:** `[auto]` i18n key completeness & fallback tests, updater offline-safe guard, Beblia XML & OpenLP `.sqlite` importer tests (`M45`); `[manual]` signed installer update flow across Win/Mac/Linux, live UI language switching, high-contrast legibility check, large-library frame-rate/memory audit, import user-supplied Beblia XML & OpenLP `.sqlite` Indonesian Bibles.
- **Not the main focus:** New major presentation features — strictly hardening, distribution, accessibility, and performance.

---

## Explicit Non-Goals Across All Phases

- DMX / stage-lighting console control.
- Full timeline non-linear video editing (only in/out trim + transport in `M32`).
- Independent per-screen slide content (all Audience Outputs share synchronized `SlideContent` via `OutputState`, differing only in template/background/geometry/translation).
- Mandatory cloud accounts or telemetry — every core workflow works 100% offline forever.

---

## Deferred Decisions (Open Questions)

### Presenter Pointer Rejection (Toggleable in Settings)

- **Requested behavior:** When a wireless presenter pointer / clicker is connected, add a toggleable setting in **Settings** so the pointer cannot affect or accidentally advance/control Presenting App.
- **Technical constraints (checked against Electron/Chromium & OS APIs):**
  - Wireless presenter pointers (Logitech, Ugreen, Baseus, generic 2.4 GHz USB/BT clickers) enumerate as standard USB HID Keyboards (`PageUp`/`PageDown`, `ArrowLeft`/`ArrowRight`, `B`/`.`, `F5`/`Esc`, sometimes HID mouse).
  - Pure Electron/Chromium keyboard listeners (`keydown` / `before-input-event`) cannot identify which physical USB/HID device sent a keystroke when clicker and main keyboard share keys (`ArrowLeft`/`ArrowRight`/`Space`).
  - True per-device isolation (registering/blocking a specific pointer VID/PID/device handle while keeping the operator's keyboard working) requires OS Raw Input / HID capture via a native addon (`napi-rs`, aligned with Phase 8): **Windows** `WM_INPUT` (no admin), **macOS** `IOHIDManager` (requires Input Monitoring permission), **Linux** Wayland `evdev`/group access.
- **Resolved 2026-12-11 (operator, Phase 2 Gate Review):** the device is a wireless laser-pointer clicker held by the speaker; the problem is the speaker pressing Next and changing the song, and unplugging the dongle is unreliable (easy to forget it is unplugged).
  1. **Two-tier chosen:** tier 1 in `M11` (pure TS: `Settings ▸ Presenter Clicker` toggle, Detect step that learns the clicker's keys, keys ignored everywhere while enabled, conflict warning against `shortcuts.json`, "Clicker ignored" indicator); tier 2 in Phase 8 `M35.1` (native per-device rejection for clickers that send arrow keys / Space).
  2. **Scope:** always ignore while enabled — no per-content exceptions (the operator turns the toggle off when a speaker should drive their own deck).
  3. **Keymap change:** default countdown keys moved from `F5` / `Shift+F5` to `Ctrl/Cmd+F5` / `Ctrl/Cmd+Shift+F5`, so a clicker's "start slideshow" button can never start or reset the countdown, even with rejection off.
  4. Mouse/touch suppression: not part of the requirement.

### AI Integration Surface: CLI and/or MCP Server *(Open — logged 2026-12-12)*

- **Requested behavior:** Give `presenting-app` a local **CLI** and/or **MCP (Model Context Protocol) server** so external AI tools/assistants (e.g., Claude, Codex, Cursor, local Ollama/LM Studio agents) can connect to the app.
- **Technical constraints & trade-offs (checked against `PLAN.md` architecture):**
  - **Offline-first & model-agnostic invariant:** Core app stays 100% offline with zero bundled LLM SDK, API keys, or cloud dependency. Exposing a local CLI/MCP keeps the app model-agnostic and lets users connect either local or cloud AI clients on their own terms.
  - **Why canonical disk files + `fs.watch` (`M6.1`) are not enough alone:** Direct file edits bypass `schemaVersion` migrators, slug collision rules, `library.lock`, FTS5 index updates (`M15`), Bible SQLite lookups (`M4`), and `history-store` Undo/Redo (`M33`), and cannot read or control live `OutputState`.
  - **Electron single-instance lock (`M0`) & shared core:** `app.requestSingleInstanceLock()` blocks launching a second Electron GUI instance as a CLI. Both CLI and MCP should be thin Node/TS adapters over **one** shared boundary — talking to the running app's loopback-only (`127.0.0.1`) `M36` Local Presentation HTTP/WS API (token-authenticated, routing mutations through `Control`'s one-way store flow) and optionally calling `src/main/services/*` headless when closed (note: `better-sqlite3` is built for Electron's ABI via `postinstall`, so headless Node access either runs through `ELECTRON_RUN_AS_NODE=1` or defers DB-backed commands to the running app).
  - **Live-service safety risk:** Unconstrained AI actions during a live service (advancing slides, Black/Clear, mutating active decks) can disrupt worship projection; permission boundaries are critical.
- **Open questions to resolve before scheduling:**
  1. **Surface:** CLI only (`presenting-cli`), MCP server only (stdio / loopback HTTP), or both from one binary (`presenting-cli` + `presenting-cli mcp`, mirroring `figcraft-cli`)?
  2. **Capability & safety tiers:** Prep-only by default (search/create/format songs, presentations, templates, service playlists, Bible lookups) vs. opt-in live show control (transport, show states, countdowns, tickers)? Should live mutations require an explicit toggle in Settings and honor `Lock Output`?
  3. **Runtime mode:** Running-app bridge only (over `M36` loopback API) vs. also supporting headless offline library operations when the GUI is closed (respecting `library.lock`)?
  4. **Target phase / milestone:** Attach to **Phase 8** right after `M36` (candidate `M36.2`, reusing the local HTTP/WS API) or pull a read/prep-only CLI/MCP earlier post-MVP?
- **Status:** Open (not yet scheduled into a milestone; MVP Phases 0–3 unchanged).

---

## Phase Review Log

| Phase | Status | Decisions / Notes |
|---|---|---|
| Phase 0 (`M0`–`M0.2`) | Complete (2026-12-06) | All automated (`48` renderer + `26` main + `6` E2E) and manual (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) gates verified and signed off. |
| Phase 1 (`M1`–`M6.1`) | Complete (2026-12-11) | Approved 2026-12-06 (scope, `A1`–`A3`, boundaries). Closed at the Phase 2 Gate Review: all `[manual]` items `M1-1`..`M6.1-2` confirmed; final gates `188` renderer + `70` main Vitest + `18` E2E. Recorded deviations: M6.1 watcher uses `fs.watch` (not `chokidar`), smart filters merged with the FigCraft design, Library panel only. Carried gaps: no FigCraft frame for the Shortcut Recorder; F1 / Ctrl+F5 / Ctrl+Shift+F5 / Ctrl+Shift+T are placeholders until `M10`/`M13`/`M23.2`. |
| Phase 2 (`M7`–`M11`, `M23.2`, `M23`, `M33`) | Complete (2026-12-14) | Operator approved scope 2026-12-11 and closed Phase 2 at the Phase 3 Gate Review (2026-12-14). Executed order: `M7` (`e502104`) → `M9` (`cc85ac2`, + `M33` Undo/Redo core) → `M9.1` (`13da270`) → `M11` (`0746240`, incl. per-slide backgrounds & tier-1 Presenter Clicker Rejection) → `M8` (`af0732a`) → `M8.1` (`b559784`) → `M23.2` (`17e7933`) → `M23` (`3a37515`) → `M10` (`b4fe1c2`, + elapsed threshold & 12h/24h clock) → `M33` (`832ec4e`). All 23 `[manual]` checks (`M7-1`..`M33-3`, incl. `M11-3` on `3f37457`) signed off; final gates: `typecheck` (0), `lint` (0), `check:deps` (154 files, 0 cycles), `261` renderer + `102` main Vitest, `30` Electron E2E (`m2-slides-preview` hover flake verified `2/2` on re-run). Caveat: `M10` `clockFormat` stays session-scoped unless persistence requested later. |
| Phase 3 (`M18`–`M19`, `M15`, `M12`–`M14`, `M33.4`, `M42`) | In Progress (2026-12-14) | Operator closed Phase 2 and approved Phase 3 scope, checks, and non-focus boundaries. `M18` and `M19` complete & signed off. On 2026-12-16 operator pulled `M15` ahead of `M12` (`M15 → M12 → M13 → M14 → M33.4 → M42`). Next: `M15` Gate Check. |
| Phase 4 (`M16`–`M17.2`) | Not started | — |
| Phase 5 (`M20`–`M22`) | Not started | — |
| Phase 6 (`M23.1`–`M27.1`) | Not started | — |
| Phase 7 (`M28`–`M33.3`) | Not started | — |
| Phase 8 (`M34`–`M38.2`) | Not started | — |
| Phase 9 (`M39`–`M41`) | Not started | — |
| Phase 10 (`M43`–`M45`) | Not started | — |
