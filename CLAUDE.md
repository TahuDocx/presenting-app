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
