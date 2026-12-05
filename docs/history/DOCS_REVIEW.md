# DOCS_REVIEW.md

Combined pre-`M0` review of all spec docs, 2026-12-05. Merges two independent reviews (**A** = Claude `DOCS_REVIEW.md`,
**B** = parallel session `DOC_REVIEW.md`, now deleted) plus four items found in the `agy` design discussion (**C**).
Every finding is resolved by a decision in [PLAN-pre-m0-decisions.md](PLAN-pre-m0-decisions.md); that file holds
the canonical wording. Line references below point to the docs **as they were before** the decisions were applied.

Facts were checked against disk, `figcraft-cli 0.18.1`, and computed WCAG contrast ratios.

Severity: **Breaks code** = bugs or rework if `M0` starts unfixed · **Contradiction** = docs disagree ·
**Stale** = out of date · **Gap** = missing spec · **Rule** = conflicts with the user's global rules.

---

## 1. Breaks Code

- [x] **1.1 `before-input-event` lockdown kills the app's own shortcuts** (A, B) → **D1**
  - Where: PLAN.md:63, :279; PHASES.md:37; STATUS.md:14.
  - `event.preventDefault()` in `before-input-event` also stops the page's `keydown`. Blocking `F5` and `Ctrl/Cmd+F`
    there breaks `M6` (Countdown) and `M15` (library search).
  - Fix applied: default menu removed; only unused browser keys (`Ctrl/Cmd+R`, `Ctrl/Cmd+Shift+R`, `Ctrl/Cmd+P`, zoom)
    blocked. B's alternative "forward keys over IPC" was rejected: it bypasses the renderer's input-focus guard.
- [x] **1.2 `Ctrl/Cmd+Shift+Q` is macOS Log Out** (A) → **D2**
  - Where: PLAN.md:369; PHASES.md:78. Fix applied: Quick Text Slide = `Ctrl/Cmd+Shift+T` (no collision found).
- [x] **1.3 Electron security baseline unspecified** (A, B) → **D3**
  - No `contextIsolation`/`sandbox`/`nodeIntegration` flags, CSP, `will-navigate` or `setWindowOpenHandler` block.
  - Fix applied: all mandated in `M0` and in AGENTS.md invariants.
- [x] **1.4 No local-media protocol; `file://` breaks video seeking** (A, B) → **D3**
  - Where: PLAN.md:116-118. `file://` fails from the Vite dev origin and gives no HTTP Range (`206`) for `<video>` seek/loop.
  - Fix applied: `protocol.handle('media', …)` with `206` Range support and allow-listed roots.
- [x] **1.5 `better-sqlite3` ABI conflict; ffmpeg inside `.asar`** (B) → **D4**
  - Where: PLAN.md:29; CONVENTION.md:122. One native build cannot serve both system Node (Vitest) and Electron;
    `ffmpeg-static` cannot be spawned from inside `app.asar`.
  - Fix applied: `postinstall` `install-app-deps`; `tests/main/` via `scripts/test-main.mjs` (`ELECTRON_RUN_AS_NODE=1`,
    `pool: 'forks'`); `asarUnpack` + `app.asar.unpacked` path rewrite. B's "pin matching Node/Electron ABI" was rejected:
    Electron's `NODE_MODULE_VERSION` rarely matches a Node LTS. **Unproven on Windows until the `M0` smoke test.**
- [x] **1.6 Video audio plays in every `<OutputView />` at once** (B) → **D6**
  - Where: PLAN.md:150, :159. Fix applied: `muteMedia?` (default `true`) and `isThumbnail?` props; Control's single
    Web Audio host plays live audio.
- [x] **1.7 Countdown ticks every second over IPC and WebSocket** (B) → **D9**
  - Where: PLAN.md:247, :372-374. Fix applied: `OutputState.timers: TimerState[]` with anchor timestamps; every window
    computes display time locally.
- [x] **1.8 JS function cannot be an FTS5 tokenizer** (B) → **D10**
  - Where: PLAN.md:29, :404. Fix applied: `tokenize = 'unicode61 remove_diacritics 2'` + NFC query normalization.
- [x] **1.9 Autosave triggers the file watcher mid-edit** (B) → **D11**
  - Where: PLAN.md:339, :382. Fix applied: watcher ignores `*.tmp` and checks a self-write map owned by `infra/json.ts`.
- [x] **1.10 Light theme fails PRODUCT.md contrast rule (≥ 3:1)** (A) → **D14**
  - Where: DESIGN.md:115, :124 vs PRODUCT.md:46-47.

    | Pair | Before | After |
    |---|---|---|
    | Light `text/muted` on `#FFFFFF` | `#ACA59A` 2.44 (fail) | `#81796A` 4.31 |
    | Light `text/muted` on `bg/surface` `#FAFAF9` | 2.34 (fail) | 4.13 |
    | Light `ring/focus` on `#FFFFFF` | `#F59E0B` 2.15 (fail) | `#B45309` 5.02 |
    | Dark `text/muted` on `bg/base` / `bg/surface` | 3.99 / 3.48 | unchanged |
    | Dark `ring/focus` on `bg/base` | 9.75 | unchanged |

  - Fix applied in DESIGN.md **and** in `design/presenting-app.figcraft` (`variable.set`, verified by export).

## 2. Contradictions & Spec Drift

| # | Topic | Conflict (before) | Source | Resolved by |
|---|---|---|---|---|
| 2.1 | Rank law | Same-rank imports in DEPENDENCIES.md (`paths`/`ffmpeg` → `error`, `state`/`templates`/`settings` → `config`, `shared/ipc` → `types`, `views/ui` and `views/control` siblings) violate "import only `< R`" | A, B | **D5**: 11 files re-ranked (incl. `watcher` 2→3); sibling imports allowed only inside `views/ui/` and `views/control/**` |
| 2.2 | Wrong section ref | DEPENDENCIES.md:55-56 cite `§4.2`; cycle-cut section is `§5.2` | B | **D5** |
| 2.3 | `src/remote/` rules | No rank table | A, B | **D5**: imports only `src/shared/*` + `tokens.css` |
| 2.4 | File names | `outputDiff.ts`, `groupColors.ts` vs `kebab-case.ts` rule | B | **D19** |
| 2.5 | Remote IPC channel | `remote:command` vs `remote:cmd` vs "Control Event" | A, B | **D19**: `remote:command` |
| 2.6 | IPC envelope name | Heading `Result<T, AppError>` vs type `IpcResult<T>` | A | **D19** |
| 2.7 | `AppError.code` | No `UNAUTHORIZED`, `RATE_LIMITED`, `PORT_IN_USE` for `M18` | B | **D15** |
| 2.8 | `radius/md` | `8px` (DESIGN.md:72) vs `6` (DESIGN.md:141); FigCraft has `6.0` | A, B | **D14**: `6px` |
| 2.9 | Bottom Bin tabs | `Timers` missing in README.md:11, PLAN.md:138, :465 | A, B | **D13**: `Media · Bible · Audio · Templates · Timers` |
| 2.10 | Text-input context menu | `Paste as Plain Text` vs `Paste Plain Text`; `Undo/Redo` missing in `M0.2` | A | **D19**: one list `Undo · Redo · Cut · Copy · Paste · Paste as Plain Text · Select All` |
| 2.11 | `F5` meaning | Countdown *start* (PLAN.md:334) vs *pause* (DESIGN.md:61) | A | **D2**: Start/Pause toggle, `Shift+F5` Reset |
| 2.12 | Verify commands | Milestone Ritual step 4 omits `test:e2e` | A | **D19**: run it when the milestone has `[auto-e2e]` items or touches windows/IPC, and at Phase Gates (agy objection: not every milestone) |
| 2.13 | Layer-clear names | `content` (code) vs "Slide" (UI) | A | **D19**: mapping stated once |
| 2.14 | FigCraft "Initialize/Author" | `M0`/`M0.2`/`M1` tell agents to create a design file that is already done | A, B | **D16**: "Verify & sync from the existing `.figcraft`" |
| 2.15 | Settings | `Media` tab missing from `M11` list; `autoShrinkMinPt`, `mediaClickBehavior` missing from `settings.library.json` | A, B | **D15** |
| 2.16 | Code Connect | `@/views/ui` alias undocumented; `<Tabs style={style} />` collides with React's `style` prop | B | **D16**: `@/` → `src/renderer/` in `M0`; template now `<Tabs variant={style} />`; `state={state}` stays (legal React prop) |

## 3. Stale Content

- [x] **3.1 Node count** (A): STATUS.md said 2,896 nodes; `figcraft-cli info` reported 4,309 → **D16/D19**.
- [x] **3.2 Stray `design/presenting-app.updated.figcraft`** (A, B): older (11-27, 3,530 nodes) than the main file
  (11-28, 4,309 nodes) → **D16**: deleted.
- [x] **3.3 COMMAND_CHEATSHEET.md** (A, B): referenced missing `design\base.figcraft` and a session scratch path → **D19**.
  A's flag on raw canvas hex `#14120E` was withdrawn: DESIGN.md's no-raw-hex rule covers React components, not the
  FigCraft canvas.
- [x] **3.4 Typos and headings** (A, B): "Phases 4–9" heading covers Phase 10; `fulloffline` at PLAN.md:377 → **D19**.
- [x] **3.5 TEST_CASES.md commands** (B): table omitted `typecheck` and `lint` → **D19** (also added `test:main`).

## 4. Gaps

- [x] **4.1 Data model holes** (A): no fields for `Flagged` or collections; `PresentationSection` undefined → **D15**
  (`Flagged` runtime-only; `collections: string[]` persisted; `PresentationSection = { label, type, slides }`).
- [x] **4.2 Machine-specific paths** (A, B): `C:\Users\yahuariel\…` and `file:///C:/Users/…` in README, DESIGN, PLAN,
  AGENTS → **D19**: `figcraft-cli` on PATH or `.tools/figcraft-cli.exe` (gitignored) + install note.
- [x] **4.3 No git repo** (A) → `git init` done (branch `main`, nothing committed).
- [x] **4.4 Remote uses plain HTTP/WS** (A) → **D18**: documented LAN trust boundary, interface picker, "Revoke all
  remote sessions".
- [x] **4.5 Bible build provenance** (B) → **D17**: `scripts/build-bibles.ts` + documented public-domain sources.

## 5. Found in the `agy` Discussion (Neither Review Had These)

- [x] **5.1 Song per-slide overrides vs canonical `lyrics.txt`** (C) → **D7**: a position key would silently move an
  override to the wrong slide after a re-split. Per-slide `elements` now only in Presentations and Templates; songs get
  "Convert to Presentation…"; song `notes`/`dwellMs` become `@note:`/`@dwell:` lines in `lyrics.txt` (`\@` escape).
- [x] **5.2 Per-screen templates in pure render-sink windows** (C) → **D8**: `OutputState.screenOverrides`.
- [x] **5.3 Close-backup size** (C) → **D12**: text/JSON only; media and Bibles excluded.
- [x] **5.4 `PanelRegistry` granularity** (C) → **D13**: leaf panels registered from `M1`.

## 6. Conflicts With the User's Global Rules

- [x] **6.1 Variable naming** (A) → **D20**: user chose the global `snake_case` for local variables and parameters;
  properties, React props, store fields, and JSON keys stay `camelCase`. Remaining deviations (JSDoc form, docstring
  scope, file banners) recorded in [CLAUDE.md](../../CLAUDE.md) "Convention deviations".
- [x] **6.2 PLAN.md / PHASES.md duplication** (A) → **D19** (partial): PHASES.md keeps one-line milestone titles; the
  keybindings, file names, and tab lists that contradicted PLAN.md were removed. A's suggestion to cut PHASES to bare
  links was rejected: AGENTS.md makes PHASES.md the standalone Phase Gate sheet.

## 7. Not Checked

- Generator scripts (`design/scripts/gen_*.py`) and script JSON files.
- Visual render of `design/presenting-app.figcraft` beyond `figcraft-cli info` and variable values.
- `figcraft-cli connect publish` with the updated `figcraft.connect.json`.
- D4 test setup on Windows (the `M0` smoke test proves it).
