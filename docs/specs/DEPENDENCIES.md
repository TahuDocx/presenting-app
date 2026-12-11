# DEPENDENCIES.md

The **module dependency contract** for `presenting-app`.
- Architecture ("what & why"): [AGENTS.md](../../AGENTS.md)
- Coding mechanics ("how to write code"): [CONVENTION.md](CONVENTION.md)
- **DEPENDENCIES.md (this file)** — the strict rank rules that keep our single-language TypeScript codebase (`shared` · `main` · `preload` · `renderer` · `remote`) a **provable DAG with zero circular imports** and strict process isolation.

---

## Core Principle

1. **Process Boundary Isolation**:
   - `src/shared/**` (pure TypeScript — zero Node/Electron/DOM APIs) may be imported by **any** process (`main`, `preload`, `renderer`, `remote`).
   - `src/main/**` (Node.js + Electron Main) **never** imports `src/renderer/**` or `src/remote/**`.
   - `src/renderer/**` and `src/remote/**` (Browser/React) **never** import `src/main/**`, `electron`, `fs`, `path`, or `better-sqlite3` — all host access crosses `window.presenter` (`src/preload/index.ts`).
2. **Strictly Lower Rank Within Each Process**:
   - Every file carries a numeric **Rank** (`0..7`) in its top file banner (CONVENTION §2.1).
   - **A file at Rank `R` may import only files of strictly lower rank (`< R`)** (plus `src/shared/**`, which any file may import). This strict `< R` rule applies to `shared/`, `main/`, `preload/`, `renderer/model/`, `renderer/lib/`, and `renderer/render/`.
   - **Renderer views** are strict across layers; the only exception is sibling imports inside `views/ui/` and `views/control/**` (React composition), guarded by `import/no-cycle` + `madge --circular`.
   - Strictly-lower-rank imports cannot form a cycle (`A ↔ B` is mathematically impossible).

---

## 1. Shared Layer (`src/shared/` — Process-Agnostic, Rank 0–1)

| Rank | File | May Import |
|---|---|---|
| **0** | `shared/types.ts` | Nothing — **pure type & constant leaf** |
| **1** | `shared/ipc.ts` | `shared/types.ts` (pure type contract) |
| **1** | `shared/migrate.ts` | `shared/types.ts` — pure JSON `schemaVersion` migrator functions |
| **1** | `shared/lyrics.ts` | `shared/types.ts` — pure `lyrics.txt` parser & serializer (`M3`/`M11`/`M15`/`M24`) |

---

## 2. Main Process (`src/main/` — Node.js + Electron, Rank 0–7)

| Rank | File(s) | May Import |
|---|---|---|
| **0** | `main/infra/error.ts` | `shared/*` — **leaf** |
| **0** | `main/infra/displays.ts` | `shared/types` only — **pure display selection & 16:9 windowed bounds leaf (no `electron`)** |
| **1** | `main/infra/paths.ts` | `main/infra/error`, `shared/*`, Node `path` |
| **1** | `main/infra/ffmpeg.ts` | `main/infra/error`, `ffmpeg-static`, `ffprobe-static`, `child_process` |
| **2** | `main/infra/json.ts` | `error`, `shared/migrate`, Node `fs` (atomic temp-write + rename; owns the self-write map: path → expiry, ~2 s TTL) |
| **2** | `main/infra/logging.ts` | `paths`, `error`, Node `fs` |
| **2** | `main/infra/db.ts` | `paths`, `error`, `better-sqlite3` (connection manager + `user_version` migrations + FTS5 `unicode61 remove_diacritics 2` tokenizer) |
| **2** | `main/infra/windows.ts` | `error`, `shared/*`, `electron` (`BrowserWindow`, `screen`; no app menu, `before-input-event` blocks only unused browser keys) |
| **3** | `main/infra/watcher.ts` | `paths`, `json` (self-write map), `error`, Node `fs.watch` recursive (decided 2026-12-11 instead of `chokidar`; ignores `*.tmp` and existing-directory echoes; emits callback/event; never calls services) |
| **3** | `main/infra/config.ts` | `paths`, `json`, `error`, `shared/*` (`loadMachine`, `loadLibrary`, `saveMachine`, `saveLibrary`) |
| **4** | `main/infra/state.ts` | `shared/*`, `paths`, `config`, `db` (`AppState` container: `OutputState` mirror, `DataPaths`, DB handle, cached `Settings`) |
| **4** | `main/infra/output-window.ts` | `displays`, `state`, `windows`, `shared/*`, `electron` (Audience Output lifecycle & display-change placement) |
| **3** | `main/services/bible.ts` | `shared/*`, `db`, `paths`, `error`, XML parser |
| **3** | `main/services/search.ts` | `shared/*`, `db`, `paths`, `json`, `error` |
| **4** | `main/services/templates.ts` | `shared/*`, `config`, `paths`, `json`, `error` |
| **3** | `main/services/playlists.ts` | `shared/*`, `paths`, `json`, `error` |
| **3** | `main/services/section-types.ts` | `shared/*`, `paths`, `json`, `error` |
| **4** | `main/services/settings.ts` | `shared/*`, `config`, `paths`, `error` |
| **3** | `main/services/media.ts` | `shared/*`, `paths`, `json`, `ffmpeg`, `error` |
| **3** | `main/services/backup.ts` | `shared/*`, `paths`, `json`, `error` |
| **4** | `main/services/storage.ts` | `services/search` *(declared one-way edge §5.2)* + `shared/*`, `db`, `paths`, `json`, `error` |
| **4** | `main/services/presentations.ts` | `services/search` *(declared one-way edge §5.2)* + `shared/*`, `db`, `paths`, `json`, `error` |
| **5** | `main/server/index.ts` | `infra/state`, `infra/config`, `error`, `shared/*`, HTTP + `ws` + `qrcode` |
| **5** | `main/io/ndi.ts`, `main/io/triggers.ts` | `infra/state`, `shared/*`, `error` |
| **6** | `main/ipc/*.ts` | Matching `services/*`, `main/server/*`, `main/io/*`, `infra/state`, `infra/windows`, `infra/output-window`, `infra/error`, `shared/*` |
| **7** | `main/index.ts` | Everything in `main/` (composition root) |

### Main-Process Laws
- **L1 — Downward Only**: `ipc → services → {shared, infra}`. An IPC handler never touches `fs`, `better-sqlite3`, or `ffmpeg` directly — it delegates to a service.
- **L2 — Services Never Touch `infra/state` or `electron`**: IPC handlers extract `DataPaths` / `Database` / `Settings` from `AppState` and pass them explicitly into service functions. Every service in `src/main/services/` runs in the Vitest `main` project (`scripts/test-main.mjs`, `ELECTRON_RUN_AS_NODE=1`) with no Electron APIs.

---

## 3. Preload (`src/preload/index.ts`)

- Imports **only** `electron` (`contextBridge`, `ipcRenderer`) and `src/shared/*` (`ipc.ts`, `types.ts`).
- Exposes `window.presenter` with typed methods matching `PresenterBridge` in `src/shared/ipc.ts`.

---

## 4. Renderer (`src/renderer/` — React + Zustand, Rank 0–7)

| Rank | File(s) | May Import |
|---|---|---|
| **0** | `renderer/lib/format.ts`, `dom.ts`, `resize.ts`, `drag.ts`, `platform.ts` | `shared/*` only — **pure leaf helpers** |
| **1** | `renderer/render/geometry.ts`, `autofit.ts`, `output-diff.ts`, `group-colors.ts`, `transpose.ts` | `shared/*`, `renderer/lib/*` |
| **1** | `renderer/views/ui/*` (all 22 React + Radix primitives) | `renderer/lib/*`, Radix UI, `@tabler/icons-react`, `tokens.css` — **LEAF: zero `model/` or feature imports** |
| **2** | `renderer/model/data/*` (`scripture.ts`, `media.ts`, `playlists.ts`, `presentations.ts`, `stage.ts`, `messages.ts`, `audio.ts`, `capture.ts`, `shortcuts.ts`, `templates.ts`, `errors.ts`, `output.ts`, `windows.ts`) | `shared/*`, `renderer/lib/*`, `window.presenter` |
| **2** | `renderer/render/OutputView.tsx` | `renderer/render/*` helpers, `shared/*`, `renderer/lib/*` — **prop-driven (`muteMedia?`, `isThumbnail?`); NEVER imports `model/stores`** |
| **3** | `renderer/model/stores/settings-store.ts`, `toasts-store.ts`, `output-store.ts`, `history-store.ts` | `model/data/*`, `shared/*`, `window.presenter` |
| **4** | `renderer/model/stores/control-store.ts` | Lower-rank stores (`output`, `settings`, `toasts`, `history`), `model/data/*`, `shared/*`, `window.presenter` |
| **5** | `renderer/views/control/**` (panels, bin, sidebar, inspector, edit, slide-editor, stage-mode, modals) | `views/ui/*`, `render/*`, `model/stores/*`, `model/data/*`, `lib/*`, `shared/*` |
| **6** | `renderer/views/{control,output,stage,confidence,gallery}/*Root.tsx` | Feature views, `WorkspaceLayout` / `PanelRegistry`, `render/*`, `model/stores/*` |
| **7** | `renderer/main.tsx` | Root window components (routes by `?window=` query / `#ui` hash) |

### Frontend Laws
- **F1 — `views/ui` is a strict leaf**: Primitives (`Button`, `ContextMenu`, `TextInput`, `Modal`, …) never import Zustand stores or domain models (`ToastHost` receives `Toast[]` via props; a thin wrapper in `ControlRoot` connects `useToastsStore`). Sibling imports inside `views/ui/` and `views/control/**` (React composition) are allowed.
- **F2 — `render/` never imports `model/stores`**: `<OutputView state={outputState} />` is 100% prop-driven so Audience Output windows, Control inline preview, and slide thumbnails execute identical code.
- **F3 — `model/data` never imports `model/stores`**: Data modules are pure parsers and typed IPC callers; Zustand stores orchestrate state transitions.
- **F4 — Only `control-store` composes other stores**: `output-store`, `settings-store`, `toasts-store`, and `history-store` never import `control-store`.

### Remote SPA (`src/remote/` — Browser/React)

| Rank | File(s) | May Import |
|---|---|---|
| **0..N** | `remote/**` | `src/shared/*`, `tokens.css`, React — **never** desktop `renderer/views/ui/`, `renderer/**`, or `main/**` |

---

## 5. Known Cycle Risks & Canonical Cuts

1. **`paths ↔ config` Bootstrap (`M0`)**:
   - Solved via two-phase startup in `src/main/index.ts`: (1) `paths.getAppDataDir()` → (2) `config.loadMachine(app_data_dir)` via `infra/json` → (3) `DataPaths.resolve(app_data_dir, machine.libraryFolder)` → (4) `config.loadLibrary(data_paths)`. `paths` depends only on `error`.
2. **`storage/presentations ↔ search` (`M3` / `M15` / `M23.2`)**:
   - `storage.saveSong` and `presentations.savePresentation` call `search.indexItem(...)` (`Rank 4 → Rank 3`).
   - `search.reindexAll` walks `songs/` and `presentations/` reading raw `.txt`/`.json` via `infra/json` + `fs` directly — it **never** imports `storage` or `presentations`.
3. **Single Lyrics Parser (No Drift)**:
   - Structured lyric section/slide parsing lives in **one place**: `src/shared/lyrics.ts` (Rank 1, pure TS). Both `src/renderer/` and `src/main/services/search.ts` import it so FTS5 indexes clean lyric text without `[Section]`, `[Chord]`, or `@note:`/`@dwell:` directives, while `src/main/services/storage.ts` performs atomic file IO and slug derivation.
4. **Cross-Window Runtime Dataflow (IPC Events, Not Imports)**:
   ```text
   control-store ──► output-store ──(IPC output:broadcast)──► main/infra/state (mirror)
                                                                    │
                     ┌───────(IPC output:state)─────────────────────┼───────(WS push)──────► remote SPA
                     ▼                                              │
          output-N / stage / confidence                             ▲
          (pure render sinks — NEVER emit state back)               │
                                                                    │
   remote SPA ──(WS cmd)──► main/server ──(IPC remote:command)──► control-store action
   ```

---

## 6. Mechanical Enforcement (CI Hard Fail)

- **ESLint**: `eslint-plugin-import` (`import/no-cycle`) + `no-restricted-imports` zones enforcing Process Isolation (`main` vs `renderer` vs `remote`) and Frontend/Backend Laws (`L1`, `L2`, `F1–F4`).
- **Madge**: `npx madge --circular --extensions ts,tsx src` runs in `npm run check:deps` (0 cycles allowed).
- **Code Review**: Every file's top banner declares its `Layer` and `Rank`; any import from `Rank >= self` is rejected immediately.
