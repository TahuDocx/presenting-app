# WORKLOG.md

Append-only detailed audit log for `presenting-app`.
Records every **decision**, **addition**, **edit**, and **fix** with full context so nothing is lost even when concise commit messages omit implementation details.

- Workflow & rules: [AGENTS.md](../../AGENTS.md) · [PHASES.md](../specs/PHASES.md) · [PLAN.md](../specs/PLAN.md)
- Milestone & commit conventions: [STATUS.md](STATUS.md) · [CONVENTION.md](../specs/CONVENTION.md)

---

## Entry Format (Required Fields)

Append new entries chronologically at the bottom under `## Entries`:

```markdown
### YYYY-MM-DD HH:mm +TZ — <Short Summary>
- **Date & Time:** YYYY-MM-DD HH:mm +TZ
- **Category:** Decision | Add | Edit | Fix | Feature | Refactor | Docs | Test | Chore
- **Feature / Function:** <milestone, module, feature, or function name>
- **Problem / Request:** <user request, bug/issue, or design question that triggered the entry>
- **Goal:** <target outcome or behavior>
- **Details:**
  - <what was decided, added, edited, or fixed>
  - **Files touched:** `<path/to/file>`
- **Gaps Still Existing:** <remaining gaps, unverified checks, known caveats, or None>
- **Why the Gap:** <root cause of any remaining gap or deviation, or N/A>
- **Positives / What Went Well:** <what worked cleanly and should be sustained>
- **Next Steps:** <concrete next action, milestone, or follow-up>
```

---

## Entries

### 2026-12-03 18:37 +07:00 — Establish Mandatory Phase Gate Review Workflow
- **Date & Time:** 2026-12-03 18:37 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Phase Gate Workflow (`PHASES.md`, `AGENTS.md`)
- **Problem / Request:** User requested a mandatory review rule before starting any new phase: review the current phase against what was decided, then review the upcoming phase's goal, what needs checking, and what is not the main focus.
- **Goal:** Prevent scope drift and ensure explicit alignment and verification sign-off before Phase 0 and every subsequent Phase *N* → *N+1* transition.
- **Details:**
  - Created `PHASES.md` containing the Phase Transition Review Checklist, structured breakdowns (`Goal`, `What should be done`, `What needs checking`, `Not the main focus`) for Phases 0–10, Explicit Non-Goals, and a `Phase Review Log` table (`Phase 0` marked `Pending start review`).
  - Added `Phase Gate Rule (Mandatory Before Starting Any Phase)` and a link to `PHASES.md` in `AGENTS.md`.
  - Linked `PHASES.md` in `CLAUDE.md` and `README.md`.
  - **Files touched:** `PHASES.md`, `AGENTS.md`, `CLAUDE.md`, `README.md`
- **Gaps Still Existing:** Phase 0 Gate Review has not yet been executed/signed off with the user; `M0` implementation has not started.
- **Why the Gap:** Phase 0 Gate Review is intentionally gated on user confirmation per the new rule.
- **Positives / What Went Well:** Phase breakdown mapped cleanly 1:1 from `PLAN.md` and `TEST_CASES.md`, including pulled-forward MVP milestones.
- **Next Steps:** Run the Phase 0 Gate Review with the user before starting `M0`.

### 2026-12-03 18:41 +07:00 — Establish Mandatory Detailed Worklog Rule
- **Date & Time:** 2026-12-03 18:41 +07:00
- **Category:** Decision, Add
- **Feature / Function:** Detailed Worklog (`WORKLOG.md`, `AGENTS.md`, `CONVENTION.md`)
- **Problem / Request:** User requested a persistent detailed log for every decision, edit, addition, and fix so details not captured in commit messages are still recorded with date/time, category, feature/function, problem/request, and goal.
- **Goal:** Maintain a complete, chronological, human- and agent-readable audit trail complementing Conventional Commits.
- **Details:**
  - Created `WORKLOG.md` with the required entry schema (`Date & Time`, `Category`, `Feature / Function`, `Problem / Request`, `Goal`, `Details`) and seeded it with this session's initial decisions.
  - Added `Detailed Worklog Rule (Mandatory)` and updated `Read Before Writing Any Code` and `Milestone Ritual` in `AGENTS.md`.
  - Added the worklog requirement under `## 7. Commits` in `CONVENTION.md` and linked `WORKLOG.md` in `CLAUDE.md` and `README.md`.
  - **Files touched:** `WORKLOG.md`, `AGENTS.md`, `CONVENTION.md`, `CLAUDE.md`, `README.md`
- **Gaps Still Existing:** Initial schema did not yet explicitly capture remaining gaps and next steps after `Details` (addressed in the next entry).
- **Why the Gap:** Initial request specified fields up through `Details`; follow-up criteria (`Gaps`, `Next Steps`) were added incrementally.
- **Positives / What Went Well:** Centralized cross-links in `AGENTS.md`, `CONVENTION.md`, `CLAUDE.md`, and `README.md` kept all entry points consistent.
- **Next Steps:** Expand the worklog schema if additional audit fields are requested and keep entries updated on every task.

### 2026-12-03 18:46 +07:00 — Add Gaps & Next Steps to Detailed Worklog Schema
- **Date & Time:** 2026-12-03 18:46 +07:00
- **Category:** Decision, Edit
- **Feature / Function:** Detailed Worklog Schema (`WORKLOG.md`, `AGENTS.md`, `CONVENTION.md`)
- **Problem / Request:** User requested adding two fields after `Details`: what gaps still exist, and what should be done next.
- **Goal:** Ensure every worklog entry explicitly surfaces unresolved gaps/caveats and concrete follow-up actions so handoffs and reviews never lose open threads.
- **Details:**
  - Added `Gaps Still Existing` and `Next Steps` to the entry template in `WORKLOG.md` and backfilled both fields on the two prior entries.
  - Added `Gaps Still Existing` and `Next Steps` to `Detailed Worklog Rule (Mandatory)` in `AGENTS.md`.
  - Updated the worklog bullet under `## 7. Commits` in `CONVENTION.md` to reference `gaps still existing, and next steps`.
  - **Files touched:** `WORKLOG.md`, `AGENTS.md`, `CONVENTION.md`
- **Gaps Still Existing:** None — repository is still pre-implementation (`M0` pending Phase 0 Gate Review).
- **Why the Gap:** N/A
- **Positives / What Went Well:** Backfilling prior entries kept the entire `WORKLOG.md` schema-uniform with zero legacy drift.
- **Next Steps:** Conduct the Phase 0 Gate Review with the user and begin `M0` upon confirmation.

### 2026-12-03 19:02 +07:00 — Add Why the Gap & Positives to Detailed Worklog Schema
- **Date & Time:** 2026-12-03 19:02 +07:00
- **Category:** Decision, Edit
- **Feature / Function:** Detailed Worklog Schema (`WORKLOG.md`, `AGENTS.md`, `CONVENTION.md`)
- **Problem / Request:** After comparing `WORKLOG.md` against the user's global Claude After-Action Review (`~/.claude/CLAUDE.md` + `skills/aar/SKILL.md`), user requested adding `Why the Gap` and `Positives` to the worklog schema.
- **Goal:** Combine the engineering change ledger (`WORKLOG.md`) with root-cause learning and positive reinforcement from the global AAR workflow.
- **Details:**
  - Inserted `Why the Gap` and `Positives / What Went Well` between `Gaps Still Existing` and `Next Steps` in `WORKLOG.md`, and backfilled both fields across all three prior entries.
  - Updated `Detailed Worklog Rule (Mandatory)` in `AGENTS.md` and the audit-trail rule under `## 7. Commits` in `CONVENTION.md` to include both fields.
  - **Files touched:** `WORKLOG.md`, `AGENTS.md`, `CONVENTION.md`
- **Gaps Still Existing:** None — Phase 0 Gate Review remains pending before `M0` coding begins.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Comparing against global `~/.claude` rules surfaced high-value AAR fields (`Why the Gap`, `Positives`) without duplicating separate per-turn files.
- **Next Steps:** Run the Phase 0 Gate Review with the user and kick off `M0` upon confirmation.

### 2026-12-05 17:42 +07:00 — Full Review of All Markdown Docs
- **Date & Time:** 2026-12-05 17:42 +07:00
- **Category:** Docs
- **Feature / Function:** Project documentation (all 13 `.md` files)
- **Problem / Request:** User requested a review of all Markdown files, written to a single file.
- **Goal:** Surface code-breaking spec errors, cross-doc contradictions, stale content, and gaps before the Phase 0 Gate Review.
- **Details:**
  - Reviewed 13 files (1,667 lines); verified claims with `figcraft-cli 0.18.1 info` and computed WCAG contrast ratios.
  - 23 findings: 5 code-breaking (`before-input-event` blocks `F5`/`Ctrl+F` app shortcuts, `Cmd+Shift+Q` = macOS Log Out, same-rank imports violate DEPENDENCIES law, no Electron security baseline, Light theme contrast fails), 9 contradictions, 4 stale, 5 gaps/rule conflicts.
  - **Files touched:** `DOCS_REVIEW.md` (new), `WORKLOG.md`
- **Gaps Still Existing:** No findings fixed yet; generator scripts and visual design render not reviewed.
- **Why the Gap:** Scope was review-only; fixes await user choice.
- **Positives / What Went Well:** Tool-verified facts (node count, contrast) caught a stale STATUS number and a real a11y failure that reading alone would miss.
- **Next Steps:** User picks findings to fix; start with §1 of `DOCS_REVIEW.md` before `M0`.

### 2026-12-05 17:42 +07:00 — Consolidate Pre-M0 Documentation Review into DOC_REVIEW.md
- **Date & Time:** 2026-12-05 17:42 +07:00
- **Category:** Add, Docs
- **Feature / Function:** Documentation Audit (`DOC_REVIEW.md`)
- **Problem / Request:** User requested reviewing plans, conventions, and all markdown docs and writing the findings into a single markdown file.
- **Goal:** Consolidate all pre-`M0` architectural/technical gaps, cross-document contradictions, and documentation hygiene items into a single trackable file (`DOC_REVIEW.md`).
- **Details:**
  - Created `DOC_REVIEW.md` containing 3 checklist sections: (1) 8 high-impact technical/architectural gaps before `M0` (`before-input-event` shortcut interception, `better-sqlite3` ABI / `ffmpeg-static` ASAR unpacking, custom `media://` HTTP Range protocol, `<OutputView />` `muteMedia` prop, anchor-timestamp countdown sync, SQLite FTS5 `unicode61 remove_diacritics 2`, Autosave vs. `chokidar` self-write suppression, explicit `BrowserWindow` security flags), (2) 4 groups of cross-document contradictions & spec drift (`DEPENDENCIES.md` rank/ref/`remote` gaps, `kebab-case.ts` / IPC / `AppError.code` naming drift, FigCraft already-done vs. `M0`–`M1` init instructions, token/Bottom Bin/Settings/Code Connect drift), and (3) 5 repository hygiene items.
  - Appended this audit entry to `WORKLOG.md`.
  - **Files touched:** `DOC_REVIEW.md`, `WORKLOG.md`
- **Gaps Still Existing:** None of the findings in `DOC_REVIEW.md` have been applied to the source spec files yet; Phase 0 Gate Review remains pending.
- **Why the Gap:** User requested documenting the review findings first before deciding which fixes to apply.
- **Positives / What Went Well:** Reading all specs together caught real Electron/SQLite/watcher traps and rank-rule contradictions before `M0` coding starts.
- **Next Steps:** Review `DOC_REVIEW.md` with the user, reconcile approved doc fixes, and run the Phase 0 Gate Review.

### 2026-12-05 18:08 +07:00 — Apply Pre-M0 Decisions D1–D20 Across All Spec Docs
- **Date & Time:** 2026-12-05 18:08 +07:00
- **Category:** Decision, Edit, Docs
- **Feature / Function:** Pre-`M0` spec reconciliation (`PLAN-pre-m0-decisions.md`)
- **Problem / Request:** User asked to discuss the plans with the Antigravity CLI (`agy`) until every open item was clear, then said "apply", and chose the global `snake_case` convention for variables (D20).
- **Goal:** Every spec doc states the same 20 decisions, with no contradictions left before the Phase 0 Gate Review.
- **Details:**
  - 3-round `agy` discussion produced D1–D19 (all agreed); facts verified by tool: `radius/md` = 6 in `.figcraft`, Light `neutral/50` = `#FAFAF9`, contrast of the new Light tokens.
  - D1 menu removed + only unused browser keys blocked (`F5`/`Ctrl+F` reach the app); D2 `F5` Start/Pause, `Shift+F5` Reset, Quick Text Slide `Ctrl/Cmd+Shift+T`; D3 security baseline + `media://` Range protocol; D4 Electron-ABI `better-sqlite3` (`install-app-deps`, `scripts/test-main.mjs`, `ELECTRON_RUN_AS_NODE`), `asarUnpack` ffmpeg; D5 strict ranks with 11 re-ranks (incl. `watcher.ts` 2→3), `§5.2` refs, `src/remote/` table; D6 `muteMedia`/`isThumbnail`; D7 per-slide overrides only in Presentations/Templates, song `@note:`/`@dwell:` directives; D8 `screenOverrides`; D9 `timers: TimerState[]` anchor timestamps; D10 FTS5 `unicode61 remove_diacritics 2`; D11 watcher self-write map; D12 text/JSON close-backups; D13 leaf `PanelRegistry`; D14 Light `text/muted` → `neutral/500`, `ring/focus` → `amber/700` (applied in `.figcraft` via `figcraft-cli run variable.set`), `radius/md` 6px; D15 missing fields/codes; D16 single `.figcraft` source, stale `presenting-app.updated.figcraft` (older, 3,530 nodes) deleted, Tabs Code Connect `variant={style}`; D17 `scripts/build-bibles.ts`; D18 LAN trust boundary, interface picker, revoke sessions; D19 naming/path/hygiene fixes.
  - D20: local variables and parameters `snake_case`; properties/props/JSON keys stay `camelCase`; remaining deviations recorded in `CLAUDE.md` "Convention deviations".
  - Executed by 3 parallel sonnet subagents (disjoint files); opus fresh-eyes review found 11 issues, all fixed; leftover grep clean. `git init` (branch `main`, nothing committed).
  - **Files touched:** `PLAN.md`, `PHASES.md`, `AGENTS.md`, `CONVENTION.md`, `DEPENDENCIES.md`, `TEST_CASES.md`, `DESIGN.md`, `STATUS.md`, `README.md`, `CLAUDE.md`, `figcraft.connect.json`, `design/scripts/COMMAND_CHEATSHEET.md`, `design/presenting-app.figcraft`, `design/presenting-app.updated.figcraft` (deleted), `PLAN-pre-m0-decisions.md` (new), `WORKLOG.md`
- **Gaps Still Existing:** D4 test pool behaviour under `ELECTRON_RUN_AS_NODE` on Windows is unproven; `figcraft-cli connect publish` not yet run with the new Tabs template; `DOCS_REVIEW.md` and `DOC_REVIEW.md` still both exist and are now superseded by `PLAN-pre-m0-decisions.md`; nothing committed.
- **Why the Gap:** No code exists before `M0`; the review files were kept pending the user's choice; commits wait for the user's "done".
- **Positives / What Went Well:** Cross-model discussion caught 4 issues neither review had (song overrides vs `lyrics.txt`, per-screen templates, backup size, panel granularity); tool checks overturned one false drift claim; the fresh-eyes review caught 11 leftovers the editors missed.
- **Next Steps:** M0 smoke test proves D4 first; decide whether to delete the two review files; run the Phase 0 Gate Review; first commit after the user says done.

### 2026-12-05 18:26 +07:00 — FigCraft Design Review Fixes (Accent, Contrast, Preview == Output, Copy)
- **Date & Time:** 2026-12-05 18:26 +07:00
- **Category:** Docs, Edit
- **Feature / Function:** `design/presenting-app.figcraft` pages 02–04, `DESIGN.md` §2.1 and §4.2 ([PLAN-design-fixes.md](../history/PLAN-design-fixes.md))
- **Problem / Request:** A frontend-design review of `04 Screens` found amber on selections as well as live items, sub-floor contrast (muted on `bg/elevated` 2.29:1; Light amber text 3.19:1), a preview that did not match Output, contradicting demo content (8 vs 12 slides, Confidence on a different slide) and internal names in UI copy. User: "apply the fixes".
- **Goal:** Amber means on air; every text pair meets the PRODUCT.md floors; every screen shows the same live slide.
- **Details:**
  - New Theme variables `select/bg` (n700 / n200), `select/border` (n300 / n400), `accent/text` (amber-dim 500 / amber 700), with WEB code syntax; Dark `text/muted` → `neutral/400`.
  - 43 selection / active-tab / mode-pill layers (incl. `Chip/State=Selected`, `Card/Variant=Selected`) rebound to `select/*`; 46 texts inside them → `text/primary`; 9 tab indicators → `select/border`; 39 other amber texts → `accent/text`; 10 non-live amber texts → neutral roles.
  - 47 `OutputView Canvas` layers take Output's Dusk gradient; ticker and credit identical on preview and Output (`ANNOUNCEMENT` pill hidden, credit `Amazing Grace · John Newton · CCLI #22025`).
  - Live slide 2 = "I once was lost… / Was blind…" on grid, list, preview, Output, editor, Stage, Confidence, Remote; all counters say 12 slides.
  - Copy: `COUNTDOWN ENGINE (M10)` → `COUNTDOWN`, `GEOMETRY (FRACTIONAL 0..1)` → `POSITION & SIZE`, `Saved to settings.machine.json` → `Saved on this computer`, `Machine + Library` → `This computer`, `Grp »` → `Group ›`.
  - Applied as one 55-step `figcraft-cli run` script on a scratch copy, rendered and checked, then copied over the original (unchanged since 17:58:07).
  - **Files touched:** `design/presenting-app.figcraft`, `DESIGN.md`, `PLAN-design-fixes.md` (new), `WORKLOG.md`
- **Gaps Still Existing:** Section headers are still full colour blocks and chorus red is close to danger red; duplicated section-jump and clear controls; monospace on non-numeric labels; list view still groups 9 slides; Dark focus ring still amber; pages 01–03 not re-rendered.
- **Why the Gap:** Those need the user's choice (layout and colour changes), not a token fix.
- **Positives / What Went Well:** A scratch-copy run with renders before the copy caught a truncated preview credit before it reached the source file.
- **Next Steps:** User picks section-strip and duplicate-control options; sync the new tokens to `tokens.css` at `M0.2`.

### 2026-12-05 18:40 +07:00 — D21 Background Layer Default = No Background
- **Date & Time:** 2026-12-05 18:40 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** `OutputState.background`, layer clears, song `lastBackground`
- **Problem / Request:** User: the default background is "not clear, but has no background"; a slide's own background must stay when Clear Background is played. User chose: `lastBackground` / `backgroundDefaults` suggest only; a slide's own background covers a played one.
- **Goal:** One rule for what the background layer holds and what Clear Background removes.
- **Details:**
  - D21 added to `PLAN-pre-m0-decisions.md`; `PLAN.md` updated: `background: BackgroundSpec | null` (default `null`), §M show-control rule, `lastBackground` + `backgroundDefaults` suggestion-only, `M0.1` Verify gets 3 `[auto]` cases (null default, bg clear keeps `content`, same-`src` background no diff).
  - D22 (follow-up request "as a settings, user can decide"): portable `backgroundPriority: 'slide' | 'media'` (default `'slide'`), explicit `LayoutElement.isBackground`, copied into `OutputState.backgroundPriority` for the render-sink outputs; `M0.1` Verify gets the D22 case.
  - **Files touched:** `PLAN-pre-m0-decisions.md`, `PLAN.md`, `WORKLOG.md`
- **Gaps Still Existing:** `Play last background` chip and the Display / Output priority option have no FigCraft frames yet; `BackgroundSpec` shape is still undefined in `PLAN.md`.
- **Why the Gap:** Design and type detail belong to `M1`/`M0.1` work, not the decision.
- **Positives / What Went Well:** The ambiguous "clear" was caught before it collided with show state `clear`.
- **Next Steps:** Draw the chip in `03 Workspace Panels` when `M2` PreviewPanel is designed; implement the D21 tests first in `M0.1`.

### 2026-12-05 19:09 +07:00 — Merge DOC_REVIEW.md into DOCS_REVIEW.md
- **Date & Time:** 2026-12-05 19:09 +07:00
- **Category:** Docs, Chore
- **Feature / Function:** Pre-`M0` documentation review (`DOCS_REVIEW.md`)
- **Problem / Request:** User asked to combine `DOC_REVIEW.md` and `DOCS_REVIEW.md` under the `DOCS_REVIEW.md` name.
- **Goal:** One review file holding every finding from both reviews and the `agy` discussion, each linked to the decision that resolved it.
- **Details:**
  - Rewrote `DOCS_REVIEW.md`: all findings deduplicated, tagged by source (A = Claude review, B = parallel review, C = `agy` discussion), each marked resolved with its decision (D1–D20); contrast table shows before/after values; rejected suggestions recorded with the reason.
  - Deleted `DOC_REVIEW.md` (copy kept in the session scratchpad); updated the three references in `PLAN-pre-m0-decisions.md`.
  - **Files touched:** `DOCS_REVIEW.md`, `DOC_REVIEW.md` (deleted), `PLAN-pre-m0-decisions.md`, `WORKLOG.md`
- **Gaps Still Existing:** Line references in `DOCS_REVIEW.md` point to the pre-decision docs; D21/D22 have no review findings.
- **Why the Gap:** The review is a record of the pre-`M0` state; D21/D22 came from later user requests, not the review.
- **Positives / What Went Well:** Every item of both reviews was checked off against a decision before the source file was deleted.
- **Next Steps:** Run the Phase 0 Gate Review.

### 2026-12-05 19:16 +07:00 — Reconcile Post-D20 Markdown Contradictions & Spec Gaps
- **Date & Time:** 2026-12-05 19:16 +07:00
- **Category:** Docs, Edit, Fix
- **Feature / Function:** Pre-`M0` spec consistency across all Markdown docs (`DESIGN.md`, `PLAN.md`, `PHASES.md`, `DEPENDENCIES.md`, `CONVENTION.md`, `STATUS.md`, `PLAN-pre-m0-decisions.md`, `design/scripts/COMMAND_CHEATSHEET.md`, `WORKLOG.md`)
- **Problem / Request:** Full audit of all 17 `.md` files found post-D20 drift and pre-`M0` boundary gaps: stale `149 variables` count (actual `.figcraft` = 152), `Tabs` still listing an accent active indicator, D21/D22 missing from `PHASES.md` Phase 0 checks and `M11` Settings tabs, undefined `BackgroundSpec`, `cleared.bg` ambiguity, non-null `screenOverrides.background`, `main/ipc/*.ts` missing `main/server/*` and `main/io/*` imports, `lyrics.ts` placed in `renderer/model/data/` (unreachable from `main/services/search.ts`), ESLint `naming-convention` gap for function-typed `const` hooks/components, stale `STATUS.md` frame list, stale `D1–D19` / Dark `text/muted` header/facts in `PLAN-pre-m0-decisions.md`, missing `--node` pitfall note in `COMMAND_CHEATSHEET.md`, and an invalid `Design` category in `WORKLOG.md`.
- **Goal:** Eliminate all cross-document contradictions and tighten data-model and dependency-rank contracts before the Phase 0 Gate Review and `M0` scaffolding.
- **Details:**
  - `DESIGN.md`: updated `Tabs` active indicator to neutral `select/border` (§6 item 14) and aligned `04 Screens` list (noting `Show` Dark/Light/List/Timers and `Edit` template mode added in `M9`).
  - `PLAN.md`: moved `lyrics.ts` to `src/shared/lyrics.ts` (added in `M3`), added `BackgroundSpec` definition, clarified `cleared: LayerClearedFlags` (no redundant `cleared.bg`), allowed `BackgroundSpec | null` in `OutputState.screenOverrides` (`M12` + data model), updated `.figcraft` count to `152 variables`, and listed `Display/Output` (`backgroundPriority`) in `M11` Settings Modal.
  - `PHASES.md`: added D21/D22 background default/clear/priority checks to Phase 0 `[auto]` verification.
  - `DEPENDENCIES.md`: added Rank 1 `shared/lyrics.ts` row, removed `lyrics.ts` from `renderer/model/data/*`, updated `§5.3` Single Lyrics Parser to reference `src/shared/lyrics.ts` (used by both renderer and `main/services/search.ts`), and added `main/server/*` and `main/io/*` to Rank 6 `main/ipc/*.ts`.
  - `CONVENTION.md`: documented the ESLint `variable` + `types: ['function']` allowance for `camelCase` / `PascalCase` arrow helpers, React components, and Zustand `use*Store` hooks.
  - `STATUS.md`: updated variable count to `152` and added `SlidesList`, `TimersTab`, `List View`, and `Timers Bin` to the `.figcraft` inventory.
  - `PLAN-pre-m0-decisions.md`: updated `D1–D19` / `19 decisions` → `D1–D22` / `22 decisions`, noted Dark `text/muted` update to `neutral/400` in `PLAN-design-fixes.md`, updated `D8` `screenOverrides.background` to `BackgroundSpec | null`, and updated `D16` variable count to `152`.
  - `design/scripts/COMMAND_CHEATSHEET.md`: added warning on `export --node "<Name>"` duplicate-name matching vs MCP `screenshot` by node ID.
  - `WORKLOG.md`: fixed Entry 8 `Category` from `Design, Edit` to `Docs, Edit` and appended this entry.
  - **Files touched:** `DESIGN.md`, `PLAN.md`, `PHASES.md`, `DEPENDENCIES.md`, `CONVENTION.md`, `STATUS.md`, `PLAN-pre-m0-decisions.md`, `design/scripts/COMMAND_CHEATSHEET.md`, `WORKLOG.md`
- **Gaps Still Existing:** Phase 0 Gate Review has not been executed yet; no source code or `M0` scaffolding exists; the 4 completed pre-`M0` session docs (`DOCS_REVIEW.md`, `PLAN-pre-m0-decisions.md`, `PLAN-design-fixes.md`, `AAR-design-fixes.md`) remain at the repo root.
- **Why the Gap:** Phase 0 requires user sign-off per the Phase Gate Rule; the 4 historical docs were intentionally kept at root to preserve existing cross-links.
- **Positives / What Went Well:** Checking every `.md` file against `figcraft-cli info` and dependency rank rules caught subtle `M0`/`M3`/`M15`/`M18` compile/lint blockers before writing any TypeScript.
- **Next Steps:** Run the Phase 0 Gate Review with the user and begin `M0` upon confirmation.

### 2026-12-05 19:22 +07:00 — Group Markdown Documentation Under `docs/`
- **Date & Time:** 2026-12-05 19:22 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** Repository documentation structure (`docs/specs/`, `docs/tracking/`, `docs/history/`)
- **Problem / Request:** User requested moving Markdown documentation out of the repo root into a grouped `docs/` folder while keeping `README.md`, `AGENTS.md`, and `CLAUDE.md` at the root.
- **Goal:** Keep the repository root focused on agent/contributor entrypoints and project config while grouping specs, live trackers, and historical records cleanly under `docs/`.
- **Details:**
  - Created `docs/specs/`, `docs/tracking/`, and `docs/history/`.
  - Moved `PLAN.md`, `PHASES.md`, `PRODUCT.md`, `DESIGN.md`, `CONVENTION.md`, `DEPENDENCIES.md` → `docs/specs/`.
  - Moved `STATUS.md`, `TEST_CASES.md`, `WORKLOG.md` → `docs/tracking/`.
  - Moved `DOCS_REVIEW.md`, `PLAN-pre-m0-decisions.md`, `PLAN-design-fixes.md`, `AAR-design-fixes.md` → `docs/history/`.
  - Kept `README.md`, `AGENTS.md`, `CLAUDE.md` at root (and `design/scripts/COMMAND_CHEATSHEET.md` alongside the FigCraft generator scripts).
  - Updated all relative Markdown links in `AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/specs/*.md`, `docs/tracking/*.md`, and `docs/history/DOCS_REVIEW.md`, and added `docs/` to the directory layout in `docs/specs/PLAN.md`.
  - **Files touched:** `AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/specs/*`, `docs/tracking/*`, `docs/history/*`
- **Gaps Still Existing:** Phase 0 Gate Review has not been executed yet; no source code or `M0` scaffolding exists.
- **Why the Gap:** Reorganizing docs was requested right before running the Phase 0 Gate Review.
- **Positives / What Went Well:** Mechanical link validation verified zero broken relative links across all 17 Markdown files.
- **Next Steps:** Run the Phase 0 Gate Review with the user before starting `M0`.
