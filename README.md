# presenting-app

An open-source (`GPL-3.0`), **100% offline-first**, cross-platform (**Windows, macOS, and Linux**) church presentation studio in the class of **ProPresenter 7, EasyWorship, and FreeShow**.

> **Status: Pre-implementation (Specification Complete).** Build starts at milestone **`M0`** in [PLAN.md](docs/specs/PLAN.md).

---

## Highlights

- **ProPresenter-Style Studio Console** — Integrated dark titlebar & menubar (`File · Edit · View · Presentation · Window · Help`), Left Libraries + Service Playlists, Center Slides Grid / Rich Editor, Right Live 16:9 Monitor + Transport + Inspector, and a collapsible Bottom Bin (`Media · Bible · Audio · Templates · Timers`) — engineered to evolve into full OBS/Adobe-style dockable & floating panels (`M38.2`).
- **True Native-Desktop Ergonomics (Never Like a Website)** — Zero browser `Copy/Paste/Inspect` popups, zero accidental UI text highlighting, zero `F5` page reloads. Every slide, song, verse, media clip, playlist item, canvas layer, and text input features a fast, portaled dark `<ContextMenu>` with icons, submenus, and keyboard shortcuts.
- **Songs, Rich Presentations & Quick Slides** — Plain-text `lyrics.txt` songs with section arrangements, plus free-form **Presentations** (sermons, announcements, liturgy), a full **Rich Slide Editor** (text, shapes, images, media, timers, per-slide overrides), and one-keystroke **Quick Text Slides**.
- **Out-of-the-Box Offline Media, Fonts & Bibles** — Bundled **FFmpeg/FFprobe** automatically probes and transcodes `.mov`, ProRes, MKV, and HEVC videos locally; ships with a curated **offline presentation font suite** and **pre-built SQLite FTS5 Bibles** (`KJV` + `WEB`) with translation-driven book names.
- **Multi-Screen Live Output** — Independent Audience `Output(s)`, presenter `Stage`, and musician `Confidence` displays on a fixed `1920×1080` fractional stage where **Preview == Output**, with per-layer transitions that never re-animate unchanged backgrounds.
- **Live-Service Reliability** — Full **Undo/Redo** stack, debounced **Autosave**, automatic rotating **Backups**, non-blocking error toasts, and **Crash Recovery** on relaunch.
- **PIN-Gated LAN Phone Remote** — Built-in local HTTP + WebSocket server with QR pairing so operators or pastors can drive slides, overlays, and playlists over Wi-Fi without internet access.

---

## Tech Stack

- **Runtime & Shell**: **Electron** (`electron-vite`) — single identical Chromium + Skia GPU compositor across Windows, macOS, and Linux.
- **Language**: **100% TypeScript** across Main process, Preload bridge, Desktop Renderers, and Wireless Remote SPA.
- **UI & State**: **React 19** + **Zustand** stores + **Radix UI** portaled overlays + **`@tabler/icons-react`**.
- **Design System**: **FigCraft** (`figcraft-cli` on PATH, or `.tools/figcraft-cli.exe`, gitignored — download the FigCraft release binary into `.tools/` once) — authored offline in git (`design/presenting-app.figcraft`), automated via `figcraft-cli` / `figcraft-cli mcp` and `figcraft.connect.json`.
- **Local Engine**: **`better-sqlite3`** (FTS5 accent/case-insensitive search & Bibles), **`ffmpeg-static` / `ffprobe-static`**, **`chokidar`**, **`ws`**.

---

## Commands (Once `M0` Scaffolds)

```sh
npm run dev              # Launch Electron studio in development
npm run build            # Typecheck + bundle main, preload, renderer, and remote
npm run test             # Run Vitest unit & component suites (main + renderer)
npm run test:e2e         # Run Playwright multi-window Electron E2E suite
npm run check:deps       # Verify 0 circular imports (madge)
npm run package:win      # Build Windows installer
npm run package:mac      # Build macOS universal .dmg
npm run package:linux    # Build Linux AppImage / .deb
```

---

## Project Documentation

| Document | Role |
|---|---|
| [AGENTS.md](AGENTS.md) | Contributor & AI agent guide, architecture invariants, and TDD milestone ritual |
| [PLAN.md](docs/specs/PLAN.md) | Full build plan (`M0`–`M44`), data model, and MVP milestone cut |
| [PHASES.md](docs/specs/PHASES.md) | Phase-by-phase goals, verification gates, non-focus boundaries, and Phase Gate review log |
| [PRODUCT.md](docs/specs/PRODUCT.md) | Users, studio positioning, anti-references, and UX principles |
| [DESIGN.md](docs/specs/DESIGN.md) | FigCraft workflow, workspace anatomy, dark/amber tokens, context-menu spec, and 22 UI primitives |
| [CONVENTION.md](docs/specs/CONVENTION.md) | Naming, 3-layer file/function/group comments, `IpcResult` error handling, and commits |
| [DEPENDENCIES.md](docs/specs/DEPENDENCIES.md) | Rank-based module import DAG and process-isolation laws |
| [STATUS.md](docs/tracking/STATUS.md) | Milestone progress log (`Next: M0`) |
| [TEST_CASES.md](docs/tracking/TEST_CASES.md) | Living `[auto]`, `[auto-e2e]`, and `[manual]` verification tracker |
| [WORKLOG.md](docs/tracking/WORKLOG.md) | Detailed append-only log of every decision, addition, edit, and fix |
| `docs/history/` | Pre-`M0` archives: [DOCS_REVIEW.md](docs/history/DOCS_REVIEW.md), [PLAN-pre-m0-decisions.md](docs/history/PLAN-pre-m0-decisions.md), [PLAN-design-fixes.md](docs/history/PLAN-design-fixes.md), [AAR-design-fixes.md](docs/history/AAR-design-fixes.md) |

---

## License

**GNU General Public License v3.0 (`GPL-3.0`)**.
