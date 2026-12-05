# CONVENTION.md

Mechanical coding conventions for `presenting-app` — naming, comments, error envelopes, tests, schema migrations, and commits.
- Architecture & workflow ("what & why"): [AGENTS.md](../../AGENTS.md)
- Import graph & layer ranks ("what imports what"): [DEPENDENCIES.md](DEPENDENCIES.md)
- Visual & interaction system: [DESIGN.md](DESIGN.md)

**Stack**: **100% TypeScript** (**Electron** Main/Preload + **React 19** Desktop Renderer & Wireless Remote SPA). One language end-to-end: **never fight `prettier` or `eslint`**. When this doc and the formatter disagree, the formatter wins.

---

## 1. Naming

| Concept | Convention | Example |
|---|---|---|
| Local variable / parameter | `snake_case` | `slide_count`, `next_state`, `edited_slide` |
| Property / object field / React prop / JSON key / store field | `camelCase` (external contract: DOM, React, IPC, persisted JSON) | `maxLinesPerSlide`, `schemaVersion`, `muteMedia` |
| Function / method / hook | `camelCase` (`use*` for hooks) | `parseLyrics()`, `useControlStore()` |
| Boolean | Assertion prefix (`is`, `has`, `can`, `should`), case per row above | `is_live` (variable), `hasOutputWindow` (field), `canUndo` (field) |
| Type / interface / union / class | `PascalCase` | `SongMeta`, `OutputState`, `ShowState` |
| Constant | `SCREAMING_SNAKE_CASE` | `DEFAULT_REMOTE_PORT`, `DESIGN_CANVAS_WIDTH` |
| React component file | `PascalCase.tsx` | `OutputView.tsx`, `SlideEditor.tsx` |
| Non-component TypeScript file | `kebab-case.ts` | `control-store.ts`, `section-types.ts` |
| Directory | `kebab-case` | `views/ui/`, `model/stores/` |
| IPC `invoke` channel | `domain:action` (`kebab:camel`) | `songs:save`, `media:transcode`, `windows:toggle` |
| IPC broadcast event channel | `domain:event` (`kebab:kebab`) | `output:state`, `library:changed`, `stage:layout` |

- **Variable case is lint-enforced**: `@typescript-eslint/naming-convention` — `variable` and `parameter` → `snake_case` (`UPPER_CASE` also allowed for `const` constants); `function` → `camelCase`, React components `PascalCase`; function-typed `const` variables (arrow helpers, React components, Zustand `use*Store` hooks) use a `variable` selector with `types: ['function']` allowing `camelCase` / `PascalCase`; destructured names keep the source key's case (`const { muteMedia } = props` is allowed), as do names that must match a library API.
- **Type-only imports**: Always use `import type { ... }` for types (`verbatimModuleSyntax` / ESLint enforced).
- **`<slug>` strings**: ASCII-folded (diacritics stripped), lowercase, `-`-joined, collision suffixes `-2`, `-3`. Slugs remain immutable once created even if the display title changes.
- **Role over data structure**: Name variables `slides`, not `slideArray`; `monitors`, not `monitorList`.
- **Platform-aware shortcuts**: Display `Cmd` (`⌘`) on macOS and `Ctrl` on Windows/Linux via `lib/platform.ts` (`formatShortcut`), never hardcoded `"Ctrl+"` strings in menus/tooltips.

---

## 2. Three-Layer Comments

Every file carries three comment tiers so readers and agents see architectural placement and intent immediately.

### 2.1 File Banner (Top of Every `.ts` / `.tsx` File)
Names the **module path**, **layer**, **dependency rank** (from [DEPENDENCIES.md](DEPENDENCIES.md)), **role**, and **invariants**.

```ts
/**
 * main/services/storage -- Song filesystem CRUD and slug derivation.
 * Layer: main/services  Rank: 4  (ipc -> [services] -> shared/infra)
 * Invariant: songs/<slug>/lyrics.txt is canonical; library.sqlite FTS5 is a rebuildable index.
 */
```

```tsx
/**
 * renderer/render/OutputView -- Fixed 1920x1080 fractional stage renderer.
 * Layer: renderer/render  Rank: 2  (prop-driven; NEVER imports model/stores)
 * Invariant: Preview == Output; Audience windows, inline preview, and thumbnails all render this component.
 */
```

### 2.2 Function / Component Banner
Every exported or non-trivial internal function/component gets a concise JSDoc block stating **what it does**, non-obvious **params/returns**, and **side effects / errors**.

```ts
/**
 * Broadcast the next OutputState to Main mirror and all open secondary windows.
 * Side effect: increments `rev` and sends `output:broadcast` over preload IPC.
 */
export function broadcastOutputState(next: Omit<OutputState, 'rev'>): void { ... }
```

### 2.3 Group Comments Inside Functions
Prefix logical code blocks with *why* (tradeoffs, live-service safety, OS quirks) — never narrate obvious syntax (`// increment index`).

```ts
// Live-edit safety: editing the currently projected slide updates the editor buffer
// only; Audience Output stays untouched until the operator re-selects the slide.
if (active_slide_id === edited_slide.id) {
  markPendingLiveCommit(edited_slide.id);
}
```

---

## 3. IPC & Error Handling Contract (`IpcResult<T>`)

 Electron `ipcMain.handle` throws serialize poorly across the structured-clone boundary (stripping custom fields). Instead, **every IPC `invoke` command returns a typed `IpcResult<T>` envelope** (`src/shared/types.ts`):

```ts
export interface AppError {
  code:
    | 'IO_ERROR'
    | 'NOT_FOUND'
    | 'CORRUPT_DATA'
    | 'SCHEMA_TOO_NEW'
    | 'LIBRARY_LOCKED'
    | 'FFMPEG_FAILED'
    | 'INVALID_INPUT'
    | 'UNAUTHORIZED'
    | 'RATE_LIMITED'
    | 'PORT_IN_USE'
    | 'INTERNAL';
  message: string;
  detail?: string;
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: AppError };
```

- **Main process (`src/main/`)**: Never let an unhandled exception escape an IPC handler. Wrap handlers with `handleIpc(fn)` so unexpected errors log to `appData/logs` and return `{ ok: false, error }`.
- **Preload (`src/preload/index.ts`)**: Expose strictly typed methods on `window.presenter` via `contextBridge.exposeInMainWorld`. **Never** expose raw `ipcRenderer` to the renderer.
- **Renderer (`src/renderer/`)**: Unwrap `IpcResult<T>` in `model/data/*` or store actions; surface failures via `toastAppError(error)` (**non-blocking bottom-right toast + log entry — never `window.alert()` or blocking modals mid-service**).

---

## 4. Desktop Ergonomics Rules (Code-Level Enforcement)

1. **No Raw HTML Controls in Feature Views**: Feature components under `views/control/**` must compose `views/ui/*` primitives (`Button`, `IconButton`, `TextInput`, `Select`, `ContextMenu`, `Modal`, …) — never ad-hoc `<button>` or `<input>` elements.
2. **No Browser Context Menu or Reload Leakage**: Never call `window.location.reload()` in production code; every interactive item row/card and text field must bind a `<ContextMenu>` from `views/ui/ContextMenu.tsx`.
3. **Deep-Import or Tree-Shake Icons**: Import Tabler icons cleanly so Vitest test startup remains sub-second; never pull the entire un-tree-shaken icon barrel into unit tests.
4. **Panel Isolation**: Workspace panels read Zustand stores and register in `PanelRegistry`; never hardcode viewport `100vw`/`100vh` assumptions inside a panel so panels work both docked (`M1`) and torn off into floating windows (`M38.2`).

---

## 5. Testing (`Vitest` + `Playwright`)

- **Test-first (TDD)** for all pure logic, parsers, schema migrators, diffing, geometry, auto-shrink, undo/redo commands, backend services, and UI primitives.
- **Mirrored test directories** under `tests/`:
  - `tests/main/services/storage.test.ts`, `tests/main/services/bible.test.ts`, `tests/main/infra/paths.test.ts` (run via `scripts/test-main.mjs`, which spawns Electron with `ELECTRON_RUN_AS_NODE=1` and the Vitest `main` project so `better-sqlite3` uses the Electron ABI; real temp dirs). Renderer tests stay on plain Node.
  - `tests/renderer/model/lyrics.test.ts`, `tests/renderer/stores/control-store.test.ts`, `tests/renderer/ui/ContextMenu.test.tsx` (`jsdom` + `@testing-library/react` + `@testing-library/user-event`).
  - `tests/e2e/present-loop.spec.ts` (`@playwright/test` `_electron` driving real Electron windows).
- Test names describe observable behavior: `folds_diacritics_and_case_when_searching_lyrics`, `opens_dark_context_menu_on_right_click_without_native_popup`.
- Keep [TEST_CASES.md](../tracking/TEST_CASES.md) updated whenever tests are added or run.

---

## 6. Data, Persistence & Schema Versioning

- **Atomic writes**: `src/main/infra/json.ts` writes to `<file>.tmp` and renames atomically so power loss mid-save never leaves half-written JSON.
- **`schemaVersion` everywhere**: Every persisted `.json` file includes `"schemaVersion": <number>`. Shape changes require an ordered pure migrator in `src/shared/migrate.ts` (tested in Vitest), parallel to SQLite `PRAGMA user_version` migrations in `src/main/infra/db.ts`.
- **Machine vs Portable Settings**: Monitor IDs, window geometry, `libraryFolder`, and LAN port go in `settings.machine.json` (`appData`); themes, templates, `mediaFolder`, and presentation behavior defaults go in `settings.library.json` (`libraryFolder`).

---

## 7. Commits

Follow **[Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)**:
- Allowed types: `feat` · `fix` · `refactor` · `test` · `docs` · `chore` · `perf` · `build` · `ci` · `style` · `revert`.
- Scope = milestone or module (`feat(M5): add bundled ffmpeg transcode pipeline`, `fix(output): preserve background layer during lyric clear`).
- Imperative lowercase description, ≤ 100 chars per line, optional body explaining *why*, `Refs: Mx` footer.
- Never commit or push until the user confirms verification is complete.
- Detail audit trail: record every decision, addition, edit, and fix in [WORKLOG.md](../tracking/WORKLOG.md) (with date/time, category, feature/function, problem/request, goal, details, gaps still existing, why the gap, positives, and next steps) so details omitted from concise commit messages are never lost.
