<!-- ░░░░░░░░░░░░░░░░░░░░░░░  PRESENTING-APP  ░░░░░░░░░░░░░░░░░░░░░░░ -->

<div align="center">

<a href="#-quick-start">
  <img src="docs/media/hero.svg" alt="presenting-app — open-source, offline-first church presentation studio" width="100%">
</a>

<br><br>

<!-- primary CTAs -->
<a href="#-quick-start"><img src="https://img.shields.io/badge/▶_Quick_Start-Run_From_Source-EC9C14?style=for-the-badge&labelColor=0D0B08" alt="Quick Start"></a>&nbsp;
<a href="https://github.com/TahuDocx/presenting-app/stargazers"><img src="https://img.shields.io/github/stars/TahuDocx/presenting-app?style=for-the-badge&label=Star&labelColor=0D0B08&color=F2BB2D" alt="Stars"></a>&nbsp;
<a href="https://github.com/TahuDocx/presenting-app/fork"><img src="https://img.shields.io/github/forks/TahuDocx/presenting-app?style=for-the-badge&label=Fork&labelColor=0D0B08&color=E11D48" alt="Forks"></a>&nbsp;
<a href="#-license"><img src="https://img.shields.io/badge/License-GPL--3.0-50D882?style=for-the-badge&labelColor=0D0B08" alt="GPL-3.0 License"></a>

<br><br>

<!-- platform & stack -->
<img src="https://img.shields.io/github/package-json/v/TahuDocx/presenting-app?style=flat-square&label=version&labelColor=0D0B08&color=EC9C14" alt="Version">
<img src="https://img.shields.io/badge/Windows-0D0B08?style=flat-square&logo=windows&logoColor=white" alt="Windows">
<img src="https://img.shields.io/badge/macOS-0D0B08?style=flat-square&logo=apple&logoColor=white" alt="macOS">
<img src="https://img.shields.io/badge/Linux-0D0B08?style=flat-square&logo=linux&logoColor=white" alt="Linux">
<img src="https://img.shields.io/badge/Electron_45-0D0B08?style=flat-square&logo=electron&logoColor=47848F" alt="Electron">
<img src="https://img.shields.io/badge/React_19-0D0B08?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
<img src="https://img.shields.io/badge/TypeScript-0D0B08?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript">
<img src="https://img.shields.io/badge/SQLite_FTS5-0D0B08?style=flat-square&logo=sqlite&logoColor=66A6F4" alt="SQLite FTS5">
<img src="https://img.shields.io/badge/FFmpeg-Bundled-0D0B08?style=flat-square&logo=ffmpeg&logoColor=50D882" alt="FFmpeg Bundled">

<br><br>

<kbd><a href="#-studio-capabilities">✨ Features</a></kbd> &nbsp;
<kbd><a href="#-screenshots">📸 Screenshots</a></kbd> &nbsp;
<kbd><a href="#-quick-start">🚀 Quick Start</a></kbd> &nbsp;
<kbd><a href="#-wireless-lan-remote">📱 LAN Remote</a></kbd> &nbsp;
<kbd><a href="#-built-for-live-service-safety">🛡️ Safety</a></kbd> &nbsp;
<kbd><a href="#-status--roadmap">🗺️ Roadmap</a></kbd> &nbsp;
<kbd><a href="#-documentation">📚 Docs</a></kbd>

</div>

<img src="docs/media/divider.svg" width="100%" alt="">

<br>

<div align="center">
<table>
<tr>
<td align="center" width="33%">🎵&nbsp;&nbsp;<b>Prepare fast</b><br><sub>Plain-text songs, SQLite Bibles &amp; bundled FFmpeg</sub></td>
<td align="center" width="33%">🖥️&nbsp;&nbsp;<b>Project cleanly</b><br><sub><code>Preview == Output</code> on Audience, Stage &amp; Confidence</sub></td>
<td align="center" width="33%">🛡️&nbsp;&nbsp;<b>Stay calm live</b><br><sub>Undo/Redo, autosave, crash recovery &amp; LAN remote</sub></td>
</tr>
</table>
</div>

> [!TIP]
> **100% offline. No cloud accounts. Never like a website.** `presenting-app` is an open-source (`GPL-3.0`)
> ProPresenter / EasyWorship / FreeShow-class church presentation studio for **Windows, macOS, and Linux**.
> Bundled **FFmpeg** transcodes `.mov`, ProRes, MKV, and HEVC locally, pre-built **KJV + WEB SQLite Bibles**
> ship out of the box, and every surface uses native dark context menus with zero browser `Inspect` or `F5` reload traps.

<br>

<a id="-screenshots"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/studio-dark.png">
  <img src="docs/media/studio-light.png" alt="presenting-app Control Studio in Show Mode: Service Plan on the left, color-coded Slides Grid in the center, Live 16:9 Preview and Transport on the right, and collapsible Songs/Presentations/Media/Bible/Timers bin below" width="100%">
</picture>

<sub>Follows your GitHub theme — switch between dark and light mode to preview both studio themes.</sub>

</div>

<br>

<table>
<tr>
<td width="50%" align="center"><img src="docs/media/bible-bin.png" alt="Offline Bible Bin showing KJV and WEB translations, instant reference bar for John 3:16-18, Book/Chapter/Verse pickers, superscript verse numbers, and live preview" width="100%"><br><sub><b>Offline Bible Bin</b>: instant KJV &amp; WEB lookup with superscripts</sub></td>
<td width="50%" align="center"><img src="docs/media/slide-editor.png" alt="Rich Slide Editor showing Slide Layers, 16:9 canvas with selection handles, per-slide override filmstrip, and Element Inspector with live-edit safety banner" width="100%"><br><sub><b>Rich Slide Editor</b>: per-slide layers, shapes &amp; safe live-edit commit</sub></td>
</tr>
<tr>
<td width="50%" align="center"><img src="docs/media/stage-mode.png" alt="Stage Layout Editor showing draggable 1920x1080 Current Slide, Next Slide, OS-locale Clock, Countdown, Elapsed Timer, and Speaker Cue zones" width="100%"><br><sub><b>Stage Layout &amp; Timers</b>: 16:9 snapping canvas &amp; synced countdowns</sub></td>
<td width="50%" align="center"><img src="docs/media/remote-console.png" alt="PIN-gated Wireless LAN Remote showing Service Plan, Current and Next slide monitors, Prev/Next/Next Section transport, color-coded section pills, and active layer controls" width="100%"><br><sub><b>PIN-Gated LAN Remote</b>: drive slides, sections &amp; playlists over Wi-Fi</sub></td>
</tr>
</table>

<br>

<img src="docs/media/divider.svg" width="100%" alt="">

## ✨ Studio capabilities

Built for both **trained A/V operators** who live on keyboard shortcuts and right-click menus, and **rotating Sunday volunteers** who need the live path to stay obvious and hard to break.

| Surface | What it does |
|---|---|
| 🎛️ **Control Studio** | Integrated dark titlebar & menubar (`File · Edit · View · Presentation · Window · Help`), resizable `Service Plan` / `Slides` / `Live Preview + Inspector` workspace, collapsible full-width `Bottom Bin`, Dark + Light themes, and portaled dark `<ContextMenu>` on every item and text input |
| 🎵 **Songs & Plain-Text Lyrics** | Human-readable `lyrics.txt` + `song.json` on disk, automatic English/Indonesian section detection (`Verse`, `Chorus`, `Bridge`, `Tag`, …) with color-coded jump pills, inline `[Chord]` stripping on Audience output, visual Arrangement chip editor, Quick-Edit modal, per-slide backgrounds, collections/tags, and live folder watching |
| 📑 **Presentations & Quick Slide** | Free-form decks (`presentation.json`) for sermons, announcements, and liturgy, `Convert to Presentation…` from any song, plus one-keystroke **Quick Slide** (`Ctrl/Cmd+Shift+T`) to fire ad-hoc text live or save it as a deck |
| 🎨 **Template & Rich Slide Editor** | Visual `1920×1080` canvas (`Edit` mode) with drag/8-handle resize, magnetic snapping guides, binary-search text auto-shrink, per-slide layer overrides (text, shapes, images, media, timers, copyright), custom strokes/shadows/radii, and live-edit safety (changes commit only on re-select) |
| 📖 **Offline SQLite Bibles** | Pre-built public-domain **KJV** (31,102 verses) and **WEB** (31,103 verses) SQLite FTS5 databases bundled locally, fast reference bar (`John 3:16-18`, single-chapter shorthand, whole chapters), Book → Chapter → Verse pickers, configurable verses/slide, and superscript verse numbers |
| 🎬 **Media Bin & Bundled FFmpeg** | Zero external codec setup: bundled `ffmpeg-static` / `ffprobe-static` probes and transcodes `.mov`, ProRes, MKV, and HEVC clips into smooth H.264 MP4 locally; 16:9 thumbnails, scrubbable preview, playlists, drag onto slides, and independent per-layer crossfades that never restart unchanged backgrounds |
| 🖥️ **Audience, Stage & Confidence** | Frameless fullscreen **Audience Output** (`Preview == Output` on a fixed `1920×1080` fractional stage), **Stage Display** (current/next lyrics, OS-locale 12h/24h clock, countdowns, speaker cues), and musician **Confidence Display** |
| ⏱️ **Stage Layout & Countdowns** | Visual `Stage` mode to arrange and style 7 stage widgets plus 4 built-in timers (duration, target clock time, elapsed with red/blink limit, zero-hold or overrun) synced via timestamps with zero per-second IPC jitter |
| 📱 **PIN-Gated LAN Remote** | Built-in local HTTP + WebSocket server with QR code pairing so operators or pastors can advance slides, jump sections, clear layers, control countdowns, trigger Service Plan items, and add Songs or Bible passages over sanctuary Wi-Fi |
| ⌨️ **Rebindable Shortcuts & Clicker Guard** | Multi-binding Shortcut Recorder (`shortcuts.json`), `Left/Right` vs `Up/Down` arrow presets, automatic suppression while typing, and **Presenter Clicker Rejection** so a speaker's laser pointer never hijacks worship lyrics |

> **How it's built**: **Electron 45** (`electron-vite`) + **React 19** + **100% TypeScript** across Main, Preload, Desktop Renderers, and the standalone LAN Remote SPA. Powered by **Zustand**, **Radix UI**, **`@tabler/icons-react`**, **`better-sqlite3`** (FTS5), **`ffmpeg-static` / `ffprobe-static`**, **`ws`**, 7 bundled offline font families, and an offline git-tracked **FigCraft** design system (`design/presenting-app.figcraft`).

<img src="docs/media/divider.svg" width="100%" alt="">

## 🚀 Quick Start

Requires **Node.js 20+**. Native `better-sqlite3` bindings rebuild automatically for Electron's ABI during `npm install` (`postinstall`).

```bash
git clone https://github.com/TahuDocx/presenting-app.git
cd presenting-app
npm install
npm run dev
```

`npm run dev` builds the LAN Remote SPA and launches the Electron Control Studio. On first run, `presenting-app` automatically provisions the bundled offline **KJV** & **WEB** SQLite Bibles, default templates, and stage/confidence layouts.

<details>
<summary><b>📦 Build &amp; package desktop installers</b></summary>

<br>

```bash
npm run build            # Bundle main, preload, renderer, and remote SPA
npm run package:win      # Build Windows installer (electron-builder)
npm run package:mac      # Build macOS .dmg
npm run package:linux    # Build Linux AppImage / .deb
```

> [!NOTE]
> Cross-platform installer packaging & CI release automation is finalized in milestone **`M42`** (Phase 3). Until prebuilt GitHub Releases ship, run or package from source above.

</details>

<details>
<summary><b>✅ Verification &amp; test suites</b></summary>

<br>

Every milestone is built TDD-first and gated by zero warnings/errors across all checks:

```bash
npm run typecheck        # tsc --noEmit across tsconfig.node.json & tsconfig.web.json
npm run lint             # ESLint incl. import-x/no-cycle & process/rank boundary rules
npm run check:deps       # Verify 0 circular imports (madge across src/)
npm run test             # Vitest renderer + main suites (main under Electron ABI)
npm run test:main        # Main-process Vitest suite only (scripts/test-main.mjs)
npm run test:e2e         # Playwright multi-window Electron + mobile remote E2E suite
```

Current verified baseline (through `M19` + `M5-4`): **297 renderer + 121 main** unit/component tests, **32 Electron E2E specs**, and **0 circular dependencies** across 167 source modules.

</details>

<details>
<summary><b>🎨 Offline design system (FigCraft)</b></summary>

<br>

UI tokens, 22 Radix primitives, workspace panels, and screens are authored offline in git at [`design/presenting-app.figcraft`](design/presenting-app.figcraft) (4,309 nodes, 152 variables synced 1:1 to [`src/renderer/tokens.css`](src/renderer/tokens.css)):

```bash
figcraft-cli info design/presenting-app.figcraft
figcraft-cli mcp --automation-read-root . --automation-write-root design
figcraft-cli connect publish design/presenting-app.figcraft --mappings figcraft.connect.json
```

</details>

<img src="docs/media/divider.svg" width="100%" alt="">

## 📱 Wireless LAN Remote

Control a live service from any phone, tablet, or secondary laptop on the same Wi-Fi network — **zero internet required**:

1. Click **Remote** in the Control Studio titlebar (or **Window → Wireless Phone Remote…**) and switch the server on.
2. Scan the generated **QR code** (or type the local LAN URL) on your phone/tablet.
3. Enter the **4–8 digit PIN** shown in Control.
4. Drive **Prev / Next / Next Section**, tap color-coded **Sections**, toggle **Clear / Black / Logo** & active layers, run the **Countdown**, trigger **Service Plan** items, or search and insert **Songs** & **Bible passages** right after the live item.

- 🔒 **LAN-only trust boundary**: Disabled by default; accepts private LAN & loopback clients only, uses constant-time PIN comparison, 5-attempt / 60-second per-IP brute-force lockout, and 12-hour revocable session tokens.
- 🧭 **One-way authority**: Remote clients send validated `RemoteCommand` messages over WebSocket (`Remote WS → Main → Control Store → OutputState Broadcast`), so Control remains the single source of truth and every remote insert is fully undoable.

<img src="docs/media/divider.svg" width="100%" alt="">

## 🏗️ Architecture invariants

- **Single source of truth**: Control starts alone, owns all Zustand stores (`control`, `output`, `settings`, `toasts`, `history`) and the single Web Audio host, and broadcasts serializable `OutputState` through Main's mirror to open Output/Stage/Confidence windows and LAN remotes. Secondary windows are pure render sinks.
- **`Preview == Output`**: Inline live preview, slide thumbnails, and fullscreen Audience Outputs all render through the exact same prop-driven `<OutputView />` component on a fixed `1920×1080` fractional stage with per-layer diffing (`background · content · message · overlays`).
- **Canonical plain files on disk**: Songs (`songs/<slug>/lyrics.txt` + `song.json`) and Presentations (`presentations/<slug>/presentation.json`) stay human-readable and git/cloud-friendly; SQLite search indexes are always rebuildable; settings cleanly split into per-machine `settings.machine.json` and portable `settings.library.json`.
- **Hardened Electron security**: Every `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, a strict CSP, blocked navigation/popups, and allow-listed `media://` HTTP `206` Range streaming.

## 🛡️ Built for live-service safety

Church software must never freeze, lose a lyric edit, or flash a typo to the congregation:

- ↩️ **Full Undo / Redo**: Bounded command history (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`) across Template edits, Rich Slide edits, Quick-Edit, Arrangements, and Service Plan changes.
- 💾 **Debounced Autosave & Rotating Backups**: Automatic `.zip` close-backups of canonical text/JSON (no bloated media duplicates) plus manual **Backup Library Now…** and guarded **Restore Backup…**.
- 🚑 **Crash Recovery**: If the machine loses power mid-service, relaunch surfaces a non-blocking amber banner to **Resume Last Output** or dismiss cleanly.
- 🔒 **Advisory Library Lock**: Prevents two instances from clobbering a shared library folder, falling back to read-only with an explicit stale-lock override.
- ✏️ **Safe Live Editing**: Editing the currently live slide in the Rich Slide Editor never flickers on the sanctuary projector — updates commit cleanly on re-select.
- 🚫 **Presenter Clicker Rejection**: Teach `Settings → Presenter Clicker` the keys from a speaker's wireless pointer so accidental clicks never skip worship slides.
- 🔔 **Non-Blocking Errors**: Runtime faults log to disk and surface as quiet toasts instead of modal popups over the live console.

<img src="docs/media/divider.svg" width="100%" alt="">

## 🗺️ Status & roadmap

> **Current status: Active MVP development — Phase 3 in progress (23 / 29 MVP milestones complete).**
> Next up: **`M12` — Multi-Screen Audience Outputs** (independent per-screen looks for projector + livestream lower-thirds).

| Phase | Scope | Status |
|---|---|---|
| **Phase 0** (`M0`–`M0.2`) | Electron + React + TS scaffold, native lockdown, `OutputState` mirror, FigCraft tokens, 7 offline fonts & 22 UI primitives | ✅ Complete |
| **Phase 1** (`M1`–`M6.1`) | Studio shell, Slides grid & transport, Songs parser & properties, KJV/WEB SQLite Bible bin, Media bin + bundled FFmpeg, Playlists, Show states & shortcuts, Folder watcher | ✅ Complete |
| **Phase 2** (`M7`–`M11`, `M23.2`, `M23`, `M33`) | Audience / Stage / Confidence windows, Template & Rich Slide Editors, Generic Presentations & Quick Slide, Workspace v2, Stage Layout Editor & Timers, Settings, Lock, Clicker guard, Undo/Autosave/Backup/Crash Recovery | ✅ Complete |
| **Phase 3** (`M18`–`M19`, `M12`–`M15`, `M33.4`, `M42`) | **Done:** Wireless LAN Server & Full Remote (`M18`, `M19`) · **Next:** Multi-Screen Outputs (`M12`), Global Countdown Overlay (`M13`), Running-Message Ticker (`M14`), SQLite FTS5 Search (`M15`), Portable Transfer Bundles (`M33.4`), Cross-Platform Installers (`M42`) | 🚧 In Progress |

<details>
<summary><b>🔭 Post-MVP roadmap (Phases 4–10)</b></summary>

<br>

- **Phase 4 (`M16`–`M17.2`)**: Bible FTS5 text search & Zefania/OSIS/USFX XML import, parallel translations, cascading global themes, duplicate song merge.
- **Phase 5 (`M20`–`M22`)**: Live webcam/HDMI camera backgrounds, full multi-track Web Audio queue with crossfades, shortcut conflict management & keymap import/export.
- **Phase 6 (`M23.1`–`M27.1`)**: Confidence Layout Editor, speaker notes, timed auto-advance, ChordPro rendering + live transpose/capo for musicians, stacked bilingual lyrics, OpenLyrics/OpenSong/OpenLP/PPTX/ProPresenter/EasyWorship importers.
- **Phase 7 (`M28`–`M33.3`)**: Urgent/nursery alerts, lower-third props, pre-service loops, output keystone/geometry/edge masking, live video trim/transport, procedural backgrounds, Preview → Take & Freeze modes.
- **Phase 8 (`M34`–`M38.2`)**: NDI output, OBS workflow & audio `setSinkId` routing, MIDI/OSC triggers, local HTTP/WS API & Stream Deck, screen capture/URL layers, CCLI reporting, and full OBS/Adobe-style dockable & floating panels (`M38.2`).
- **Phase 9 (`M39`–`M41`)**: Opt-in Planning Center Online, SongSelect/CCLI, and stock media downloads (core app stays 100% offline forever).
- **Phase 10 (`M43`–`M45`)**: Opt-in auto-updater & code signing, full UI localization (i18n) & high-contrast theme, Beblia XML & OpenLP `.sqlite` community Bible importers.

</details>

<img src="docs/media/divider.svg" width="100%" alt="">

## 📚 Documentation

| Document | Role |
|---|---|
| [AGENTS.md](AGENTS.md) | Contributor & AI agent guide, architecture invariants, Phase Gate & TDD milestone ritual |
| [PLAN.md](docs/specs/PLAN.md) | Authoritative build plan (`M0`–`M45`), data model, and milestone specs |
| [PHASES.md](docs/specs/PHASES.md) | Phase goals, verification gates, non-focus boundaries, and Phase Gate review log |
| [PRODUCT.md](docs/specs/PRODUCT.md) | Operator & volunteer personas, positioning, anti-references, and UX principles |
| [DESIGN.md](docs/specs/DESIGN.md) | FigCraft workflow, studio anatomy, dark/amber tokens, context-menu rules, and 22 primitives |
| [CONVENTION.md](docs/specs/CONVENTION.md) | Naming, 3-layer comments, `IpcResult` error envelopes, TDD workflow, and Conventional Commits |
| [DEPENDENCIES.md](docs/specs/DEPENDENCIES.md) | Per-file rank-based import DAG and process-isolation boundaries |
| [STATUS.md](docs/tracking/STATUS.md) | Live milestone progress log (`Next: M12`) |
| [TEST_CASES.md](docs/tracking/TEST_CASES.md) | Living `[auto]`, `[auto-e2e]`, and `[manual]` verification tracker |
| [WORKLOG.md](docs/tracking/WORKLOG.md) | Append-only audit log of every decision, addition, edit, and fix |

## 📜 License

Released under the **GNU General Public License v3.0 (`GPL-3.0`)**.

<br>

<img src="docs/media/divider.svg" width="100%" alt="">

<div align="center">

### Built for calm, distraction-free services

<a href="https://github.com/TahuDocx/presenting-app/stargazers"><img src="https://img.shields.io/badge/⭐_Star_the_repo-F2BB2D?style=for-the-badge&labelColor=0D0B08" alt="Star"></a>&nbsp;
<a href="https://github.com/TahuDocx/presenting-app/fork"><img src="https://img.shields.io/badge/🍴_Fork_it-E11D48?style=for-the-badge&labelColor=0D0B08" alt="Fork"></a>&nbsp;
<a href="https://github.com/TahuDocx/presenting-app/issues"><img src="https://img.shields.io/badge/🐛_Open_an_issue-EC9C14?style=for-the-badge&labelColor=0D0B08" alt="Issues"></a>

<br><br>

**presenting-app** &nbsp;·&nbsp; open-source offline church presentation studio

<sub>Free forever under GPL-3.0 · Windows, macOS &amp; Linux</sub>

</div>
