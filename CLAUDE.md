# CLAUDE.md

See **[AGENTS.md](AGENTS.md)** for the complete architecture, FigCraft design workflow, commands, invariants, and milestone ritual for `presenting-app`.

All project instructions are maintained in [AGENTS.md](AGENTS.md) as the single tool-agnostic source of truth alongside [PLAN.md](docs/specs/PLAN.md), [PHASES.md](docs/specs/PHASES.md), [DESIGN.md](docs/specs/DESIGN.md), [CONVENTION.md](docs/specs/CONVENTION.md), [DEPENDENCIES.md](docs/specs/DEPENDENCIES.md), [PRODUCT.md](docs/specs/PRODUCT.md), [STATUS.md](docs/tracking/STATUS.md), [TEST_CASES.md](docs/tracking/TEST_CASES.md), and [WORKLOG.md](docs/tracking/WORKLOG.md).

## Convention deviations

Departures from the maintainer's default coding conventions (C-oriented), decided 2026-12-05. [CONVENTION.md](docs/specs/CONVENTION.md) is the rule; this lists only where it differs.

- **Variables follow the default** (`snake_case` locals and parameters). Scope limit: properties, object fields, React props, store fields, and persisted JSON keys stay `camelCase`, because DOM/React/IPC/JSON contracts use it; destructured names keep their source key's case.
- **Docstring form**: JSDoc `/** ... */` above the signature (with a `Side effect:` line) replaces the C-style `/* Returns ... */` comment. Why: TypeScript tooling (editor hovers, `tsc`) reads JSDoc only.
- **Docstring scope**: required on every exported or non-trivial internal function, not every function. Why: React render helpers and one-line callbacks would drown in comments.
- **Group banners**: a file banner (module path, layer, rank, role, invariants; CONVENTION.md §2.1) replaces `/* CONSTRUCTOR */`-style group banners; no `.h`/`.c` pairing exists in TypeScript.

## Lessons

- 2026-12-05: Give every doc-editing subagent the plan's full leftover grep, not a per-file subset, and say that
  `figcraft.connect.json` `{placeholders}` name Figma properties (e.g. Tabs `Style`). Why: a subset grep left 3
  `outputDiff`/`groupColors` hits in PHASES.md, and an agent rewrote `{style}` to a nonexistent `{variant}` property.
- 2026-12-05: In `.figcraft`, render after changing any text inside an `OutputView Canvas`; previews are not scaled
  copies of Output, so text keeps its own size and width. Match bulk rebinds on every binding a role uses (fill and
  stroke). Why: a longer credit truncated to `CCLI #22`, and a stroke-only selection layer was missed.
- 2026-12-05: Check frames with MCP `screenshot` by id, not `figcraft-cli export --node <name>`. Why: `--node` took
  a same-named text layer and exported the label instead of the Remote frame.
- 2026-12-06: Always serialize concurrent writes per target path and add a monotonic sequence counter to temp
  filenames in atomic file helpers (`writeJsonAtomic`). Why: rapid consecutive settings updates within the same
  millisecond (`Date.now()`) shared one `.tmp.<pid>.<ts>` name and failed `fs.rename` with `ENOENT` in E2E.
- 2026-12-06: Enforce vertical min pixel bounds in splitter math (`computeVerticalSplitPct`), CSS `min-height`, and
  `container-type: size` 16:9 framing for panels holding fixed transport rows (`PreviewPanel`); check `PLAN.md` keymaps
  before binding studio shortcuts (`Ctrl/Cmd+B` belongs to Black in M6, so Bottom Bin uses `Ctrl/Cmd+J`). Why: pure %
  clamping let Preview shrink over `Prev`/`Next`, and menu-displayed `F2–F4` lacked key handlers.
- 2026-12-11: When a hook blocks one edit of a parallel Edit batch, grep the file for each batch edit's new text and
  retry only the edits that are missing. Why: the blocked edit was the `output-store` interface line, but the retry
  re-sent the already-applied implementation, duplicating `setLogoMedia` (caught by `tsc`, not by Vitest).
- 2026-12-11: Leave `control-store.lastShortcut` to `main.tsx` (raw key label); store actions never write it. Run
  `npm run lint` and both test suites right after adding an `OutputState` field. Why: `dispatchShortcutAction` overwrote
  it with the action label and broke M0 E2E `F5`; a new `logoMedia` field broke `state.test.ts` and lint unnoticed.
- 2026-12-11: In `OutputView`, a media element that changes role (active -> outgoing) keeps one React key per slot
  so the same `<video>`/`<img>` node is reused; check fades with real frames (CDP `Page.startScreencast` + pixel
  sampling), not only jsdom. Why: distinct `bg-`/`bg-out-` keys remounted the old video, which reloaded and painted
  ~100 ms of black under the incoming fade; jsdom tests passed and the operator saw the blink.
- 2026-12-11: Keep `process.chdir(realpathSync.native(process.cwd()))` at the top of `electron.vite.config.ts`, run
  `npm run build` right before every `test:e2e`, and after a build check `grep -c "class AppFailure" out/main/index.js`
  is 1. Read `DEBUG=pw:browser` output before calling a launch timeout flaky. Why: a lowercase `c:\` cwd (VS Code
  terminal, reset Bash) bundled infra twice, `instanceof AppFailure` failed, fresh profiles crashed; 3 runs blamed on flake.
- 2026-12-11: Make store actions that await IPC and are fired by both `onClick` and `onDoubleClick` latest-call-wins
  (request counter; drop stale results). Why: a slow plain-select `selectSong` resolving after the double-click
  present reset `activeSlideIndex`, so Next re-presented instead of advancing (M5 E2E failed 5/8).
- 2026-12-11: Run `date "+%Y-%m-%d %H:%M %z"` in its own call and copy its output into the WORKLOG timestamp; never
  estimate it or write the entry in the same command. Why: two entries were stamped 12:40 and 12:35 when the clock read
  12:15 and 12:24; repeated 12-14 (wrote 17:03 in the same command whose `date` printed 17:01).
- 2026-12-14: Name `vi.fn()` spies and other function-valued locals in camelCase (`selectSpy`), not snake_case. Why:
  `@typescript-eslint/naming-convention` failed lint on `select_spy`/`toggle_spy`/`reset_spy`.
- 2026-12-14: In RTL tests, deliver fake WebSocket replies that resolve promise chains inside `await act(async () => ...)`,
  not sync `act`. Why: phone Song/Bible results never rendered and 2 remote-app tests failed until the act was async.
- 2026-12-14: In E2E, a freshly imported song goes live on its empty lead slide (`defaultSongEmptySlide`); assert slide
  `1 / N` then press Next before checking lyrics. `saveLibrarySettings` via the bridge does not reach the running store.
  Why: M19 E2E expected lyrics on slide 1 and failed with empty content.
- 2026-12-14: When enlarging a remote button's font or narrowing its width, add `white-space: nowrap` and screenshot it at
  `390×844` before reporting. Why: `Next Section` at 16px in Prev's 135px width wrapped onto two lines.
- 2026-12-14: Grep `src/renderer/tokens.css` for every `var(--x)` before using it; never copy a token name from
  neighbouring CSS. Why: the remote prompt used `--bg-panel` (undefined, like `--bg-app`) and rendered see-through.
