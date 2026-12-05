# Plan: Apply pre-M0 decisions D1–D23 to the spec docs
Date: 2026-12-05. Status: done

Goal: every spec doc states the 23 decisions below, with no remaining contradiction between docs.
Done when: a fresh-eyes review finds no doc that contradicts a decision below, and
`grep -rn -E "remote:cmd|outputDiff|groupColors|Shift\+Q|fulloffline|Phases 4–9|C:\\\\Users\\\\yahuariel|2,896|base\.figcraft"`
over the `.md`/`.json` docs returns nothing (except this plan, `WORKLOG.md`, `DOCS_REVIEW.md`).
Constraints: docs only, no source code exists yet. Keep each file's existing structure, tone, and
Markdown style. Smallest edit that states the decision; no new sections unless a decision needs one.
Never touch `WORKLOG.md`, `DOCS_REVIEW.md`, `CLAUDE.md`, this file (main thread owns them).

Facts:
- `radius/md` = 6 in `design/presenting-app.figcraft` (VariableID:124): verified.
- Light `neutral/50` = `#FAFAF9`, matches `DESIGN.md:93`: verified.
- Light `text/muted` now aliases `neutral/500` `#81796A` (4.13:1 on `#FAFAF9`, 4.31:1 on white) and Light
  `ring/focus` aliases `amber/700` `#B45309` (5.02:1 on white) in the `.figcraft` file: applied and verified 2026-12-05.
  Dark `text/muted` initially aliased `neutral/500`, and was subsequently updated to `neutral/400` in `PLAN-design-fixes.md`; Dark `ring/focus` unchanged.
- `design/presenting-app.updated.figcraft` was older (11-27, 3,530 nodes) than the main file (11-28, 4,309 nodes): deleted.
- Lyrics syntax today: headers, `[Section]`, blank-line split, inline `[Chord]` only (`PLAN.md:94`, `:312`): verified.
- Source review with line refs: `DOCS_REVIEW.md` (both reviews merged there 2026-12-05; this plan overrides it).

## Decisions (canonical wording; use these exact names and values)

- **D1 Shortcut lockdown:** remove the default Electron menu (`Menu.setApplicationMenu(null)` on Win/Linux; a
  minimal macOS menu with no `reload`/`forceReload`/`toggleDevTools`/zoom/find roles). `before-input-event`
  blocks only unused browser keys (`Ctrl/Cmd+R`, `Ctrl/Cmd+Shift+R`, `Ctrl/Cmd+P`, zoom `Ctrl/Cmd +/-/0`);
  it never `preventDefault`s `F5` or `Ctrl/Cmd+F`, which reach the renderer's shortcut handler.
- **D2 Keys:** `F5` = Countdown Start/Pause toggle; `Shift+F5` = Reset. Quick Text Slide = `Ctrl/Cmd+Shift+T`
  (replaces `Ctrl/Cmd+Shift+Q`, which is macOS Log Out). If `Ctrl/Cmd+Shift+T` is already bound elsewhere, report it, don't guess.
- **D3 Security baseline (M0):** every `BrowserWindow`: `contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`; a strict CSP; `will-navigate` blocked and `setWindowOpenHandler` → deny. Local media loads via
  `protocol.handle('media', …)` with HTTP `206` Range support and allow-listed root paths (library + media folders).
- **D4 Native modules & ffmpeg:** `postinstall` runs `electron-builder install-app-deps` (one Electron-ABI
  `better-sqlite3`). `tests/main/` runs through `scripts/test-main.mjs`, which spawns Electron with
  `ELECTRON_RUN_AS_NODE=1` and Vitest project `main` (`environment: 'node'`, `pool: 'forks'`; fallback
  `singleFork: true`). Renderer tests stay on plain Node (jsdom). Packaging: `asarUnpack` for
  `ffmpeg-static`/`ffprobe-static`, and `infra/ffmpeg.ts` rewrites `app.asar` → `app.asar.unpacked` in the binary path.
  M0 smoke test proves this on Windows; if it fails, fall back to `@electron/rebuild` + a Node rebuild for `test:main`.
- **D5 Ranks:** strict `< R` for `shared/`, `main/`, `preload/`, `renderer/model/`, `renderer/lib/`, `renderer/render/`.
  Re-rank: `shared/ipc.ts` 0→1; `main/infra/error.ts` 1→0; `main/infra/state.ts` 3→4; `main/services/templates.ts` 3→4;
  `main/services/settings.ts` 3→4; `main/server/index.ts` 4→5; `main/io/ndi.ts` 4→5; `main/io/triggers.ts` 4→5;
  `main/ipc/*.ts` 5→6; `main/index.ts` 6→7; `main/infra/watcher.ts` 2→3 (added in execution: it imports the
  self-write map owned by `infra/json.ts`, rank 2). Renderer: strict `< R` across layers; inside `views/ui/` and
  `views/control/**` sibling imports (React composition) are allowed, guarded by `import/no-cycle` + `madge --circular`.
  Fix `§4.2` → `§5.2` refs. Add a `src/remote/` table: may import `src/shared/*` and `tokens.css` only (never desktop `views/ui/`).
- **D6 OutputView props:** `<OutputView muteMedia?: boolean (default true) isThumbnail?: boolean />`. `isThumbnail`
  renders a static poster frame, no autoplay `<video>`. Live media audio plays only through Control's single Web Audio host.
- **D7 Per-slide edits:** M23 per-slide `elements` overrides apply to Presentations (`presentation.json`, keyed by stable
  `Slide.id`) and Templates only. Songs stay template-driven from `lyrics.txt`; add a "Convert to Presentation…" action.
  Song `notes` (M24) and `dwellMs` (M24.1) are inline `lyrics.txt` directives on their own line: `@note: <text>` and
  `@dwell: <ms>`, stripped from output like `[Chord]`; a lyric line that starts with a literal `@` is written `\@`.
  Parser + serializer spec of M24/M24.1 must say this. Remove `elements?` from the Song `Slide` data model line
  (Presentation slides keep it).
- **D8 Per-screen output:** `OutputState.screenOverrides?: Record<string /* screen id */, { template?: Template;
  background?: BackgroundSpec | null; safeAreaPct?: number }>`, resolved by Control. Each `output-N` window merges its own slice
  before rendering `<OutputView />`. Secondary windows stay pure render sinks (no disk/IPC lookups).
- **D9 Timers:** `OutputState.timers: TimerState[]` replaces `countdown?: CountdownState`.
  `TimerState = { id, kind: 'countdown' | 'countdownTo' | 'elapsed' | 'clock', status: 'idle' | 'running' | 'paused' | 'done',
  startedAtEpochMs?, targetEpochMs?, durationMs?, pausedRemainingMs?, showOnOutput: boolean, showOnStage: boolean, endMessage? }`.
  Every window/remote computes the display time locally from these anchors; no per-second tick IPC/WS.
  MVP (M10/M13) ships the fixed built-in timer rows; user-created N-timer CRUD is post-MVP.
- **D10 Search:** FTS5 tables use `tokenize = 'unicode61 remove_diacritics 2'`; queries are NFC-normalized in JS.
  No custom SQLite function for folding.
- **D11 Watcher:** `chokidar` ignores `*.tmp`; `infra/json.ts` registers each path it writes in a self-write map
  (path → expiry, ~2 s TTL) that `infra/watcher.ts` checks before emitting `library:changed`.
- **D12 Close backup:** automatic close-backup = `.zip` of canonical text/JSON only (`songs/`, `presentations/`,
  `playlists/`, `templates/`, layout folders, `*.json` settings), excluding `media/`, `bibles/`, `library.sqlite`;
  written to `<appData>/backups/`, keep last `backupKeepN = 10`. Manual "Backup Library Now…" has an "Include media" checkbox.
- **D13 PanelRegistry:** M1 registers leaf panels: `Library`, `Service`, `Slides`, `Preview`, `Inspector`, `Bible`,
  `Media`, `Audio`, `Timers`, `Templates`. `BottomBin` composes `Media · Bible · Audio · Templates · Timers` as tabs.
- **D14 Tokens:** Light `text/muted` = `neutral/500` `#81796A`; Light `ring/focus` = `amber/700` `#B45309`;
  `radius/md` = `6px` everywhere (fix `DESIGN.md:72`).
- **D15 Missing spec:** `Flagged` = runtime-computed (corrupt or missing-file items), not persisted;
  `collections: string[]` persisted on library items (Song, Presentation, MediaItem);
  `PresentationSection = { label, type, slides: Slide[] }`; `settings.library.json` gains `autoShrinkMinPt` and
  `mediaClickBehavior`; M11 Settings tab list includes `Media`; `AppError.code` gains `UNAUTHORIZED | RATE_LIMITED | PORT_IN_USE`.
- **D16 FigCraft:** `design/presenting-app.figcraft` is the single source (4,309 nodes, 152 variables, 22 component sets).
  M0/M0.2/M1 FigCraft tasks are worded "Verify & sync from the existing `.figcraft`", never "Initialize/create".
  M0 defines the `@/` → `src/renderer/` alias in Vite + `tsconfig`. In `figcraft.connect.json`, `<Tabs style={style} />`
  renames the React prop `style` → `variant` (React reserves `style` for a CSS object); `state={state}` is a legal React
  prop and stays.
- **D17 Bibles:** `scripts/build-bibles.ts` builds `resources/bibles/kjv.sqlite` and `web.sqlite` from documented
  public-domain sources; the script + source list + schema are committed; M4 and M16 share that schema.
- **D18 Remote:** M18 stays plaintext HTTP/WS, LAN-only, documented as a trust boundary (recommend a dedicated A/V
  VLAN); add "Revoke all remote sessions" and a network-interface picker in the QR popover.
- **D19 Hygiene:** `output-diff.ts`, `group-colors.ts` (kebab-case); IPC channel `remote:command`; CONVENTION §3 heading
  says `IpcResult<T>`; Bottom Bin has 5 tabs incl. `Timers` everywhere (incl. M38.2); one text-input ContextMenu list:
  `Undo · Redo · Cut · Copy · Paste · Paste as Plain Text · Select All`; note that code layer `content` = UI "Slide"
  (e.g. "Clear Slide" clears `content`); AGENTS Milestone Ritual step 4 runs `test:e2e` when the milestone has
  `[auto-e2e]` items or touches windows/IPC, and always at Phase Gates; TEST_CASES commands table lists `typecheck`
  and `lint`; PLAN heading "Phases 4–10"; "full offline" typo; no `C:\Users\yahuariel\…` paths (use `figcraft-cli` on PATH,
  or `.tools/figcraft-cli.exe`, gitignored, with a one-line install note); STATUS node count 4,309; PHASES keeps
  1-line milestone titles but drops duplicated low-level detail (keybindings, file names, tab lists) that PLAN owns;
  cheatsheet drops `base.figcraft` and scratch paths (raw canvas hex `#14120E` stays).

- **D20 Variable case (user decision 2026-12-05):** local variables and parameters use `snake_case` (user's global
  convention); properties, object fields, React props, store fields, and JSON keys stay `camelCase`; destructured names
  keep the source key's case. Lint: `@typescript-eslint/naming-convention`. Remaining deviations from the user's
  C-oriented defaults (JSDoc form, docstring scope, file banners) are recorded in `CLAUDE.md` "Convention deviations".

- **D21 Background layer default & persistent slide backgrounds (user decision 2026-12-05, amended 2026-12-05):**
  `OutputState.background` is `BackgroundSpec | null` (starts `null` = no background, showing blank black or `emptyBackground` per D23; this is not show state `clear`). Nothing fills it automatically on app launch: a song's `lastBackground` and `backgroundDefaults` are suggestions only (`Play last background` chip), never auto-played.
  Presenting a slide with its own `isBackground` element promotes that background onto `OutputState.background` (`backgroundSource: 'slide'`), unless `backgroundPriority === 'media'` and a Media Bin background (`backgroundSource: 'media'`) is actively playing (D22). Presenting a subsequent slide *without* its own background preserves the current `OutputState.background` (so an earlier slide's background persists across following text-only slides).
  `Clear Background` (layer clear `bg`) sets `background = null`, `backgroundSource = null`, and `cleared.bg = true` (keeping foreground lyrics visible), so the screen returns to blank black (or `emptyBackground`) and subsequent slides without their own background stay empty until a slide or media item supplies a new background. Consecutive slides sharing the same background `src` do not re-fade or restart the video (`output-diff` keys it by `src`).

- **D22 Background priority setting (user decision 2026-12-05):** portable setting `backgroundPriority: 'slide' |
  'media'` (default `'slide'` = the D21 stacking), in `Settings ▸ Display / Output` as "When a background is playing
  and the slide has its own: Keep slide background / Keep playing background". `'media'`: while `background` is not
  `null`, the slide's own background elements are hidden and the played one shows; with `background` `null` the
  slide's own shows either way. A slide's own background is marked explicitly by `LayoutElement.isBackground: true`
  (set by the editor's "Use as slide background"), never guessed from size. Control copies the setting into
  `OutputState.backgroundPriority`, because output windows are pure render sinks that read no settings.

- **D23 Empty / cleared background fallback (user decision 2026-12-05):** portable setting
  `emptyBackground: EmptyBackgroundSpec` (`{ mode: 'black' } | { mode: 'logo' } | { mode: 'media', media: BackgroundSpec }`,
  default `{ mode: 'black' }`) in `Settings ▸ Display / Output`. Control resolves it against `settings.library.logoMedia`
  into `OutputState.emptyBackground: BackgroundSpec | null` (`'black'` → `null`; `'logo'` → `logoMedia` with `fit: 'contain'`,
  or `null` if unset; `'media'` → `spec.media`). In `<OutputView />`, when `showState === 'program'`, the background layer
  renders `state.background ?? state.emptyBackground` (blank black `#000000` when both are `null`), while `showState === 'black'`
  always renders pure black `#000000`. D22 (`backgroundPriority: 'media'`) checks `state.background !== null` only, so an
  empty/cleared background fallback never hides a slide's own `isBackground` element. `output-diff` compares effective backgrounds
  (`background ?? emptyBackground`).

Left out:
- Commit: none until the user says done.

## Steps
- [x] 0. D14 tokens in `.figcraft`; delete stale `.updated.figcraft`; snapshot docs to scratchpad `orig/`. Model: main.
- [x] 1. `PLAN.md`. Model: sonnet. Decisions: all that touch it (D1–D19).
- [x] 2. `DEPENDENCIES.md`, `CONVENTION.md`, `TEST_CASES.md`, `AGENTS.md`. Model: sonnet.
- [x] 3. `DESIGN.md`, `PHASES.md`, `STATUS.md`, `README.md`, `PRODUCT.md`, `figcraft.connect.json`,
      `design/scripts/COMMAND_CHEATSHEET.md`. Model: sonnet. (Main fixed Tabs template to `variant={style}`.)
- [x] 4. `git init` (no commit), D20 in `CONVENTION.md` + `CLAUDE.md`, WORKLOG entry. Model: main.
- [x] 5. Fresh-eyes review (opus): 11 findings, all fixed by main; final grep clean.

Stop and ask if: a decision contradicts text that the user clearly wrote on purpose; a shortcut collision
appears; a file changed since the snapshot.
