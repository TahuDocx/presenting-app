# Open-Source Church Presentation App (v3) — Full Pro Superset Build Plan

## Context

This plan adapts and evolves the earlier `Presenter-App` v2 specification into **`presenting-app` (v3)** — an **open-source (`GPL-3.0`), 100% offline-first, cross-platform** church presentation studio in the class of **ProPresenter 7, EasyWorship, and FreeShow**.

### Key Architectural Shifts from `Presenter-App` (v2 → v3)

| Area | `Presenter-App` (v2) | `presenting-app` (v3) |
|---|---|---|
| **Bundle philosophy** | Strict ~10 MB lightweight constraint | **No lightweight size constraint** — prioritize studio polish, instant offline readiness, broad codec support, and zero runtime friction |
| **Stack & language** | 2-language polyglot: Tauri 2 (Rust) + Svelte 5 (TS) | **Single-language TypeScript end-to-end**: **Electron + React 19 + TypeScript + Vite** (Zustand stores + Radix UI primitives) |
| **OS target** | Windows-first; macOS/Linux deferred to Phase 10 | **Cross-platform in MVP** (built Windows-first, verified & packaged for **Windows, macOS, and Linux** in MVP) |
| **Desktop UX & menus** | Bare WebView shell; browser quirks in DnD/menus | **VS Code / ProPresenter-grade desktop lockdown**: custom integrated dark titlebar + menubar, **portaled dark FigCraft-token context menus everywhere** (incl. inputs), zero browser `Copy/Paste/Inspect` fallback, zero accidental text selection or `F5` reload |
| **Design source of truth** | Cloud Figma (`Presenter-App`) | **Offline git-tracked FigCraft** (`design/presenting-app.figcraft`) driven via `figcraft` desktop + `figcraft-cli` / `figcraft-cli mcp` + `figcraft.connect.json` |
| **Workspace layout** | FreeShow 3-column + bottom library drawer | **ProPresenter 7 studio layout in MVP** (Left: Libraries + Service Playlists stacked · Center: Slides/Editor · Right: Preview + Transport + Inspector · Toggleable bottom Bible/Media/Audio bin), evolving to **Adobe / OBS / VS Code dockable & floating panels** in **`M38.2`** |
| **Media & FFmpeg** | WebView2 codecs only; FFmpeg deferred to M32.2 | **Bundled `ffmpeg` + `ffprobe` in MVP (`M5`)** — probe & transcode MOV/ProRes/MKV/HEVC/AVI offline out of the box |
| **Fonts & Bibles** | 3 subsetted fonts; runtime JSON→SQLite Bible build | **Full bundled offline presentation font suite** + **pre-built SQLite FTS5 Bibles** (`kjv.sqlite`, `web.sqlite`) ready on first launch |
| **MVP scope additions** | M0–M14 + M15 (Search) + M18–19 (Remote) | **+ `M23` Rich Slide Editor**, **+ `M23.2` Generic Presentations & Quick Text Slide**, **+ `M33` Undo/Redo, Autosave, Backup & Crash Recovery**, **+ `M42` Win/Mac/Linux Cross-Platform Pass** |

---

## Tech Decisions

- **Shell & Runtime**: **Electron** (`electron-vite`) — single bundled Chromium + Skia GPU compositor across Windows, macOS, and Linux (eliminating OS-webview divergence between WebView2, WebKit, and WebKitGTK), native multi-monitor fullscreen windowing, native OS + internal drag-and-drop harmony, built-in `desktopCapturer`, `getUserMedia`, and Web Audio `setSinkId`.
- **Language**: **100% TypeScript** across `src/shared/` (types, IPC contracts, schema migrators), `src/main/` (Node.js backend), `src/preload/` (`contextBridge`), `src/renderer/` (desktop windows), and `src/remote/` (LAN wireless phone SPA). Zero cross-language struct mirroring.
- **Frontend**: **React 19 + TypeScript + Vite**, **Zustand** for deterministic one-way stores, **Radix UI** (`@radix-ui/react-context-menu`, `menubar`, `dialog`, `select`, `tabs`, `tooltip`, `slider`, `switch`, `checkbox`, `radio-group`) for unclipped accessible desktop overlays, and **`@tabler/icons-react`** (2px stroke, 16/20/24px optical grids).
- **Design System**: **FigCraft** (`figcraft-cli` on PATH, or `.tools/figcraft-cli.exe`, gitignored; one-line install note in `README.md`). Authoritative design lives offline in **`design/presenting-app.figcraft`**, inspected and automated via `figcraft-cli` and `figcraft-cli mcp` (`design_context`, `inspect.code` React output, `connect publish` via `figcraft.connect.json`, and Variables `codeSyntax.WEB` synced 1:1 with `src/renderer/tokens.css`).
- **Backend (`src/main/`)**: **Node.js (TypeScript)** — atomic file IO, **`better-sqlite3`** (bundled SQLite + FTS5, `unicode61 remove_diacritics 2` tokenizer; no custom SQLite function), **`ffmpeg-static` + `ffprobe-static`** (media probing & transcoding), **`chokidar`** (library watcher), **HTTP + `ws`** (LAN remote server & Presentation API), and optional Rust (`napi-rs`) native addons for NDI/MIDI/OSC in Phase 8.
- **Rendering**: **HTML/CSS per output window** on a **fixed 1920×1080 design canvas**; layouts use fractional `(0..1)` geometry of a 16:9 stage and scale-to-fit each monitor (letterboxing non-16:9 aspects). Control's inline preview and slide thumbnails render through the exact same prop-driven `<OutputView muteMedia?: boolean (default true) isThumbnail?: boolean />` component (**Preview == Output**; `isThumbnail` renders a static poster frame with no autoplay `<video>`).
- **Fonts**: **Bundle a complete offline presentation font suite** in `resources/fonts/`:
  - **Inter** (Control UI + clean sans body)
  - **Noto Sans** (broad international script fallback)
  - **Lora** & **Playfair Display** (scripture & classic serif display)
  - **Montserrat** & **Bebas Neue** (modern worship titles & condensed headers)
  - **JetBrains Mono** (tabular numerals for Stage/Confidence clocks, countdowns, and chord charts)
  - Installed **system fonts** are also enumerated on Win/Mac/Linux and offered in the font picker. Missing template fonts fall back to **Inter** with a non-blocking toast warning.
- **Search**: **SQLite FTS5** (`better-sqlite3`) over songs, presentations, and Bibles with case- and accent-insensitive folding (`kasih` matches `Kasih`/`kásih`) via `tokenize = 'unicode61 remove_diacritics 2'`, with queries NFC-normalized in JS. Lyrics `.txt` and presentation `.json` remain canonical; `library.sqlite` is a rebuildable index.
- **Storage formats**:
  - **Songs**: `songs/<slug>/lyrics.txt` (section-tagged, optional inline `[Chord]` markers) + `song.json` (metadata). `<slug>` = ASCII-transliterated (fold diacritics), lowercase, `-`-joined, collisions `-2`, `-3`; stays stable when the display title in `song.json` is edited.
  - **Presentations (`M23.2`, MVP)**: `presentations/<slug>/presentation.json` (free rich/text slide decks for sermons, announcements, and liturgy; same slug rules).
  - **Templates & themes**: `templates/*.json`, `themes/*.json`.
  - **Stage & confidence layouts**: `stagelayouts/*.json`, `confidencelayouts/*.json`.
  - **Playlists**: `playlists/*.json`. Settings/profiles/shortcuts/messages/triggers/`sectiontypes`: `*.json`.
  - **Bibles**: pre-built `bibles/kjv.sqlite` + `bibles/web.sqlite` copied from `resources/bibles/` on first run (already indexed with FTS5); user XML-importable (Zefania/OSIS/USFX).
  - **Index & lock**: `library.sqlite` (rebuildable FTS5 index) + advisory `library.lock` while open (shared-library concurrency guard).
  - **Library location**: defaults to OS app-data dir; `settings.libraryFolder` relocates the portable root (USB/Dropbox/NAS).
  - **Schema versioning**: every JSON file carries `schemaVersion`; ordered pure **migrators** (`src/shared/migrate.ts`) upgrade older files on read. Newer/unknown versions open read-only with a toast warning rather than corrupting data.
  - **Settings split (machine vs portable)**:
    - **Machine-specific** (`<appData>/settings.machine.json`): `libraryFolder`, `outputMonitor`, `stageMonitor`, `confidenceMonitor`, `screens`, `remote` (`enabled`, `port`), `pinLength`, `safeAreaPct`, window bounds/workspace state.
    - **Portable** (`<libraryFolder>/settings.library.json`): `theme`, `accent`, `mediaFolder`, `logoMedia`, `defaultTemplates`, `maxLinesPerSlide` (default `2`, configurable in `Settings ▸ General`), `defaultSongEmptySlide` (`'start'` default; `'none' | 'start' | 'end' | 'both'`, inserts a blank slide per song in the deck builder, configurable in `Settings ▸ General` and `Inspector ▸ Metadata`), `endOfDeckAction`, `initialOutput`, `crossItemNext`, `defaultTransition`, `versesPerSlide`, `showVerseNumbers`, `backgroundDefaults`, `autosaveIntervalMs`, `backupKeepN`, `confirmOnDelete`, `reopenLastOnStartup`, `autoShrinkMinPt`, `mediaClickBehavior`, overlay/audio defaults (`backgroundDefaults` are suggestions only, never auto-played — D21), `backgroundPriority` (`'slide'` default | `'media'` — D22), `emptyBackground` (`{ mode: 'black' }` default | `{ mode: 'logo' }` | `{ mode: 'media', media }` — D23).

---

## Native Desktop Experience & Context-Menu Architecture (Anti-Website Rules)

A core requirement of `presenting-app` is that **it must feel like a native broadcast/studio instrument (ProPresenter / OBS / VS Code), never like a wrapped website**:

1. **Integrated Dark Titlebar + Menubar (`M0`/`M1`)**:
   - Frameless / `titleBarStyle: 'hidden'` window chrome on Windows, macOS (inset traffic lights), and Linux with a custom dark titlebar hosting the app icon, **`File · Edit · View · Presentation · Window · Help` Menubar** (Radix `Menubar` with full Alt/Arrow accelerator navigation), `Show | Edit | Stage` mode switcher, live screen toggles, and native-styled window controls.
2. **Hard Browser Lockdown (`M0`)**:
   - `webContents.on('context-menu', e => e.preventDefault())` + global renderer `contextmenu` guard: **Chromium's default `Copy / Paste / Reload / Inspect` menu can never appear anywhere**.
   - Default Electron menu removed: `Menu.setApplicationMenu(null)` on Win/Linux; a minimal macOS menu with no `reload`/`forceReload`/`toggleDevTools`/zoom/find roles.
   - `webContents.on('before-input-event')` blocks only unused browser keys (`Ctrl/Cmd+R`, `Ctrl/Cmd+Shift+R`, `Ctrl/Cmd+P`, zoom `Ctrl/Cmd +/-/0`, pinch-zoom); it never `preventDefault`s `F5` or `Ctrl/Cmd+F`, which reach the renderer's shortcut handler. By default `Ctrl/Cmd+F5` controls the countdown (Start/Pause toggle; `Ctrl/Cmd+Shift+F5` = Reset), moved off bare `F5` on 2026-12-11 because presenter clickers send `F5`/`Shift+F5` from their "start slideshow" button; neither `F5` nor `Ctrl/Cmd+F5` ever reloads the window.
   - **Security baseline**: every `BrowserWindow` sets `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; strict CSP; `will-navigate` blocked and `setWindowOpenHandler` → deny. Local media loads through `protocol.handle('media', …)` with HTTP `206` Range support and allow-listed root paths (library + media folders).
   - Global CSS `user-select: none` and `-webkit-user-drag: none` on all UI chrome; text selection is enabled strictly inside editable inputs and textareas.
3. **Portaled Dark Context Menus Everywhere (`M0.2`/`M1`)**:
   - Built on Radix `ContextMenu` styled with FigCraft semantic dark/amber tokens (`bg/elevated`, `border/default`, `shadow/lg`), supporting icons, shortcut hints, nested submenus (`▸`), check/radio items, danger styling, and automatic viewport collision flipping (never clipped by `overflow: hidden` panes).
   - **Mandatory Surface Matrix**:
     - **Slide Card (Slides Grid)**: `Present Live` · `Quick Edit Lyrics…` · `Open in Slide Editor` · `Section Type ▸` · `Insert Slide Before/After` · `Duplicate Slide` · `Copy / Paste Slide` · `Clear Slide Text` (clears `content`) · `Delete Slide`.
     - **Song / Presentation Row (Library)**: `Present` · `Add to Service` · `Edit Properties…` · `Open in Editor` · `Duplicate` · `Tags ▸` · `Reveal in File Manager` · `Delete…`.
     - **Bible Verse Row**: `Present Verse(s)` · `Add to Service` · `Copy Reference & Text` · `Verses per Slide ▸`.
     - **Media Item (Media Bin)**: `Set as Background` · `Play Audio` · `Add to Service` · `Transcode to MP4…` · `Copy into Media Folder` · `Reveal in File Manager` · `Remove from Library`.
     - **Service / Playlist Item**: `Present` · `Edit Note…` · `Move Up / Move Down` · `Duplicate Item` · `Remove from Service`.
     - **Live Preview / Stage Canvas**: `Show State ▸ (Program / Black / Clear / Logo)` · `Clear Layer ▸ (Background / Slide / Message / Overlays / Audio / All)` (UI "Slide" = code layer `content`) · `Lock Output` · `Choose Monitor ▸`.
     - **All Text Inputs & Textareas**: Custom dark context menu (`Undo · Redo · Cut · Copy · Paste · Paste as Plain Text · Select All`) wired to Electron edit commands/clipboard — **never** a raw OS/browser webpage popup.

---

## Full Pro Feature Catalog

Tags: **[Core / MVP]** (included in the first release cut), **[Deferred]** (post-MVP phases), **[Online/Late]** (Phase 9 optional cloud add-ons — core app stays 100% offline).

### A. Library & Content Management
- **[Core / MVP]** Referenced library of **songs / presentations / Bibles / media / templates / playlists** (no unwanted duplicate copies); items referenced by slug/id/ref.
- **[Core / MVP]** Tags + folders/collections per content type (`collections: string[]` persisted on Song, Presentation, and MediaItem; the `Flagged` filter is runtime-computed from corrupt/missing-file items, not persisted); **smart filters** (by tag, type, recent) in the Left Library sidebar and Bottom Bin.
- **[Core / MVP]** External-folder watcher (`chokidar`): edits on disk → `library:changed` → UI reload.
- **[Core / MVP]** **Resilient load**: a single corrupt `song.json`, `presentation.json`, or template is **skipped with a warning toast + log entry** and flagged in the list, never crashing the library.
- **[Core / MVP]** **Destructive-action guard**: delete prompts a confirm dialog (`settings.confirmOnDelete`, default on), paired with **Undo/Redo (`M33`)**.
- **[Core / MVP]** **Reopen-last-on-startup** (`settings.reopenLastOnStartup`, default on) + **Crash recovery (`M33`)**.
- **[Core / MVP]** **Drag-and-drop + Context Menu parity**: drop OS files (`.txt`, images, videos, audio) onto the window → import; drag library/bin items → service playlist; drag to reorder slides/sections/playlist items. **Every DnD action has a right-click Context Menu and button equivalent.**
- **[Core / MVP]** **Shared-library concurrency**: advisory `library.lock` file (warn + offer **read-only mode** if locked by another machine; stale-lock override prompt) + `app.requestSingleInstanceLock()` per PC.
- **[Deferred — M17.2]** Duplicate-detection / merge on import; bulk tag/edit; library usage statistics.

### B. Songs & Lyrics
- **[Core / MVP]** `lyrics.txt` parser (`src/shared/lyrics.ts`): `Title:`/`Author:`/`Key:` headers, `[Section]` tags, blank-line slide splits, configurable `maxLinesPerSlide` auto-split.
- **[Core / MVP]** **Arrangement**: ordered section labels (repeats allowed) → expands to deck; visual arrangement bar/editor.
- **[Core / MVP]** **Auto-recognized + overridable per-section type**: auto-recognized from common English and Indonesian section labels (`Verse`/`Bait`, `Pre-Chorus`/`Pra-Reff`, `Chorus`/`Reff`/`Korus`, `Bridge`/`Jembatan`, `Intro`, `Outro`/`Ending`, `Tag`), with explicit per-section overrides chosen via picker / right-click submenu persisted in `song.json` (`sectionTypes`) always taking precedence. Editable **type→color registry** (`sectiontypes.json`).
- **[Core / MVP]** Paste-import + `.txt` drop (prompts `maxLinesPerSlide` first). Quick-edit lyrics + relabel section.
- **[Core / MVP]** **New blank song** + **Song Properties modal** (`title / author / ccli / key / tags` + arrangement); slug stays stable on title edits.
- **[Core / MVP]** Per-song `defaultTemplate` restore; `lastBackground` is a suggestion only (one-click `Play last background` chip, never auto-played — D21).
- **[Core / MVP — `M11`, decided 2026-12-11]** **Per-slide song backgrounds**: any slide of a song can carry its own background (image/video), stored in `song.json` `slideBackgrounds` keyed by section label + slide number in that section (`"Chorus#2"`), so it survives adding or reordering other sections and a repeated section shows the same background each time. Applied by dragging a Media Bin card onto a slide card (Grid or List), with Context Menu equivalents (`Set Slide Background` on a selected slide from a Media card, `Clear Slide Background` on the slide card). Presenting the slide promotes it like any slide-owned background (D21, `backgroundSource: 'slide'`); when a Media Bin background is already live, `settings.library.backgroundPriority` (D22, `Settings ▸ Display/Output`) decides what shows: `'slide'` (default) plays the slide's background, `'media'` keeps the played media background.
- **[Deferred — M25]** **ChordPro / inline chords**: parse `[G]`-style chords above lyrics; show/hide on Confidence/Stage only; **key + transpose** (±semitones, capo) persisted in `song.json`.
- **[Deferred — M26]** **Multi-translation lyrics**: parallel language sets per section — (a) **per-output language** across screens, and (b) **stacked** bilingual slides on one screen.
- **[Deferred — M27 / M27.1]** **Open song imports** (`M27`: OpenLyrics, OpenSong, OpenLP, PPTX text, plain-text bulk); **proprietary imports** (`M27.1`, best-effort: ProPresenter `.pro`/`.pro6`, EasyWorship).
- **[Deferred — M38]** CCLI/copyright usage tracking & exportable report.
- **[Online/Late — M40]** SongSelect / CCLI online song fetch.

### C. Bible
- **[Core / MVP]** Typed reference lookup (`John 3:16-18`) + manual pickers (Book → Chapter → Verse) inside the Bottom Bin's Bible tab.
- **[Core / MVP]** **Pre-built public-domain SQLite FTS5 Bibles (`KJV` default + `WEB`)** shipped in `resources/bibles/` and copied ready-to-use on first launch (no runtime JSON generation wait).
- **[Core / MVP]** **Translation-driven book names**: each `.sqlite` carries its own ordered book table so non-English Bibles (e.g., Indonesian TB `Kejadian`) render native book names everywhere.
- **[Core / MVP]** Verse ranges, `settings.versesPerSlide` (default 1), superscript verse numbers (`settings.showVerseNumbers`, overridable per template), scripture default template.
- **[Deferred — M16]** **Bible FTS text search + XML import** (Zefania / OSIS / USFX → `bibles/<name>.sqlite`).
- **[Deferred — M45]** **Extended community Bible importers (user-imported only, never bundled)**: Beblia XML (`<bible><testament><book number>` with built-in localized English + Indonesian `Kejadian`–`Wahyu` book tables) and OpenLP `.sqlite` packages → `bibles/<name>.sqlite`.
- **[Deferred — M16.1]** **Parallel translations** side-by-side; reading plans / verse-of-day; search history; red-letter toggle.
- **[Online/Late]** Online Bible translation catalog download.

### D. Media & Bundled FFmpeg Pipeline
- **[Core / MVP]** Reference original files (`media.json`); **⚠ out-of-folder badge** vs `settings.mediaFolder` + right-click "Copy into Media Folder".
- **[Core / MVP]** **Bundled `ffmpeg` + `ffprobe` (`M5`)**: probe imported media automatically. Chromium-native formats (MP4 H.264/AAC, WebM VP8/VP9, MP3/AAC/OGG/WAV, PNG/JPG/WebP/GIF/SVG) play directly; non-Chromium formats (**MOV, ProRes, MKV, HEVC/H.265, AVI, WMV, FLV**) show a **`Transcode` action + optional auto-transcode-on-import** to H.264 MP4 into `mediaFolder` with progress feedback — zero dead-end unsupported media!
- **[Core / MVP]** Media Bin preview (thumbnails, scrubbable muted `<video>`, audio waveform/icon) before presenting; image/video → background layer; audio → audio layer.
- **[Deferred — M32]** **Video transport on output** (play/pause/seek, **in/out trim points**, loop, speed, scrub strip).
- **[Online/Late — M41]** Online stock media (e.g., Pexels) browse + download.

### E. Slides, Rich Slide Editor & Generic Presentations
- **[Core / MVP]** Slides grid (live scaled `<OutputView />` thumbnails, numbered, group-color header strip), labeled `Grid ⇄ List` segmented toggle, right-click `Quick Edit`.
- **[Core / MVP]** **Text auto-shrink-to-fit** down to `settings.autoShrinkMinPt` floor (default 16pt), paired with `maxLinesPerSlide` auto-split.
- **[Core / MVP — Pulled Forward (`M23`)]** **Rich Slide Editor**: per-slide canvas elements of type `content | text | shape | image | media | timer | copyright`; drag/move/resize handles, snapping guides, z-order reorder, per-element typography/fill/stroke/shadow/opacity styling; per-slide element overrides (Presentations and Templates only; Songs stay template-driven from `lyrics.txt`, with a "Convert to Presentation…" action) layered cleanly over the deck template.
- **[Core / MVP — Pulled Forward (`M23.2`)]** **Generic `Presentation` content type + Quick Text Slide**:
  - Free-form decks (`presentations/<slug>/presentation.json`) for **sermons, announcements, welcome slides, and liturgy** (no music metadata; full section + Rich Slide Editor support).
  - **Quick Text Slide**: instant bar/popover in Control — type text and hit Present to push an ad-hoc slide live immediately without creating a library file first.
- **[Deferred — M24]** Per-slide **speaker notes** (visible on Stage/Confidence only); in Songs stored as inline `@note: <text>` directives in `lyrics.txt`.
- **[Deferred — M24.1]** **Timed / auto-advance** slide dwell sequences; in Songs stored as inline `@dwell: <ms>` directives.

### F. Templates, Themes & Layouts
- **[Core / MVP]** Template = ordered `LayoutElement[]` with `(0..1)` fractional geometry, z-order, `TextStyle` (font, size, weight, color, align, lineHeight, shadow, outline/stroke, uppercase, padding, `autoShrink` + `minSize`), and `transition` (default fade 300ms).
- **[Core / MVP]** Templates manager: duplicate/rename/delete/set-default/tag; **distinct defaults per content type** (`song`, `scripture`, `presentation`, `mediaText`).
- **[Deferred — M17.1]** **Themes** (global reusable color/font token sets) + template inheritance.

### G. Workspace, Output & Multi-Screen
- **[Core / MVP]** **ProPresenter-style Workspace (`M1`)**: Integrated dark titlebar + menubar; Left Library + Service Playlists; Center Slides/Canvas; Right Preview + Transport + Inspector; Collapsible Bottom Bin (Media · Bible · Audio · Templates · Timers); drag-resizable splitters.
- **[Deferred — M38.2]** **Dockable & Floating Workspace Panels**: Adobe / OBS / VS Code-style tear-off floating panels, drag-to-dock split zones, tab-grouped panels, and named workspace presets.
- **[Core / MVP]** App starts **Control-only**; **Output**, **Stage**, and **Confidence** windows toggled from TopBar / `Window` menu / `F2–F4`. Each targets the next free monitor fullscreen, or opens as a movable resizable window on single-monitor rigs.
- **[Core / MVP]** **Multi-screen output (`M12`)**: `output-1`, `output-2`, … with per-screen template/background/`safeAreaPct` overrides via `OutputState.screenOverrides` (same live content, tailored look per screen — e.g., main projector vs livestream lower-third template).
- **[Core / MVP]** **Title-safe / overscan margin** (`settings.safeAreaPct`, default 0).
- **[Deferred — M31]** **Output geometry**: custom aspect/resolution, screen spanning, keystone/corner-pin/edge-mask, color adjustment, rotation.

### H. Stage & Confidence Displays
- **[Core / MVP]** **Stage** (presenter info screen): editable `StageItem[]` (`current`, `next`, `clock`, `countdown`, `timer`, `message`, `text`) with OS-locale 12h/24h clocks and configurable cross-item `next` (`nextItem` or `blank`).
- **[Core / MVP]** **Confidence** (musician lyrics screen): dedicated window/role with big current lyric + next + section badge (`confidencelayouts/*.json`; fixed layout in MVP, full editor in `M23.1`, chords in `M25`).

### I. Backgrounds & Live Sources
- **[Core / MVP]** Image & video backgrounds (`cover` fit, video `muted` + `loop` by default; per-item overrides).
- **[Deferred — M32.1]** **Solid color, linear/radial gradient & animated motion-gradient generator** with saved presets.
- **[Deferred — M20 / M37]** **Live webcam / HDMI capture** (`getUserMedia`, `M20`), **Desktop / window capture** (`desktopCapturer`, `M37`), and **Web / URL** background source (`M37`).

### J. Overlays
- **[Core / MVP]** **Global Countdown** (target clock time *and* duration + elapsed timer; hold/blink `00:00` + optional end message) & **Running-Message Ticker** (`messages.json`, top/bottom, scrolling or static).
- **[Deferred — M28 / M29 / M30]** **Urgent/Nursery Alerts** (`M28`), **Lower-Thirds / Props** (`M29`), **Pre-Service Announcement Loop** (`M30`).

### K. Audio Subsystem
- **[Core / MVP]** Basic audio playback layer owned exclusively by the **Control window's single Web Audio graph** (works with or without an Output window open; independently clearable).
- **[Deferred — M21]** Full Audio Bin queue, auto-advance, Web Audio gain-ramp fades (`fadeMs`), shuffle/loop, cue points.

### L. Playlists / Service Plan
- **[Core / MVP]** Ordered service items (`song | presentation | verse | media | audio | countdown | note`), saved in `playlists/<slug>.json`, reopened on startup (`reopenLastOnStartup`), with full Undo/Redo (`M33` `history-store`) covering add, remove, drag/button reorder, duplicate, note edits, and rename.
- **[Deferred — M33.1]** Section headers in playlists, print/export setlist (PDF/text), duplicate-service templates.
- **[Online/Late — M39]** **Planning Center** service plan import.

### M. Show Control, Transitions & Wireless Remote
- **[Core / MVP]** Show states: `program | logo | black | clear` + per-layer clears (`bg`, `content` = UI "Slide", `message`, `overlay`, `audio`, `all`) + navigation `lock` + configurable `initialOutput` (`black`/`logo`) & `endOfDeckAction` (`clear`/`advance`/`stop`). Direct click-to-live model; live slide edits apply on **re-select**. An empty or cleared background layer (`background === null`) shows blank black by default, or falls back to the configured `emptyBackground` setting (`logo` or a custom media file — D23). Presenting a slide with its own `isBackground` element promotes it onto `OutputState.background` (`backgroundSource: 'slide'`), which persists across subsequent slides that have no background of their own (unless `backgroundPriority === 'media'` and a Media Bin background is active — D22). `Clear Background` clears `background = null`, `backgroundSource = null`, and sets `cleared.bg = true` (keeping foreground lyrics visible), so subsequent slides with no background of their own stay empty (blank black or `emptyBackground`) until a slide or media item supplies a new background (D21 amended, D23).
- **[Core / MVP]** **Per-layer transitions** (default fade `300ms`; each layer diffs its own `OutputState` slice so changing lyrics never re-animates an unchanged background; honors `prefers-reduced-motion`, skipped when `isThumbnail` is true). **Background layer (layer-over, solid-then-remove):** incoming background fades `0% → 100%` opacity on top of the outgoing background while outgoing remains at `100%` opacity underneath (no mid-transition black dip), unmounting outgoing only after incoming reaches `100%` solid (with clean fade-in from empty/black and fade-out when clearing, preserving zero-black-flash decode readiness). **Text / Content, message, overlay & show-state layers (simultaneous cross-dissolve):** incoming fades `0% → 100%` while outgoing fades `100% → 0%` simultaneously over the same duration (`durationMs`).
- **[Core / MVP — Pulled Forward (`M18–M19`)]** **LAN Wireless Phone Remote**: Node HTTP + WebSocket server in `src/main/server/`, **PIN-gated** with rate-limit lockout, LAN-subnet-bound (plaintext HTTP/WS, a documented trust boundary: use a dedicated A/V VLAN), QR code in Control, serving the `src/remote/` React SPA (transport, show-states, playlist/library browse, add song / Bible passage to the service playlist, countdown/ticker control, live current/next view).
- **[Deferred — M33.2 / M33.3]** Optional **Preview → Take** split mode (`M33.2`) and **Freeze (hold)** output frame (`M33.3`).

### N. Triggers, Pro Signal I/O, Search & Reliability
- **[Core / MVP]** Rebindable **Keyboard Shortcuts** (`shortcuts.json`, ignored when typing in inputs).
- **[Core / MVP — Pulled Forward (`M15`)]** **SQLite FTS5 Search**: instant-as-you-type accent/case-insensitive search over song lyrics, titles, authors, tags, and presentations.
- **[Core / MVP — Pulled Forward (`M33`)]** **Reliability**: **Undo/Redo** (`history-store` command stack for slide/template editor + library actions), debounced **Autosave**, automatic **Backup on app close** (text/JSON-only `.zip`, `backupKeepN` rotation) + manual **Backup / Restore**, and **Crash Recovery** (snapshot of `OutputState` + active playlist restored cleanly after an unclean exit).
- **[Core / MVP — Pulled Forward (`M42`)]** **Cross-Platform Parity**: single codebase running natively on **Windows, macOS, and Linux** in MVP.
- **[Deferred — Phase 8]** **NDI Output** (`M34`), **OBS Virtual Cam & Recording workflow + audio `setSinkId` routing** (`M34.1`), **MIDI & OSC** (`M35`), **Presentation HTTP/WS API + Stream Deck** (`M36`/`M36.1`), **Profiles & CCLI log** (`M38`), **Dockable Workspace Panels** (`M38.2`).
- **[Open Decision / Deferred]** **AI Integration Surface (CLI and/or MCP Server)**: expose a local CLI and/or Model Context Protocol server so external AI clients (local or cloud, keeping core app 100% offline & model-agnostic) can query/build library & service content and optionally control live output via a thin adapter over `M36`'s loopback API. Surface choice (CLI vs. MCP vs. both), prep-only vs. live-control safety gating, headless vs. running-app mode, and target phase (candidate Phase 8 `M36.2`) are tracked as an open decision in [PHASES.md](PHASES.md#ai-integration-surface-cli-andor-mcp-server-open--logged-2026-12-12).
- **[Core / MVP `M11` + Phase 8 `M35.1` — decided 2026-12-11]** **Presenter Clicker Rejection** (wireless laser-pointer clickers a speaker holds; goal: the dongle can stay plugged in and the speaker's Next/Prev never changes songs). Two-tier:
  - **MVP (`M11`, pure TS):** `Settings ▸ Presenter Clicker` toggle **Ignore presenter clicker** (portable `settings.library.clickerRejection: { enabled, keys: string[] }`, default keys `PageUp`, `PageDown`, `F5`, `Shift+F5`, `Escape`, `B`, `.`). A **Detect** step records the keys the clicker actually sends (press each button once). When enabled, those keys are ignored **everywhere** (operator decision: no per-content exceptions; turn the toggle off when a speaker should drive). If a detected key is also bound in `shortcuts.json`, Settings warns and offers to rebind that action. Each ignored press flashes a small "Clicker ignored" indicator in the titlebar, so the operator sees the dongle is connected and being rejected.
  - **Phase 8 (`M35.1`, native):** true per-device rejection for clickers that send the same keys as the keyboard (`ArrowLeft`/`ArrowRight`/`Space`), because Electron/Chromium `keydown` cannot tell devices apart: Windows Raw Input `WM_INPUT` (no admin; main process drops matching `before-input-event`s from the rejected device handle), macOS `IOHIDManager` (Input Monitoring permission), Linux `evdev` (input-group access). Settings lists keyboards/HID devices with a "press a button on the clicker to identify it" flow.

---

## Architecture

### Multi-Window Single Source of Truth (Electron `BrowserWindow`s)
- **Control (`?window=control`)** — operator studio UI, owns all Zustand stores (`control-store`, `output-store`, `settings-store`, `toasts-store`, `history-store`) and the single Web Audio playback graph. Starts alone.
- **Output(s) (`?window=output&id=output-1`, …)** — frameless fullscreen audience renderer per assigned monitor; pure render sink.
- **Stage (`?window=stage`)** — presenter info display (`current`, `next`, `clock`, `countdown`, `timer`, `message`).
- **Confidence (`?window=confidence`)** — musician display (large current/next lyrics + section badge, plus chords at `M25`).
- **One-way state sync**:
  `Control output-store` → `window.presenter.broadcastOutput(state)` → `Main state mirror` → `webContents.send('output:state', state)` to all open `output-N` / `stage` / `confidence` windows + WebSocket push to connected remotes.
  Remote commands travel strictly forward: `Phone Remote (WS)` → `Main Server` → `Control ('remote:command')` → `Control Store Action` → `output:state broadcast`. Secondary windows **never** mutate or emit app state back.

### Project Directory Layout
```text
presenting-app/
  docs/                              # specs/, tracking/, history/ markdown documentation
  design/
    presenting-app.figcraft          # Authoritative offline UI & token design (FigCraft)
  figcraft.connect.json              # FigCraft Code Connect component mappings
  resources/
    bibles/                          # Pre-built SQLite FTS5 Bibles: kjv.sqlite, web.sqlite
    fonts/                           # Bundled offline presentation font suite (.woff2 / .ttf)
    icons/                           # Platform app icons
  src/
    shared/                          # Rank 0–1: pure TS types, IPC contracts, schema migrators
      types.ts · ipc.ts · migrate.ts · lyrics.ts  # lyrics.ts added in M3
    main/                            # Electron Main process (Node.js)
      index.ts                       # Entry, single-instance, 2-phase init, IPC wiring
      ipc/                           # Thin ipcMain.handle controllers
      services/                      # Business logic & data access (pure of Electron window state)
        storage.ts presentations.ts bible.ts search.ts media.ts
        templates.ts playlists.ts section-types.ts settings.ts backup.ts
      infra/                         # Plumbing: error, paths, json, db, config, watcher, logging, windows, ffmpeg, state
      server/                        # LAN HTTP + WebSocket remote server + PIN auth
      io/                            # Deferred native bridges: ndi.ts, triggers.ts
    preload/
      index.ts                       # Strict contextBridge API (`window.presenter`)
    renderer/                        # React + TypeScript desktop windows
      main.tsx · index.html · app.css · tokens.css
      model/
        stores/                      # Zustand: control-store, output-store, settings-store, toasts-store, history-store
        data/                        # Parsers & typed IPC callers
      views/
        ui/                          # 22+ shared React + Radix primitives (Rank 1 leaf)
        gallery/                     # Dev `#ui` kitchen-sink route
        control/                     # TitleBar, ServicePanel, SongsTab, PresentationsTab, SlidesGrid, PreviewPanel, BottomBin, EditMode, SlideEditor, StageMode, Modals
        output/ · stage/ · confidence/
      render/                        # Prop-driven <OutputView /> + pure output-diff/geometry/autofit/group-colors/transpose helpers
      lib/                           # Pure helpers: format, dom, resize, drag, platform
    remote/                          # Bundled React SPA for the wireless phone remote (may import only `src/shared/*` and `tokens.css`, never desktop `views/ui/`)
  tests/
    main/ · renderer/ · e2e/
```

---

## Core Data Model (`src/shared/types.ts`)

- **`Song`**: `{ schemaVersion, slug, title, author, ccli?, key?, transpose?, capo?, tags: string[], collections: string[], defaultTemplate?, arrangement?: string[], lastBackground?, lastPresentedAt?: string, slideBackgrounds?: Record<string /* "<section label>#<slide number in section>", e.g. "Chorus#2" */, BackgroundSpec>, maxLinesPerSlide?, sectionTypes?: Record<string, string>, sections: Section[] }`.
- **`Section`**: `{ label, type, slides: Slide[], chords?: ChordLine[][], translations?: Record<string, string[][]> }`.
- **`Slide`** (Song): `{ id, lines: string[], notes?: string, dwellMs?: number }` (Songs stay template-driven from `lyrics.txt`; `notes`/`dwellMs` come from `@note:`/`@dwell:` directives).
- **`Presentation` (`M23.2`)**: `{ schemaVersion, slug, title, tags: string[], collections: string[], defaultTemplate?, sections: PresentationSection[] }` where `PresentationSection = { label, type, slides: Slide[] }` and Presentation slides additionally carry `elements?: LayoutElement[]` (per-slide Rich Slide Editor overrides from `M23`, keyed by stable `Slide.id`).
- **`Verse`**: `{ translation, book, bookName, chapter, verse, text }`.
- **`MediaItem`**: `{ id, path, name, kind: 'image' | 'video' | 'audio', codec?, playable: boolean, transcodedPath?, durationSec?, tags: string[], collections: string[] }`.
- **`Template`**: `{ schemaVersion, id, name, tags?: string[], category?, transition: TransitionSpec, showVerseNumbers?: boolean, elements: LayoutElement[] }`.
- **`LayoutElement`**: `{ id, type: 'content' | 'text' | 'copyright' | 'image' | 'shape' | 'media' | 'timer', x, y, w, h, z, rotation?, opacity?, fill?, stroke?, radius?, src?, isBackground?: boolean /* slide's own background, D22 */, style: TextStyle, text? }`.
- **`Playlist`**: `{ schemaVersion, id, name, notes?, items: PlaylistItem[] }` where `PlaylistItem` covers `song | presentation | verse | media | audio | countdown | note`.
- **`BackgroundSpec`**: `{ kind: 'image' | 'video', src: string, fit?: 'cover' | 'contain', muted?: boolean, loop?: boolean }` (extended in `M20`/`M32.1`/`M37` for capture/gradient/web).
- **`OutputState`**: `{ showState: 'program' | 'logo' | 'black' | 'clear', background: BackgroundSpec | null /* default null = no background (D21) */, backgroundSource: 'slide' | 'media' | null /* origin of active background (D21) */, emptyBackground: BackgroundSpec | null /* resolved from settings.library.emptyBackground + logoMedia (D23) */, backgroundPriority: 'slide' | 'media' /* copied from settings (D22) */, content: SlideContent, audio: AudioState, template: Template, nextPreview?: SlideContent, timers: TimerState[], message?: TickerState, alert?: AlertState, props?: PropItem[], freeze?: boolean, screenOverrides?: Record<string /* screen id */, { template?: Template; background?: BackgroundSpec | null /* undefined = inherit, null = suppress on this screen */; safeAreaPct?: number }>, cleared: LayerClearedFlags /* { bg, content, message, overlay, audio } — bg suppresses slide-owned isBackground elements on Clear Background until next presentSlide */, rev: number }`.
- **`TimerState`**: `{ id, kind: 'countdown' | 'countdownTo' | 'elapsed' | 'clock', status: 'idle' | 'running' | 'paused' | 'done', startedAtEpochMs?, targetEpochMs?, durationMs?, pausedRemainingMs?, showOnOutput: boolean, showOnStage: boolean, endMessage? }` — every window/remote computes the display time locally from these anchors (no per-second tick IPC/WS); `screenOverrides` is resolved by Control and each `output-N` window merges its own slice before rendering `<OutputView />`.
- **`AppError.code`** (`src/main/infra/error.ts`) also includes `UNAUTHORIZED | RATE_LIMITED | PORT_IN_USE`.

---

## Milestones

> **MVP Cut = Phases 0–3 (`M0` → `M14`) PLUS pulled-forward milestones:**
> - **`M5` includes bundled FFmpeg/FFprobe media probing & transcoding** (absorbs old `M32.2`)
> - **`M15`** — Song & Presentation FTS5 Search
> - **`M18` + `M19`** — LAN Wireless Phone Remote
> - **`M23`** — Rich Slide Editor
> - **`M23.2`** — Generic Presentations & Quick Text Slide
> - **`M33`** — Undo/Redo, Autosave, Backup/Restore & Crash Recovery
> - **`M42`** — Cross-Platform Verification & Packaging (Windows + macOS + Linux)
>
> **Recommended MVP Build Order:**
> `M0` → `M0.1` → `M0.2` → `M1` → `M2` → `M3` → `M3.1` → `M4` → `M5` → `M6` → `M6.1` → `M7` → `M9` → `M9.1` → `M11` → `M8` → `M8.1` → `M23.2` → `M23` → `M10` → `M33` → `M18` → `M19` → `M15` → `M12` → `M13` → `M14` → `M33.4` → `M42`.

### Testing Strategy
- **TDD, test-first, for all pure logic (`[auto]`)** via **Vitest** (`tests/main/` in Node + `tests/renderer/` in jsdom + `@testing-library/react`).
- **Multi-window Electron E2E (`[auto-e2e]`)** via **Playwright (`_electron`)**: verifies window creation, `OutputState` IPC broadcast, integrated titlebar/menubar, context-menu portal opening (and absence of native browser menu), present loop, and remote WebSocket sync.
- **Operator checks (`[manual]`)**: verified by a human across Windows (primary dev rig) + macOS/Linux (`M42`).

---

### Phase 0 — Foundation, Desktop Hardening & Design System

- **M0 — Electron + React + TypeScript Scaffold & Native Desktop Lockdown**
  - Init `electron-vite` + React 19 + TypeScript; configure ESLint (`import/no-cycle`, layer rank rules), Prettier, Vitest, Playwright `_electron`; define the `@/` → `src/renderer/` alias in Vite + `tsconfig`.
  - Native modules: `postinstall` runs `electron-builder install-app-deps` (one Electron-ABI `better-sqlite3`). `tests/main/` runs through `scripts/test-main.mjs`, which spawns Electron with `ELECTRON_RUN_AS_NODE=1` and Vitest project `main` (`environment: 'node'`, `pool: 'forks'`; fallback `singleFork: true`); renderer tests stay on plain Node (jsdom). Packaging: `asarUnpack` for `ffmpeg-static`/`ffprobe-static`. An M0 smoke test proves this on Windows; if it fails, fall back to `@electron/rebuild` + a Node rebuild for `test:main`.
  - Verify & sync `design/presenting-app.figcraft` from the existing file (`figcraft-cli`; variable collections `Primitives`, `Scale`, `Theme` Dark/Light, `Typography`).
  - `src/main/infra/`: `error.ts` (`AppError`), `json.ts` (atomic write + `schemaVersion` migrator hook), `paths.ts` (two-phase `appData` → `settings.machine.json` → `DataPaths` → `settings.library.json`), `config.ts`, `logging.ts` (rotating file logs).
  - Single-instance lock (`app.requestSingleInstanceLock()` focuses existing Control window).
  - **Anti-website lockdown** in `infra/windows.ts`: frameless/hidden-titlebar Control window, block Chromium default `context-menu`, remove the default Electron menu (`Menu.setApplicationMenu(null)` on Win/Linux; minimal macOS menu without `reload`/`forceReload`/`toggleDevTools`/zoom/find roles), block only `Ctrl/Cmd+R`/`Ctrl/Cmd+Shift+R`/`Ctrl/Cmd+P`/zoom `Ctrl/Cmd +/-/0` in `before-input-event` (never `F5` or `Ctrl/Cmd+F`), global `user-select: none` on UI chrome.
  - **Security baseline** in `infra/windows.ts`: every `BrowserWindow` uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; strict CSP; `will-navigate` blocked and `setWindowOpenHandler` → deny; local media served via `protocol.handle('media', …)` with HTTP `206` Range support and allow-listed roots (library + media folders).
  - Verify: **[auto]** `json` migrators + two-phase `DataPaths` unit-tested; **[auto-e2e]** Electron launches, second instance focuses first, `F5`/right-click never trigger browser reload or native Chromium menu (and `F5`/`Ctrl/Cmd+F` still reach the renderer shortcut handler); **[manual]** opens cleanly with custom dark frame and writes startup log.

- **M0.1 — Present-Loop Primitives & IPC Mirror**
  - `OutputState` & `SlideContent` in `src/shared/types.ts` + typed `preload` bridge (`window.presenter`).
  - `output-store.ts` (`setOutput` → IPC `output:broadcast`) → `src/main/infra/state.ts` holds mirror & fans out `output:state` to secondary windows.
  - `<OutputView />` (`src/renderer/render/OutputView.tsx`) renders 1920×1080 fractional stage (background + content layers, per-layer CSS fade keyed on `output-diff.ts`); props `<OutputView muteMedia?: boolean (default true) isThumbnail?: boolean />`, where `isThumbnail` renders a static poster frame (no autoplay `<video>`) and live media audio plays only through Control's single Web Audio host.
  - Verify: **[auto]** `output-diff` per-layer slice comparison + IPC mirror tests; **[auto]** D21: initial `background` is `null`; presenting a slide with `isBackground` promotes it (`backgroundSource: 'slide'`), advancing to a slide without its own background keeps it, and `Clear Background` (`background = null`, `cleared.bg = true`) keeps subsequent text-only slides empty while leaving foreground lyrics visible; two slides with the same background `src` yield no background-element diff; D22: with `backgroundPriority: 'media'` and an active Media Bin `background` (`backgroundSource: 'media'`), presenting a slide with `isBackground` keeps the Media Bin background, and with `background` `null` (and `cleared.bg: false`) slide `isBackground` elements render; D23: when `background` is `null` (initial or cleared), `OutputView` renders blank black by default or `emptyBackground` (`logo` / custom file) when configured, without suppressing slide `isBackground` elements; **[manual]** dev harness updates inline `<OutputView />` with independent bg/text fades.

- **M0.2 — FigCraft Design Tokens, Offline Fonts & React/Radix UI Library**
  - Verify & sync all semantic tokens & 22 primitive component sets from the existing `design/presenting-app.figcraft` (single source: 4,309 nodes, 152 variables, 22 component sets); sync `src/renderer/tokens.css` + bundle full offline fonts in `resources/fonts/` (Inter, Noto Sans, Lora, Playfair Display, Montserrat, Bebas Neue, JetBrains Mono).
  - Build & TDD-test **22 `views/ui/` primitives** (Rank 1 leaf, Radix-backed where applicable): `Button`, `IconButton`, `Toggle`, `Checkbox`, `Radio` (`RadioGroup`), `Badge`, `Chip`, `Select`, `Tabs`, `Modal`, `ToastHost`, `Tooltip`, `Slider`, `NumberInput`, `TextInput` *(with built-in dark Undo · Redo · Cut · Copy · Paste · Paste as Plain Text · Select All context menu)*, `Textarea` *(same)*, `ContextMenu` *(with submenus, shortcuts, icons)*, `Menubar`, `Card`, `Spinner`, `Divider`, `EmptyState`.
  - Publish mappings to `figcraft.connect.json` (`<Tabs variant={style} />`: Figma property `Style` → React prop `variant`, since React reserves `style`; `state={state}` stays); build dev `#ui` kitchen-sink gallery.
  - Verify: **[auto]** Vitest + Testing Library suite for all 22 primitives (states, ARIA roles, keyboard nav, portaled context menu on inputs); **[manual]** `#ui` gallery passes dark/light toggle, focus rings, reduced-motion, and right-click checks.

---

### Phase 1 — ProPresenter-Style Control Studio

- **M1 — Studio Shell, Integrated Titlebar/Menubar & Panel Architecture**
  - Verify & sync Control Studio frames from the existing `design/presenting-app.figcraft` before coding.
  - **Integrated Dark Titlebar (`TitleBar.tsx`)**: App icon, **`File · Edit · View · Presentation · Window · Help` Menubar**, `Show | Edit | Stage` mode switcher, Output/Stage/Confidence toggles, theme toggle, native-feel window controls (Win/Linux buttons; macOS traffic-light inset).
  - **ProPresenter 7 Layout (`WorkspaceLayout.tsx`)**: Left column (`LibraryPanel` top + `ServicePanel` bottom) · Center (`SlidesGrid`) · Right (`PreviewPanel` + Inspector tabs) · Collapsible Bottom Bin (`BottomBin` composing `Media · Bible · Audio · Templates · Timers` as tabs), separated by persisted drag-resizable splitters (`lib/resize.ts`). Register every leaf panel (`Library`, `Service`, `Slides`, `Preview`, `Inspector`, `Bible`, `Media`, `Audio`, `Timers`, `Templates`) through a clean `PanelRegistry` contract so `M38.2` dockable panels can host them later without refactoring.
  - Wire `settings-store`, `toasts-store` (`ToastHost` + error log), and `control-store`.
  - Verify: **[auto]** store unit tests + splitter math; **[manual]** ProPresenter-style shell renders cleanly, menubar & keyboard accelerators work, bottom bin collapses/expands smoothly, forced IPC error shows toast + logs without blocking.

- **M2 — Slides Grid, Live Preview, Transport & Context Menus**
  - `SlidesGrid.tsx`: virtualized/lazy 16:9 live `<OutputView isThumbnail />` thumbnails, slide numbers, group-color header bars, `Grid ⇄ List` segmented switch, **full Slide Card right-click `ContextMenu`**.
  - `group-colors.ts` + `sectiontypes.json` IPC persistence.
  - `PreviewPanel.tsx`: live 16:9 `<OutputView />` + right-click canvas menu + transport (`‹ Prev` · `Next ›` · `Next Group »` · `Lock`) + per-layer clear row + `Clear All` + `Groups` & `Metadata` inspector tabs + `endOfDeckAction`.
  - Verify: **[auto]** group-color registry + clear/end-of-deck logic; **[manual]** clicking presents live, right-clicking slides/preview opens dark context menus with submenus, Grid/List toggles.

- **M3 — Songs Library + Lyrics Parser**
  - `lyrics.ts` structured parser (`Title/Author/Key`, `[Section]`, blank-line split, `maxLinesPerSlide` auto-split, strip inline `[Chord]` on audience output).
  - `services/storage.ts`: ASCII slugify (`-2`/`-3` collisions), `list/read/save/import/delete`, corrupt-entry skip.
  - `LibraryPanel` Songs view + paste-import + OS `.txt` drag-and-drop + right-click Song row `ContextMenu` + `maxLinesPerSlide` import prompt + per-section type picker.
  - Verify: **[auto]** parser + slugify + song storage round-trips; **[manual]** paste & `.txt` drop prompt line count, build deck, section-type picker recolors slides, right-click song actions work.

- **M3.1 — New Song + Song Properties Modal**
  - `New Song` action (`File ▸ New Song` / `+` button) → prompts max-lines → creates song & opens `SongPropertiesModal` (`title / author / ccli / key / tags`). Slug stays immutable across title renames; `confirmOnDelete` guard.
  - Verify: **[auto]** stable-slug rename + metadata persistence; **[manual]** create, edit properties, rename, delete with confirmation.

- **M4 — Bible Bin (Pre-Built SQLite FTS5 Bibles)**
  - `scripts/build-bibles.ts` builds `resources/bibles/kjv.sqlite` + `web.sqlite` from documented public-domain sources (script, source list, and schema committed; M4 and M16 share that schema). Bundle both in `resources/bibles/`; copy to `<library>/bibles/` on first run (instant startup, zero build step).
  - `services/bible.ts`: translation-driven book tables, accent/case-insensitive `parseReference` (`Judges` ≠ `Jude`, `1 John 3:16-18`, whole chapters).
  - Bottom Bin `BibleTab.tsx`: translation selector, typed reference bar, Book → Chapter → Verse columns, `versesPerSlide` + superscript `showVerseNumbers`, right-click verse `ContextMenu`.
  - Verify: **[auto]** reference parser + SQLite queries + `versesToSlides` splitting; **[manual]** instant KJV/WEB lookup, native book names, range splitting, present & add-to-service via click or right-click.

- **M5 — Media Bin, Bundled FFmpeg Pipeline & Service Playlists** *(absorbs old `M32.2`)*
  - `services/media.ts` + `infra/ffmpeg.ts` (`ffmpeg-static` / `ffprobe-static`; packaged with `asarUnpack`, and `infra/ffmpeg.ts` rewrites `app.asar` → `app.asar.unpacked` in the binary path): referenced `media.json` (items carry `collections: string[]`), out-of-folder `⚠` check, **`ffprobe` codec inspection**, and **background `ffmpeg` transcode → H.264 MP4 / WebM** (auto-prompt or right-click `Transcode to MP4…` with progress bar & keep-original option).
  - Bottom Bin `MediaTab.tsx`: ProPresenter-style Media Playlists sidebar + edge-to-edge 16:9 thumbnail grid (`LIVE` / `PREVIEW` / transcode indicators) + dismissible scrubbable video/image/audio preview strip + OS file drop + full Media `ContextMenu` (`Set as Background`, `Copy into Media Folder`, `Reveal in File Manager`, `Transcode`, `Remove`). Default click behavior is **single-click preview, double-click show**, configurable via `settings.mediaClickBehavior` (`'singlePreviewDoubleShow' | 'singleClickShow'`) in `Settings ▸ Media`.
  - `services/playlists.ts` + Left Sidebar `ServicePanel.tsx`: ordered mixed items (`song | presentation | verse | media | audio | countdown | note`), pointer/drag add & reorder + right-click `ContextMenu`, per-item notes, `reopenLastOnStartup`.
  - Verify: **[auto]** path/codec detection + FFmpeg command builder + playlist CRUD; **[manual]** import `.mov`/HEVC → transcodes & plays smoothly behind lyrics; build/save/reopen service playlist; right-click menus work on media & playlist rows.

- **M6 — Show States, Per-Layer Fade Transitions & Rebindable Keyboard Shortcuts**
  - Instant `program / logo / black / clear` states (`settings.logoMedia`; `Clear` hides only the slide text / content layer, while background, message, and overlays stay on screen — decided 2026-12-11), `shortcuts.json` + Shortcut Recorder UI supporting **multiple shortcuts per action** (`Record<ActionId, string[]>`, e.g., `nextSlide: ['Space', 'ArrowRight']`) plus a **quick Prev/Next arrow-direction preset** (`Left / Right (← / →)` vs `Up / Down (↑ / ↓)`), with automatic suppression when focus is inside inputs/editors or arrow-navigable widgets (tabs, menus, splitters, sliders). Default keymap (`Space`/`→`, `←`, `↓`/`↑` configurable via quick preset, `Ctrl/Cmd+B` Black, `Ctrl/Cmd+L` Logo, `Ctrl/Cmd+K` Clear All, `Ctrl/Cmd+J` Bottom Bin, `1–9` sections, `F1` Countdown overlay, `F2–F4` Output/Stage/Confidence, `Ctrl/Cmd+F5` Countdown Start/Pause toggle, `Ctrl/Cmd+Shift+F5` Countdown Reset (moved off bare `F5`/`Shift+F5` on 2026-12-11 — clicker collision), Quick Text Slide `Ctrl/Cmd+Shift+T`).
  - Per-layer fade transitions in `<OutputView />` (`src/renderer/render/OutputView.tsx`, default `300ms`, honors `prefers-reduced-motion`, bypassed when `isThumbnail` is true): **Background layer (layer-over, solid-then-remove)** — incoming fades `0% → 100%` on top of `100%` outgoing and unmounts outgoing only after incoming is fully solid (plus fade-in from empty/black and fade-out on clear, preserving zero-black-flash decode wait); **Text / Content layer (simultaneous cross-dissolve)** — incoming fades `0% → 100%` while outgoing fades `100% → 0%` over the same duration independently of unchanged backgrounds; plus **Message / Overlay** and **Show-State (`program / black / logo / clear`)** fade transitions.
  - Verify: **[auto]** keymap parser + input-focus guard + action dispatch + `OutputView` layer transition timing/curve tests (background layer-over solid-then-remove vs. text/content simultaneous `0%→100%` / `100%→0%` cross-dissolve & show-state fades); **[manual]** show states switch & restore cleanly, background & lyric fades look smooth and distinct with no black dip, and shortcuts never hijack typing in text fields.

- **M6.1 — Library Organization & Folder Watcher**
  - Tags, collections/folders, and smart filters (`All · Recent · By Tag · Flagged`; `Flagged` = runtime-computed corrupt/missing-file items, not persisted) in `LibraryPanel` and Bottom Bin tabs.
  - `infra/watcher.ts` (`chokidar` debounced watcher, ignores `*.tmp`; `infra/json.ts` registers each path it writes in a self-write map, path → expiry ~2 s TTL, which the watcher checks before emitting) → emits `library:changed` → live reload of modified songs/presentations/templates.
  - Verify: **[auto]** smart-filter predicates + watcher debounce/dedup; **[manual]** external edit to `lyrics.txt` updates library & deck live.
  - Decisions (2026-12-11, see `PLAN-M6.1.md`): filter UI merges the FigCraft design and this spec (pill row `All · Recent · Flagged` + one pill per tag, plus a `Collections` list with counts; songs get a `Collections ▸` right-click submenu); `Recent` = recently presented (`song.json` `lastPresentedAt`, newest first, max 20); the watcher uses Node's built-in `fs.watch({ recursive: true })` instead of `chokidar`.

---

### Phase 2 — Multi-Window Outputs, Layout & Rich Slide Editor

- **M7 — Real Audience Output Window & Monitor Routing**
  - `infra/windows.ts`: spawn/close frameless fullscreen `output-1` on secondary display (or movable 16:9 window on single-monitor setups); `settings.outputMonitor` override; shows `settings.initialOutput` (`black` or `logo`) until content is presented.
  - Verify: **[auto-e2e]** toggling Output spawns second Electron window receiving `OutputState`; **[manual]** fullscreen on secondary display, zero titlebar/cursor clutter.

- **M9 — Template Layout Model & Edit Mode**
  - TopBar `Edit` mode: 16:9 interactive template canvas (`EditMode.tsx`) with drag-move, 8-handle resize, snapping guides, element inspector (`ElementProps.tsx`), **text auto-shrink-to-fit** (`autofit.ts` down to `autoShrinkMinPt`), title-safe inset (`safeAreaPct`), and `TemplatesTab` CRUD + per-content-type defaults (`song`, `scripture`, `presentation`, `mediaText`).
  - Verify: **[auto]** fractional geometry math + auto-shrink binary-search fit + template schema migration; **[manual]** edit & save template → inline preview and Audience Output match pixel-for-pixel.

- **M9.1 — Workspace Layout v2 (Top-Left Service Plan & Full-Width Bottom Bin)** *(Complete 2026-12-13 — `13da270`, `[manual]` `M9.1-1`..`M9.1-3` signed off)*
  - **Top workspace row (3 columns above Bottom Bin):** Left = full-height **`ServicePanel`** (`Service Plan` moved to top-left, no left vertical split); Center = **`SlidesPanel`**; Right = **`PreviewPanel`** + compact scrollable **`InspectorPanel`** (handle `1280×720` vertical height cleanly without clipping `Inspector`).
  - **Full-width edge-to-edge `BottomBin` (`100%` window width, left edge to right edge):** Tabs **`Songs · Presentations · Media · Bible · Audio · Templates · Timers`** — splitting **`Songs`** (collections sidebar + wide multi-column song table, search, tags, `+ New Song`) and **`Presentations`** (collections sidebar + 16:9 deck grid, `+ Quick Slide`, `+ New Presentation`; `M23.2` backs presentation storage) into two separate tabs, while giving **`Media`** (`PLAYLISTS` | 5-column 16:9 thumbnail grid | `PREVIEW · 1×`) and all sibling tabs full horizontal width. Preserves `PanelRegistry` leaf modularity for `M38.2`.
  - **FigCraft frames (`04 Screens`):** `Control — Show Mode v2 (Media Full-Width)` (`#4441`), `Control — Show Mode v2 (Songs Tab)` (`#4887`), `Control — Show Mode v2 (Presentations Tab)` (`#5333`).
  - Verify: **[auto]** `WorkspaceLayout` full-width `BottomBin` + Top-Left `ServicePanel` resize/persistence tests, separate `Songs` & `Presentations` tabs + drag-to-service; **[auto-e2e]** bounding-box checks verifying full-width `BottomBin` spans edge-to-edge and `ServicePanel` sits at top-left; **[manual]** visual/ergonomic check at `1440×900` and `1280×720` (incl. Right `Inspector` scroll & drag from `Songs`/`Media` into `Service Plan`).

- **M11 — Quick-Edit, Song Arrangements, Settings Modal & Library Lock**
  - `serializeLyrics` round-trip; right-click `QuickEditModal`; visual Song Arrangement chip editor; `copyright` layout element; full offline + system **Font Picker**; tabbed **Settings Modal** (`General · Display/Output · Bible · Media · Audio · Remote · Reliability · Shortcuts`; `Display/Output` holds `backgroundPriority` and `emptyBackground`, `Media` holds `mediaClickBehavior`, `General` holds `maxLinesPerSlide` default `2`, `defaultSongEmptySlide` default `'start'`, and `autoShrinkMinPt`, `Shortcuts` exposes the Prev/Next `Left/Right` vs `Up/Down` arrow quick setting and multi-binding shortcut recorder) writing machine vs portable JSON; advisory `library.lock` (read-only fallback + stale-lock override).
  - **Presenter Clicker Rejection — tier 1** (added 2026-12-11; see Core / MVP feature list): `Settings ▸ Presenter Clicker` toggle + Detect step learning the clicker's keys (`settings.library.clickerRejection`), keys ignored everywhere while enabled, conflict warning against `shortcuts.json`, "Clicker ignored" titlebar indicator; per-device tier 2 is `M35.1`. Verify adds **[auto]** clicker key filter + conflict detection and **[manual]** plug in a real clicker, Detect, enable, press Next during a live song (nothing changes, indicator flashes).
  - **Per-slide song backgrounds** (added 2026-12-11): `song.json` `slideBackgrounds` (`"<section label>#<n>"` → `BackgroundSpec`), set by dragging a Media card onto a slide card or via `Set Slide Background` / `Clear Slide Background` menus; `songToDeckItem` attaches it to the slide as a slide-owned background so D21 promotion and D22 `backgroundPriority` (UI in `Display/Output`) apply unchanged; keys survive lyric edits that add or reorder other sections (entries whose section/slide no longer exists are kept but unused).
  - Verify: **[auto]** `parse → serialize → parse` lyrics round-trip + arrangement deck expansion + lockfile state machine + `slideBackgrounds` key mapping (survives section reorder, repeated sections) and D22 `slide` vs `media` priority with a live Media Bin background; **[manual]** quick-edit, arrangement reorder, relocate `libraryFolder`, read-only prompt when locked, drag a Media card onto a slide then present it with `backgroundPriority` set to `slide` and to `media`.

- **M8 — Stage Display Window**
  - `StageRoot.tsx` rendering `StageLayout` (`current`, `next`, `clock`, `countdown`, `timer`, `message`, `text`), OS-locale clock formatting, `settings.crossItemNext` (`nextItem` preview vs `blank`).
  - Verify: **[auto]** locale clock formatter + cross-item nextPreview builder; **[manual]** Stage window updates live on assigned display.

- **M8.1 — Confidence Display Window**
  - `ConfidenceRoot.tsx` dedicated musician display (high-contrast large current lyric + next lyric + color-coded section badge; `confidencelayouts/*.json`).
  - Verify: **[manual]** toggles independently via `F4` / TopBar and tracks live slides cleanly.

- **M23.2 — Generic Presentations & Quick Text Slide** *(Pulled into MVP; executed ahead of `M23` so Rich Slide Editor persists to real `presentation.json` decks)*
  - `services/presentations.ts` (`presentations/<slug>/presentation.json`): free slide decks for sermons, announcements, and liturgy in the Bottom Bin `Presentations` tab (`PresentationsTab`, separate from `Songs` since `M9.1`; full Rich Slide Editor & playlist integration).
  - **Quick Text Slide (`QuickSlideBar.tsx`)**: fast input/popover (`Ctrl/Cmd+Shift+T`) — type title/body, pick template, present live in one keystroke (with optional "Save as Presentation" action).
  - Verify: **[auto]** presentation CRUD + slug stability + quick-slide `OutputState` builder; **[manual]** build & present a sermon deck with rich slides; fire an ad-hoc Quick Text Slide mid-service.

- **M23 — Rich Slide Editor** *(Pulled into MVP)*
  - Per-slide visual editing mode (`SlideEditor.tsx`) extending `EditMode` canvas: add/edit/delete per-slide elements (`content | text | shape | image | media | timer | copyright`), z-order layer list + right-click layer menu (`Bring to Front`, `Send to Back`, `Duplicate`, `Lock`, `Delete`), custom fills/strokes/shadows/radii, and per-slide overrides over the active deck template (with "Reset slide to template" action). Overrides apply to **Presentations** (`presentation.json`, keyed by stable `Slide.id`) and **Templates** only; Songs stay template-driven from `lyrics.txt`, and a song's context menu offers **"Convert to Presentation…"** to unlock per-slide editing.
  - Live-edit safety preserved: edits preview in the editor/inspector and commit to live audience output on **re-select** (with explicit UI badge).
  - Verify: **[auto]** per-slide override merge + z-order operations; **[manual]** design a custom multi-box slide with shapes, image, and styled text → renders identically on Output.

- **M10 — Stage Layout Editor & Countdown Engine**
  - TopBar `Stage` mode (`StageMode.tsx` reusing the snapping drag/resize canvas + add-item palette) + `CountdownPanel.tsx` and Bottom Bin `TimersTab.tsx` (Countdown, Countdown-to-Time, Elapsed timer, and System Clock list + live duration/nudge `-1m / +1m / +5m`, overlay placement, and per-display `Output`/`Stage`/`Overrun` show toggles). Timers are `OutputState.timers: TimerState[]` (anchors `startedAtEpochMs`/`targetEpochMs`/`durationMs`/`pausedRemainingMs`; every window computes display time locally, no per-second tick IPC); MVP ships the fixed built-in timer rows, user-created N-timer CRUD is post-MVP.
  - Verify: **[auto]** countdown/timer state machine & zero-hold math; **[manual]** rearrange Stage layout + run target-time & duration countdowns.

- **M33 — Reliability: Undo/Redo, Autosave, Backup/Restore & Crash Recovery** *(Pulled into MVP)*
  - `history-store.ts`: bounded command-pattern **Undo/Redo stack** (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` / `Ctrl+Y` + `Edit` menubar) covering Rich Slide Editor, Template Editor, Quick Edit, Song Arrangement, and all **Service Plan / Playlist modifications** (add item, remove item, drag/button reorder, duplicate item, edit note, rename playlist) *(core `history-store.ts`, `ControlRoot` shortcuts, `TitleBar` `Edit ▸ Undo/Redo`, and `EditMode` template mutations pulled forward alongside `M9` on 2026-12-12; `SlideEditor` wired in `M23`; `M33` wires Service Plan mutations + remaining editors plus Autosave, Backup/Restore, and Crash Recovery)*.
  - Debounced **Autosave** (`settings.autosaveIntervalMs`, default 1500ms); autosave writes go through `infra/json.ts`, whose self-write map keeps the watcher from reloading the app's own saves.
  - `services/backup.ts`: automatic **rotating backup archive** on clean app close (`.zip` of canonical text/JSON only: `songs/`, `presentations/`, `playlists/`, `templates/`, layout folders, `*.json` settings; excludes `media/`, `bibles/`, `library.sqlite`; written to `<appData>/backups/`, retaining `settings.backupKeepN`, default 10) + `File ▸ Backup Library Now…` (with an "Include media" checkbox) and `File ▸ Restore Backup…` modal.
  - **Crash Recovery**: write lightweight `session.recovery.json` on `OutputState`/playlist transitions, cleared on clean exit; on unclean restart, restore open playlist + offer one-click resume of last output state via non-blocking banner.
  - Verify: **[auto]** undo/redo command stack + backup rotation keep-N + crash-recovery state detection; **[manual]** undo/redo 10 slide & playlist edits; force-kill app mid-service → relaunch recovers service cleanly; create & restore a backup.

---

### Phase 3 — Wireless Remote, Multi-Screen, Overlays, Search, Transfer & Cross-Platform MVP Sign-Off

- **M18 — Wireless Server & PIN-Gated Remote** *(Pulled into MVP; scheduled first in Phase 3 on 2026-12-14)*
  - `src/main/server/`: LAN-bound HTTP + WebSocket server (`settings.remote.port` default `7777`, default off), 4–8 digit PIN auth → session token, brute-force rate-limit & temporary lockout, LAN URL + **QR code** modal/popover in Control, serving `src/remote/` SPA (next/prev, show states, layer clears) via the `remote:command` IPC channel. Plaintext HTTP/WS, LAN-only, documented as a trust boundary (recommend a dedicated A/V VLAN); the QR popover has a network-interface picker, and both the QR popover and Settings ▸ Remote have **"Revoke all remote sessions"**.
  - Verify: **[auto]** PIN auth, token expiry, lockout rate-limiter, and subnet binding tests; **[manual]** scan QR on phone → enter PIN → drive live slides & show states over Wi-Fi.

- **M19 — Remote Library/Playlist Browse, Add & Overlay Control** *(Pulled into MVP; scheduled ahead of `M12`–`M15` on 2026-12-14)*
  - Extend `src/remote/` SPA: browse/trigger service playlist items (tap = go live on slide 1), search songs and Bible passages *(song title/author search initially; upgrades to FTS5 lyric body search when `M15` lands)*, start/pause/reset countdown *(ticker toggle hooks in when `M14` lands)*, live read-only current/next slide monitor. Presentations are not searchable or addable from the phone *(dropped 2026-12-14)*.
  - **Tabbed layout** *(decided 2026-12-14; follows the implemented M18 remote, not the FigCraft `Wireless Phone Remote` / `Add Song` / `Add Bible Verse` frames)*: the monitor, `Prev`/`Next`/`Next Section`, and `SECTIONS` stay always visible; below them a tab bar `Control | Service | Song | Bible`. `Control` holds show states, layer clears, and countdown. On tablets and desktop (>= 700px) there are no tabs: the `Control` content stays in the right icon rail and the Service plan is always shown (left column beside the monitor at >= 1024px; under the monitor at 700–1023px), with `+ Song` / `+ Bible` header buttons that open the Song and Bible panels as modal prompts *(changed 2026-12-14)*.
  - **Add to service from the phone**: `Song` tab searches the library with `+ Add` per result. `Bible` tab: type a reference (e.g. `John 3:16–18`), pick a translation, preview the verses, then add the range as **one** playlist item. The item is inserted after the live item (at the end when nothing is live); the tab header shows the slot (`AFTER 02` / `AT END`). Reads (song search, translations, passage preview) are answered by the main process over WebSocket request/response; the phone only sends an add command for writes. Control performs it as one undoable `control-store` action and the new playlist reaches the remote through a `remote:publishService` snapshot push.
  - Verify: **[auto]** remote WS message → `control-store` action routing, including add-song / add-passage (insert slot, invalid or unknown reference rejected, missing song id rejected); **[auto-e2e]** Playwright mobile viewport drives Electron Control→Output and adds a song and a passage; **[manual]** full phone-operated service run.

- **M12 — Multi-Screen Audience Outputs**
  - Spawn independent `output-1`, `output-2`, … windows across monitors; per-screen configuration in Settings (`templateId`, `background` override, `enabled`, `safeAreaPct`; `translation` slot ready for `M26`), resolved by Control into `OutputState.screenOverrides` (`Record<screen id, { template?, background?: BackgroundSpec | null, safeAreaPct? }>`); each `output-N` window merges its own slice before rendering `<OutputView />` and stays a pure render sink (no disk/IPC lookups).
  - Verify: **[auto]** per-screen state resolution; **[auto-e2e]** 2 output windows receive synchronized content with distinct templates; **[manual]** projector + livestream lower-third screen run simultaneously.

- **M13 — Global Countdown Overlay**
  - Top-most countdown overlay across Audience Outputs (`OutputState.timers` entries with `showOnOutput: true`; each window computes the display time locally from the `TimerState` anchors), holding/blinking `00:00` + optional `endMessage` until cleared.
  - Verify: **[auto]** overlay transition & hold-at-zero state tests; **[manual]** overlays all outputs & syncs with Stage.

- **M14 — Running-Message Ticker**
  - `TickerPanel.tsx` + `messages.json` saved presets; scrolling marquee or static banner (top/bottom, configurable speed/style), plus wiring the ticker toggle into the `M19` Wireless Remote SPA.
  - Verify: **[auto]** saved-messages CRUD + ticker slice diffing; **[manual]** smooth 60fps CSS/WAAPI marquee scroll over live video background.

- **M15 — Instant Full-Text Search (SQLite FTS5)** *(Pulled into MVP)*
  - `services/search.ts`: `library.sqlite` FTS5 index over **Songs** (title, author, tags, lyric body) and **Presentations** (title, tags, slide text) tokenized with `unicode61 remove_diacritics 2` and NFC-normalized queries, no custom SQLite function (`kasih` = `Kasih` = `kásih`); incremental update on save + background startup check + manual `Rebuild Search Index` in Settings, also upgrading the `M19` Wireless Remote search endpoint to FTS5.
  - Instant debounced search bar (`/` or `Ctrl/Cmd+F` focuses library search — never browser find!).
  - Verify: **[auto]** diacritic/case folding + ranking + incremental reindex tests; **[manual]** sub-50ms as-you-type lyric & presentation body search across 1,000+ items.

- **M33.4 — Portable Machine Transfer, Cloud-Sync Relative Paths & Service Bundle Export/Import** *(Added 2026-12-14)*
  - **Portable relative media paths (cloud-sync safe)**: resolve & store library-relative paths (`media/<rel>`) for in-folder media across `media.json`, `settings.library.json` (`logoMedia`, `emptyBackground`), `songs/*/song.json` (`slideBackgrounds`, `lastBackground`), and `presentations/*/presentation.json` (backward-compatible with legacy absolute paths), so a Dropbox / Google Drive / Syncthing library folder works simultaneously across Windows, macOS, and Linux with zero broken media links.
  - **Full Machine Transfer (`File ▸ Transfer Library…` / Export & Import Archive)**: one-file `.zip` with `transfer-manifest.json` bundling canonical library + `media/` (automatically pulling in any referenced outside-folder media files) + optional user-imported custom `bibles/*.sqlite`; never overwrites target PC's `settings.machine.json` (monitors, splitters, window bounds stay native); auto-rewrites any legacy absolute OS paths and `media://local/...` URLs to the new machine's `<library>/media/`, resets `mediaFolder: null`, and offers a dry-run preview with conflict policy (`Merge · Keep Newer`, `Overwrite Conflicts`, `Replace Library`).
  - **Single Service Bundle (`ServicePanel ▸ Export Service Bundle…` / `File ▸ Import Service Bundle…`)**: exports one Service Plan plus only its referenced songs, presentations, templates, stage layouts, and media files into a compact portable `.zip` so volunteers can prep a service on a home laptop and merge it cleanly onto the church booth PC without replacing the whole library.
  - Verify: **[auto]** cross-OS (`win32` ↔ `posix`) relative path normalization & legacy absolute/`media://` URL remapping, conflict-resolution merge/overwrite/replace logic, single-service dependency closure & bundle round-trip, zip-slip path-traversal rejection; **[auto-e2e]** export Full Transfer & Single Service Bundle from profile A (`tmpDirA`) and import into a clean profile B (`tmpDirB`) verifying songs, presentations, playlists, and media render with zero `missingOnDisk`; **[manual]** prep service with media on Computer A, transfer `.zip` to Computer B, import and run live without relinking a single file.

- **M42 — Cross-Platform MVP Pass & Packaging (Windows + macOS + Linux)** *(Pulled into MVP)*
  - Verify single codebase across **Windows (x64/arm64 NSIS)**, **macOS (Universal `.dmg`, inset traffic-light titlebar, `Cmd` accelerators, Apple notarization config)**, and **Linux (`AppImage` / `.deb`, Wayland/X11 multi-monitor fullscreen & `ffmpeg-static` permissions)** via `electron-builder` + GitHub Actions CI matrix.
  - Verify: **[auto]** platform shortcut/path helpers (`Cmd` vs `Ctrl`, POSIX vs Win32 paths); **[manual]** install & run packaged builds on Windows, macOS, and Linux — multi-window output, FFmpeg transcoding, offline fonts, pre-built Bibles, dark context menus, and LAN remote all pass.

---

### Post-MVP Roadmap (Phases 4–10)

#### Phase 4 — Extended Bible & Theme Ecosystem
- **M16 — Bible FTS5 Text Search & XML Import** (Zefania / OSIS / USFX → `.sqlite` with progress bar).
- **M16.1 — Bible Extras** (parallel side-by-side translations, reading plans / verse-of-day, search history, red-letter styling).
- **M17.1 — Global Themes & Template Inheritance** (`themes/*.json` cascading tokens across child templates).
- **M17.2 — Library Power Tools** (duplicate song detection/merge on import, multi-select bulk tag/edit, usage stats).

#### Phase 5 — Live Capture, Full Audio & Shortcut Polish
- **M20 — Live Video Capture Background** (`enumerateDevices` + `getUserMedia` webcam & HDMI capture card feed on Outputs; lightweight placeholder in Control inline preview).
- **M21 — Full Audio Bin & Queue** (`AudioTab.tsx`, multi-track playlists, Web Audio gain-ramp crossfades/fades, loop/shuffle, cue points).
- **M22 — Shortcut Editor Polish** (conflict detection, category grouping, export/import keymaps, reset-to-defaults).

#### Phase 6 — Musician & Bilingual Pro Features + Legacy Imports
- **M23.1 — Confidence Layout Editor** (interactive drag/resize editor for `Confidence` screen items including `chords`).
- **M24 — Per-Slide Speaker Notes** (visible on Stage/Confidence & Remote, hidden on Audience Output). Song notes are inline `lyrics.txt` directives `@note: <text>` on their own line, stripped from audience output like `[Chord]`; a lyric line that starts with a literal `@` is written `\@`. The `lyrics.ts` parser reads and `serializeLyrics` writes the directive (and the `\@` escape) so `parse → serialize → parse` round-trips.
- **M24.1 — Timed / Auto-Advance Slide Sequences** (per-slide `dwellMs` + loop). Song dwell is the inline directive `@dwell: <ms>` (same stripping, `\@` escape, and parser + serializer round-trip as `@note:`); Presentations store `dwellMs` in `presentation.json`.
- **M25 — ChordPro, Key & Instant Transpose** (inline `[Chord]` parsing, `±semitones` + capo persisted in `song.json`, rendered exclusively on Confidence/Stage).
- **M26 — Multi-Translation Lyrics** (per-screen language assignment + stacked bilingual slides).
- **M27 — Open Format Song/Deck Imports** (OpenLyrics, OpenSong, OpenLP XML, PPTX text extraction, bulk `.txt`).
- **M27.1 — Proprietary Imports (Best-Effort)** (ProPresenter 6/7 `.pro6`/`.pro` Protobuf, EasyWorship).

#### Phase 7 — Broadcast Overlays, Geometry, Backgrounds & Show Control Extras
- **M28 — Urgent / Nursery Alerts** (styled auto-dismissing banner independent of ticker).
- **M29 — Lower-Thirds & Props** (toggleable named graphic/title overlays).
- **M30 — Pre-Service Announcement Loop** (timed auto-cycling playlist before service).
- **M31 — Output Geometry & Warping** (aspect/resolution overrides, multi-monitor screen spanning, keystone/corner-pin, edge mask, color correction, rotation).
- **M32 — Output Video Transport & In/Out Trim** (live output play/pause/seek, scrub bar, non-destructive in/out trim points, playback speed).
- **M32.1 — Solid, Gradient & Animated Motion Backgrounds** (color/gradient picker + procedural animated shader/CSS motion presets). *(Note: old `M32.2` FFmpeg transcode was pulled into MVP `M5`.)*
- **M33.1 — Service Playlist Polish** (section headers in service plan, PDF/print setlist export, duplicate-service templates).
- **M33.2 — Preview → Take Studio Mode** (optional preview/program bus split with explicit `Take / Go`).
- **M33.3 — Freeze (Hold) Audience Frame** (freeze live output while operator preps elsewhere).

#### Phase 8 — Broadcast I/O, Hardware Triggers & Dockable Studio Workspace
> **Backend note (Rust via `napi-rs`)**: MVP through Phase 7 stays 100% TypeScript on Node.js. Phase 8 is the planned point to introduce optional **Rust native addons (`napi-rs`)** loaded by Electron's main process for native broadcast/hardware I/O (`M34` NDI SDK bindings, `M35` low-latency MIDI/OSC, and any heavy native capture pipelines) — giving safer concurrency and cleaner cross-platform Win/Mac/Linux prebuilt binaries than `node-gyp`/C++ addons without fragmenting the renderer or adding a two-language boundary to MVP.

- **M34 — NDI Output** (expose each Output screen as an NDI network video source; virtual camera achieved cleanly via OBS NDI → OBS Virtual Camera with zero kernel drivers).
- **M34.1 — OBS Recording Workflow & Audio Device Routing** (Web Audio `setSinkId` output-device selector + documented zero-overhead OBS recording workflow, or optional `MediaRecorder`/FFmpeg capture).
- **M35 — MIDI & OSC Triggers** (bi-directional MIDI note/CC and OSC message mapping).
- **M35.1 — Hardware Presenter Clicker Rejection (per-device, native)** (decided 2026-12-11, tier 2 of Presenter Clicker Rejection; tier 1 key-level toggle ships in `M11`): `napi-rs` addon identifying the input device per keystroke (Windows Raw Input `WM_INPUT` without admin, macOS `IOHIDManager` with Input Monitoring permission, Linux `evdev` with input-group access) so a clicker sending `ArrowLeft`/`ArrowRight`/`Space` is rejected while the operator's keyboard keeps working; Settings device list + "press a clicker button to identify" flow.
- **M36 / M36.1 — Local Presentation HTTP/WS API + Stream Deck / Companion** (works plugin-free via HTTP/Hotkey in `M36`; dedicated Stream Deck plugin in `M36.1`).
- *(Open Decision — candidate `M36.2`)* **Local CLI and/or MCP Server for AI Integration** — thin local adapter over `M36` (and/or `src/main/services/*`) enabling external AI assistants to connect while keeping the app 100% offline and model-agnostic; surface (CLI vs. MCP vs. both), live-safety permission tiers, headless vs. running-app mode, and timing remain open in [PHASES.md](PHASES.md#ai-integration-surface-cli-andor-mcp-server-open--logged-2026-12-12).
- **M37 — Desktop/Window Capture & Web/URL Backgrounds** (Electron `desktopCapturer` picker + sandboxed live URL layer).
- **M38 — Operator Profiles & CCLI Reporting** (per-venue/operator settings profiles + exportable CCLI song usage logs).
- **M38.2 — Dockable & Floating Workspace System (Adobe / OBS / VS Code Style)**
  - Upgrade `WorkspaceLayout.tsx` (consuming the `M1` `PanelRegistry`) to a full **dockable split-tree & tab-group manager**: drag any panel tab (`Songs`, `Presentations`, `Service`, `Slides`, `Preview`, `Inspector`, `Bible`, `Media`, `Audio`, `Timers`, `Templates`, `Slide Layers`; the Bottom Bin's 5 tabs are `Media · Bible · Audio · Templates · Timers`) to split top/bottom/left/right, group as tabs, collapse to icon rails, or **tear off into secondary floating OS windows**.
  - Ship built-in workspace presets (*ProPresenter Default*, *Volunteer Simple*, *FreeShow Classic*, *Dual-Screen Operator*) + user-saved custom workspaces under `Window ▸ Workspaces`.
  - Verify: **[auto]** dock-tree split/merge/serialize/restore state tests; **[manual]** drag panels into custom splits, tear off Media Bin to second monitor, save & switch workspace presets.

#### Phase 9 — Optional Online Integrations (Core Remains 100% Offline)
- **M39 — Planning Center Online Import** (import service order → Playlist).
- **M40 — SongSelect / CCLI Online Import**.
- **M41 — Stock Media Integration** (Pexels/Unsplash search & download into `mediaFolder`).

#### Phase 10 — Release Engineering, Localization & Accessibility Polish
- **M43 — Auto-Update & Code Signing** (`electron-updater` offline-safe opt-in check + signed installers across Win/Mac/Linux).
- **M44 — Full UI Localization (i18n), High-Contrast Theme & Performance Audit**.
- **M45 — Extended Community Bible Importers (Beblia XML & OpenLP `.sqlite`, User-Imported Only)**: User-side importers converting Beblia XML (`https://github.com/Beblia/Holy-Bible-XML-Format`, `<bible><testament><book number>` with built-in localized English + Indonesian `Kejadian`–`Wahyu` 66-book name/alias tables since Beblia XML omits book names) and OpenLP `.sqlite` Bible files (e.g., user-supplied Indonesian TB/TJL OpenLP packages such as `https://drive.google.com/drive/folders/1JcRPQrKYrRvNLOiCAXgpk1pAVC54W2ln`) into our shared `M4`/`M16` FTS5 `.sqlite` schema. Indonesian translations are strictly user-imported (never bundled in the `GPL-3.0` repo).

---

## Explicit Non-Goals
- DMX / stage-lighting console control.
- Full timeline non-linear video editing (only in/out trim + transport in `M32`).
- Independent per-screen slide content (all Audience Outputs display the same `SlideContent` synchronized via `OutputState`, differing in template/background/geometry/translation; independent multi-playlist matrix routing is out of scope for v3).
- Mandatory cloud accounts or telemetry — **every core workflow works 100% offline forever**.
