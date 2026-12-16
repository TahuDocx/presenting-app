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


### 2026-12-05 20:42 +07:00 — Approve Phase 0 Gate Review
- **Date & Time:** 2026-12-05 20:42 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Phase 0 Gate Review (`M0`–`M0.2`)
- **Problem / Request:** User aligned with the Phase 0 Gate Review (goals, deliverables `M0`–`M0.2`, `[auto]`/`[auto-e2e]`/`[manual]` verification gates, and out-of-scope boundaries) and instructed to proceed with subagents.
- **Goal:** Formally log Phase 0 sign-off before scaffolding `M0`.
- **Details:**
  - Updated `Phase 0` status in `docs/specs/PHASES.md` to `Approved (2026-12-05)`.
  - Confirmed `git log` starts from commit `72a9ff3` (`chore: initialize repository`).
  - **Files touched:** `docs/specs/PHASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `M0`–`M0.2` implementation and automated/manual verification remain to be completed.
- **Why the Gap:** Gate sign-off precedes implementation.
- **Positives / What Went Well:** All spec contradictions and doc links were resolved prior to Phase 0 start.
- **Next Steps:** Scaffold `M0`, verify `better-sqlite3` under `ELECTRON_RUN_AS_NODE=1`, and implement `M0`, `M0.1`, and `M0.2` in strict milestone order.


### 2026-12-05 21:05 +07:00 — Complete Milestone M0 (Scaffold, Infra, Lockdown & D4 Smoke Test)
- **Date & Time:** 2026-12-05 21:05 +07:00
- **Category:** Feature, Test, Chore
- **Feature / Function:** `M0` Electron + React + TypeScript Scaffold & Native Desktop Lockdown
- **Problem / Request:** Implement `M0` per Phase 0 Gate approval.
- **Goal:** Establish a verified, hardened Electron + React 19 + TypeScript workspace with two-phase config/paths, atomic JSON + schema migrations, rotating logs, `better-sqlite3` Electron-ABI support, `media://` HTTP 206 Range protocol, and Playwright lockdown tests.
- **Details:**
  - Scaffolded `package.json` (updated to `better-sqlite3@^13.2.0`, `electron@^45.6.1`, `electron-builder@^26.18.0`, `@playwright/test@^1.65.2` for Node 26 / N-API prebuilt compatibility), `electron.vite.config.ts`, `electron-builder.yml` (`asarUnpack` for `ffmpeg-static`/`ffprobe-static`), `tsconfig*.json`, `eslint.config.mjs` (added `projectService: true` for `@typescript-eslint/naming-convention` function-type selector), `.prettierrc`, `vitest.config.ts`, `playwright.config.ts`, `scripts/test-main.mjs`, and `tests/renderer/setup.ts`.
  - Proved D4 on Windows: `tests/main/infra/sqlite-smoke.test.ts` passed under `ELECTRON_RUN_AS_NODE=1` (`pool: 'forks'`).
  - Implemented `src/shared/{types,ipc,migrate}.ts`, `src/main/infra/{error,paths,json,logging,config,windows}.ts`, `src/main/index.ts`, `src/preload/index.ts`, and `src/renderer/{index.html,app.css,main.tsx}`.
  - Verified `typecheck`, `lint`, `check:deps` (13 files, 0 cycles), `test:main` (`21/21`), `build`, and `test:e2e` (`5/5` outside Windows tool sandbox).
  - **Files touched:** `package.json`, `electron.vite.config.ts`, `electron-builder.yml`, `tsconfig*.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `vitest.config.ts`, `playwright.config.ts`, `scripts/test-main.mjs`, `src/shared/*`, `src/main/**`, `src/preload/index.ts`, `src/renderer/*`, `tests/main/infra/*`, `tests/e2e/m0-lockdown.spec.ts`, `tests/renderer/setup.ts`, `docs/tracking/STATUS.md`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Manual checks `M0-1`..`M0-4` remain unchecked for the human operator; `npm run test:e2e` requires running outside a nested OS sandbox because Chromium's nested sandbox exits `0x80000003` inside the tool sandbox.
- **Why the Gap:** Manual checks require human visual inspection per `AGENTS.md`; nested Chromium sandboxing is a Windows AppContainer constraint.
- **Positives / What Went Well:** Upgrading to `better-sqlite3@13.2.0` + `electron@45.6.1` eliminated `node-gyp` / `ClangCL` build failures cleanly and `scripts/test-main.mjs` worked on the first try.
- **Next Steps:** Execute `M0.1` (Present-Loop Primitives & IPC Mirror).


### 2026-12-05 21:11 +07:00 — Complete Milestone M0.1 (Present-Loop Primitives & IPC Mirror)
- **Date & Time:** 2026-12-05 21:11 +07:00
- **Category:** Feature, Test
- **Feature / Function:** `M0.1` Present-Loop Primitives, `<OutputView />`, `output-diff`, `output-store`, Main `AppState` mirror
- **Problem / Request:** Implement `M0.1` per Phase 0 Gate approval.
- **Goal:** Establish one-way `OutputState` broadcasting from Control store through Main mirror (`infra/state.ts`) and prop-driven 1920×1080 `<OutputView />` rendering with D6, D21, and D22 invariants.
- **Details:**
  - Extended `src/shared/types.ts` (`OutputState`, `SlideContent`, `BackgroundSpec`, `TimerState`, `LayerClearedFlags`, `ScreenOverride`, `createInitialOutputState`), `src/shared/ipc.ts`, and `src/preload/index.ts`.
  - Implemented `src/main/infra/state.ts` (mirror + sink fan-out + destroyed-sink pruning), `src/main/ipc/output.ts`, and wired them into `src/main/index.ts`.
  - Implemented `src/renderer/render/output-diff.ts` (per-layer diffing + D21 same-`src` background element stability), `src/renderer/render/OutputView.tsx` (fixed 1920×1080 fractional stage, D21/D22 layer rendering, D6 `muteMedia`/`isThumbnail`), `src/renderer/model/stores/output-store.ts`, and `src/renderer/views/control/DevHarnessRoot.tsx`.
  - Verified `typecheck`, `lint`, `check:deps` (19 files, 0 cycles), `test:renderer` (`13/13`), `test:main` (`25/25`), `build`, and `test:e2e` (`5/5`).
  - **Files touched:** `package.json`, `scripts/sync-fonts.mjs`, `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{index.ts,infra/state.ts,ipc/output.ts}`, `src/renderer/{tokens.css,fonts.css,main.tsx,render/output-diff.ts,render/OutputView.tsx,model/stores/output-store.ts,views/control/DevHarnessRoot.tsx}`, `resources/fonts/**`, `tests/main/infra/state.test.ts`, `tests/renderer/**`, `docs/tracking/STATUS.md`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Manual check `M0.1-1` remains unchecked for the human operator; `M0.2` UI primitives remain to be built.
- **Why the Gap:** Manual verification waits for human review; `M0.2` follows `M0.1` strictly.
- **Positives / What Went Well:** `D21`/`D22`/`D6` invariants were TDD-verified on the first run with zero dependency-rank violations.
- **Next Steps:** Execute `M0.2` (22 `views/ui/` Radix primitives, `#ui` gallery, `figcraft-cli connect publish`).


### 2026-12-05 21:20 +07:00 — Complete Milestone M0.2 & Phase 0 Automated Gates
- **Date & Time:** 2026-12-05 21:20 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M0.2` FigCraft Tokens, Offline Fonts, 22 `views/ui/` Primitives, `#ui` Gallery, and Code Connect Publish
- **Problem / Request:** Implement `M0.2` to complete all Phase 0 deliverables (`M0`–`M0.2`).
- **Goal:** Provide a 1:1 FigCraft token stylesheet, bundled offline font suite, 22 TDD-verified Rank 1 UI primitives, `#ui` kitchen-sink gallery, and published Code Connect mappings before transitioning to Phase 1.
- **Details:**
  - Synced all 152 variables from `design/presenting-app.figcraft` into `src/renderer/tokens.css` (Dark default, Light parity, theme-independent `display/*`, scale/typography variables, `prefers-reduced-motion`).
  - Copied 25 `.woff2` font files across 7 offline font families (`Inter`, `Noto Sans`, `Lora`, `Playfair Display`, `Montserrat`, `Bebas Neue`, `JetBrains Mono`) into `resources/fonts/` via `scripts/sync-fonts.mjs` and wired `src/renderer/fonts.css`.
  - Implemented and TDD-tested all 22 Rank 1 `src/renderer/views/ui/` primitives (`atoms.css`, `overlays.css`, `index.ts`, `tests/renderer/ui/atoms.test.tsx`, `tests/renderer/ui/overlays.test.tsx`), including neutral `select/*` active tabs/selection and the 7-item dark portaled `<ContextMenu>` on `TextInput` and `Textarea`.
  - Built `src/renderer/views/gallery/UiGalleryRoot.tsx` (`#ui` route in `src/renderer/main.tsx`) and `tests/e2e/m02-ui-gallery.spec.ts`.
  - Published all 22 mappings to `design/presenting-app.figcraft` via `figcraft-cli connect publish` (verified `4,309` nodes, `152` variables).
  - Verified `npm run typecheck`, `npm run lint`, `npm run check:deps` (47 files, 0 cycles), `npm run test` (`42` renderer + `25` main = `67` Vitest), `npm run build`, and `npm run test:e2e` (`6` Playwright Electron E2E).
  - Updated `docs/tracking/STATUS.md` (`Next: M1`), `docs/tracking/TEST_CASES.md`, `docs/specs/PHASES.md`, and `docs/tracking/WORKLOG.md`.
  - **Files touched:** `src/renderer/tokens.css`, `src/renderer/fonts.css`, `src/renderer/main.tsx`, `src/renderer/views/ui/**`, `src/renderer/views/gallery/UiGalleryRoot.tsx`, `resources/fonts/**`, `tests/renderer/ui/{atoms,overlays}.test.tsx`, `tests/e2e/m02-ui-gallery.spec.ts`, `design/presenting-app.figcraft`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`, `docs/specs/PHASES.md`
- **Gaps Still Existing:** Manual operator checklist items `M0-1`..`M0-4`, `M0.1-1`, and `M0.2-1`..`M0.2-3` in `docs/tracking/TEST_CASES.md` await human verification; Phase 1 Gate Review is required before starting `M1`.
- **Why the Gap:** Manual checks cannot be checked off by an agent, and Phase 1 requires an explicit Phase Gate Review per `AGENTS.md`.
- **Positives / What Went Well:** Parallel subagent decomposition on disjoint files kept `M0`, `M0.1`, and `M0.2` clean with zero dependency cycles and zero lint/typecheck errors.
- **Next Steps:** Human operator verifies `[manual]` Phase 0 checks (`npm run dev` & `#ui`), confirms git commit if desired, and runs the Phase 1 Gate Review before `M1`.


### 2026-12-05 21:30 +07:00 — D23 Empty / Cleared Background Fallback (Blank Black, Logo, or Custom File)
- **Date & Time:** 2026-12-05 21:30 +07:00
- **Category:** Decision, Feature, Test, Docs
- **Feature / Function:** `D23` `emptyBackground` portable setting (`settings.library.json`), `OutputState.emptyBackground`, `<OutputView />`, `output-diff`, `useOutputStore`
- **Problem / Request:** User clarified that when the background is cleared or no background is played, the background layer defaults to blank black, or can be customized in settings to show the church logo or a different media file.
- **Goal:** Keep `OutputState.background === null` as the empty/cleared background state while supporting a configurable render-sink fallback (`emptyBackground`) that defaults to blank black (`null`) and never breaks D21/D22 rules.
- **Details:**
  - Documented `D23` in `docs/history/PLAN-pre-m0-decisions.md`, `docs/specs/PLAN.md` (`settings.library.json`, §M Show Control, `OutputState`, `M0.1` Verify, `M11` Settings), and `docs/specs/PHASES.md`.
  - Added `EmptyBackgroundSpec` (`{ mode: 'black' } | { mode: 'logo' } | { mode: 'media', media: BackgroundSpec }`) and `resolveEmptyBackground()` in `src/shared/types.ts`, added `emptyBackground` to `LibrarySettings` (default `{ mode: 'black' }`) and `OutputState` (resolved `BackgroundSpec | null`).
  - Wired defaults/cloning in `src/main/infra/config.ts`, startup resolution in `src/main/infra/state.ts`, effective-background diffing in `src/renderer/render/output-diff.ts`, fallback rendering (`state.background ?? state.emptyBackground`, `data-bg-source="played" | "empty-fallback"`) in `src/renderer/render/OutputView.tsx`, `setEmptyBackground` in `src/renderer/model/stores/output-store.ts`, and a cycle button in `src/renderer/views/control/DevHarnessRoot.tsx`.
  - Added D23 TDD tests across `config.test.ts`, `state.test.ts`, `output-diff.test.ts`, `OutputView.test.tsx`, and `output-store.test.ts`.
  - Verified `npm run typecheck`, `npm run lint`, `npm run check:deps` (47 files, 0 cycles), `npm run test` (`45` renderer + `26` main = `71` Vitest), `npm run build`, and `npm run test:e2e` (`6` Playwright Electron E2E).
  - **Files touched:** `docs/history/PLAN-pre-m0-decisions.md`, `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{TEST_CASES,WORKLOG}.md`, `src/shared/types.ts`, `src/main/infra/{config,state}.ts`, `src/renderer/render/{output-diff.ts,OutputView.tsx}`, `src/renderer/model/stores/output-store.ts`, `src/renderer/views/control/DevHarnessRoot.tsx`, `tests/main/infra/{config,state}.test.ts`, `tests/renderer/render/{output-diff.test.ts,OutputView.test.tsx}`, `tests/renderer/stores/output-store.test.ts`
- **Gaps Still Existing:** Settings UI controls for `emptyBackground` belong to `M11` (Settings Modal); manual operator checks (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) remain unchecked for human review.
- **Why the Gap:** Settings Modal UI is scheduled in `M11`; manual verification waits for operator review.
- **Positives / What Went Well:** Resolving `emptyBackground` into `OutputState.emptyBackground` keeps secondary windows as pure render sinks while preserving D21 (`clearLayer('bg')` -> `background: null`) and D22 (`backgroundPriority: 'media'` checks `background !== null` only).
- **Next Steps:** Human operator verifies Phase 0 `[manual]` items and confirms transition to Phase 1 (`M1`).


### 2026-12-05 21:34 +07:00 — Separate Standard vs Own-BG Slides in DevHarnessRoot
- **Date & Time:** 2026-12-05 21:34 +07:00
- **Category:** Fix
- **Feature / Function:** `DevHarnessRoot` (`src/renderer/views/control/DevHarnessRoot.tsx`)
- **Problem / Request:** Clicking `Sample Slide 1` and then `Clear Background` left an opaque blue gradient visible even when `emptyBackground` was `black`, because `SAMPLE_SLIDE_1` and `SAMPLE_SLIDE_2` carried an embedded `isBackground` element (`SHARED_SLIDE_ELEMENTS`) that stays in the `content` layer per D21.
- **Goal:** Make `Sample Slide 1` / `Sample Slide 2` standard template-driven slides (no slide-owned background) so `Clear Background` visibly clears to `emptyBackground` (`black` / `logo` / `custom`), while exposing explicit `Own-BG Slide A` / `Own-BG Slide B` buttons for testing D21/D22 slide-owned backgrounds.
- **Details:**
  - Removed `elements: SHARED_SLIDE_ELEMENTS` from `SAMPLE_SLIDE_1` and `SAMPLE_SLIDE_2`.
  - Added `OWN_BG_SLIDE_A` and `OWN_BG_SLIDE_B` buttons using `SHARED_SLIDE_ELEMENTS`.
  - Updated toolbar telemetry text to `rev=N · bg=played|empty(...) · slideBg=yes|no`.
  - **Files touched:** `src/renderer/views/control/DevHarnessRoot.tsx`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Manual operator checks (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) remain for human verification.
- **Why the Gap:** Manual QA awaits human confirmation.
- **Positives / What Went Well:** Operator testing caught a subtle dev-harness demo setup flaw immediately without needing to alter D21/D22/D23 semantics.
- **Next Steps:** Re-verify `M0.1-1` in `npm run dev` and confirm Phase 1 Gate Review when ready.


### 2026-12-05 21:38 +07:00 — Amend D21: Clear Background Clears Both Played & Slide-Owned Backgrounds
- **Date & Time:** 2026-12-05 21:38 +07:00
- **Category:** Decision, Fix, Test, Docs
- **Feature / Function:** `D21` (`LayerClearedFlags.bg`, `clearLayer('bg')`, `presentSlide`, `OutputView`, `output-diff`)
- **Problem / Request:** User requested that clicking `Clear Background` clears a slide's own background as well (not only a played background), leaving foreground lyrics visible over blank black (or `emptyBackground`).
- **Goal:** Ensure `Clear Background` reliably removes any visible background (played or slide-owned) while preserving slide text until the next slide is presented.
- **Details:**
  - Amended `D21` in `docs/history/PLAN-pre-m0-decisions.md` and `docs/specs/PLAN.md`.
  - Added `bg: boolean` to `LayerClearedFlags` in `src/shared/types.ts` (default `false`).
  - Updated `clearLayer('bg')` in `src/renderer/model/stores/output-store.ts` to set `background: null` and `cleared.bg = true`, `clearLayer('all')` to set `cleared.bg = true`, and `presentSlide(...)` to reset `cleared.bg = false`.
  - Updated `getSlideBackgroundSrcs()` in `src/renderer/render/output-diff.ts` (returns `[]` when `cleared.bg === true`), `OutputView.tsx` (skips `el.isBackground === true` when `state.cleared.bg` is true), and `DevHarnessRoot.tsx` status readout (`slideBg=yes|no|cleared`).
  - Updated/added tests in `tests/main/infra/state.test.ts`, `tests/renderer/stores/output-store.test.ts`, `tests/renderer/render/output-diff.test.ts`, and `tests/renderer/render/OutputView.test.tsx`.
  - Verified `npm run typecheck`, `npm run lint`, `npm run check:deps` (47 files, 0 cycles), `npm run test` (`46` renderer + `26` main = `72` Vitest), `npm run build`, and `npm run test:e2e` (`6` Playwright Electron E2E).
  - **Files touched:** `docs/history/PLAN-pre-m0-decisions.md`, `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{TEST_CASES,WORKLOG}.md`, `src/shared/types.ts`, `src/renderer/model/stores/output-store.ts`, `src/renderer/render/{output-diff.ts,OutputView.tsx}`, `src/renderer/views/control/DevHarnessRoot.tsx`, `tests/main/infra/state.test.ts`, `tests/renderer/stores/output-store.test.ts`, `tests/renderer/render/{output-diff.test.ts,OutputView.test.tsx}`
- **Gaps Still Existing:** Manual operator checks (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) remain unchecked for human review.
- **Why the Gap:** Manual verification requires operator sign-off.
- **Positives / What Went Well:** Single `cleared.bg` flag handles both played and slide-owned backgrounds cleanly without losing slide text or `emptyBackground` fallback.
- **Next Steps:** Operator verifies `Own-BG Slide A` → `Clear Background` in `npm run dev` and confirms when ready for Phase 1 Gate Review.


### 2026-12-05 21:45 +07:00 — Persistent Slide-Triggered Backgrounds (ProPresenter Model)
- **Date & Time:** 2026-12-05 21:45 +07:00
- **Category:** Decision, Feature, Test, Docs
- **Feature / Function:** `D21` / `D22` (`OutputState.backgroundSource`, `extractSlideBackground`, `presentSlide`, `clearLayer('bg')`, `OutputView`)
- **Problem / Request:** User specified that opening an own-background slide and then opening a text-only slide (`Sample Slide 1`) should keep the own-background slide's background active, whereas clearing background (`Clear Background`) and then opening a text-only slide should keep the screen without a background.
- **Goal:** Promote slide-owned backgrounds onto `OutputState.background` (`backgroundSource: 'slide'`) on presentation while preserving whatever background state (`slide`, `media`, or `null`) is active across subsequent slides that have no background of their own.
- **Details:**
  - Updated `D21` in `docs/history/PLAN-pre-m0-decisions.md` and `docs/specs/PLAN.md`.
  - Added `BackgroundSource = 'slide' | 'media'`, `OutputState.backgroundSource`, and pure `extractSlideBackground(content, template)` in `src/shared/types.ts`.
  - Updated `presentSlide` in `src/renderer/model/stores/output-store.ts` to promote `extractSlideBackground(...)` (`backgroundSource: 'slide'`) unless `backgroundPriority === 'media'` and a Media Bin background (`backgroundSource === 'media'`) is active, and to preserve `prev.background` / `prev.backgroundSource` when presenting a slide with no own background.
  - Updated `setBackground` (`backgroundSource: 'media' | null`) and `clearLayer('bg' | 'all')` (`background: null`, `backgroundSource: null`, `cleared.bg: true`).
  - Updated `OutputView.tsx` to skip `isBackground` elements in the `content` layer when `state.background !== null && state.background.src === el.src` (preventing duplicate `<video>`/`<img>` rendering).
  - Updated `DevHarnessRoot.tsx` (`has_media_background`, `bg=media|slide|empty(...)`).
  - Updated/added tests in `tests/main/infra/state.test.ts`, `tests/renderer/stores/output-store.test.ts`, and `tests/renderer/render/OutputView.test.tsx`.
  - Verified `npm run typecheck`, `npm run lint`, `npm run check:deps` (47 files, 0 cycles), `npm run test` (`48` renderer + `26` main = `74` Vitest), `npm run build`, and `npm run test:e2e` (`6` Playwright Electron E2E).
  - **Files touched:** `docs/history/PLAN-pre-m0-decisions.md`, `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{TEST_CASES,WORKLOG}.md`, `src/shared/types.ts`, `src/renderer/model/stores/output-store.ts`, `src/renderer/render/OutputView.tsx`, `src/renderer/views/control/DevHarnessRoot.tsx`, `tests/main/infra/state.test.ts`, `tests/renderer/stores/output-store.test.ts`, `tests/renderer/render/OutputView.test.tsx`
- **Gaps Still Existing:** Manual operator checks (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) remain unchecked for human review.
- **Why the Gap:** Manual verification requires operator sign-off.
- **Positives / What Went Well:** Promoting slide backgrounds onto `OutputState.background` with `backgroundSource` cleanly unifies ProPresenter-style persistent backgrounds, `Clear Background`, `D22`, and `D23` in one place.
- **Next Steps:** Operator verifies `Own-BG Slide A` → `Sample Slide 1` → `Clear Background` → `Sample Slide 2` in `npm run dev`.


### 2026-12-06 01:36 +07:00 — Add Mandatory Manual Check Gatekeep Before Phase Gate Reviews
- **Date & Time:** 2026-12-06 01:36 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Phase Gate Rule (`AGENTS.md`, `docs/specs/PHASES.md`, `docs/tracking/TEST_CASES.md`)
- **Problem / Request:** User requested a hard gatekeep rule before transitioning to any next Phase Gate Review: agents must require the user to verify every `[manual]` checklist item, actively ask the user about each item, and only mark checkboxes (`- [x]`) upon explicit user confirmation.
- **Goal:** Prevent advancing to Phase *N+1* without explicit human verification and sign-off on Phase *N* `[manual]` checks.
- **Details:**
  - Added Step `0. Manual Check Gatekeep` under `Phase Gate Rule` and updated `Milestone Ritual` step 3 in `AGENTS.md`.
  - Added Step `0. Manual Check Gatekeep` under `Phase Transition Review Checklist` in `docs/specs/PHASES.md`.
  - Updated `How to Maintain This File` item 2 in `docs/tracking/TEST_CASES.md`.
  - **Files touched:** `AGENTS.md`, `docs/specs/PHASES.md`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** All 8 Phase 0 `[manual]` items (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) await explicit per-item confirmation from the user.
- **Why the Gap:** Gatekeep rule is now active and blocks Phase 1 Gate Review until confirmed.
- **Positives / What Went Well:** Clear separation between automated CI verification and explicit operator sign-off before opening the next phase.
- **Next Steps:** Present the 8 Phase 0 `[manual]` items to the user for explicit confirmation, mark confirmed items `- [x]`, then proceed when user is ready.


### 2026-12-06 01:45 +07:00 — Close & Commit Phase 0; Open Phase 1 Gate Review
- **Date & Time:** 2026-12-06 01:45 +07:00
- **Category:** Decision, Docs, Chore
- **Feature / Function:** Phase 0 (`M0`–`M0.2`) closure & Phase 1 Gate Review (`M1`–`M6.1`)
- **Problem / Request:** User fixed `M0.2-3` `[x]` in `TEST_CASES.md`, approved committing Phase 0, and requested moving to the Phase 1 Gate Review.
- **Goal:** Record Phase 0 completion, commit Phase 0 cleanly, and present the Phase 1 Gate Review before writing any Phase 1 code.
- **Details:**
  - Confirmed all 8 Phase 0 `[manual]` items (`M0-1`..`M0-4`, `M0.1-1`, `M0.2-1`..`M0.2-3`) marked `[x]` in `docs/tracking/TEST_CASES.md`.
  - Updated `Phase 0` status in `docs/specs/PHASES.md` to `Complete (2026-12-06)` and `Phase 1` to `Pending start review`.
  - Staged and committed Phase 0 baseline (`feat(M0): scaffold Electron studio, present loop, tokens, and 22 UI primitives`).
  - **Files touched:** `docs/specs/PHASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Phase 1 Gate Review confirmation and deferred `M1`/`M2` FigCraft polish choices (section strips, duplicate controls, mono labels) await user decision.
- **Why the Gap:** Phase Gate Rule requires explicit user sign-off before coding `M1`.
- **Positives / What Went Well:** Manual Check Gatekeep caught the `M0.2-3` typo cleanly and all 80 automated + 8 manual checks are green at commit time.
- **Next Steps:** User confirms Phase 1 Gate Review (`M1`–`M6.1`) and preferences on deferred design choices, then start `M1`.


### 2026-12-06 03:00 +07:00 — Record M1/M2 Visual Polish Decisions (Section Strips, Inspector Tabs, Mono Scope)
- **Date & Time:** 2026-12-06 03:00 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** `M1`/`M2` Studio Visual Spec (`docs/specs/DESIGN.md`)
- **Problem / Request:** Reviewed `Control — Show Mode (Dark)` and `Control — Show Mode (List View)` from `design/presenting-app.figcraft` during the Phase 1 Gate Review to resolve the 3 deferred visual polish items from `AAR-design-fixes.md`.
- **Goal:** Lock down clean hierarchy and eliminate redundant controls and mono-font overuse before building `M1` and `M2`.
- **Details:**
  - **Section headers (`SlidesGrid`)**: Use a thin 3–4px top `--section-*` strip + dark neutral `--bg-surface` header instead of full-height saturated color blocks, letting the amber `LIVE` ring stand out cleanly.
  - **Control deduplication**: Keep compact arrangement/section-jump pills in the `SlidesGrid` header; make Right Inspector tabs (`Groups | Metadata | Overlays`) real switched single-panel tabs (`Groups` edits section types/arrangement rather than duplicating jumps); distinguish Show-State `Clear` vs layer-clear `Clear All`.
  - **Monospace scope**: Restrict `JetBrains Mono` strictly to numeric/code values (timers, clocks, indices `01`/`02`, shortcuts, CCLI `#`, durations, resolutions, chords); use `Inter` (`family/ui`) for prose/metadata labels (`Key: G`, `Song`, `Deck`, `Ch 1`, `v. 16`, status footers).
  - **Files touched:** `docs/specs/DESIGN.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `design/presenting-app.figcraft` frames will be synced to reflect these 3 polish updates during `M1`/`M2` per Milestone Ritual step 1; Phase 1 Gate Review still awaits user confirmation.
- **Why the Gap:** Gate Review prohibits starting `M1` design/code changes before user sign-off.
- **Positives / What Went Well:** Rendering the actual `.figcraft` PNGs surfaced exact visual differences so all 3 decisions resolved cleanly in one pass.
- **Next Steps:** Confirm Phase 1 Gate Review (`M1`–`M6.1`), then sync `.figcraft` and start `M1`.


### 2026-12-06 03:17 +07:00 — Approve Phase 1 Gate Review & Start M1
- **Date & Time:** 2026-12-06 03:17 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Phase 1 Gate Review (`M1`–`M6.1`) & `M1` Kickoff
- **Problem / Request:** User confirmed Phase 1 scope, visual polish decisions (`A1`–`A3`), verification gates, and out-of-scope boundaries (`"confirm, begin M1"`).
- **Goal:** Formally record Phase 1 sign-off and begin `M1` (Studio Shell, Integrated Titlebar/Menubar & Panel Architecture) in strict milestone order.
- **Details:**
  - Updated `Phase 1 (M1–M6.1)` status in `docs/specs/PHASES.md` to `Approved (2026-12-06)`.
  - Appended this sign-off entry to `docs/tracking/WORKLOG.md`.
  - **Files touched:** `docs/specs/PHASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `M1` implementation and automated/manual verification remain to be completed.
- **Why the Gap:** Gate approval precedes `M1` code edits.
- **Positives / What Went Well:** Clear Phase 1 boundaries and locked `A1`–`A3` visual rules eliminate layout ambiguity heading into `M1`.
- **Next Steps:** Implement `M1` shared contracts, settings service/IPC, renderer stores, and Studio Shell, then verify all automated suites before manual check handoff.


### 2026-12-06 11:25 +07:00 — Implement & Verify M1 Studio Shell, TitleBar/Menubar, Settings IPC & Concurrent Atomic Write Fix
- **Date & Time:** 2026-12-06 11:25 +07:00
- **Category:** Feature, Fix, Test, Docs
- **Feature / Function:** `M1` Studio Shell, `PanelRegistry`, `TitleBar`, `WorkspaceLayout`, Settings IPC/Stores & `writeJsonAtomic`
- **Problem / Request:** Implement `M1` after Phase 1 Gate approval, plus resolve two issues surfaced during `M1` Electron E2E runs (`writeJsonAtomic` same-millisecond `.tmp` `ENOENT` rename collision on rapid settings saves, and Playwright strict `'Paste'` vs `'Paste as Plain Text'` menuitem locator).
- **Goal:** Deliver the complete ProPresenter 7 studio shell, persistent splitters and settings pipeline, non-blocking error toast/log path, and full green automated verification across unit, component, and E2E suites.
- **Details:**
  - Shared/Preload/Config contracts: added `StudioMode`, `BottomBinTabId`, `InspectorTabId`, `LibraryFilterKind`, `ToastTone`, `ToastItem`, `WorkspaceLayoutState`, `DEFAULT_WORKSPACE_LAYOUT` to `src/shared/types.ts` and `MachineSettings`; added `SETTINGS_GET`, `SETTINGS_SAVE_MACHINE`, `SETTINGS_SAVE_LIBRARY`, `APP_FORCE_ERROR_TEST` in `src/shared/ipc.ts` & `src/preload/index.ts`; updated `src/main/infra/config.ts` and shared `ToastHost` types in `src/renderer/views/ui/ToastHost.tsx`.
  - Main-process Settings & JSON reliability: implemented validated `src/main/services/settings.ts` and `src/main/ipc/settings.ts`, wired `registerSettingsIpc` and `app:forceErrorTest` in `src/main/index.ts`; fixed `src/main/infra/json.ts` with a monotonic temp-file sequence counter and per-path async write serialization queue (reproduced first in `tests/main/infra/json.test.ts`).
  - Renderer helpers, stores & Studio Shell: added `src/renderer/lib/{platform,resize}.ts`, `src/renderer/model/data/errors.ts`, `src/renderer/model/stores/{toasts,settings,control}-store.ts`, `src/renderer/views/control/{panel-registry.ts,studio.css,TitleBar.tsx,LibraryPanel.tsx,ServicePanel.tsx,SlidesPanel.tsx,PreviewPanel.tsx,InspectorPanel.tsx,BottomBin.tsx,WorkspaceLayout.tsx,ControlRoot.tsx}`, updated `src/renderer/app.css` and `src/renderer/main.tsx` (default `#` -> `ControlRoot`, `#ui` -> `UiGalleryRoot`, `#harness` -> `DevHarnessRoot`).
  - Verification after final edits: `npm run typecheck` (0 errors), `npm run lint` (0 errors/warnings), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`79` renderer + `32` main = `111` Vitest passed), `npm run build` (0 errors), and `npm run test:e2e` (`9/9` Playwright Electron passed with `BypassSandbox: true`).
  - Recorded `writeJsonAtomic` concurrency lesson in `CLAUDE.md`, updated `docs/tracking/STATUS.md` (`Next: M2`), `docs/tracking/TEST_CASES.md` (`A3`/`A7`, `C4`–`C8`, `E7`–`E9`, and unchecked `[manual]` `M1-1`..`M1-4`).
  - **Files touched:** `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/main/infra/{config,json}.ts`, `src/main/services/settings.ts`, `src/main/ipc/settings.ts`, `src/renderer/{app.css,main.tsx}`, `src/renderer/lib/{platform,resize}.ts`, `src/renderer/model/data/errors.ts`, `src/renderer/model/stores/{toasts,settings,control}-store.ts`, `src/renderer/views/ui/ToastHost.tsx`, `src/renderer/views/control/{panel-registry.ts,studio.css,TitleBar.tsx,LibraryPanel.tsx,ServicePanel.tsx,SlidesPanel.tsx,PreviewPanel.tsx,InspectorPanel.tsx,BottomBin.tsx,WorkspaceLayout.tsx,ControlRoot.tsx}`, `tests/main/{infra/json,services/settings}.test.ts`, `tests/renderer/{lib/resize.test.ts,stores/{toasts,settings,control}-store.test.ts,views/workspace-shell.test.tsx}`, `tests/e2e/m1-studio-shell.spec.ts`, `CLAUDE.md`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` operator checks `M1-1`..`M1-4` remain in `docs/tracking/TEST_CASES.md`.
- **Why the Gap:** Operator must visually inspect the running `npm run dev` studio shell, splitters, shortcuts, and forced error toast before `[manual]` boxes are marked `[x]`.
- **Positives / What Went Well:** Electron E2E caught a real same-millisecond atomic JSON write race early in `M1`; fixing it at `main/infra/json.ts` protects all future config/song/service JSON writers.
- **Next Steps:** User runs `npm run dev` and confirms `[manual]` checks `M1-1`..`M1-4`, then decide commit / start `M2`.


### 2026-12-06 11:56 +07:00 — Clamp Preview Splitter Min-Height & Wire M1 Menu Accelerators (`F2–F4`, `Ctrl/Cmd+J`)
- **Date & Time:** 2026-12-06 11:56 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `WorkspaceLayout` vertical splitter clamping, `PreviewPanel` 16:9 sizing, `ControlRoot`/`TitleBar` accelerators (`F2–F4`, `Ctrl/Cmd+J`)
- **Problem / Request:** During manual verification (`M1-2`/`M1-3`), the user observed two issues: (1) dragging the Preview/Inspector splitter upward allowed the Preview panel to shrink until `Groups | Metadata | Overlays` covered `Prev / Next`; (2) `F2–F4` displayed in the `Window` menu did not trigger shortcuts yet (and asked when full shortcuts land).
- **Goal:** Guarantee Preview transport controls can never be covered by Inspector at any splitter drag or window size, activate the M1 menu accelerators (`F2–F4` and `Ctrl/Cmd+J` without colliding with `M6` `Ctrl/Cmd+B` Black), and verify all suites end-to-end.
- **Details:**
  - Vertical splitter & Preview layout: added `libraryMinHeightPx` (160), `serviceMinHeightPx` (140), `previewMinHeightPx` (248), `inspectorMinHeightPx` (140) to `WORKSPACE_LIMITS` and `min_top_px`/`min_bottom_px` bounds to `computeVerticalSplitPct` in `src/renderer/lib/resize.ts`; wired bounds in `WorkspaceLayout.tsx`; updated `PreviewPanel.tsx` and `studio.css` with `.studio-pane-slot--preview` (`min-height: 248px`), `.studio-preview-stage-wrap` (`container-type: size`), `width: min(100cqw, calc(100cqh * 16 / 9))`, and `flex-shrink: 0` on `.studio-transport-bar`.
  - Accelerators: wired `F2`, `F3`, `F4` (Output/Stage/Confidence toggles) and `Ctrl/Cmd+J` (Bottom Bin toggle, replacing `Ctrl/Cmd+B` so it does not collide with `M6` Black) in `ControlRoot.tsx` (suppressed inside editable inputs) and updated `TitleBar.tsx` label (`${mod_key}+J`); documented `M6` as the full rebindable shortcut engine (`shortcuts.json` + recorder + slide/show shortcuts).
  - Tests & trackers: added TDD unit/component/E2E assertions in `tests/renderer/lib/resize.test.ts`, `tests/renderer/views/workspace-shell.test.tsx`, and `tests/e2e/m1-studio-shell.spec.ts`; updated `docs/tracking/TEST_CASES.md` and `CLAUDE.md`.
  - Verification after final edits: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`81` renderer + `32` main = `113` passing), `npm run build` (0), and `npm run test:e2e` (`10/10` passing with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/lib/resize.ts`, `src/renderer/views/control/{WorkspaceLayout,PreviewPanel,TitleBar,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/renderer/lib/resize.test.ts`, `tests/renderer/views/workspace-shell.test.tsx`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`, `CLAUDE.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M1-2` and `M1-3` (`Ctrl/Cmd+J`, `F2–F4`, splitter floor/persistence) await operator re-verification in `npm run dev`.
- **Why the Gap:** Operator verification required after UI/shortcut fixes.
- **Positives / What Went Well:** `container-type: size` inside `.studio-preview-stage-wrap` keeps the 16:9 `<OutputView />` stage mathematically bounded in both axes while guaranteeing `Prev / Next` stays above Inspector.
- **Next Steps:** User verifies `M1-2` and `M1-3` in `npm run dev`, confirms, and signals commit + `M2`.


### 2026-12-06 11:59 +07:00 — Pin Preview Stage & Transport Together at Top of PreviewPanel
- **Date & Time:** 2026-12-06 11:59 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `PreviewPanel` top alignment & attached transport bar (`PreviewPanel.tsx`, `studio.css`)
- **Problem / Request:** User requested keeping the `Prev / Next` transport row attached directly underneath the preview stage and keeping both pinned at the top of `PreviewPanel` instead of detaching/floating when Preview grows taller.
- **Goal:** Eliminate empty vertical dead space above the preview stage and keep `Prev / Next` anchored directly beneath the preview/state-button block across all vertical splitter heights.
- **Details:**
  - Wrapped `.studio-preview-layout` + `.studio-transport-bar` in `.studio-preview-content` (`container-type: size; justify-content: flex-start;`) with `flex: 0 0 auto` on `.studio-preview-layout`, `align-items: flex-start` on `.studio-preview-stage-wrap`, `width: min(100%, calc((100cqh - 44px) * 16 / 9))` on `.studio-preview-stage`, and `data-testid` attributes (`preview-stage`, `preview-transport`).
  - Extended `tests/e2e/m1-studio-shell.spec.ts` test 10 to drag the Preview/Inspector splitter down first and verify `stage_box.y - preview_panel_box.y <= 56` and `tall_prev_box.y - preview_block_bottom <= 20`, before dragging far up and checking `prev_box.y + prev_box.height <= inspector_box.y + 1`.
  - Verified `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`81` renderer + `32` main = `113` passing), `npm run build` (0), and `npm run test:e2e` (`10/10` passing with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/views/control/PreviewPanel.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M1-2` and `M1-3` in `docs/tracking/TEST_CASES.md` await operator re-check in `npm run dev`.
- **Why the Gap:** Operator verification confirms manual checklist items before `M1` commit.
- **Positives / What Went Well:** Top-aligned `flex-start` + outer `.studio-preview-content` size container preserves clean 16:9 sizing without floating gaps at any height.
- **Next Steps:** User runs `npm run dev`, checks `M1-2` / `M1-3`, and signals commit + `M2`.


### 2026-12-06 12:05 +07:00 — Center Preview Layout Horizontally, Clamp & Left-Align Transport Under Preview Stage
- **Date & Time:** 2026-12-06 12:05 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `PreviewPanel` column layout & transport width clamping (`PreviewPanel.tsx`, `studio.css`, `resize.ts`)
- **Problem / Request:** User requested centering the Preview block horizontally, keeping `Prev / Next` aligned flush-left with the Preview stage, and clamping the transport row strictly to the Preview's right edge so it never extends underneath `Clear / Black / Logo / Clear All`.
- **Goal:** Guarantee `Prev / Next` shares exact width and left edge with the 16:9 Preview stage while remaining vertically bounded at minimum splitter height.
- **Details:**
  - Moved `.studio-transport-bar` inside `.studio-preview-stage-col` directly under `.studio-preview-stage`, with `.studio-preview-states` alongside in a horizontally centered `.studio-preview-layout` (`justify-content: center; align-items: flex-start`).
  - Set `WORKSPACE_LIMITS.previewMinHeightPx = 260` in `src/renderer/lib/resize.ts` and `.studio-pane-slot--preview { min-height: 260px }`, `width: calc((100cqh - 86px) * 16 / 9)` in `src/renderer/views/control/studio.css` (86px clearance handles 2-row wrapped transport at narrow widths without bottom overflow).
  - Updated `tests/e2e/m1-studio-shell.spec.ts` to assert left-alignment (`|prev.x - stage.x| <= 2`), right-edge clamp (`transport.right <= stage.right + 1 && <= clearAll.x`), top attachment when tall, and zero bottom overflow when shrunk to min height.
  - Verified `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`81` renderer + `32` main = `113` passing), `npm run build` (0), and `npm run test:e2e` (`10/10` passing in 8.7s with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/lib/resize.ts`, `src/renderer/views/control/PreviewPanel.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M1-2` and `M1-3` in `docs/tracking/TEST_CASES.md` await operator confirmation in `npm run dev`.
- **Why the Gap:** Operator verification confirms manual checks before `M1` commit.
- **Positives / What Went Well:** Strict E2E bounding-box assertions caught a 3px wrapped-transport clearance issue before manual handoff.
- **Next Steps:** User verifies `M1-2` and `M1-3` in `npm run dev`, confirms, and signals commit + `M2`.


### 2026-12-06 12:12 +07:00 — Restore Lock Position Under State Column & Lock Right-Column Shrink at Next Group Edge
- **Date & Time:** 2026-12-06 12:12 +07:00
- **Category:** Feature, Fix, Test, Docs
- **Feature / Function:** `PreviewPanel` 2×2 grid (`Lock` in right column) & dynamic right-column shrink lock (`WorkspaceLayout`, `resize.ts`)
- **Problem / Request:** User requested moving the `Lock` button back to its previous position under the `Clear / Black / Logo / Clear All` column while dynamically locking right-column shrinking as soon as `Next Group`'s right edge reaches the right edge of the Preview stage.
- **Goal:** Keep `Prev | Next | Next Group` flush-left on one row under a centered Preview stage, align `Lock` in the state column on the same transport row, and stop right-column shrinking dynamically before `Next Group` can pass the stage right edge.
- **Details:**
  - `src/renderer/lib/resize.ts`: added optional `min_override_px` to `computeHorizontalColumnWidth` and set `WORKSPACE_LIMITS.previewMinHeightPx = 236` (TDD test added in `tests/renderer/lib/resize.test.ts`).
  - `src/renderer/views/control/PreviewPanel.tsx` & `src/renderer/views/control/studio.css`: converted preview content to a centered 2×2 CSS grid (`.studio-preview-grid`) with Row 1 (`preview-stage`, `preview-states`), Row 2 (`preview-transport-group` with `flex-wrap: nowrap`, `preview-lock` aligned `justify-content: flex-end`), and `minmax(max-content, 1fr) auto`.
  - `src/renderer/views/control/WorkspaceLayout.tsx`: added `measureRightColumnMinimums()` measuring rendered `[data-testid="preview-transport-group"]` and `[data-testid="preview-states"]` widths to lock both `'right-col'` shrink width and `'right-split'` vertical preview height dynamically.
  - `tests/e2e/m1-studio-shell.spec.ts`: extended E2E test 10 to drag the Right sidebar splitter 220px right and verify `Next Group` stays within `preview-stage` right edge, `Prev` stays left-aligned with `preview-stage`, and `Lock` aligns cleanly on Row 2 under `Clear All`.
  - Verified `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`82` renderer + `32` main = `114` passing), `npm run build` (0), and `npm run test:e2e` (`10/10` passing in 9.7s with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/lib/resize.ts`, `src/renderer/views/control/{PreviewPanel,WorkspaceLayout}.tsx`, `src/renderer/views/control/studio.css`, `tests/renderer/lib/resize.test.ts`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M1-2` and `M1-3` in `docs/tracking/TEST_CASES.md` await operator confirmation in `npm run dev`.
- **Why the Gap:** Operator verification confirms manual checks before `M1` commit.
- **Positives / What Went Well:** Measuring actual DOM transport/state widths at resize start makes the horizontal and vertical locks immune to platform font metrics and zoom/DPI differences.
- **Next Steps:** User runs `npm run dev`, checks `M1-2` and `M1-3`, confirms, and signals commit + `M2`.


### 2026-12-06 12:18 +07:00 — Align Output Lock Width & Surface Directly Under Clear All
- **Date & Time:** 2026-12-06 12:18 +07:00
- **Category:** Edit, Test, Docs
- **Feature / Function:** `PreviewPanel` `Lock` button alignment (`PreviewPanel.tsx`, `studio.css`)
- **Problem / Request:** User asked to keep the `Lock` button aligned directly underneath the `Clear All` button (`"keep it exactly under clear all button then"`).
- **Goal:** Match the `Lock` button's left edge, width, height (`26px`), and surface styling to `Clear All` on Row 2 Col 2 of the preview grid.
- **Details:**
  - Added `className="studio-preview-lock-btn"` on the `Output Lock (M2)` `IconButton` in `src/renderer/views/control/PreviewPanel.tsx`.
  - Updated `.studio-preview-lock` (`justify-content: center`) and added `.studio-preview-lock .studio-preview-lock-btn.ui-icon-btn` (`width: 100%; height: 26px; background: var(--bg-surface); border-color: var(--border-default);`) in `src/renderer/views/control/studio.css`.
  - Tightened `tests/e2e/m1-studio-shell.spec.ts` assertions to verify `|lock.x - clearAll.x| <= 2` and `|lock.width - clearAll.width| <= 2` in both narrowed and tall states.
  - Verified `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`82` renderer + `32` main = `114` passing), `npm run build` (0), and `npm run test:e2e` (`10/10` passing in 11.7s with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/views/control/PreviewPanel.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M1-2` and `M1-3` in `docs/tracking/TEST_CASES.md` await operator confirmation in `npm run dev`.
- **Why the Gap:** Operator verification confirms manual checks before `M1` commit.
- **Positives / What Went Well:** Specificity `.studio-preview-lock-btn.ui-icon-btn` cleanly overrides `IconButton`'s default `min-width: 26px` / transparent ghost surface without altering the primitive.
- **Next Steps:** User checks `M1-2` and `M1-3` in `npm run dev`, confirms, and signals commit + `M2`.


### 2026-12-06 12:22 +07:00 — Anchor Output Lock Inside Clear/Black/Logo/Clear All Button Group
- **Date & Time:** 2026-12-06 12:22 +07:00
- **Category:** Edit, Test, Docs
- **Feature / Function:** `PreviewPanel` state stack (`PreviewPanel.tsx`, `studio.css`)
- **Problem / Request:** User noticed `Lock` shifted vertically when the Preview resized while sitting in Row 2 Col 2 and asked to place it inside the `Clear / Black / Logo / Clear All` button stack (`"don't make it move when resizing, put it in clear black etc button group"`).
- **Goal:** Keep `Lock` permanently anchored 6px below `Clear All` inside `.studio-preview-states` with zero vertical movement across Preview resizes.
- **Details:**
  - Moved `Output Lock (M2)` `IconButton` into `.studio-preview-states` right after `Clear All` in `src/renderer/views/control/PreviewPanel.tsx`.
  - Updated `src/renderer/views/control/studio.css`: gave `.studio-preview-states` `grid-column: 2; grid-row: 1 / -1; align-self: start;` and styled `.studio-preview-states .studio-preview-lock-btn.ui-icon-btn`.
  - Updated `tests/e2e/m1-studio-shell.spec.ts` assertions to verify `Lock` stays 4–10px directly below `Clear All` (`|x| <= 2`, `|width| <= 2`) in both narrowed and tall states without pushing `Prev | Next | Next Group` downward.
  - Verified `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (66 files, 0 cycles), `npm run test` (`82` renderer + `32` main = `114` passing), `npm run build` (0), and `npm run test:e2e` (`10/10` passing in 12.5s with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/views/control/PreviewPanel.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M1-2` and `M1-3` in `docs/tracking/TEST_CASES.md` await operator confirmation in `npm run dev`.
- **Why the Gap:** Operator verification confirms manual checks before `M1` commit.
- **Positives / What Went Well:** Spanning `.studio-preview-states` across `grid-row: 1 / -1` with `align-self: start` anchors all 5 buttons cleanly while keeping `Prev | Next | Next Group` flush underneath Preview.
- **Next Steps:** User checks `M1-2` and `M1-3` in `npm run dev`, confirms, and signals commit + `M2`.


### 2026-12-06 21:14 +07:00 — Close Manual Gates & Commit M1 Studio Shell
- **Date & Time:** 2026-12-06 21:14 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M1` Studio Shell closure & commit (`TEST_CASES.md`, `WORKLOG.md`)
- **Problem / Request:** User verified remaining `M1` manual checks (`"checked, commit, and go to m2"`).
- **Goal:** Record all `M1-1`..`M1-4` `[manual]` checkoffs, commit the complete `M1` Studio Shell milestone cleanly, and start `M2`.
- **Details:**
  - Marked `M1-2` and `M1-3` as `[x]` in `docs/tracking/TEST_CASES.md` alongside `M1-1` and `M1-4`.
  - Appended this closure entry and committed `M1` cleanly under Conventional Commits (`feat(M1): build studio shell, titlebar/menubar, settings IPC, and splitters`).
  - **Files touched:** `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** None for `M1`; `M2` (Slides Grid, Live Preview, Transport & Context Menus) now starts.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Every `M1` automated (`82` renderer + `32` main + `10` E2E) and manual (`M1-1`..`M1-4`) gate passed prior to commit.
- **Next Steps:** Implement `M2` shared types, `sectiontypes.json` service/IPC, `group-colors` + transport logic, `SlidesGrid`, `PreviewPanel` transport/layer-clear/context menus, and `InspectorPanel` tabs.


### 2026-12-06 21:49 +07:00 — Implement & Verify M2 Slides Grid/List, Live Preview, Transport, Lock & Context Menus
- **Date & Time:** 2026-12-06 21:49 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M2` (`sectiontypes.json` service/IPC, `group-colors.ts`, `SlidesGrid`, `PreviewPanel`, `InspectorPanel`, `ControlStore`)
- **Problem / Request:** Implement `M2` per `PLAN.md` right after `M1` commit (`d21e34b`), adhering to `DESIGN.md` `A1`–`A3` visual rules and preserving all `M0`/`M1` E2E invariants.
- **Goal:** Deliver clickable 16:9 `SlidesGrid` / `SlidesList` thumbnails with group-color bars and Slide Card right-click `<ContextMenu>`, working `PreviewPanel` right-click canvas `<ContextMenu>`, working `Prev / Next / Next Group / Lock`, per-layer clear buttons (`Content`, `Bg`, `Msg`, `Overlay`, `Audio`), `endOfDeckAction`, and switched `InspectorPanel` tabs (`Groups | Metadata | Overlays`).
- **Details:**
  - Shared/Preload/Paths: added `Slide`, `Section`, `DeckItem`, `SectionTypeDef`, `SectionTypesFile` in `src/shared/types.ts`, `SECTION_TYPES_GET`/`SECTION_TYPES_SAVE` in `src/shared/ipc.ts` & `src/preload/index.ts`, and `sectionTypesFile` in `src/main/infra/paths.ts` (+ `tests/main/infra/paths.test.ts`).
  - Backend: implemented `src/main/services/section-types.ts` (8 built-in `--section-*` types, atomic defaults on `NOT_FOUND`, v0 migration, unique/token/hex validation), `src/main/ipc/section-types.ts`, and wired `registerSectionTypesIpc` in `src/main/index.ts`.
  - Renderer data, logic & store: implemented `src/renderer/render/group-colors.ts` (`resolveSectionType`, `getSectionColorVar`, `buildFlatDeckSlides`, `computeNextSlideAction` with `endOfDeckAction`), `src/renderer/model/data/section-types.ts`, and extended `src/renderer/model/stores/control-store.ts` (`DEFAULT_DEMO_DECK`, `presentSlideAt`, `stepSlide`, `jumpToSection`, `setSectionType`, `duplicateSlide`, `deleteSlide`, `toggleOutputLock`).
  - Control UI: added `src/renderer/views/control/SlidesGrid.tsx` (thin 4px top color strip + `--bg-surface` header + amber `LIVE` ring + `Grid | List` + Slide Card `<ContextMenu>`), updated `SlidesPanel.tsx` (arrangement jump pills), `PreviewPanel.tsx` (canvas `<ContextMenu>`, transport + Lock, Row 3 `[data-testid="preview-layer-clear-row"]`), `InspectorPanel.tsx` (`Groups` `<Select>` recolor, `Metadata` + `End of Deck`, `Overlays` quick clear), and token-only `studio.css`.
  - Verification after final edits: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (71 files, 0 cycles), `npm run test` (`106` renderer + `37` main = `143` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`12/12` Electron E2E passed in 11.0s with `BypassSandbox: true`).
  - Updated `docs/tracking/STATUS.md` (`Next: M3`), `docs/tracking/TEST_CASES.md` (`A8`, `C7`, `C9`–`C10`, `E11`–`E12`, unchecked `[manual]` `M2-1`..`M2-4`), and appended this worklog entry.
  - **Files touched:** `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/main/infra/paths.ts`, `src/main/services/section-types.ts`, `src/main/ipc/section-types.ts`, `src/renderer/lib/resize.ts`, `src/renderer/render/group-colors.ts`, `src/renderer/model/data/section-types.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{SlidesGrid,SlidesPanel,PreviewPanel,InspectorPanel,WorkspaceLayout}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/{infra/paths,services/section-types}.test.ts`, `tests/renderer/{render/group-colors,stores/control-store,views/slides-preview}.test.{ts,tsx}`, `tests/e2e/m2-slides-preview.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M2-1`..`M2-4` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`.
- **Why the Gap:** Human operator checks live UI responsiveness, context menus, and visuals before `M2` commit.
- **Positives / What Went Well:** Placing Row 3 `[data-testid="preview-layer-clear-row"]` inside `.studio-preview-grid` preserved every M1 2×2 geometry and shrink-lock invariant without breaking `m1-studio-shell.spec.ts`.
- **Next Steps:** User verifies `M2-1`..`M2-4` in `npm run dev` (and confirms `Output Lock` policy if any tweaks needed), commits `M2`, and starts `M3`.


### 2026-12-08 20:16 +07:00 — Auto-Hug Preview Panel, Wire Left/Right Prev/Next & Document Multi-Shortcut Spec
- **Date & Time:** 2026-12-08 20:16 +07:00
- **Category:** Feature, Edit, Docs, Test
- **Feature / Function:** Content-hugging `PreviewPanel` (`WorkspaceLayout`, `studio.css`), `ArrowLeft`/`ArrowRight` slide navigation (`ControlRoot`), and `M6`/`M11` shortcut requirements (`PLAN.md`, `PHASES.md`)
- **Problem / Request:** User requested making `PreviewPanel` hug its items cleanly without empty vertical dead space, binding `ArrowLeft`/`ArrowRight` to `Prev`/`Next`, and planning multi-shortcut bindings per action + a quick Prev/Next arrow-direction setting (`Left/Right` vs `Up/Down`) for `M6`/`M11`.
- **Goal:** Eliminate empty space below `PreviewPanel` controls by letting Inspector naturally fill remaining vertical space, enable immediate `ArrowLeft`/`ArrowRight` live stepping (safely suppressed inside inputs and arrow widgets), and capture the `M6`/`M11` multi-binding requirements in the spec.
- **Details:**
  - `PreviewPanel` hugging layout: added `.studio-right-column` (`container-type: size`) in `WorkspaceLayout.tsx` & `studio.css`, removed manual Preview/Inspector vertical splitter (`'right-split'`) and fixed `%` height on `.studio-pane-slot--preview` (`height: auto; flex: 0 0 auto`), removed `container-type: size` from `.studio-preview-content`, and capped `.studio-preview-grid` with `max-width: calc((100cqh - 260px) * 16 / 9 + 86px)` so Preview scales with column width and hugs its bottom layer-clear row cleanly while Inspector fills the rest.
  - `ArrowLeft`/`ArrowRight` Prev/Next: added `isArrowNavigationTarget` in `ControlRoot.tsx` (guarding `tablist`, `menubar`, `menu`, `listbox`, `radiogroup`, `separator`, `slider`, and editable elements) and bound plain `ArrowLeft`/`ArrowRight` to `stepSlide('prev')`/`stepSlide('next')`.
  - Spec updates: updated `docs/specs/PLAN.md` (`M6` & `M11`) and `docs/specs/PHASES.md` (`M6`) to specify multiple bindings per action (`Record<ActionId, string[]>`) and the Prev/Next `Left/Right` vs `Up/Down` arrow quick setting.
  - Tests & trackers: added TDD unit test in `tests/renderer/views/workspace-shell.test.tsx`, updated E2E checks in `tests/e2e/m1-studio-shell.spec.ts` and `tests/e2e/m2-slides-preview.spec.ts`, updated `docs/tracking/TEST_CASES.md`.
  - Verification after final edits: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (71 files, 0 cycles), `npm run test` (`107` renderer + `37` main = `144` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`12/12` passing in 11.9s with `BypassSandbox: true`).
  - **Files touched:** `docs/specs/{PLAN,PHASES}.md`, `src/renderer/views/control/{WorkspaceLayout,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/renderer/views/workspace-shell.test.tsx`, `tests/e2e/{m1-studio-shell,m2-slides-preview}.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M2-1`..`M2-4` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`.
- **Why the Gap:** Operator verification confirms live UI feel before `M2` commit.
- **Positives / What Went Well:** Removing manual vertical splitter + hugging Preview eliminates the entire class of vertical splitter/dead-space issues permanently while letting Inspector maximize its vertical space.
- **Next Steps:** User tests `npm run dev` and confirms `M2-1`..`M2-4`, then commits `M2` and begins `M3`.


### 2026-12-09 05:41 +07:00 — Wire Space Key as Next-Slide Shortcut
- **Date & Time:** 2026-12-09 05:41 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `Space` Next-slide keyboard shortcut (`ControlRoot.tsx`, `SlidesGrid.tsx`)
- **Problem / Request:** User asked to wire the `Space` key to advance to the next slide (`"also make space button as shortcut for next"`).
- **Goal:** Advance live output on `Space` (even immediately after clicking a slide card), while suppressing it inside text inputs and native interactive buttons/menus/tabs.
- **Details:**
  - Updated `handleCardKeyDown` in `src/renderer/views/control/SlidesGrid.tsx` to trigger on `Enter` only, letting `Space` bubble cleanly from clicked slide cards to the global listener.
  - Added `isSpaceActivationTarget` and bound plain `Space` (`event.key === ' ' || event.code === 'Space'`) to `stepSlide('next')` in `src/renderer/views/control/ControlRoot.tsx`.
  - Added TDD unit test in `tests/renderer/views/workspace-shell.test.tsx` (suppression in inputs/buttons + advancing from `window` and focused `slide-card-0`) and E2E check in `tests/e2e/m2-slides-preview.spec.ts`.
  - Updated `docs/tracking/TEST_CASES.md` (`C8` 12, `E11`, `M2-1`) and verified `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (71 files, 0 cycles), `npm run test` (`108` renderer + `37` main = `145` passing), `npm run build` (0), and `npm run test:e2e` (`12/12` passing in 9.9s with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/views/control/{SlidesGrid,ControlRoot}.tsx`, `tests/renderer/views/workspace-shell.test.tsx`, `tests/e2e/m2-slides-preview.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M2-1`..`M2-4` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`.
- **Why the Gap:** Operator verification confirms live UI feel before `M2` commit.
- **Positives / What Went Well:** Separating `Enter` (present selected card) from `Space` (advance next slide) avoids stalling on clicked slide cards while preserving button/menu accessibility.
- **Next Steps:** User tests `npm run dev`, checks `M2-1`..`M2-4`, confirms `M2` commit, and starts `M3`.


### 2026-12-09 05:56 +07:00 — Refine Shortcut Trigger Focus, FigCraft List Grouping & Independent Clear vs Mutually Exclusive Black/Logo
- **Date & Time:** 2026-12-09 05:56 +07:00
- **Category:** Fix, Edit, Test, Docs
- **Feature / Function:** Press-edge shortcuts & pointer focus release (`ControlRoot`), FigCraft grouped List View (`SlidesGrid`, `studio.css`), and independent `Clear` hold vs mutually exclusive `Black`/`Logo` overrides (`types.ts`, `output-store.ts`, `control-store.ts`, `PreviewPanel`, `SlidesPanel`)
- **Problem / Request:** User reported three M2 behavior/design issues during `npm run dev` testing: (1) triggers should fire cleanly on press/click without auto-repeat or trapped button focus intercepting `Space`; (2) Slides List view deviated from FigCraft `Control — Show Mode (List View).png`; (3) `Clear`, `Black`, and `Logo` should hold across single-clicks/`Next` until toggled off (`Clear` exits on double-click of a lyric slide), and `Clear` is individual while `Black` and `Logo` are mutually exclusive (clicking `Logo` while `Black` is active turns `Black` off and shows `Logo`, and vice versa).
- **Goal:** Match FigCraft `SlidesList` 1:1 visually, prevent held-key repeats and trapped pointer focus on buttons/tabs, and enforce independent `Clear` + mutually exclusive `Black`/`Logo` show-state behavior cleanly across store, preview UI, and Electron E2E.
- **Details:**
  - Press-edge & pointer focus release (`src/renderer/views/control/ControlRoot.tsx`): ignored `event.repeat` in global `keydown` handler and added `handleRootMouseClick` (`event.detail > 0`) to blur non-popup action buttons and `[role="tab"]` controls after pointer clicks so immediate `Space` advances Next instead of re-clicking `Prev`/`Clear`/`Lock`.
  - FigCraft List View (`src/renderer/views/control/SlidesGrid.tsx`, `src/renderer/views/control/studio.css`): added `groupFlatSlidesBySection` to group consecutive section runs into `.studio-slide-group` cards with a 3px vertical `--section-*` bar, section title, slide count (`N slides`), `Key 1..9` pill, compact single-line `.studio-slide-row` rows (`01` monospace index, lyric summary, line count / amber `LIVE` badge, `--accent-subtle` + `--accent-default` highlight when live), and `onDoubleClickSlide` wiring.
  - Independent `Clear` hold & mutually exclusive `Black`/`Logo` (`src/shared/types.ts`, `src/renderer/model/stores/output-store.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/PreviewPanel.tsx`, `src/renderer/views/control/SlidesPanel.tsx`): added `clearHeld?: boolean` to `OutputState`, `PresentSlideOptions { releaseClear?: boolean }` on `presentSlide`/`presentSlideAt`, plus `toggleClearHold`, `toggleScreenOverride`, and `setScreenOverride` in `useOutputStore`; updated `PreviewPanel` state buttons (`Clear` independent toggle, `Black`/`Logo` mutually exclusive overrides) and canvas `<ContextMenu>` (`Program / Black / Logo` radio group + `Clear` checkbox); `SlidesPanel` wires `onDoubleClickSlide` with `{ releaseClear: true }`.
  - TDD & E2E verification: added unit/component/E2E tests in `tests/renderer/stores/{output-store,control-store}.test.ts`, `tests/renderer/views/{slides-preview,workspace-shell}.test.tsx`, `tests/main/infra/state.test.ts`, and `tests/e2e/m2-slides-preview.spec.ts`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (71 files, 0 cycles), `npm run test` (`114` renderer + `37` main = `151` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`12/12` Playwright Electron E2E passed in 10.5s with `BypassSandbox: true`).
  - Updated `docs/tracking/TEST_CASES.md` (`C3`, `C7`–`C10`, `E11`–`E12`, header totals; kept `M2-4` `- [ ]` unchecked) and appended this entry.
  - **Files touched:** `src/shared/types.ts`, `src/renderer/model/stores/{output-store,control-store}.ts`, `src/renderer/views/control/{ControlRoot,SlidesGrid,SlidesPanel,PreviewPanel}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/infra/state.test.ts`, `tests/renderer/stores/{output-store,control-store}.test.ts`, `tests/renderer/views/{slides-preview,workspace-shell}.test.tsx`, `tests/e2e/m2-slides-preview.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` item `M2-4` in `docs/tracking/TEST_CASES.md` awaits operator verification in `npm run dev`; `M2` remains uncommitted until operator confirms.
- **Why the Gap:** Operator checks grouped FigCraft List View, `Black`/`Logo` mutual exclusion, and `Clear` double-click restore live in `npm run dev` before `M2` commit.
- **Positives / What Went Well:** Tracking `clearHeld` alongside `showState` preserves clean `OutputView` layer rendering (`clear` / `black` / `logo` / `program`) without requiring any changes to `OutputView.tsx` or secondary display sync.
- **Next Steps:** User verifies changes + `M2-4` in `npm run dev`, confirms `M2` commit, and starts `M3`.


### 2026-12-09 06:34 +07:00 — Defer Pointer Rejection with Open Implementation Question in PLAN.md & PHASES.md
- **Date & Time:** 2026-12-09 06:34 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Deferred Hardware Presenter Pointer Rejection (`PLAN.md` Section N & `M35.1`, `PHASES.md` Deferred Decisions)
- **Problem / Request:** User requested adding toggleable pointer rejection (so a connected pointer cannot affect Presenting App, toggleable in Settings) to the deferred backlog and recording the architectural question raised before choosing between pure-TS key filtering vs native HID device isolation.
- **Goal:** Capture the exact feature requirement, technical constraints, and four scope options cleanly in `PLAN.md` and `PHASES.md` without blocking current `M2`/`M3` work.
- **Details:**
  - `docs/specs/PLAN.md`: added `[Deferred — Decision Open] Pointer Rejection (toggleable in Settings)` under Section N and `M35.1 (Deferred — Decision Open) — Hardware Presenter Pointer Rejection` under Phase 8.
  - `docs/specs/PHASES.md`: added `## Deferred Decisions (Open Questions)` with `Presenter Pointer Rejection (Toggleable in Settings)`, Electron/Chromium HID device-ID limitations, cross-platform native addon notes (`WM_INPUT`, `IOHIDManager`, `evdev` via Phase 8 `napi-rs`), and the 4 decision options.
  - Appended this entry to `docs/tracking/WORKLOG.md`.
  - **Files touched:** `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Open scope question in `PHASES.md` (`Two-tier` vs `Phase 8 napi-rs HID only` vs `MVP key filter only` vs `mouse/touch pointer rejection`) intentionally deferred until operator prioritizes the feature; `M2` remains uncommitted awaiting `M2-4` verification.
- **Why the Gap:** User explicitly chose to defer the feature and record the question for later decision.
- **Positives / What Went Well:** Technical trade-offs (pure JS key-level vs OS Raw Input / HID via `napi-rs`) are preserved directly next to Phase 8 `M35` so future planning has full context immediately.
- **Next Steps:** User confirms `M2-4` in `npm run dev`, commits `M2`, and starts `M3`.


### 2026-12-09 06:36 +07:00 — Sign Off M2 Manual Checks & Prepare M2 Commit
- **Date & Time:** 2026-12-09 06:36 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M2` sign-off (`M2-4` verified, `STATUS.md` updated, `M2` commit, `M3` Check Gate)
- **Problem / Request:** User confirmed `M2` manual checks (`"checked m2, commit, and let's go to M3 check gate"`).
- **Goal:** Mark `M2-4` `[x]` in `TEST_CASES.md`, finalize `STATUS.md`, commit `M2` via Conventional Commits, and present the `M3` Check Gate before starting `M3`.
- **Details:**
  - Marked `M2-4` `- [x]` in `docs/tracking/TEST_CASES.md` (`M2-1`..`M2-4` all verified).
  - Updated `docs/tracking/STATUS.md` `M2` Done summary with final test counts (`114/114` renderer, `37/37` main, `12/12` E2E) and `M2-1`..`M2-4` sign-off.
  - Appended this sign-off entry ahead of `feat(M2)` commit and `M3` Check Gate presentation.
  - **Files touched:** `docs/tracking/{TEST_CASES,STATUS,WORKLOG}.md`
- **Gaps Still Existing:** None for `M2`; `M3` awaits operator check-gate confirmation.
- **Why the Gap:** N/A
- **Positives / What Went Well:** All `M2` automated (`114` renderer + `37` main + `12` E2E) and manual (`M2-1`..`M2-4`) gates passed cleanly.
- **Next Steps:** Commit `M2` cleanly and await user go-ahead on `M3` Check Gate (`Songs Library + Lyrics Parser`).


### 2026-12-09 07:14 +07:00 — Implement & Verify M3 Songs Library + Lyrics Parser
- **Date & Time:** 2026-12-09 07:14 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M3` (`src/shared/lyrics.ts`, `src/main/services/storage.ts`, `src/main/ipc/songs.ts`, `ImportSongModal`, `LibraryPanel`, `ControlStore`)
- **Problem / Request:** Operator confirmed `M3` Check Gate (`"go"`) after committing `M2` (`b3dc9d2`) to build real on-disk song library storage, structured lyrics parsing, paste & `.txt` drop import, and Song `<ContextMenu>` actions.
- **Goal:** Replace static demo-only song list with canonical `songs/<slug>/lyrics.txt` + `song.json` storage, pure ChordPro/directive-stripping lyrics parser, interactive `LibraryPanel` with OS `.txt` drop + `maxLinesPerSlide` import modal, persisted section types, and full TDD + E2E verification.
- **Details:**
  - Shared parser & contracts: added `SongMeta`, `Song`, `SongSummary`, `SongListResult`, `ImportSongInput`, `SaveSongInput` to `src/shared/types.ts`, added 8 `songs:*` channels to `src/shared/ipc.ts` & `src/preload/index.ts`, and implemented `src/shared/lyrics.ts` (`slugifyAscii`, `allocateUniqueSlug`, `stripInlineChords`, `parseLyricsText`, `songToDeckItem`) with explicit `sectionTypes` lookup (`'other'` default, zero English label guessing).
  - Main storage & IPC: exported `writeTextAtomic` in `src/main/infra/json.ts`; built `src/main/services/storage.ts` (`listSongs` skipping/flagging corrupt `song.json`, `readSong`, `importSong`, `saveSong`, `duplicateSong`, `updateSongSectionType`, `deleteSong`, `resolveSongFilePath`, ASCII slug collisions `-2`/`-3`, traversal validation) and `src/main/ipc/songs.ts` (`shell.showItemInFolder` for Reveal), wired in `src/main/index.ts`.
  - Renderer data/store/UI: created `src/renderer/model/data/songs.ts` and `src/renderer/views/control/ImportSongModal.tsx`; updated `src/renderer/model/stores/control-store.ts` (`loadSongs`, `selectSong`, `openImportSongModal`, `importSong`, `duplicateSong`, `deleteSong`, `revealSong`, IPC-persisted `setSectionType`); updated `LibraryPanel.tsx` (`+` paste trigger, OS `.txt` drag-drop opening `ImportSongModal`, search/filter empty states, flagged corrupt badges, `<ContextMenu>` with `Present`, `Duplicate`, `Reveal in File Manager`, `Delete…` + `confirmOnDelete` guard Modal), `TitleBar.tsx` (`File ▸ Import Song…`), and token-only `studio.css`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (76 files, 0 cycles), `npm run test` (`122` renderer + `41` main = `163` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`13/13` Electron E2E passed in 12.0s with `BypassSandbox: true`).
  - Updated `docs/tracking/STATUS.md` (`Next: M3.1`, added `M3` summary), `docs/tracking/TEST_CASES.md` (`A9`, `C11`, `C12`, `E13`, unchecked `[manual]` `M3-1`..`M3-3`), and appended this entry.
  - **Files touched:** `src/shared/{types,ipc,lyrics}.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/main/infra/json.ts`, `src/main/services/storage.ts`, `src/main/ipc/songs.ts`, `src/renderer/model/{data/songs,stores/control-store}.ts`, `src/renderer/views/control/{ImportSongModal,LibraryPanel,TitleBar}.tsx`, `src/renderer/views/control/studio.css`, `tests/renderer/lib/lyrics.test.ts`, `tests/main/services/storage.test.ts`, `tests/renderer/views/songs-library.test.tsx`, `tests/e2e/m3-songs-library.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M3-1`..`M3-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M3` stays uncommitted until confirmed.
- **Why the Gap:** Operator verifies live paste/`.txt` drop, section-type persistence, and Song `<ContextMenu>` / Reveal in File Manager in `npm run dev` before commit.
- **Positives / What Went Well:** Strict 2-wave TDD caught `[D7sus4]` chord regex ordering and `pushToast` naming immediately; all M0–M2 tests stayed 100% green alongside 12 new M3 unit/component tests and restart-persistence E2E.
- **Next Steps:** User tests `M3-1`..`M3-3` in `npm run dev`, confirms `M3` commit, and reviews `M3.1` Check Gate.


### 2026-12-09 16:18 +07:00 — Change Default maxLinesPerSlide from 4 to 2 & Document M11 Settings Location
- **Date & Time:** 2026-12-09 16:18 +07:00
- **Category:** Edit, Test, Docs
- **Feature / Function:** `DEFAULT_LIBRARY_SETTINGS.maxLinesPerSlide`, `DEFAULT_LIBRARY_FALLBACK.maxLinesPerSlide`, `storage.ts` fallbacks, and `PLAN.md` (`Settings ▸ General`)
- **Problem / Request:** User requested changing the default `maxLinesPerSlide` from `4` to `2` while keeping it configurable in Settings (`"set max line default to 2, configurable in settings"`).
- **Goal:** Default newly created libraries and `ImportSongModal` to `2` lines per slide, keep `Settings ▸ General` configurability explicit in `PLAN.md`, and verify all unit and E2E suites.
- **Details:**
  - Updated `DEFAULT_LIBRARY_SETTINGS.maxLinesPerSlide` (`src/main/infra/config.ts`), `DEFAULT_LIBRARY_FALLBACK.maxLinesPerSlide` (`src/renderer/model/stores/settings-store.ts`), and fallback defaults in `importSong`/`saveSong` (`src/main/services/storage.ts`) from `4` to `2`.
  - Documented `maxLinesPerSlide` (`default 2`, configurable in `Settings ▸ General`) in `docs/specs/PLAN.md` (portable Settings split + `M11`).
  - Updated TDD assertions in `tests/main/infra/config.test.ts`, `tests/renderer/views/songs-library.test.tsx`, and `tests/e2e/m3-songs-library.spec.ts` to assert default `2`.
  - **Files touched:** `src/main/infra/config.ts`, `src/main/services/storage.ts`, `src/renderer/model/stores/settings-store.ts`, `docs/specs/PLAN.md`, `tests/main/infra/config.test.ts`, `tests/renderer/views/songs-library.test.tsx`, `tests/e2e/m3-songs-library.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M3-1`..`M3-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M3` stays uncommitted.
- **Why the Gap:** Operator confirms `M3-1`..`M3-3` in `npm run dev` before committing `M3`.
- **Positives / What Went Well:** Because `ImportSongModal` already reads `useSettingsStore((s) => s.library.maxLinesPerSlide)` and `songs:import` already defaults from `app_state.settings.library.maxLinesPerSlide`, both UI and IPC picked up default `2` automatically without any structural changes.
- **Next Steps:** Complete Electron E2E pass, then user verifies `M3-1`..`M3-3` in `npm run dev` before committing `M3`.


### 2026-12-09 16:36 +07:00 — Apply Optical Pill Math to Section Jump Pills (SlidesPanel)
- **Date & Time:** 2026-12-09 16:36 +07:00
- **Category:** Edit, Test, Docs
- **Feature / Function:** Arrangement / Section Jump Pills (`SlidesPanel.tsx`, `studio.css`)
- **Problem / Request:** User shared an optical CSS pill styling guide (concentric left icon + `π` corner-cutout text edge compensation + generalized `:first-child`/`:last-child` edge variables + optical gap) and asked to apply it to the quick section jump buttons (`Verse 1`, `Chorus`, `Intro`, etc.).
- **Goal:** Give `.studio-arrangement-pill` mathematically balanced concentric dot placement and `π`-compensated right label spacing without altering FigCraft color tokens.
- **Details:**
  - Tagged each arrangement `<Chip>` in `src/renderer/views/control/SlidesPanel.tsx` with `.studio-arrangement-pill` and `.studio-arrangement-pill-label`.
  - Added optical pill CSS rules in `src/renderer/views/control/studio.css` (`--py`, `--px`, `--dot`, `--pill: calc(var(--py) + 0.5lh)`, `--r: var(--pill)`, swatch `--edge: calc(var(--pill) - var(--dot) / 2 - var(--px))`, label `--edge: calc(var(--r) * (1 - pi / 4))`, optical `gap: max(var(--py), calc(var(--px) - (1lh - 1cap) / 2))`, and `> :first-child` / `> :last-child` edge margin bindings).
  - Added real-Chromium computed geometry assertions in `tests/e2e/m2-slides-preview.spec.ts` verifying concentric left/top/bottom dot clearance (`<= 1.5px` tolerance), native `pi` `marginInlineEnd` (`2px..3.5px`), and optical `gap > 4px`.
  - **Files touched:** `src/renderer/views/control/SlidesPanel.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m2-slides-preview.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M3-1`..`M3-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M3` stays uncommitted.
- **Why the Gap:** Operator verifies `npm run dev` visual appearance and `M3-1`..`M3-3` before commit.
- **Positives / What Went Well:** Scoping the optical pill math under `.studio-arrangement-pill` generalized the video's `1lh` icon rule cleanly to our `8px` colored section swatch while keeping `--bg-surface`/`--select-*` FigCraft tokens intact.
- **Next Steps:** Complete full build + Electron E2E verification, then user reviews live look in `npm run dev`.


### 2026-12-10 15:06 +07:00 — Auto-Recognize Section Group Types by Name with Explicit Override Precedence
- **Date & Time:** 2026-12-10 15:06 +07:00
- **Category:** Feature, Edit, Test, Docs
- **Feature / Function:** `inferSectionTypeFromLabel` & `parseLyricsText` (`src/shared/lyrics.ts`), `PLAN.md` Section B
- **Problem / Request:** User requested automatic section group recognition based on section name (`"make the grouping auto recognize based on its name"`).
- **Goal:** Auto-assign built-in section type colors/groups (`verse`, `pre-chorus`, `chorus`, `bridge`, `intro`, `outro`, `tag`) from English and Indonesian worship section labels on import/parse, while ensuring explicit `song.json` `sectionTypes` overrides always take precedence.
- **Details:**
  - Added exported `inferSectionTypeFromLabel(label)` in `src/shared/lyrics.ts` matching `pre-chorus` (checked before `chorus`), `verse` (`Verse`, `Bait`, `Stanza`, `Ayat`, `Kuplet`, `V1` — without false-matching `Vamp`), `chorus` (`Chorus`, `Refrein`/`Refrain`/`Reff`/`Ref`, `Korus`, `Koor`, `Ch`), `bridge` (`Bridge`, `Jembatan`, `Br`), `intro` (`Intro`, `Introduction`, `Pembukaan`, `Awal`, `Prelude`), `outro` (`Outro`, `Ending`, `Penutup`, `Akhir`, `Coda`, `Postlude`), `tag` (`Tag`, `Vamp`, `Hook`, `Ulangan`), and `'other'` fallback.
  - Updated `parseLyricsText` `ensureSection` to check `options.sectionTypes?.[label]?.trim() || inferSectionTypeFromLabel(label)`, guaranteeing explicit overrides (including forcing back to `'other'`) always win.
  - Updated `docs/specs/PLAN.md` Section B and `docs/tracking/TEST_CASES.md` (`C11`, `E13`).
  - Updated TDD suites (`tests/renderer/lib/lyrics.test.ts`, `tests/main/services/storage.test.ts`, `tests/renderer/views/songs-library.test.tsx`, `tests/e2e/m3-songs-library.spec.ts`) and confirmed red -> green.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (76 files, 0 cycles), `npm run test` (`122` renderer + `41` main = `163` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`13/13` Electron E2E passed in 20.4s with `BypassSandbox: true`).
  - **Files touched:** `src/shared/lyrics.ts`, `docs/specs/PLAN.md`, `tests/renderer/lib/lyrics.test.ts`, `tests/main/services/storage.test.ts`, `tests/renderer/views/songs-library.test.tsx`, `tests/e2e/m3-songs-library.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M3-1`..`M3-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M3` remains uncommitted.
- **Why the Gap:** Operator confirms `M3-1`..`M3-3` in `npm run dev` before committing `M3`.
- **Positives / What Went Well:** Single parser change in `src/shared/lyrics.ts` automatically propagated to renderer paste preview, disk import/read, and saved songs with zero drift across layers.
- **Next Steps:** User tests `M3-1`..`M3-3` in `npm run dev` (including auto-colored `[Bait]` / `[Reff]` / `[Pre-Chorus]` / `[Bridge]` imports + persisted manual overrides), then says `done` to commit `M3` and enter `M3.1` Check Gate.


### 2026-12-10 15:52 +07:00 — Add Configurable Per-Song Default Empty Slide (Default: Start of Song)
- **Date & Time:** 2026-12-10 15:52 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `SongEmptySlideMode` (`defaultSongEmptySlide: 'start'`), `songToDeckItem`, `setDefaultSongEmptySlide`, and `InspectorPanel ▸ Metadata ▸ Empty Slide`
- **Problem / Request:** User requested every song have one empty slide by default, configurable in Settings (`"can you make every song has one empty slide by default? configurable in settings"`, clarifying `(Recommended) Start of song — None / Start / End / Both`).
- **Goal:** Insert a clean blank slide (`lines: []`) per song at presentation/deck build time (`songToDeckItem`) rather than mutating canonical `lyrics.txt`, default to `'start'`, and let operators configure `'none' | 'start' | 'end' | 'both'` in Settings & `InspectorPanel ▸ Metadata` with instant live deck updates.
- **Details:**
  - Contracts & Builder: added `SongEmptySlideMode` + `LibrarySettings.defaultSongEmptySlide` (`src/shared/types.ts`) and `songToDeckItem(song, { emptySlide })` (`src/shared/lyrics.ts`) prepending/appending `sec-blank-start-*` / `sec-blank-end-*` sections (with `Blank` label & `arrangement` alignment).
  - Settings Defaults & Validation: set `defaultSongEmptySlide: 'start'` in `src/main/infra/config.ts` & `src/renderer/model/stores/settings-store.ts`; added enum guard in `src/main/services/settings.ts` (`INVALID_INPUT` for invalid values).
  - Store & UI: tracked `activeSong` in `src/renderer/model/stores/control-store.ts`, passed `library.defaultSongEmptySlide` into `songToDeckItem`, added `setDefaultSongEmptySlide` (persists to `settings.library.json` and rebuilds active deck live), excluded synthetic `sec-blank-*` rows from `song.json` section-type writes and `InspectorPanel ▸ Groups`, and added `Empty Slide` `<Select>` to `InspectorPanel ▸ Metadata`.
  - Spec & Trackers: documented `defaultSongEmptySlide` in `docs/specs/PLAN.md` (portable settings + `M11`), updated `docs/tracking/TEST_CASES.md` (`C11`, `C12`, `E13`), and ran full TDD + E2E checks.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (76 files, 0 cycles), `npm run test` (`122` renderer + `41` main = `163` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`13/13` Electron E2E passed in 20.2s with `BypassSandbox: true`).
  - **Files touched:** `src/shared/{types,lyrics}.ts`, `src/main/{infra/config,services/settings}.ts`, `src/renderer/model/stores/{settings-store,control-store}.ts`, `src/renderer/views/control/InspectorPanel.tsx`, `docs/specs/PLAN.md`, `tests/renderer/lib/lyrics.test.ts`, `tests/main/{infra/config,services/settings}.test.ts`, `tests/renderer/views/songs-library.test.tsx`, `tests/e2e/m3-songs-library.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M3-1`..`M3-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M3` stays uncommitted.
- **Why the Gap:** Operator checks live `npm run dev` behavior before committing `M3`.
- **Positives / What Went Well:** Injecting blank slides in `songToDeckItem` instead of `lyrics.txt` lets changing `Empty Slide` update all existing library songs instantaneously without disk rewrites.
- **Next Steps:** User tests `M3-1`..`M3-3` (and start blank slide + `Inspector ▸ Metadata ▸ Empty Slide`) in `npm run dev`, then says `done` to commit `M3` and run `M3.1` Check Gate.


### 2026-12-10 16:12 +07:00 — Sign Off M3 Manual Checks & Close M3 for Commit
- **Date & Time:** 2026-12-10 16:12 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M3` sign-off (`M3-1`..`M3-3` verified, `STATUS.md` finalized, `M3` commit, `M3.1` approved)
- **Problem / Request:** User confirmed `M3` manual checks (`M3-1`..`M3-3`), approved updating `STATUS.md` & committing `M3`, and approved starting `M3.1` (`"yes, update and commit, and let's go to M3.1"`).
- **Goal:** Refresh the stale `M3` bullet in `docs/tracking/STATUS.md` with post-M3 refinements (`maxLinesPerSlide: 2`, optical pill math, section name auto-recognition, `defaultSongEmptySlide: 'start'`, `M3-1`..`M3-3` confirmed) and commit `M3` cleanly before beginning `M3.1`.
- **Details:**
  - Updated `docs/tracking/STATUS.md` `M3` summary bullet under `## Done`.
  - Appended this sign-off entry to `docs/tracking/WORKLOG.md`.
  - **Files touched:** `docs/tracking/{STATUS,WORKLOG}.md`
- **Gaps Still Existing:** None for `M3`.
- **Why the Gap:** N/A
- **Positives / What Went Well:** All `M3` automated (`122` renderer + `41` main + `13` E2E) and manual (`M3-1`..`M3-3`) gates passed cleanly.
- **Next Steps:** Commit `M3` via Conventional Commits and proceed with TDD implementation of `M3.1` (New Song + Song Properties Modal).


### 2026-12-10 16:25 +07:00 — Implement & Verify M3.1 New Song + Song Properties Modal
- **Date & Time:** 2026-12-10 16:25 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M3.1` (`createNewSong`, `updateSongProperties`, `NewSongModal`, `SongPropertiesModal`, `File ▸ New Song` / `Ctrl+N`)
- **Problem / Request:** Operator committed `M3` (`9989068`) and approved `M3.1` Check Gate (`"yes, update and commit, and let's go to M3.1"`) to create new songs in-app and edit song metadata/tags while keeping disk slugs immutable.
- **Goal:** Provide `NewSongModal` (`+`, `File ▸ New Song`, `Ctrl/Cmd+N`) creating canonical song files and immediately opening `SongPropertiesModal` (`title / author / ccli / key / copyright / tags / maxLinesPerSlide`) without renaming `songs/<slug>/`.
- **Details:**
  - Contracts & Preload: added `CreateSongInput` and `UpdateSongPropertiesInput` (`src/shared/types.ts`), `SONGS_CREATE` (`songs:create`) and `SONGS_UPDATE_PROPERTIES` (`songs:updateProperties`) in `src/shared/ipc.ts` and `src/preload/index.ts`.
  - Main Storage & IPC: implemented `createNewSong`, `updateSongProperties`, tag deduplication/trimming, and direct metadata override resolution in `buildSongFromFiles` (`src/main/services/storage.ts`, keeping `slug` immutable and cleared optional fields cleared) + IPC handlers in `src/main/ipc/songs.ts`.
  - Renderer Data/Store/UI: added `createSongViaIpc` & `updateSongPropertiesViaIpc` (`src/renderer/model/data/songs.ts`), store state/actions (`newSongModalOpen`, `songPropertiesTarget`, `openNewSongModal`, `createSong`, `openSongPropertiesModal`, `updateSongProperties`) in `src/renderer/model/stores/control-store.ts`, `NewSongModal.tsx`, `SongPropertiesModal.tsx` (using studio `IconButton`/`Badge`/`Modal`/`TextInput`/`NumberInput` with zero raw HTML controls), updated `LibraryPanel.tsx`, `InspectorPanel.tsx`, `TitleBar.tsx`, `ControlRoot.tsx`, and `studio.css`.
  - Tests & Race Fix: added 2 storage unit tests (`tests/main/services/storage.test.ts`), 3 UI/store tests (`tests/renderer/views/song-properties.test.tsx`), E2E spec (`tests/e2e/m3-1-song-properties.spec.ts`), and added a disk `song.json` poll before `app.close()` in `tests/e2e/m3-songs-library.spec.ts` to eliminate an async IPC-before-exit timing race.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (78 files, 0 cycles), `npm run test` (`125` renderer + `43` main = `168` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`14/14` Electron E2E passed in 22.0s with `BypassSandbox: true`).
  - **Files touched:** `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{services/storage,ipc/songs}.ts`, `src/renderer/model/{data/songs,stores/control-store}.ts`, `src/renderer/views/control/{NewSongModal,SongPropertiesModal,LibraryPanel,InspectorPanel,TitleBar,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/services/storage.test.ts`, `tests/renderer/views/song-properties.test.tsx`, `tests/e2e/{m3-1-song-properties,m3-songs-library}.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` item `M3.1-1` in `docs/tracking/TEST_CASES.md` awaits operator verification in `npm run dev`; `M3.1` remains uncommitted until confirmed.
- **Why the Gap:** Operator tests create/edit/rename/delete live in `npm run dev` before committing `M3.1`.
- **Positives / What Went Well:** TDD caught `buildSongFromFiles`'s `lyrics.txt` header fallback bug (which would have resurrected cleared fields), and E2E surfaced both the `Add tag`/`Add Tag` selector ambiguity and `m3-songs-library.spec.ts`'s close-before-IPC timing race.
- **Next Steps:** Operator runs `[manual]` `M3.1-1` in `npm run dev`, confirms `M3.1` for commit, and moves to `M4` Check Gate.


### 2026-12-10 21:03 +07:00 — Sign Off M3.1 Manual Check & Commit M3.1
- **Date & Time:** 2026-12-10 21:03 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M3.1` sign-off (`M3.1-1` confirmed, `STATUS.md` updated, `M3.1` commit, `M4` Check Gate)
- **Problem / Request:** Operator confirmed `M3.1` (`M3.1-1`) and asked to commit `M3.1` and open `M4` Check Gate (`"okay then, commit, and M4 Check Gate"`).
- **Goal:** Mark `M3.1-1` confirmed in `STATUS.md`, commit only the 21 `M3.1` files cleanly (leaving the 3 unrelated M19 Phone Remote spec/design edits unstaged), and present the `M4` Check Gate.
- **Details:**
  - Updated `docs/tracking/STATUS.md` `M3.1` bullet (`[manual]` check `M3.1-1` confirmed).
  - Staged and committed the 21 `M3.1` files; preserved unstaged `design/presenting-app.figcraft`, `docs/specs/DESIGN.md`, and `docs/specs/PLAN.md`.
  - Appended this sign-off entry to `docs/tracking/WORKLOG.md`.
  - **Files touched:** `docs/tracking/{STATUS,WORKLOG}.md`
- **Gaps Still Existing:** None for `M3.1`; `design/presenting-app.figcraft`, `docs/specs/DESIGN.md`, and `docs/specs/PLAN.md` remain unstaged with separate M19 spec additions.
- **Why the Gap:** Preserved separation of concerns so the `feat(M3.1)` commit contains strictly `M3.1` work.
- **Positives / What Went Well:** Clean selective staging prevented mixing unrelated M19 spec edits into the `M3.1` commit.
- **Next Steps:** Review and confirm `M4` Check Gate (`Bible Bin — Pre-Built SQLite FTS5 Bibles`) before writing any `M4` code.


### 2026-12-10 21:25 +07:00 — Implement & Verify M4 Bible Bin (Pre-Built SQLite FTS5 Bibles)
- **Date & Time:** 2026-12-10 21:25 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M4` (`db.ts`, `build-bibles.ts`, `services/bible.ts`, `ipc/bible.ts`, `scripture.ts`, `BibleTab.tsx`, `<OutputView />` superscripts)
- **Problem / Request:** User approved `M4` Check Gate (`"go"`) after committing `M3.1` (`3b9deb7`) to add offline pre-built SQLite FTS5 Bibles (`KJV` + `WEB`), typed reference parsing, Book/Chapter/Verse browsing, `versesPerSlide` splitting, and superscript verse numbers.
- **Goal:** Ship bundled public-domain `kjv.sqlite` and `web.sqlite`, provision them to `<library>/bibles/` on first launch, implement accent/case-insensitive book-table reference parsing & read-only SQLite queries, render superscript verse numbers + passage references identically across `<OutputView />` preview/thumbnails, and build Bottom Bin `BibleTab.tsx` matching FigCraft frame `1278`.
- **Details:**
  - Contracts & Preload: added `VerseSpan`, `BibleTranslationInfo`, `BibleBook`, `BibleVerse`, `ParsedBibleReference`, `BibleLookupResult` (`src/shared/types.ts`), 4 `bible:*` channels (`src/shared/ipc.ts`, `src/preload/index.ts`), and `verseSpans`/`reference` forwarding + diffing + superscript/`output-scripture-ref` rendering (`src/renderer/render/{group-colors,output-diff,OutputView}`).
  - Pre-Built Bibles & DB Infra: created `src/main/infra/db.ts` (`openSqliteDatabase`, shared `M4`/`M16` schema with `unicode61 remove_diacritics 2` FTS5, `validateBibleDatabase`), `scripts/build-bibles.ts` + `scripts/run-build-bibles.mjs` (`build:bibles`), generating `resources/bibles/kjv.sqlite` (66 books, 31,102 verses), `resources/bibles/web.sqlite` (66 books, 31,103 verses), and `resources/bibles/SOURCES.md`.
  - Main Service & IPC: created `src/main/services/bible.ts` (`ensureBundledBibles`, `normalizeBibleLookupToken`, `parseReference`, `listBibleTranslations`, `getBibleBooks`, `getBibleChapter`, `lookupBibleReference`) and `src/main/ipc/bible.ts`; wired first-run provisioning via `resolveBundledBiblesDir()` in `src/main/index.ts`.
  - Renderer Data/Store/UI: created `src/renderer/model/data/scripture.ts` (`formatVerseRangeRef`, `versesToSlides`, `versesToDeckItem`, `formatCopyPassageText`, IPC wrappers), added `activeBiblePassage` / `presentBibleVerses` / `setBibleDisplaySettings` / `queueBibleToService` in `src/renderer/model/stores/control-store.ts`, added optional `ariaLabel` to `Toggle.tsx`, built `src/renderer/views/control/BibleTab.tsx`, replaced Bible placeholder in `ControlRoot.tsx`, and added `.studio-bible-*` CSS in `studio.css`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (83 files, 0 cycles), `npm run test` (`131` renderer + `46` main = `177` Vitest passed), `npm run build` (0), and `npm run test:e2e` (`15/15` Electron E2E passed in 15.2s with `BypassSandbox: true`).
  - **Files touched:** `package.json`, `scripts/{build-bibles.ts,run-build-bibles.mjs}`, `resources/bibles/{kjv.sqlite,web.sqlite,SOURCES.md}`, `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{index,infra/db,services/bible,ipc/bible}.ts`, `src/renderer/render/{group-colors.ts,output-diff.ts,OutputView.tsx}`, `src/renderer/model/{data/scripture,stores/control-store}.ts`, `src/renderer/views/{ui/Toggle.tsx,control/BibleTab.tsx,control/ControlRoot.tsx,control/studio.css}`, `tests/main/services/bible.test.ts`, `tests/renderer/{lib/scripture.test.ts,views/bible-tab.test.tsx}`, `tests/e2e/m4-bible-bin.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M4-1`..`M4-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M4` stays uncommitted (and the 3 unrelated M19 Phone Remote spec/design files remain untouched).
- **Why the Gap:** Operator tests live KJV/WEB lookup, column selection, superscript toggles, and verse `<ContextMenu>` in `npm run dev` before committing `M4`.
- **Positives / What Went Well:** Real-app E2E immediately caught `app.getAppPath()` pointing to `out/main` when launched via Electron CLI so `resolveBundledBiblesDir()` now handles packaged, `electron-vite dev`, and E2E paths reliably.
- **Next Steps:** Operator checks `M4-1`..`M4-2` in `npm run dev`, confirms `M4` commit, and reviews `M5` Check Gate.


### 2026-12-11 07:20 +07:00 — Fix BottomBin Center-Column Placement & BibleTab Squashed List Rows
- **Date & Time:** 2026-12-11 07:20 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `WorkspaceLayout`, `BottomBin`, `BibleTab` (`src/renderer/views/control/{WorkspaceLayout.tsx,BibleTab.tsx,studio.css}`), `AGENTS.md` `## Lessons`
- **Problem / Request:** Operator screenshot showed Bible book/chapter/verse rows squashed into tiny vertical slivers and pointed out that in `design/presenting-app.figcraft` (`04 Screens` frame `1748`) `BottomBin` sits in the center column between Left and Right panels rather than spanning full window width.
- **Goal:** Match FigCraft frame `1748` by docking `BottomBin` + its horizontal splitter inside `.studio-center-column` beneath `SlidesPanel`, prevent list items from shrinking inside scrollable flex columns, refine `BibleTab` two-row compact header + slim dark scrollbars for the narrower center drawer, and guard both layout invariants in real-Electron E2E.
- **Details:**
  - Moved `BottomBin` and its conditional `Resize Bottom Bin` splitter into `<main className="studio-center-column">` inside `WorkspaceLayout.tsx` so `Library`/`Service` (Left) and `Preview`/`Inspector` (Right) span full workspace height.
  - Added `flex-shrink: 0; min-height: 26px; display: flex; align-items: center; line-height: 1.35;` on `.studio-bible-item`, changed `.studio-bottom-bin-content` to `overflow: hidden; display: flex; flex-direction: column;`, moved `Verses per slide` + `Superscript` onto a compact `.studio-bible-subbar` row in `BibleTab.tsx`, tightened `.studio-bible-grid` column widths, and added slim dark scrollbar styling (`6px` `--border-strong` thumb) on `.studio-bible-col` & `.studio-bible-preview`.
  - Extended `tests/e2e/m4-bible-bin.spec.ts` (`E15` in `TEST_CASES.md`) with computed bounding-box checks verifying `bottom-bin` sits strictly between `panel-library` and `panel-preview` and that book/chapter/verse rows render at `height >= 22px`.
  - Appended `## Lessons` rule in `AGENTS.md` and refreshed `docs/tracking/{TEST_CASES,WORKLOG}.md`.
  - **Files touched:** `src/renderer/views/control/{WorkspaceLayout.tsx,BibleTab.tsx,studio.css}`, `tests/e2e/m4-bible-bin.spec.ts`, `AGENTS.md`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M4-1`..`M4-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M4` stays uncommitted.
- **Why the Gap:** Operator needs to visually confirm the fixed center-column `BibleTab` look in `npm run dev` before committing `M4`.
- **Positives / What Went Well:** Exporting full screen frame `1748` alongside `1278` immediately revealed both root causes (`WorkspaceLayout` drawer placement + flex-column `flex-shrink: 1` row squashing).
- **Next Steps:** Operator verifies `M4-1`..`M4-2` visually in `npm run dev` and confirms committing `M4`.


### 2026-12-11 07:36 +07:00 — Add M45 Extended Community Bible Importers to End of Roadmap
- **Date & Time:** 2026-12-11 07:36 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** `M45` — Beblia XML & OpenLP `.sqlite` user-imported Bible converters (`docs/specs/PLAN.md`, `docs/specs/PHASES.md`)
- **Problem / Request:** User asked to add Beblia XML (`Beblia/Holy-Bible-XML-Format`) and OpenLP `.sqlite` Indonesian Bible support (`"indonesian is not built in, m19 is already commited, put it on very last"`).
- **Goal:** Document user-imported (never bundled) Beblia XML and OpenLP `.sqlite` importers as `M45` at the end of Phase 10 after verifying copyright (`IndonesianBible.xml` copyright notice) and schemas.
- **Details:**
  - Added `[Deferred — M45]` in Section C (`Bible`) and `- **M45 — Extended Community Bible Importers (Beblia XML & OpenLP \`.sqlite\`, User-Imported Only)**` under Phase 10 in `docs/specs/PLAN.md` (covering `<bible><testament><book number>` parsing with localized English + Indonesian `Kejadian`–`Wahyu` book tables + OpenLP `.sqlite` conversion into shared `M4`/`M16` FTS5 `.sqlite`).
  - Added `M45` to Phase 10 (`M43`, `M44`, `M45`) and the Phase Review Log table in `docs/specs/PHASES.md`.
  - Appended this entry to `docs/tracking/WORKLOG.md`.
  - **Files touched:** `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `M4` remains uncommitted awaiting operator visual sign-off on `M4-1`..`M4-2` in `npm run dev`.
- **Why the Gap:** Only spec planning requested for `M45`; code awaits `M4` sign-off/commit.
- **Positives / What Went Well:** Clear copyright boundary keeps repo strictly public-domain (`KJV`, `WEB`) while enabling one-click import for Indonesian church OpenLP/Beblia files at `M45`.
- **Next Steps:** Operator verifies `M4-1`..`M4-2` visually in `npm run dev` and confirms committing `M4` + `M45` spec updates.


### 2026-12-11 07:40 +07:00 — Sign Off M4 Manual Checks & Commit M4
- **Date & Time:** 2026-12-11 07:40 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M4` sign-off (`M4-1`..`M4-2` confirmed `[x]` in `TEST_CASES.md`, `STATUS.md` finalized, `M4` commit)
- **Problem / Request:** Operator confirmed `M4-1`..`M4-2` in `TEST_CASES.md` (`[x]`) and requested committing `M4` (`"commit m4"`).
- **Goal:** Refresh `STATUS.md` `M4` Done bullet (center-column `BottomBin` fix + `M4-1`..`M4-2` confirmed), append sign-off log, and commit all remaining `M4` changes cleanly.
- **Details:**
  - Updated `docs/tracking/STATUS.md` `M4` bullet under `## Done`.
  - Appended this sign-off entry to `docs/tracking/WORKLOG.md`.
  - Staged and committed all `M4` files (`AGENTS.md`, `resources/bibles/`, `scripts/`, `src/`, `tests/`, `docs/tracking/`).
  - **Files touched:** `docs/tracking/{STATUS,WORKLOG}.md`
- **Gaps Still Existing:** None for `M4`.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Clean two-commit separation (`docs(M45)` `4b243e2` and `feat(M4)`).
- **Next Steps:** Open `M5` Check Gate (Media Bin, Bundled FFmpeg Pipeline & Service Playlists) when ready.


### 2026-12-11 08:06 +07:00 — Implement & Verify M5 Media Bin, Bundled FFmpeg Pipeline & Service Playlists
- **Date & Time:** 2026-12-11 08:06 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M5` (`infra/ffmpeg.ts`, `services/media.ts`, `services/playlists.ts`, `MediaTab.tsx`, `ServicePanel.tsx`, `endOfDeckAction: 'advance'`)
- **Problem / Request:** User approved `M5` Check Gate (`"go"`) after `M4` commit (`8141e5d`) to build the referenced Media Bin, bundled FFmpeg/FFprobe pipeline, and persistent Service Playlists.
- **Goal:** Provide offline media probing and H.264/AAC MP4 transcoding (`ffmpeg-static`/`ffprobe-static` with `asar.unpacked` rewriting), safe out-of-folder `media://` serving + Copy-in, ProPresenter-style `MediaTab` + scrubbable `PREVIEW · 1×` strip, `ServicePanel` with mixed item types + reorder + operator notes + `reopenLastOnStartup`, and cross-item `endOfDeckAction: 'advance'`.
- **Details:**
  - Contracts & Preload: created `src/main/types/ffprobe-static.d.ts`, extended `MachineSettings` (`lastPlaylistId`), Media, and Service Playlist types (`src/shared/types.ts`), added `mediaFile` (`src/main/infra/paths.ts`), `lastPlaylistId: null` (`src/main/infra/config.ts`), `registeredMediaPaths` allow-list (`src/main/infra/state.ts`), `media:*` & `playlists:*` IPC + `webUtils.getPathForFile` (`src/shared/ipc.ts`, `src/preload/index.ts`).
  - Main Infra, Services & IPC: created `src/main/infra/ffmpeg.ts` (`resolveUnpackedBinaryPath`, `classifyMediaCodec`, `probeMediaFile`, `transcodeMediaToMp4`), `src/main/services/media.ts` (`media.json`, outside-folder flag, collision-safe copy-in, keep/replace transcode, collections, non-destructive remove), `src/main/services/playlists.ts` (`playlists/<id>.json` CRUD with corrupt-file flagging), `src/main/ipc/{media,playlists}.ts`; updated `registerMediaProtocol` in `src/main/infra/windows.ts` to allow explicitly registered out-of-folder files + dynamic `mediaFolder`; wired everything in `src/main/index.ts`.
  - Renderer Data, Store & Views: created `src/renderer/model/data/{media,playlists}.ts`, extended `src/renderer/model/stores/control-store.ts` (`loadMedia`, `importMediaPaths`, `copyMediaToFolder`, `transcodeMedia`, `presentMediaBackground`, `playMediaAudio`, `loadPlaylists`, `createPlaylist`, `addSongToService`, upgraded `queueBibleToService`, `addMediaToService`, `addNoteToService`, `reorderServiceItem`, `moveServiceItem`, `updateServiceItemNote`, `endOfDeckAction: 'advance'`), implemented `src/renderer/views/control/MediaTab.tsx` (matching FigCraft `1355`) and `src/renderer/views/control/ServicePanel.tsx` (matching FigCraft `1043`), wired `Add to Service` in `LibraryPanel.tsx` & `BibleTab.tsx`, mounted `<MediaTab />`, progress subscription, and single Control `<audio>` host in `ControlRoot.tsx`, and added `.studio-media-*`/`.studio-service-*` token styles in `studio.css`.
  - Verification results: `npm run typecheck` (0 errors), `npm run lint` (0 errors/warnings), `npm run check:deps` (92 files, 0 cycles), `npm run test` (`133` renderer + `58` main = `191` Vitest passed), `npm run build` (clean), and `npm run test:e2e` (`16/16` Electron E2E passed in 29.6s with `BypassSandbox: true`).
  - **Files touched:** `src/main/types/ffprobe-static.d.ts`, `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{index,infra/paths,infra/config,infra/state,infra/windows,infra/ffmpeg,services/media,services/playlists,ipc/media,ipc/playlists}.ts`, `src/renderer/model/{data/media,data/playlists,stores/control-store}.ts`, `src/renderer/views/control/{MediaTab,ServicePanel,LibraryPanel,BibleTab,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/{infra/ffmpeg,services/media,services/playlists}.test.ts`, `tests/renderer/{stores/control-store.test.ts,views/media-playlists.test.tsx}`, `tests/e2e/m5-media-playlists.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M5-1`..`M5-3` in `docs/tracking/TEST_CASES.md` await human operator verification in `npm run dev`; `M5` remains uncommitted until confirmed.
- **Why the Gap:** Manual checks require operator sign-off before committing `M5`.
- **Positives / What Went Well:** TDD caught Electron 45 `File.path` removal (`webUtils.getPathForFile`), out-of-folder `media://` allow-listing, idle `<audio>` mount warning in jsdom, and `<button>` accessible-name collision (`1× Prev` vs `Prev` transport button) before manual QA.
- **Next Steps:** Operator runs `[manual]` `M5-1`..`M5-3` in `npm run dev`, confirms `M5` commit, and reviews `M6` Check Gate.


### 2026-12-11 08:46 +07:00 — Always-Visible Media Preview Pane & Zero-Black-Flash Background Crossfade
- **Date & Time:** 2026-12-11 08:46 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `MediaTab` persistent `PREVIEW · 1×` pane & `<OutputView />` dual-slot background crossfade
- **Problem / Request:** User noticed `PREVIEW · 1×` in `MediaTab` only appeared after selecting an item and that switching live backgrounds occasionally showed a brief black flash between transitions while the incoming image/video decoded.
- **Goal:** Keep the `PREVIEW · 1×` pane permanently mounted inside `MediaTab` with an empty placeholder when nothing is selected, and keep the previous live background visible underneath incoming media until decoded (`onLoad`/`onLoadedData`/`onCanPlay`) before crossfading smoothly.
- **Details:**
  - `src/renderer/views/control/MediaTab.tsx` + `src/renderer/views/control/studio.css`: Always render `<aside data-testid="media-preview-pane">` on the right of `MediaTab`; display `.studio-media-preview-empty` (`Select media to preview`) when `preview_item` is `null` and keep `×` close button only when an item is active.
  - `src/renderer/render/OutputView.tsx`: Added synchronous dual-slot transition state (`active` at `zIndex: 1` starting at `opacity: 0` until `<img>` `onLoad` / `<video>` `onLoadedData`+`onCanPlay`, with `outgoing` held underneath at `zIndex: 0`, `opacity: 1` until fade finishes or `500ms` safety fallback, and instant teardown on `Clear`/`Black`/`Logo` or `isThumbnail`).
  - Added TDD tests in `tests/renderer/render/OutputView.test.tsx` (`holds_previous_background_underneath_during_background_transition_until_incoming_is_ready`) and `tests/renderer/views/media-playlists.test.tsx`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (92 files, 0 cycles), `npm run test` (`134` renderer + `58` main = `192` Vitest passed), `npm run build` (clean), `npm run test:e2e` (`16/16` Electron E2E passed in `20.9s` with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/render/OutputView.tsx`, `src/renderer/views/control/{MediaTab.tsx,studio.css}`, `tests/renderer/{render/OutputView.test.tsx,views/media-playlists.test.tsx}`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M5-1`..`M5-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`.
- **Why the Gap:** Operator must visually confirm persistent preview + smooth background transitions in `npm run dev`.
- **Positives / What Went Well:** Synchronous React render-phase state adjustment eliminated the single-frame black gap on initial state transition, and caching `active_key` in `commitReady` avoided cancelling rAF on cached media.
- **Next Steps:** Operator checks `M5-1`..`M5-3` in `npm run dev` and confirms committing `M5`.


### 2026-12-11 09:02 +07:00 — Fix HTML5 Drag-and-Drop in ServicePanel & Cross-Panel Drag-to-Service
- **Date & Time:** 2026-12-11 09:02 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `ServicePanel` HTML5 drag-reorder & cross-panel drag-to-service (`app.css`, `playlists.ts`, `control-store.ts`, `LibraryPanel`, `MediaTab`, `BibleTab`, `ServicePanel`)
- **Problem / Request:** Operator reported drag-and-drop not working on Service Plan (`"drag and drop not working on service"`).
- **Goal:** Enable reliable HTML5 drag-and-drop reordering inside `ServicePanel` and direct dragging of Songs (`LibraryPanel`), Media (`MediaTab`), and Bible verses (`BibleTab`) into `ServicePanel`.
- **Details:**
  - Root causes: `src/renderer/app.css` applied `* { -webkit-user-drag: none; }`, suppressing HTML5 `draggable` across all Chromium elements; `ServicePanel` lacked `dataTransfer.setData` and panel-level drop handlers; and `LibraryPanel`/`MediaTab`/`BibleTab` lacked `draggable` + drag payload emitters.
  - `src/renderer/app.css`: Added `[draggable='true'] { -webkit-user-drag: element; }` so explicit `draggable` elements initiate Chromium drag gestures cleanly.
  - `src/renderer/model/data/playlists.ts` + `control-store.ts`: Added `SERVICE_DRAG_MIME`, `writeServiceDragPayload`/`readServiceDragPayload`/`hasServiceDragPayload`/`clearServiceDragPayload`, and `insertServiceItemAt` with optional `insert_index` on `addSongToService`, `addMediaToService`, and `queueBibleToService`.
  - `LibraryPanel.tsx`, `MediaTab.tsx`, `BibleTab.tsx`: Wired `draggable`, `onDragStart`, and `onDragEnd` (with `draggable={false}` on `MediaTab` `<img>` thumbnails).
  - `ServicePanel.tsx` + `studio.css`: Wired `effectAllowed`, top/bottom half hit-testing with `.studio-service-item--drop-before`/`.studio-service-item--drop-after` accent indicators, panel-wide drop fallback (`panel_drag_over`), and exact index math for internal reorder vs external insert.
  - Recorded `-webkit-user-drag: element` rule in `AGENTS.md` `## Lessons`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (92 files, 0 cycles), `npm run test` (`135` renderer + `58` main = `193` Vitest passed), `npm run build` (clean), and `npm run test:e2e` (`16/16` Electron E2E passed in `18.9s` with `BypassSandbox: true`, including real HTML5 `dragTo` add and reorder).
  - **Files touched:** `AGENTS.md`, `src/renderer/app.css`, `src/renderer/model/{data/playlists,stores/control-store}.ts`, `src/renderer/views/control/{LibraryPanel,MediaTab,BibleTab,ServicePanel}.tsx`, `src/renderer/views/control/studio.css`, `tests/renderer/views/media-playlists.test.tsx`, `tests/e2e/m5-media-playlists.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M5-1`..`M5-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`.
- **Why the Gap:** Operator must re-test drag-and-drop and manual items in `npm run dev`.
- **Positives / What Went Well:** Checking computed `-webkit-user-drag: element` and calling Playwright `dragTo()` inside real Electron E2E catches Chromium-only drag suppressions that jsdom unit tests cannot observe.
- **Next Steps:** Operator tests drag-reorder & drag-to-service plus `M5-1`..`M5-3` in `npm run dev`, then confirms committing `M5`.


### 2026-12-11 09:22 +07:00 — Align Control Studio UI with FigCraft Design System
- **Date & Time:** 2026-12-11 09:22 +07:00
- **Category:** Fix, Edit, Docs
- **Feature / Function:** Control Studio visual & layout alignment with `design/presenting-app.figcraft` (`TitleBar`, `LibraryPanel`, `ServicePanel`, `SlidesPanel`, `SlidesGrid`, `PreviewPanel`, `InspectorPanel`, `BottomBin`, `BibleTab`, `MediaTab`, `WorkspaceLayout`, `studio.css`, `DEFAULT_WORKSPACE_LAYOUT`)
- **Problem / Request:** User requested auditing `design/presenting-app.figcraft` against the running app (`"check figcraft and the app, check for mismatch, and fix it on the app"`).
- **Goal:** Eliminate visual/structural mismatches between `design/presenting-app.figcraft` (`02 Primitives`, `03 Workspace Panels`, `04 Screens`) and the app while preserving all approved M1–M5 refinements (4px section strip + neutral card headers, switched Inspector tabs, auto-hugging `PreviewPanel`, optical pill math, always-visible `PREVIEW · 1×` pane, center-column `BottomBin`, and HTML5 drag-and-drop).
- **Details:**
  - Verified all 152 FigCraft variables match `src/renderer/tokens.css` 1:1 with zero token value drift.
  - Global CSS & layout defaults (`src/renderer/views/control/studio.css`, `src/shared/types.ts`): replaced undefined `var(--stroke-hairline)` (which broke borders on selected Bible rows and properties slug badges) with `1px`; removed `scrollbar-width: thin` overrides that suppressed `::-webkit-scrollbar` and triggered native Windows arrowed scrollbars; changed dark-mode card/row borders from `--border-subtle` (same hex as `--bg-surface`) to `--border-default`; bumped `DEFAULT_WORKSPACE_LAYOUT.bottomBinHeightPx` from `220` to `256`; added solid high-contrast `.studio-live-badge` utility.
  - `TitleBar.tsx`: aligned `20×20` monogram, compact `Show | Edit | Stage` pill switcher (`height: 26px`, neutral `--select-bg`), `Output / Stage / Confidence` pill toggles (amber active state + inner dot), `<Divider orientation="vertical" />`, and `24×24` bordered theme toggle button.
  - `LibraryPanel.tsx` & `ServicePanel.tsx`: added bordered `24×24` header icon buttons, search icon + `/` keycap on Library search input, `select/*` active Library row styling, two-tier `ServicePanel` header (`SERVICE PLAN` above compact playlist `<Select>`), dashed `Op only` styling for operator notes, and `--bg-base` panel footers.
  - `SlidesPanel.tsx` & `SlidesGrid.tsx`: switched deck header title to mixed-case `14px` semibold with mono slide-count `<Badge>`, compact segmented `Grid | List` tabs, recessed `--bg-canvas` slides body, and solid amber `LIVE` badges.
  - `PreviewPanel.tsx`, `InspectorPanel.tsx`, `WorkspaceLayout.tsx`, `tests/e2e/m1-studio-shell.spec.ts`: aligned Live Preview to FigCraft (`LIVE PREVIEW` + dot `OUTPUT` badge, amber live stage ring, 3-tile vertical `Clear | Black | Logo` override rail matching stage height, full-width `< Prev | Next > | Next Group >> | Lock` transport row with primary amber `Next`, `ACTIVE LAYERS` + `N active` header above 5 equal-width icon layer tiles + divider + red `X` Clear All button), updated `measureRightColumnMinWidth` and `m1-studio-shell.spec.ts` geometry assertions, and made `InspectorPanel` underline tabs full-bleed with compact `<Select>` controls.
  - `BottomBin.tsx`, `BibleTab.tsx`, `MediaTab.tsx`: switched `BottomBin` tabs to underline style (`--bg-base` header), aligned `BibleTab` compact toolbar + `↵` reference hint + unified bordered 4-column browser grid with `--bg-canvas` preview, and aligned `MediaTab` edge-to-edge 3-pane layout (`PLAYLISTS` | recessed `--bg-canvas` grid | `PREVIEW · 1×` with `info` `PREVIEW` badge and `--info-fg` active preview border).
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (92 files, 0 cycles), `npm run test` (`135` renderer + `58` main = `193` Vitest passed), `npm run build` (clean), `npm run test:e2e` (`16/16` Electron E2E passed in `19.1s` with `BypassSandbox: true`), plus side-by-side visual screenshot verification at `1440×900` (Dark Media, Dark Bible, Dark List View, Light Bible).
  - **Files touched:** `src/shared/types.ts`, `src/renderer/views/control/{TitleBar,LibraryPanel,ServicePanel,SlidesPanel,SlidesGrid,PreviewPanel,WorkspaceLayout,BottomBin,BibleTab,MediaTab}.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M5-1`..`M5-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M5` remains uncommitted until confirmed.
- **Why the Gap:** Manual checks require human operator confirmation before committing `M5`.
- **Positives / What Went Well:** Exporting FigCraft JSON + PNGs alongside real Playwright Electron screenshots immediately exposed invisible CSS bugs (`--stroke-hairline` typo, `scrollbar-width` disabling webkit dark scrollbars, and `--bg-surface === --border-subtle` dark card borders) that unit tests cannot catch.
- **Next Steps:** Operator checks the updated look + `M5-1`..`M5-3` in `npm run dev` and confirms when ready to commit `M5`.


### 2026-12-11 09:26 +07:00 — Fix Preview Panel Right-Column Splitter Ratchet Bug
- **Date & Time:** 2026-12-11 09:26 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** Right-column splitter resize (`WorkspaceLayout.measureRightColumnMinWidth`, `PreviewPanel.tsx`, `studio.css`)
- **Problem / Request:** Operator reported Preview panel resizing not following mouse movement (`"preview panel resizing not following my mouse"`).
- **Goal:** Keep `measureRightColumnMinWidth()` strictly constant during pointer drags so widening and shrinking the right Preview column tracks the mouse 1:1 down to the intrinsic transport floor.
- **Details:**
  - Root cause: `measureRightColumnMinWidth()` read `scrollWidth` / `getBoundingClientRect().width` on `preview-transport-group` (`width: 100%` with `flex: 1` `Next` button), so every drag step inflated `min_right_width_px` to `currentWidth + 24px` and blocked shrinking rightward.
  - Wrapped `Next` label + icon in `<span className="studio-transport-next-content" data-transport-intrinsic="true">` (`PreviewPanel.tsx`, `studio.css`), and updated `measureRightColumnMinWidth()` (`WorkspaceLayout.tsx`) to sum each child's intrinsic width + gaps + 24px padding.
  - Added bidirectional drag (`-120px` left then `+120px` right back to within `<= 6px` of initial width, then `+220px` shrink) to `tests/e2e/m1-studio-shell.spec.ts`.
  - Recorded lesson in `AGENTS.md` under `## Lessons`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (92 files, 0 cycles), `npm run test` (`135` renderer + `58` main = `193` Vitest passed), `npm run build` (clean), and `npm run test:e2e` (`16/16` passed in `19.4s` with `BypassSandbox: true`).
  - **Files touched:** `AGENTS.md`, `src/renderer/views/control/{PreviewPanel,WorkspaceLayout}.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m1-studio-shell.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M5-1`..`M5-3` in `docs/tracking/TEST_CASES.md` await operator verification.
- **Why the Gap:** Operator confirms manual checks in `npm run dev` before committing `M5`.
- **Positives / What Went Well:** Bidirectional `-120px` / `+120px` E2E test directly reproduces and guards against column-width ratcheting.
- **Next Steps:** Proceed with media click/double-click/setting verification and operator manual check in `npm run dev`.


### 2026-12-11 09:32 +07:00 — Fix Media Single-Click Preview, Double-Click Output & `mediaClickBehavior` Setting
- **Date & Time:** 2026-12-11 09:32 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `MediaTab`, `ServicePanel` media/audio selection, `output-store.setBackground`, `PreviewPanel` / `InspectorPanel` `Bg` layer status, `main/services/settings.ts`
- **Problem / Request:** Operator requested ensuring media shows on Output when double-clicked, previews on single-click, and stays configurable via Settings (`"media show to output when double clicked, single click show on its preview, configurable ins settings"`).
- **Goal:** Make single-click preview / double-click output / `mediaClickBehavior` (`'singlePreviewDoubleShow'` | `'singleClickShow'`) consistent across `MediaTab`, `ServicePanel`, `PreviewPanel`, `InspectorPanel`, `output-store`, and `settings.ts`.
- **Details:**
  - `src/main/services/settings.ts`: Added `MediaClickBehavior` enum validation (`INVALID_INPUT` on invalid values).
  - `src/renderer/model/stores/output-store.ts`: Added `options?: PresentSlideOptions` (`releaseClear`) to `setBackground` so explicit media show (`double-click`, `Show Live`, `Set as Background`, or `singleClickShow`) releases `Clear` hold while preserving `Black`/`Logo` overrides.
  - `src/renderer/views/control/{PreviewPanel,InspectorPanel}.tsx`: Fixed `bg_active` / `bg_live` check so live played media backgrounds (`output_state.background !== null`) light up the `Bg` layer tile and `Inspector ▸ Overlays` `Live` badge despite `cleared.bg` suppressing slide-owned backgrounds.
  - `src/renderer/model/stores/control-store.ts`: Updated `presentMediaBackground` to forward `PresentSlideOptions`, and updated `selectServiceItem` so media/audio rows obey `settings.library.mediaClickBehavior` (`singlePreviewDoubleShow` single-click opens `PREVIEW · 1×` + switches BottomBin to `media` without showing live; double-click or `singleClickShow` presents live).
  - `src/renderer/views/control/MediaTab.tsx`: Ensured `handleCardDoubleClick` also populates `PREVIEW · 1×` and avoids double-toggling audio in `singleClickShow`, passed `{ releaseClear: true }` on explicit show triggers, and added descriptive `title` on `media-click-mode-toggle`.
  - TDD & E2E verification: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (92 files, 0 cycles), `npm run test` (`137` renderer + `58` main = `195` Vitest passed), `npm run build` (clean), and `npm run test:e2e` (`16/16` Electron E2E passed in `19.1s` with `BypassSandbox: true`).
  - **Files touched:** `src/main/services/settings.ts`, `src/renderer/model/stores/{output-store,control-store}.ts`, `src/renderer/views/control/{MediaTab,PreviewPanel,InspectorPanel}.tsx`, `tests/main/services/settings.test.ts`, `tests/renderer/stores/output-store.test.ts`, `tests/renderer/views/media-playlists.test.tsx`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M5-1`..`M5-3` in `docs/tracking/TEST_CASES.md` await operator confirmation in `npm run dev` (`Settings` modal UI itself arrives in `M11`, while `settings.library.json` persistence + `MediaTab` quick toggle are live now).
- **Why the Gap:** Full tabbed Settings Modal is scoped to `M11`; manual verification awaits operator review.
- **Positives / What Went Well:** TDD red-green caught every missing contract (`settings.ts` enum validation, `Clear` hold release on `setBackground`, `Bg` active indicator, and `ServicePanel` audio/media preview alignment).
- **Next Steps:** Operator tests Preview resizing and media single-click preview / double-click output + `M5-1`..`M5-3` in `npm run dev`, then confirms committing `M5`.


### 2026-12-11 09:44 +07:00 — Commit M5 & Scope Per-Layer Fade Transitions into M6
- **Date & Time:** 2026-12-11 09:44 +07:00
- **Category:** Decision, Docs, Chore
- **Feature / Function:** `M5` release commit (`ca6669e`), `M6` Per-Layer Fade Transitions (`OutputView.tsx` spec)
- **Problem / Request:** Operator requested committing `M5` and adding per-layer fade transitions to `M6` with distinct layer behavior: background transitions on top of the previous background and unmounts the previous only after reaching full solidity, while text transitions simultaneously (`0% -> 100%` incoming and `100% -> 0%` outgoing over the same period).
- **Goal:** Finalize M5 trackers, land clean M5 commit, and specify both fade transition curves in `M6` docs before implementation.
- **Details:**
  - Updated `docs/tracking/STATUS.md` and `docs/tracking/TEST_CASES.md` (`137` renderer Vitest + `58` main Vitest + `16` E2E; `M5-1`..`M5-3` confirmed) and committed `M5` as `ca6669e` (`feat(M5): add media bin, ffmpeg transcode, and service playlists`, 48 files, not pushed).
  - Updated `docs/specs/PLAN.md` (Section M & `M6` milestone spec), `docs/specs/PHASES.md` (`M6` summary & Phase 1 `[auto]`/`[manual]` gates), and `docs/tracking/STATUS.md` (`Next: M6`) to add per-layer fade transitions:
    - **Background layer (layer-over, solid-then-remove):** Incoming background fades `0% -> 100%` opacity on top of the outgoing background held at `100%` underneath; outgoing unmounts only after incoming reaches `100%` solid (avoiding any mid-transition black dip), with clean fade-in from empty/black and fade-out on clear.
    - **Text / Content, Message, Overlay & Show-State layers (simultaneous cross-dissolve):** Incoming fades `0% -> 100%` while outgoing fades `100% -> 0%` simultaneously over the same `durationMs`, keyed independently from unchanged backgrounds.
  - **Files touched:** `docs/specs/PLAN.md`, `docs/specs/PHASES.md`, `docs/tracking/STATUS.md`, `docs/tracking/WORKLOG.md` (left uncommitted for M6 work/review).
- **Gaps Still Existing:** M6 code implementation (`OutputView.tsx` text/content cross-dissolve, show-state fades, `shortcuts.json`, Shortcut Recorder UI) not yet started; `M6` doc edits remain intentionally uncommitted.
- **Why the Gap:** Operator requested committing `M5` and scoping transitions into `M6` spec docs first.
- **Positives / What Went Well:** Clear separation between background layer-over (already partially built in M5 `OutputView.tsx`) and text/content simultaneous cross-dissolve eliminates mid-transition black dips and instant lyric snaps.
- **Next Steps:** Confirm starting `M6` implementation (TDD-first for show states, keyboard shortcuts, and per-layer fade transitions).


### 2026-12-11 10:10 +07:00 — M6 Partial Progress (Stopped by Operator) & Remaining Work
- **Date & Time:** 2026-12-11 10:10 +07:00
- **Category:** Feature (partial), Test, Decision
- **Feature / Function:** `M6` — Show States, Per-Layer Fade Transitions & Rebindable Keyboard Shortcuts
- **Problem / Request:** Operator said "go" for `M6` after the gate check, then asked to stop and log what is not done.
- **Goal:** Record exactly what is built and verified vs. what is still missing so the next session resumes without re-planning.
- **Details (DONE, TDD red→green, uncommitted):**
  - **Shared contracts:** `src/shared/types.ts` (`ShortcutArrowPreset`, `ShortcutActionId`, `ShortcutsConfig`, `OutputState.logoMedia`, `resolveLogoMedia`, 3rd param of `createInitialOutputState`), `src/shared/ipc.ts` (`shortcuts:get/save/reset` + bridge methods), `src/main/infra/paths.ts` (`shortcutsFile`), `src/main/infra/state.ts` (seeds `logoMedia`).
  - **Pure keymap:** `src/shared/shortcuts.ts` (defaults, arrow preset swap, normalize/parse/match/resolve/format) and `src/renderer/model/data/shortcuts.ts` (IPC callers + `shouldSuppressShortcut`); `computeNextSlideAction` gained `'prev-group'` in `src/renderer/render/group-colors.ts`. Tests: `tests/renderer/lib/shortcuts.test.ts` (15), `tests/renderer/render/group-colors.test.ts` (+1) — green.
  - **Main service:** `src/main/services/shortcuts.ts`, `src/main/ipc/shortcuts.ts`, registered in `src/main/index.ts`, exposed in `src/preload/index.ts`. Test: `tests/main/services/shortcuts.test.ts` (6) — green.
  - **OutputView fades:** `src/renderer/render/OutputView.tsx` rewritten — background layer-over (incoming 0→1 on top, outgoing stays opaque, unmount after solid; fade-in from empty; fade-out on clear), simultaneous cross-dissolve for content/message/overlays/logo/black, hold-under-black and instant reveal when leaving black/logo, `logoMedia` rendering, reduced-motion/`none`/thumbnail bypass. Tests: `tests/renderer/render/OutputView.test.tsx` (14, incl. 6 new + existing ones switched to `instant()` states) — green.
- **Gaps Still Existing (NOT done):**
  1. `control-store`: `shortcuts` state, `loadShortcuts/saveShortcuts/setShortcutArrowPreset/resetShortcuts`, `shortcutsModalOpen`, `dispatchShortcutAction`, `setLogoMedia`, `stepSlide('prev-group')`, load in `initializeStudio()` (guard `typeof bridge.getShortcuts === 'function'` for partial test mocks). `output-store.setLogoMedia` missing.
  2. `ShortcutsModal.tsx` (Shortcut Recorder, multi-binding add/remove, arrow-preset switch, Reset Defaults, `data-shortcut-recording`) + styles in `studio.css`.
  3. `ControlRoot.tsx` still uses the hardcoded keydown handler — must switch to `resolveShortcutAction` + `shouldSuppressShortcut` + `dispatchShortcutAction` (also `Ctrl+B/L/K`, `1–9`, `F1`, `F5`, `Shift+F5`, `Ctrl+Shift+T`) and mount the modal.
  4. `TitleBar.tsx`: `Edit ▸ Keyboard Shortcuts…`; fix `Presentation` menu (still raw `setOutput`/`resetOutput`; must use `toggleClearHold`/`toggleScreenOverride`/clear-all) and show dynamic shortcut badges.
  5. `MediaTab.tsx` `Set as Logo` and `PreviewPanel.tsx` `Clear Logo Media` (writes `settings.library.logoMedia` + `OutputState.logoMedia`).
  6. Tests not written yet: `tests/renderer/views/shortcuts-show-states.test.tsx` (component/integration) and `tests/e2e/m6-show-states-shortcuts.spec.ts` (Playwright incl. restart persistence).
  7. Full gates not re-run after the OutputView rewrite: `npm run typecheck`/`lint`/`check:deps`/`test`/`build`/`test:e2e` (a run was started but not confirmed). Existing E2E (`m2`, `m3`, `m5`) rely on `output-content-lines`, `data-show-state`, `[data-layer="background"] img` and may need timing waits because layers now fade (outgoing slots linger ~330 ms).
  8. Trackers not updated: `TEST_CASES.md` (new rows `A14`, `C17`, `C18`, `E17`, fix `C3 (8)` / `C16 (4)` counts, add unchecked `M6-1`..`M6-3`), `STATUS.md` (`M6` Done + `Next: M6.1`).
  9. Known risk: `PreviewPanel`/Inspector layer tiles and the slide-thumbnail `OutputView` were not re-checked against the new DOM; background fade-in now needs a decode event (500 ms safety fallback) so a background may appear up to 0.5 s late if an image never fires `load`.
- **Why the Gap:** Operator stopped the session mid-Stage 3/4; only Stages 1–3 of the plan (contracts + pure helpers, main service, OutputView) were completed.
- **Positives / What Went Well:** New pure modules and the fade engine landed test-first with every new test green; hold/instant-reveal logic avoids the brightness dip when cross-fading with Black/Logo.
- **Next Steps:** Resume at Stage 4 (store wiring → `ShortcutsModal` → `ControlRoot`/`TitleBar`/`MediaTab`/`PreviewPanel`), then Stage 5 (E2E, full gates, trackers). Do not commit until operator confirms `M6-1`..`M6-3`.

- **Verification snapshot (10:05, after OutputView rewrite) — 2 open failures:**
  - `npm run lint` fails: [shortcuts.test.ts](../../tests/renderer/lib/shortcuts.test.ts) line 20 helper `key_event` must be camelCase (`keyEvent`) per `@typescript-eslint/naming-convention`.
  - `npm run test:main` fails: `tests/main/infra/state.test.ts` › `initializes_app_state_with_null_background_and_library_background_priority` — expected `OutputState` lacks the new `logoMedia: null` field; update the test expectation.
  - Passing: `typecheck` (0 errors), renderer Vitest `159/159`, main Vitest `63/64`. `check:deps`, `build`, `test:e2e` not run.
  - Lesson candidate (not yet written to `AGENTS.md`): run `npm run lint` and the full `test` suite right after adding a field to `OutputState`/`createInitialOutputState`; snake_case rule also covers test helper functions (camelCase for functions).

### 2026-12-11 10:27 +07:00 — M6 Remaining Work Finished (Stage 4–5)
- **Date & Time:** 2026-12-11 10:27 +07:00
- **Category:** Feature, Test, Fix, Docs
- **Feature / Function:** `M6` — store wiring, `ShortcutsModal` (Shortcut Recorder), keymap dispatcher, Presentation menu, logo media actions, E2E, trackers
- **Problem / Request:** Operator asked to check this worklog for what is not done in `M6` and finish it.
- **Goal:** Close gaps 1–8 of the 10:10 entry and get every `[auto]`/`[auto-e2e]` gate green before the operator's manual checks.
- **Details:**
  - Fixed the 10:05 open failures: `keyEvent` camelCase helper in `tests/renderer/lib/shortcuts.test.ts`; `logoMedia: null` in `tests/main/infra/state.test.ts`.
  - `src/renderer/model/stores/output-store.ts`: `setLogoMedia(BackgroundSpec | null)`.
  - `src/renderer/model/stores/control-store.ts`: `shortcuts`, `shortcutsModalOpen`, `loadShortcuts`/`saveShortcuts`/`setShortcutArrowPreset`/`resetShortcuts` (toast on IPC failure, keymap unchanged), `setShortcutsModalOpen`, `dispatchShortcutAction` (navigation incl. `prev-group`, Black/Logo/Clear toggles, Clear All releasing holds, Bottom Bin, New Song, F2–F4 windows, `1–9` = Nth section start, Countdown/Quick Text placeholders pointing at `M18`/`M23.2`), `setLogoMedia(string | null)` (persists `settings.library.logoMedia`, updates `OutputState.logoMedia` + `emptyBackground`); `initializeStudio` seeds `logoMedia` and loads shortcuts when the bridge has `getShortcuts`.
  - `src/shared/shortcuts.ts`: pure `assignShortcutBinding` (steals the binding from other actions) and `removeShortcutBinding`, test-first.
  - New `src/renderer/views/control/ShortcutsModal.tsx` + `studio.css` (`.studio-shortcut-*`): grouped rows, removable binding chips, `+ Add` recorder (window-capture keydown, Escape cancels without closing the dialog, bare modifiers ignored, blurs after recording), `Prev / Next arrows` radio preset, `Reset Defaults`.
  - `ControlRoot.tsx`: hardcoded keydown handler replaced by `shouldSuppressShortcut` + `resolveShortcutAction` + `dispatchShortcutAction`; mounts `ShortcutsModal`.
  - `TitleBar.tsx`: `Edit ▸ Keyboard Shortcuts…`; `Presentation` menu now toggles through `dispatchShortcutAction` (no raw `setOutput`/`resetOutput`); menu badges show the first live binding.
  - `MediaTab.tsx` `Set as Logo` (image/video cards); `PreviewPanel.tsx` context menu `Clear Logo Media` (disabled when unset).
  - Tests: `tests/renderer/stores/control-store.test.ts` (+6), `tests/renderer/lib/shortcuts.test.ts` (+2), new `tests/renderer/views/shortcuts-show-states.test.tsx` (6), new `tests/e2e/m6-show-states-shortcuts.spec.ts` (1, incl. restart persistence). Each was seen red for the right reason before implementation.
  - Trackers: `TEST_CASES.md` (A14, C17, C18, E17; C2 14, C3 8, C7 19, C9 12, C16 4; unchecked `M6-1`..`M6-3`), `STATUS.md` (M6 status line), `CLAUDE.md` (2 lessons).
  - Verified: `typecheck` 0 errors, `lint` clean, `check:deps` 0 cycles, `test:renderer` `173/173`, `test:main` `64/64`, `build` ok, `test:e2e` `17/17`.
- **Gaps Still Existing:** `[manual]` `M6-1`..`M6-3` not run. No FigCraft frame exists for the Shortcut Recorder (only a `Settings Modal ▸ Shortcuts` tab stub, node 4119); the modal is built from existing UI primitives and tokens. Countdown (`F1`/`F5`/`Shift+F5`) and Quick Text Slide (`Ctrl+Shift+T`) are bound but only show a status message until `M18`/`M23.2`. E2E launches timed out in one run while the operator's `npm run dev` Electron (PID 17528) was open; the next two full runs passed `17/17`. Known risk from the 10:10 entry (background fade waits for image decode, 500 ms fallback) unchanged.
- **Why the Gap:** Manual checks need the operator; the Shortcut Recorder frame was never designed in `.figcraft`; countdown/quick-text features belong to later milestones.
- **Positives / What Went Well:** Store, modal, and dispatcher landed test-first; E2E caught the `lastShortcut` regression (now fixed, store no longer writes it).
- **Next Steps:** Operator runs `M6-1`..`M6-3` in `npm run dev`; optionally add a Shortcut Recorder frame to `design/presenting-app.figcraft`; on "done", commit `feat(M6): ...` and move `STATUS.md` `Next` to `M6.1`.

### 2026-12-11 10:42 +07:00 — Fix Background Blink Before Fade (Outgoing Slot Remount)
- **Date & Time:** 2026-12-11 10:42 +07:00
- **Category:** Fix, Test
- **Feature / Function:** `M6` per-layer background fade — `src/renderer/render/OutputView.tsx`
- **Problem / Request:** Operator saw a blink in Preview when changing background, before the fade started.
- **Goal:** Find the root cause with evidence and remove the blink.
- **Details:**
  - Measured with a temporary Playwright probe (CDP `Page.startScreencast`, pixel sampling of the Preview stage; deleted after use). Images red -> blue: clean fade. Videos red -> blue: ~100 ms of black frames, then the old video reappeared and the fade ran.
  - Root cause: active and outgoing background wrappers used different React keys (`bg-<n>` vs `bg-out-<key>`), so on every switch React unmounted the live element and mounted a new `<video>` for the outgoing slot, which reloaded from scratch (blank frames, restart at 0) underneath the incoming fade.
  - Fix: both wrappers now use one key per slot (`bg-slot-<slotKey>`), outgoing rendered before active, so the live element is reused as the outgoing one. Old outgoing block removed.
  - Test: `tests/renderer/render/OutputView.test.tsx` asserts the outgoing (and fading-out) `<video>` is the same DOM node as the previously active one (seen red first).
  - Verified: probe after fix shows red held solid then a smooth red -> blue fade with zero black frames; `typecheck`, `lint`, `check:deps`, `test:renderer` `173/173`, `test:main` `64/64`, `test:e2e` `17/17`. Lesson added to `CLAUDE.md`.
- **Gaps Still Existing:** Not re-checked in the Output window by eye (same component, same fix). The probe found the blink with videos only, so if your blink was with images, it is not reproduced yet.
- **Why the Gap:** Output window needs the operator's `npm run dev` with a second screen; image path showed no blink in 35 sampled frames.
- **Positives / What Went Well:** Real-frame capture turned a vague visual report into a measured, reproducible defect.
- **Next Steps:** Operator re-checks background switches in `npm run dev` (part of `M6-2`).

### 2026-12-11 11:20 +07:00 — Decision: `Clear` Hides Only Text; E2E Launch Failures Root-Caused
- **Date & Time:** 2026-12-11 11:20 +07:00
- **Category:** Decision, Fix, Test, Docs
- **Feature / Function:** `M6` show state `clear` (`OutputView.tsx`, `PreviewPanel.tsx`); E2E build hygiene
- **Problem / Request:** Operator: the `Clear` button above `Black`/`Logo` should only clear the text. Since `M0.1`, `OutputView` treated `showState: 'clear'` as "not program" and hid background, text, message, and overlays.
- **Goal:** `Clear` hides only the slide text; everything else stays on screen.
- **Details:**
  - `src/renderer/render/OutputView.tsx`: new `shows_stage = program || clear` gates the background (played + slide-owned `isBackground`), message, and overlays; the content (text) layer stays gated on `program`. Clear hold/toggle rules from 2026-12-09 unchanged.
  - `src/renderer/views/control/PreviewPanel.tsx`: amber live ring stays on during `Clear` while a background is on screen.
  - Tests (`tests/renderer/render/OutputView.test.tsx`): the show-state test now expects message/overlays to stay under `Clear`; new `keeps_played_and_slide_owned_backgrounds_visible_while_clear_hides_text`. Both seen red first.
  - `docs/specs/PLAN.md` M6: records the decision. `TEST_CASES.md` C2 → 15.
  - E2E root cause: all-launch timeouts this session were not flakes. The operator's `npm run dev` rewrites `out/` from a lowercase `c:\` cwd; that bundle contains two copies of the main infra modules (`AppFailure$1`/`AppFailure2`), so `loadMachineSettings` misses `instanceof AppFailure` on `NOT_FOUND` and a fresh test profile crashes before any window opens. A Bash-run `npm run build` produces one c- **Feature / Function:** `M6` release commit (`3fa4c35`, was `a0d9569` before the 11:45 message rewrite)
- **Problem / Request:** Operator said "M6 is done" after ticking `M6-1`..`M6-3`.
- **Goal:** Close M6 trackers and land one Conventional Commit.
- **Details:** `STATUS.md` M6 moved to Done, `Next: M6.1`; re-verified `typecheck`, `lint`, `check:deps`, `test:renderer` `174/174`, `test:main` `64/64` (E2E `17/17` from the 11:20 run on the same code); committed `feat(M6): add show states, per-layer fades, and rebindable keyboard shortcuts`.
- **Gaps Still Existing:** Open questions from 11:20 (slide foreground images under `Clear`; dev-build duplicate modules under lowercase cwd; intermittent `M5` E2E). No Shortcut Recorder FigCraft frame.
- **Why the Gap:** Operator decisions pending; out of M6 scope.
- **Positives / What Went Well:** All gates green at commit; manual checks confirmed by operator.
- **Next Steps:** Phase 1 continues with `M6.1` (Library Organization & Folder Watcher); design check first.

### 2026-12-11 11:45 +07:00 — Reword feat(M0)–feat(M5) Commit Messages
- **Date & Time:** 2026-12-11 11:45 +07:00
- *- **Feature / Function:** `M6` release commit (`71b68b3`; was `a0d9569`, then `3fa4c35`, before message rewrites)
- **Problem / Request:** Operator said "M6 is done" after ticking `M6-1`..`M6-3`.
- **Goal:** Close M6 trackers and land one Conventional Commit.
- **Details:** `STATUS.md` M6 moved to Done, `Next: M6.1`; re-verified `typecheck`, `lint`, `check:deps`, `test:renderer` `174/174`, `test:main` `64/64` (E2E `17/17` from the 11:20 run on the same code); committed `feat(M6): add show states, per-layer fades, and rebindable keyboard shortcuts`.
- **Gaps Still Existing:** Open questions from 11:20 (slide foreground images under `Clear`; dev-build duplicate modules under lowercase cwd; intermittent `M5` E2E). No Shortcut Recorder FigCraft frame.
- **Why the Gap:** Operator decisions pending; out of M6 scope.
- **Positives / What Went Well:** All gates green at commit; manual checks confirmed by operator.
- **Next Steps:** Phase 1 continues with `M6.1` (Library Organization & Folder Watcher); design check first.

### 2026-12-11 11:45 +07:00 — Reword feat(M0)–feat(M5) Commit Messages
- **Date & Time:** 2026-12-11 11:45 +07:00
- **Category:** Chore
- **Feature / Function:** git history (`main`, local only, no remote)
- **Problem / Request:** Operator asked to add details to the `feat(M0)`..`feat(M5)` commit messages and add Antigravity Neon as co-author.
- **Goal:** Descriptive bodies + `Co-Authored-By: Antigravity Neon <antigravity-neon@noreply.local>` (placeholder email chosen by operator) without changing any file content.
- **Details:** Backup branch `backup/pre-reword-m0-m5`; `git filter-branch --msg-filter` replaced the 7 feat messages (M0, M1, M2, M3, M3.1, M4, M5) with bodies condensed from `STATUS.md` Done summaries (M2 keeps its original bullets); `docs(M19)`, `docs(M45)`, and `feat(M6)` texts unchanged. `git diff backup/pre-reword-m0-m5 HEAD` is empty. New hashes: M0 `23cf0aa`, M1 `85aa36c`, M2 `13b36de`, M3 `40de80e`, M3.1 `61c768d`, M4 `0f2a0c1`, M5 `429daca`, M6 `3fa4c35` (then amended to `71b68b3` to add Antigravity Neon as M6 co-author, both trailers in one block).
le keyboard shortcuts`.
- **Gaps Still Existing:** Open questions from 11:20 (slide foreground images under `Clear`; dev-build duplicate modules under lowercase cwd; intermittent `M5` E2E). No Shortcut Recorder FigCraft frame.
- **Why the Gap:** Operator decisions pending; out of M6 scope.
- **Positives / What Went Well:** All gates green at commit; manual checks confirmed by operator.
- **Next Steps:** Phase 1 continues with `M6.1` (Library Organization & Folder Watcher); design check fi
### 2026-12-11 12:15 +07:00 — M6.1 Library Organization & Folder Watcher (built, manual checks pending)
- **Date & Time:** 2026-12-11 12:15 +07:00
- **Category:** Feature, Decision, Test, Fix, Docs
- **Feature / Function:** `M6.1` — smart filters, collections, `Recent`, live library reload; build fix for duplicate main bundles
- **Problem / Request:** Operator: "let's go to M6.1".
- **Goal:** Execute `docs/specs/PLAN-M6.1.md` test-first.
- **Details:**
  - Decisions (operator, via questions): merge FigCraft + PLAN filter UI; `Recent` = recently presented (`lastPresentedAt`); Node `fs.watch` recursive instead of `chokidar`. Recorded in `PLAN.md` M6.1, `PLAN-M6.1.md`, `DEPENDENCIES.md`.
  - Design check: FigCraft `LibraryPanel` `SmartFilters` (#994) pill row and full-screen `Collections` (#1795) box screenshotted by id.
  - `src/main/infra/watcher.ts` (new): `classifyLibraryPath`, `createChangeAggregator` (debounce, dedupe, `*.tmp` + self-write suppression), `watchLibraryFolder` (`fs.watch` recursive; skips existing-directory events because Windows reports every parent folder of a written file — found by the real-filesystem test). Wired in `src/main/index.ts` → `library:changed` to the Control window; `onLibraryChanged` in `src/shared/ipc.ts` + `src/preload/index.ts`; `LibraryChange` types in `src/shared/types.ts`.
  - `src/main/services/storage.ts`: `markSongPresented`, `setSongCollections` (shared `patchSongMeta`); `lastPresentedAt` carried through `updateSongProperties`, `updateSongSectionType`, and `listSongs` summaries (dropped by `duplicateSong` on purpose). IPC `songs:markPresented`, `songs:setCollections` (`src/main/ipc/songs.ts`, preload, `src/renderer/model/data/songs.ts` + `subscribeLibraryChanged`).
  - `src/renderer/model/data/library-filters.ts` (new): `collectSongTags`, `collectSongCollections`, `filterSongs` (`RECENT_SONG_LIMIT` 20).
  - `control-store`: `librarySmartFilter`, `libraryCollection`, `lastMarkedSongSlug`, `setLibrarySmartFilter`, `setLibraryCollection`, `setSongCollections`, `handleLibraryChanged` (reloads songs; re-reads the open song deck without touching Output), mark-presented once per song going live in `presentSlideAt`.
  - `LibraryPanel.tsx` + `studio.css`: pill row, Collections list with counts and toggle, row `Collections ▸` submenu with `New Collection…` modal, filter-aware empty state. `ControlRoot.tsx` subscribes to `library:changed`.
  - Build fix: `electron.vite.config.ts` canonicalizes the cwd (`realpathSync.native`). A lowercase `c:\` cwd made Rollup bundle main infra modules twice (reproduced: lowercase cwd → 2 `AppFailure` copies, uppercase → 1; after fix both → 1). This was the real cause of the E2E launch timeouts earlier today.
  - Tests: `tests/main/infra/watcher.test.ts` (4), `tests/main/services/storage.test.ts` (+2), `tests/renderer/lib/library-filters.test.ts` (5), `tests/renderer/stores/control-store.test.ts` (+4), `tests/renderer/views/library-organization.test.tsx` (4) — all seen red first; `tests/e2e/m6-1-library-organization.spec.ts` (1) — written after the feature (red step not seen; lesson sharpened in `~/.claude/CLAUDE.md`).
  - Verified: `typecheck`, `lint`, `check:deps` (0 cycles), `test:main` `70/70`, `test:renderer` `187/187`, `build` (1 `AppFailure` copy), M6.1 E2E passes; full `test:e2e` `17/18` — `m5-media-playlists` failed at drag steps (lines 195 / 249), passes 2 of 3 alone.
  - Trackers: `TEST_CASES.md` (A9 8, C7 23, new A15, C19, C20, E18, unchecked `M6.1-1`..`M6.1-2`), `STATUS.md` status line, project `CLAUDE.md` lesson rewritten.
- **Gaps Still Existing:** `[manual]` `M6.1-1`..`M6.1-2`. Intermittent `M5` E2E drag failures (also before M6.1; not proven unrelated). Presentations have no tags/collections yet (`M23.2`). After `M6.1` the Phase 2 Gate Review is due.
- **Why the Gap:** Manual checks need the operator; the M5 flake is in HTML5 drag-and-drop timing, outside M6.1.
- **Positives / What Went Well:** Riskiest step (watcher on Windows) first exposed the parent-folder echo early; a deterministic repro turned the "flaky E2E" into a one-line build fix.
- **Next Steps:** Operator runs `M6.1-1`..`M6.1-2`; on "done", commit; then Phase 2 Gate Review (manual gatekeep → review Phase 1 → present Phase 2).

### 2026-12-11 12:24 +07:00 — Root Cause: Intermittent M5 E2E Failure (Service Item Double-Click Race)
- **Date & Time:** 2026-12-11 12:24 +07:00
- **Category:** Test, Decision
- **Feature / Function:** `M5` service plan — `ServicePanel` row click/double-click → `control-store.selectServiceItem` → `selectSong`
- **Problem / Request:** Operator asked for the root cause of the intermittent `m5-media-playlists` E2E failure.
- **Goal:** Find it with evidence before any fix.
- **Details:**
  - Repro: `--repeat-each 8` → 5/8 failures, all at line 249 (after `Next`, Preview still shows "How great thou art" instead of advancing to "Amazing Grace").
  - Mechanism: a double-click fires `click`, `click`, `dblclick`. `onClick` calls `selectServiceItem(id)` and `onDoubleClick` calls `selectServiceItem(id, { presentFirst: true })` (`ServicePanel.tsx:411–415`). Both await `fetchSong`; `selectSong` then sets `activeSlideIndex: null`, and only the double-click call presents slide 0. When a plain-click load resolves after the present, it resets `activeSlideIndex` to `null` while Output still shows the slide; `stepSlide('next')` then treats the deck as not live and re-presents slide 0 instead of advancing.
  - Evidence: a temporary copy of the spec logged `slide-card-0[data-live]` 800 ms after the double-click: `false` in all 4 failing runs, `true` in all 4 passing runs (8/8 correlation). Probe deleted.
  - Not an E2E-only issue: an operator double-clicking a service item can get a LIVE slide that the grid does not mark live, and `Next` re-presents it.
  - The single earlier failure at line 195 (Library → Service Plan drag count) did not recur in 16 runs; not root-caused.
- **Gaps Still Existing:** Bug not fixed (operator asked for the cause only). Likely the same race exists for `LibraryPanel` song rows (same click/double-click → `selectSong` pattern) — not verified.
- **Why the Gap:** Fix awaits operator go-ahead.
- **Positives / What Went Well:** One probe turned "flaky drag test" into a proven state race.
- **Next Steps:** Proposed fix: make `selectSong` latest-call-wins (a request counter; a stale `fetchSong` result is dropped), with a store test that resolves the plain-select fetch after the present-first fetch; then re-run M5 E2E `--repeat-each 8`.
rst.

### 2026-12-11 11:35 +07:00 — Commit M6
- **Date & Time:** 2026-12-11 11:35 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M6` release commit (`a0d9569`)
- **Problem / Request:** Operator said "M6 is done" after ticking `M6-1`..`M6-3`.
- **Goal:** Close M6 trackers and land one Conventional Commit.
- **Details:** `STATUS.md` M6 moved to Done, `Next: M6.1`; re-verified `typecheck`, `lint`, `check:deps`, `test:renderer` `174/174`, `test:main` `64/64` (E2E `17/17` from the 11:20 run on the same code); committed `feat(M6): add show states, per-layer fades, and rebindable keyboard shortcuts`.
- **Gaps Still Existing:** Open questions from 11:20 (slide foreground images under `Clear`; dev-build duplicate modules under lowercase cwd; intermittent `M5` E2E). No Shortcut Recorder FigCraft frame.
- **Why the Gap:** Operator decisions pending; out of M6 scope.
- **Positives / What Went Well:** All gates green at commit; manual checks confirmed by operator.
- **Next Steps:** Phase 1 continues with `M6.1` (Library Organization & Folder Watcher); design check first.

### 2026-12-11 12:29 +07:00 — Fix Service/Library Double-Click Race (M5 E2E)
- **Date & Time:** 2026-12-11 12:29 +07:00
- **Category:** Fix, Test
- **Feature / Function:** `control-store.selectSong` (used by `selectServiceItem`, Library rows, Service rows)
- **Problem / Request:** Operator: "yes, fix it" (root cause in the 12:24 entry).
- **Goal:** A double-click on a service item or song keeps the presented slide marked live so `Next` advances.
- **Details:**
  - `src/renderer/model/stores/control-store.ts`: module counter `select_song_request_seq`; each `selectSong` call takes a number and drops its `fetchSong` result if a newer call started meanwhile (latest call wins). Covers Service Plan and Library rows (both use `selectSong`).
  - Test first: `tests/renderer/stores/control-store.test.ts` › `keeps_the_live_slide_when_an_older_plain_select_resolves_after_present_first` (plain-select fetch resolves after the present-first one) — red (`activeSlideIndex` null), then green.
  - Verified: `typecheck`, `lint`, `check:deps`, `test:renderer` `188/188`, `test:main` `70/70`, `build` (1 `AppFailure` copy), `m5-media-playlists` E2E `16/16` (two `--repeat-each 8` runs; was 3/8 before), full `test:e2e` `18/18`.
  - Trackers: `TEST_CASES.md` C7 → 24, `STATUS.md` status line; lesson added to project `CLAUDE.md`.
- **Gaps Still Existing:** Single-clicking the already-live song still resets the live marker (sequential, not a race; existing behavior, not changed). The one-off line-195 drag failure from earlier did not recur.
- **Why the Gap:** Changing single-click semantics on a live item is an operator decision.
- **Positives / What Went Well:** Proven cause → one small fix; the flaky test is now stable.
- **Next Steps:** Operator runs `M6.1-1`..`M6.1-2`; on "done", commit M6.1 (+ this fix); then Phase 2 Gate Review.

### 2026-12-11 12:30 +07:00 — Commit M6.1
- **Date & Time:** 2026-12-11 12:30 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M6.1` release commit (library organization, folder watcher, double-click race fix, build cwd fix)
- **Problem / Request:** Operator: "M6.1 is done" (`M6.1-1`..`M6.1-2` ticked).
- **Goal:** Close M6.1 trackers and land one Conventional Commit.
- **Details:** `STATUS.md` M6.1 moved to Done, `Next` = Phase 2 Gate Review then `M7`; `PLAN-M6.1.md` status done; gates re-run before commit (`typecheck`, `lint`, `check:deps`, `test:renderer`, `test:main`; E2E `18/18` from 12:29 on the same code).
- **Gaps Still Existing:** Single-click on the live item still clears its LIVE marker (operator decision pending).
- **Why the Gap:** Behavior choice, not a bug fix.
- **Positives / What Went Well:** Phase 1 closed with every `[auto]`, `[auto-e2e]`, and `[manual]` item green.
- **Next Steps:** Phase 2 Gate Review (manual gatekeep, Phase 1 review, Phase 2 proposal) before `M7`.

### 2026-12-11 12:39 +07:00 — Plan: Per-Slide Song Backgrounds (M11)
- **Date & Time:** 2026-12-11 12:39 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** `M11` — per-slide song backgrounds; D22 `backgroundPriority`
- **Problem / Request:** Operator: each song slide can have its own background, applied by drag and drop; when live, clicking a lyric with its own background shows either the played media or the lyric's background, configurable in Settings.
- **Goal:** Record the feature in the plan without duplicating what already exists.
- **Details:**
  - Checked first: the "played media vs lyric background" choice already exists as D22 `settings.library.backgroundPriority` (`'slide'` default | `'media'`; store logic since `M0.1`, Settings UI planned in `M11` `Display/Output`). No new setting added.
  - New: `song.json` `slideBackgrounds` keyed `"<section label>#<slide number>"` (operator choice: survives reordering/adding other sections; repeated sections share it); drag a Media card onto a slide card, plus `Set Slide Background` / `Clear Slide Background` menus; `songToDeckItem` attaches it as a slide-owned background so D21/D22 apply unchanged.
  - Placed in `M11` (operator choice; Phase 1 stays closed).
  - Files: `docs/specs/PLAN.md` (Song schema adds `lastPresentedAt`, `slideBackgrounds`; Core/MVP feature line; `M11` bullet + Verify items), `docs/specs/PHASES.md` (`M11` summary).
- **Gaps Still Existing:** None for planning; implementation in `M11`. Phase 2 Gate Review still pending before `M7`.
- **Why the Gap:** N/A.
- **Positives / What Went Well:** Reused D21/D22 instead of adding a second priority setting.
- **Next Steps:** Phase 2 Gate Review (will include this M11 addition).

### 2026-12-11 12:52 +07:00 — Decision: Presenter Clicker Rejection (two-tier) + Countdown Keys Moved Off F5
- **Date & Time:** 2026-12-11 12:52 +07:00
- **Category:** Decision, Docs, Edit, Test
- **Feature / Function:** Presenter clicker rejection (`M11` tier 1, `M35.1` tier 2); default keymap (`src/shared/shortcuts.ts`)
- **Problem / Request:** Operator (Phase 2 Gate Review): the "pointer" is a wireless laser-pointer clicker held by the speaker; other software changes the song when the speaker presses Next; unplugging the dongle is unreliable. Wants a Settings option to reject it.
- **Goal:** Resolve the open PHASES.md deferred decision with facts about what is possible.
- **Details:**
  - Facts given: app keydown cannot tell devices apart; clickers usually send `PageUp`/`PageDown`/`F5`/`Esc`/`B`/`.` (assumed common behavior, not verified per model), some send arrows; default keymap had no `PageUp`/`PageDown` but bound `F5`/`Shift+F5` to countdown (verified in `src/shared/shortcuts.ts`).
  - Operator decisions: two-tier (tier 1 `M11`: `Settings ▸ Presenter Clicker` toggle + Detect keys + conflict warning + "Clicker ignored" indicator; tier 2 `M35.1`: native per-device rejection); always ignore while enabled; move countdown defaults to `Ctrl/Cmd+F5` / `Ctrl/Cmd+Shift+F5`.
  - Docs: `docs/specs/PLAN.md` (feature line replaced, `M6` keymap, `M11` bullet + verify, `M35.1` rewritten, lockdown note), `docs/specs/PHASES.md` (deferred decision resolved, `M11` summary), `AGENTS.md` (lockdown invariant), `docs/tracking/TEST_CASES.md` (E5).
  - Code: `src/shared/shortcuts.ts` defaults `countdownStartPause: ['Mod+F5']`, `countdownReset: ['Mod+Shift+F5']`; tests updated first (red, then green) in `tests/renderer/lib/shortcuts.test.ts` (bare `F5`/`Shift+F5` now resolve to nothing); `tests/e2e/m0-lockdown.spec.ts` E5 also presses `Ctrl/Cmd+F5` (reaches renderer, no reload).
  - Verified: `test:renderer` `188/188`, `typecheck`, `lint`, `build` (1 `AppFailure` copy), `test:e2e` `18/18` + M0 spec `5/5` after the E5 change.
- **Gaps Still Existing:** An existing `shortcuts.json` (created on first launch) keeps `F5`/`Shift+F5` until the operator presses `Reset Defaults` or rebinds; no migration added. Tier 1 itself is built in `M11`. Phase 2 Gate Review confirmation still pending.
- **Why the Gap:** `shortcuts.json` stores the user's keymap and is not silently rewritten.
- **Positives / What Went Well:** Found the F5 collision before any clicker reached the countdown.
- **Next Steps:** Operator confirms Phase 2 and the single-click-on-live question; then record the gate and start `M7`.

### 2026-12-11 12:57 +07:00 — Phase 2 Gate Review Approved; Live Item Stays Marked Live; Countdown Message Fix
- **Date & Time:** 2026-12-11 12:57 +07:00
- **Category:** Decision, Fix, Test, Docs
- **Feature / Function:** Phase Gate (Phase 1 → Phase 2); `control-store.selectSong` / `presentSlideAt` live marker; countdown placeholder text
- **Problem / Request:** Operator: "phase 2 confirmed, keep live item marked live".
- **Goal:** Record the gate, close the open items found during the review, and start `M7`.
- **Details:**
  - `docs/specs/PHASES.md`: Phase 1 row → Complete (2026-12-11) with deviations and carried gaps; Phase 2 row → Approved (2026-12-11) with scope added at the gate and decisions; Phase 1 `M6.1` text corrected (`fs.watch`, merged filters, Library panel only).
  - Live marker: new store field `liveSlide { songSlug, index }` set in `presentSlideAt` (cleared for non-song decks and the end-of-deck clear); `selectSong` restores `activeSlideIndex`/`selectedSlideIndex` when the reopened song is the one on air (bounds-checked). Test first: `keeps_the_live_song_marked_live_when_it_is_clicked_again_or_reopened_after_another_song` (red → green).
  - Countdown placeholder text "arrive in M18" → "arrive in M10 (overlay in M13)"; store test expectation changed first (red → green).
  - `docs/tracking/STATUS.md` Next = `M7` with its spec; `TEST_CASES.md` C7 → 25.
  - Verified: `test:renderer` `189/189` (full gates re-run before commit).
- **Gaps Still Existing:** Clear All / clearing the content layer does not clear `liveSlide` (same as `activeSlideIndex` before; reopening the song shows its last live slide marked).
- **Why the Gap:** Matches existing Clear All semantics; not requested.
- **Positives / What Went Well:** All gate findings closed or recorded before Phase 2 code starts.
- **Next Steps:** Commit; start `M7` (design check for the Output window first).

### 2026-12-11 13:13 +07:00 — M7 Partial Progress (Stopped by Operator) & Remaining Work
- **Date & Time:** 2026-12-11 13:13 +07:00
- **Category:** Feature (partial), Test, Decision
- **Feature / Function:** `M7` — Real Audience Output Window & Monitor Routing (plan: `docs/specs/PLAN-M7.md`)
- **Problem / Request:** Operator said "start M7", then "stop here, write worklog what hasn't done".
- **Goal:** Record exactly what is built vs. missing so the next session resumes without re-planning.
- **Decisions (operator):** `Window ▸ Output Display ▸` radio list now (persists `settings.machine.outputMonitor`); display unplugged → fall back to a movable 16:9 window, fullscreen again when it returns. `initialOutput` modelled as `OutputState.idleOutput` cleared on first present (plan decision).
- **Details (DONE, uncommitted):**
  - Design check: FigCraft `Audience Output (1920x1080)` (#3533) = full-bleed `<OutputView />`, no extra chrome.
  - Step 1 ✅ `src/main/infra/displays.ts` (`pickOutputDisplay`, `computeWindowedOutputBounds`) + `tests/main/infra/displays.test.ts` (5) — red → green; vectors checked with node.
  - Step 2 ✅ `tests/e2e/m7-output-window.spec.ts` written first; seen red (no second window).
  - Step 3 ✅ (untested in E2E yet) `src/main/infra/output-window.ts` (create frameless sandboxed window, place via displays.ts, register `OutputSink` `output-1`, follow `screen` events, `onOpenChange`), `src/main/ipc/windows.ts` (`windows:toggle`, `windows:listDisplays`, `windows:setOutputDisplay`), wired in `src/main/index.ts` (push `windows:state`, dispose on Control close); `src/shared/types.ts` (`ScreenRect`, `DisplayInfo`, `WindowsOpenState`), `src/shared/ipc.ts` channels + bridge methods, `src/preload/index.ts` (`toggleWindow`, `listDisplays`, `setOutputDisplay`, `onWindowsState`). Node + web typecheck passed after this step.
  - Step 4 ✅ `src/renderer/model/data/output.ts`, `src/renderer/views/output/OutputRoot.tsx` (newest-`rev`-wins, cursor none, drag region), `tests/renderer/views/output-root.test.tsx` (2) red → green; `src/renderer/main.tsx` routes `?window=output`.
  - Step 5 (partial): `src/renderer/model/data/windows.ts` written; 2 failing store tests added (`useControlStore M7 output window` in `tests/renderer/stores/control-store.test.ts`, seen red).
- **Gaps Still Existing (NOT done):**
  1. **`src/renderer/model/stores/control-store.ts` is mid-edit and does NOT typecheck:** `toggleOutputWindow` / `handleWindowsState` / `loadDisplays` / `setOutputDisplay` implementations and interface fields are in, but still missing: imports (`hasWindowsBridge`, `toggleWindowViaIpc`, `fetchDisplays`, `setOutputDisplayViaIpc` from `../data/windows`; `DisplayInfo`, `WindowsOpenState` types), the `displays: []` initial value (near line 412 `liveSlide: null,`) and in `reset()` (near line 2082), and `loadDisplays()` in `initializeStudio`.
  2. `ControlRoot.tsx`: subscribe `subscribeWindowsState` → `handleWindowsState`.
  3. `TitleBar.tsx`: `Window ▸ Output Display ▸` radio submenu (`Automatic` + `displays`, value = `machine.outputMonitor ?? auto`); refresh displays when the Output opens.
  4. Step 6 `idleOutput` not started: `OutputState.idleOutput`, seed from `settings.library.initialOutput`, clear on first `presentSlide`/`setBackground`, `OutputView` logo while `idleOutput === 'logo'`; tests in `output-store.test.ts` / `OutputView.test.tsx`.
  5. Run the M7 E2E to green (expect: existing `m1` F2 test now spawns a real window — check it still passes); full gates (`typecheck`, `lint` — watch camelCase for function-typed vars, `check:deps`, both Vitest suites, `build` + `grep -c "class AppFailure" out/main/index.js` = 1, `test:e2e`).
  6. Trackers: `TEST_CASES.md` (new rows for displays, output-root, store tests, M7 E2E; unchecked `M7-1` fullscreen on secondary display with no titlebar/cursor, `M7-2` Output Display menu + unplug fallback), `STATUS.md`, `DEPENDENCIES.md` (new files: `main/infra/displays.ts`, `main/infra/output-window.ts`, `main/ipc/windows.ts`, `renderer/model/data/output.ts`, `renderer/model/data/windows.ts`, `renderer/views/output/OutputRoot.tsx`).
- **Why the Gap:** Operator stopped the session during step 5.
- **Positives / What Went Well:** Riskless pure placement logic and the E2E landed first; main/renderer plumbing reused the existing OutputSink + `output:state` channel.
- **Next Steps:** Finish gap 1 (store compiles, store tests green), then 2–6 in order; commit only after operator confirms `M7-1`..`M7-2`.

### 2026-12-11 13:28 +07:00 — M7 Completed: Store/UI Wiring, Display Menu, idleOutput & Full Gates Green
- **Date & Time:** 2026-12-11 13:28 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M7` — Real Audience Output Window & Monitor Routing (`control-store`, `ControlRoot`, `TitleBar`, `Menubar`, `OutputView`, `output-store`, `shared/types`, `main/infra/state`, `main/infra/output-window`)
- **Problem / Request:** Operator asked to check the latest worklog and finish the remaining M7 gaps.
- **Goal:** Complete gaps 1–6 from the 13:13 worklog so M7 passes all automated checks and is ready for manual operator verification (`M7-1`..`M7-2`).
- **Details:**
  - Gap 1 (`src/renderer/model/stores/control-store.ts`): Added missing imports (`DisplayInfo`, `WindowsOpenState`, `fetchDisplays`, `hasWindowsBridge`, `setOutputDisplayViaIpc`, `toggleWindowViaIpc`), initialized `displays: []` (initial state + `reset()`), and called `loadDisplays()` in `initializeStudio`. `control-store.test.ts` turned green (`27/27`).
  - Gap 2–3 (`src/renderer/views/control/ControlRoot.tsx`, `src/renderer/views/ui/Menubar.tsx`, `src/renderer/views/control/TitleBar.tsx`, `tests/renderer/views/workspace-shell.test.tsx`): Added TDD test first (red → green); subscribed `subscribeWindowsState` in `ControlRoot` (syncing `outputsOpen` and refreshing displays on open); added optional `onValueChange` prop on `Menubar`; added `Window ▸ Output Display ▸` radio submenu (`Automatic` + connected displays) in `TitleBar` that persists `settings.machine.outputMonitor` and refreshes displays when `Window` opens or Output opens.
  - Gap 4 (`src/shared/types.ts`, `src/main/infra/state.ts`, `src/renderer/model/stores/output-store.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/render/OutputView.tsx`, `tests/renderer/stores/output-store.test.ts`, `tests/renderer/render/OutputView.test.tsx`, `tests/main/infra/state.test.ts`): Added failing tests first (red → green) for `OutputState.idleOutput?: InitialOutputMode | null`, seeded from `settings.library.initialOutput` in `createInitialOutputState` / `createAppState` / `initializeStudio`, cleared on first `presentSlide` or non-null `setBackground`, and rendered via `<OutputView />` logo layer while `idleOutput === 'logo'` (respecting `showState === 'black'` precedence and `isThumbnail` suppression).
  - Gap 5 (cleanup & verification): Removed unused `DisplayInfo` import in `src/preload/index.ts`, renamed `unregister_sink` → `unregisterSink` in `src/main/infra/output-window.ts` for ESLint `naming-convention`. Verified all gates: `typecheck` (0 errors), `lint` (0 errors, 0 warnings), `check:deps` (105 files, 0 cycles), `test:renderer` (`196/196`), `test:main` (`75/75`), `build` (`class AppFailure` count = `1`), `test:e2e` (`19/19`, incl. `m7-output-window.spec.ts` and `m1-studio-shell.spec.ts`).
  - Gap 6 (trackers): Updated `docs/specs/DEPENDENCIES.md`, `docs/tracking/TEST_CASES.md` (added `A16`, `C21`, `E19`, updated counts, added unchecked `[manual]` `M7-1`..`M7-2`), `docs/tracking/STATUS.md`, `docs/specs/PLAN-M7.md`, and `docs/tracking/WORKLOG.md`.
- **Gaps Still Existing:** Manual checks `M7-1` and `M7-2` in `docs/tracking/TEST_CASES.md` remain unchecked pending operator verification in `npm run dev`; changes are uncommitted per commit flow.
- **Why the Gap:** Operator must verify real multi-monitor fullscreen, cursor hiding, display switching, and unplug fallback before checking off `[manual]` items and committing.
- **Positives / What Went Well:** All 6 remaining gaps landed cleanly in order; existing M1 F2 E2E passed with real Audience Output window spawning, and single-bundle `AppFailure` check held at 1.
- **Next Steps:** Operator runs manual checks `M7-1` and `M7-2` in `npm run dev` and confirms; then mark `M7-1`..`M7-2` checked, move `M7` to Done in `STATUS.md`, commit `feat(M7): ...`, and start `M8`.

### 2026-12-11 13:45 +07:00 — Docs: Mark M7 Done in STATUS.md, TEST_CASES.md & PLAN-M7.md
- **Date & Time:** 2026-12-11 13:45 +07:00
- **Category:** Docs
- **Feature / Function:** `M7` milestone completion trackers (`STATUS.md`, `TEST_CASES.md`, `PLAN-M7.md`)
- **Problem / Request:** Operator confirmed `M7` is done (`e502104` already committed & pushed with `M7-1`..`M7-2` checked), noticed `STATUS.md` was not updated, and chose a follow-up commit instead of amending pushed `origin/main`.
- **Goal:** Move `M7` to `Done`, advance `Next` to `M8`, and clear leftover `pending` text across trackers without rewriting remote git history.
- **Details:**
  - `docs/tracking/STATUS.md`: moved `M7` into `## Done` (citing `e502104` and verified counts + confirmed `M7-1`..`M7-2`), advanced `## Next` to `M8`.
  - `docs/tracking/TEST_CASES.md`: refreshed `Last run:` header to `M0`–`M7` automated & manual green, removed `M7` from `Not Built Yet`.
  - `docs/specs/PLAN-M7.md`: updated Status to `done (2026-12-11, e502104; manual M7-1..M7-2 confirmed)`.
  - Committed as `docs(M7): mark M7 done in status and trackers` (unpushed).
- **Gaps Still Existing:** None.
- **Why the Gap:** N/A.
- **Positives / What Went Well:** Checked `origin/main` before amending and avoided force-pushing `main`.
- **Next Steps:** Start `M8` (Stage Display Window) when ready; push `main` whenever desired.

### 2026-12-11 14:44 +07:00 — M9 Partial Progress (Stopped by Operator) & Remaining Work
- **Date & Time:** 2026-12-11 14:44 +07:00
- **Category:** Feature (partial), Test, Decision
- **Feature / Function:** `M9` — Template Layout Model & Edit Mode (plan: `docs/specs/PLAN-M9.md`)
- **Problem / Request:** Operator approved reordering Phase 2 (`M7 → M9 → M8 → M8.1`, zero technical dependency on Stage/Confidence) and started `M9`, then paused ("stop first, I need to go").
- **Goal:** Record exact completed vs. remaining `M9` work so the next session resumes cleanly without re-planning.
- **Details (DONE, uncommitted):**
  - Design & planning ✅: Exported/inspected FigCraft `04 Screens` `#3140` (`Control — Rich Slide Editor (M23)`); wrote `docs/specs/PLAN-M9.md` (approved); recorded Phase 2 reorder in `docs/specs/PHASES.md` and `docs/tracking/STATUS.md` (`Next: M9`).
  - Step 1 ✅ Shared types, IPC & settings: `TemplateContentType`, `DefaultTemplatesMap`, `DEFAULT_TEMPLATES_MAP`, `BUNDLED_FONT_FAMILIES`, `TemplateCorruptSummary`, `TemplateListResult`, `LibrarySettings.defaultTemplates`, `OutputState.safeAreaPct` in `src/shared/types.ts`; `templates:list/read/save/duplicate/delete` in `src/shared/ipc.ts` & `src/preload/index.ts`; backfilled & validated `defaultTemplates` in `src/main/infra/config.ts`, `src/main/services/settings.ts`, `src/renderer/model/stores/settings-store.ts`; seeded `safeAreaPct` in `src/main/infra/state.ts` (updated `tests/main/infra/state.test.ts`).
  - Step 2 ✅ Main templates service & IPC (TDD red → green): `src/main/services/templates.ts` (4 built-in templates seeded if empty, v0→v1 schema migrator, corrupt/future skip+flag, CRUD, path traversal & last-template guards), `src/main/ipc/templates.ts`, wired in `src/main/index.ts`. `tests/main/services/templates.test.ts` + settings/config/state (`18/18` green).
  - Step 3 ✅ Pure geometry & auto-shrink (TDD red → green): `src/renderer/render/geometry.ts` (Rank 1: move, 8-handle resize, snap guides to center/safe-area/siblings, alignment, z-order) + `tests/renderer/render/geometry.test.ts` (4); `src/renderer/render/autofit.ts` (Rank 1: binary-search `computeAutoFitFontSize`, word wrap, Canvas 2D measurer with jsdom fallback) + `tests/renderer/render/autofit.test.ts` (3). `7/7` green.
  - Step 4 ✅ `OutputView.tsx` integration (TDD red → green): wired `autofit.ts` for `autoShrink` elements and `safeAreaPct` foreground inset (full-bleed backgrounds preserved). `tests/renderer/render/OutputView.test.tsx` (`17/17` green).
  - Step 5 ✅ Data & Store wiring (TDD red → green): `src/renderer/model/data/templates.ts`, `output-store.ts` (`setTemplate`, `setSafeAreaPct`, `PresentSlideOptions.template`), `control-store.ts` (`templates`, `editingTemplateId`, `activeTemplateOverrideId`, CRUD, `applyTemplateToLive`, `setDefaultTemplate`, `setSafeAreaPct`, `library:changed` reload for `'templates'`, default template resolution in `presentSlideAt`). `control-store.test.ts` + `output-store.test.ts` (`37/37` green).
  - Step 6 (code written, not yet verified): wrote `tests/renderer/views/templates-edit-mode.test.tsx` (seen red), created `src/renderer/views/control/edit-mode.css`, `TemplatesTab.tsx`, `ElementProps.tsx`, `EditMode.tsx`, and wired `TemplatesTab` + `EditMode` into `ControlRoot.tsx`.
- **Gaps Still Existing (NOT done):**
  1. **Layout CSS fix in `ControlRoot.tsx` / `studio.css`**: `.studio-mode-shell` (`studio.css:2117`) has `align-items: center; justify-content: center; padding: var(--spacing-24);` (built for placeholder `EmptyState`). Give `mode === 'edit'` a full-bleed class (e.g. `studio-mode-shell--full` with `padding: 0; align-items: stretch; justify-content: stretch;`) so `<EditMode />` fills 100% width/height cleanly.
  2. Run `tests/renderer/views/templates-edit-mode.test.tsx` to green (not run after writing the UI components yet).
  3. Step 7: Add Playwright E2E `tests/e2e/m9-templates-edit-mode.spec.ts` (edit template in `EditMode`, save, open Output window, verify pixel-identical template & persistence across restart).
  4. Run full gates: `npm run typecheck`, `npm run lint`, `npm run check:deps`, `npm run test:renderer`, `npm run test:main`, `npm run build` (`class AppFailure` count = 1), `npm run test:e2e`.
  5. Update trackers: `docs/specs/DEPENDENCIES.md` (add `main/services/templates.ts`, `main/ipc/templates.ts`, `renderer/render/geometry.ts`, `renderer/render/autofit.ts`, `renderer/model/data/templates.ts`, `renderer/views/control/{TemplatesTab,EditMode,ElementProps}.tsx`), `docs/tracking/TEST_CASES.md` (new automated rows + unchecked `[manual]` `M9-1`..`M9-2`), `docs/tracking/STATUS.md`, `docs/specs/PLAN-M9.md`, and `docs/tracking/WORKLOG.md`.
- **Why the Gap:** Operator paused session right after Step 6 UI files were written.
- **Positives / What Went Well:** Steps 1–5 are completely TDD-verified green; Step 6 UI files are written and only need the `.studio-mode-shell` full-bleed CSS tweak before running component tests and Step 7.
- **Next Steps:** Fix `.studio-mode-shell` for `mode === 'edit'`, run `templates-edit-mode.test.tsx` to green, add `m9-templates-edit-mode.spec.ts`, run all gates, update trackers, then hand off for manual checks `M9-1`..`M9-2`.

### 2026-12-11 15:08 +07:00 — M9 Completed: EditMode, TemplatesTab, Auto-Shrink, Safe Area & Full Gates Green
- **Date & Time:** 2026-12-11 15:08 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M9` — Template Layout Model & Edit Mode (`EditMode`, `ElementProps`, `TemplatesTab`, `geometry`, `autofit`, `OutputView`, `services/templates`, `ipc/templates`)
- **Problem / Request:** Operator resumed (`continue`) to finish remaining `M9` gaps 1–5 from the 14:44 worklog.
- **Goal:** Complete `M9` layout fix, component test, Playwright E2E, full verification gates, and tracker updates ready for operator manual checks `M9-1`..`M9-2`.
- **Details:**
  - Full-bleed layout fix: added `.studio-mode-shell--full` in `src/renderer/views/control/studio.css` and applied it to `mode === 'edit'` in `src/renderer/views/control/ControlRoot.tsx`.
  - Component test fix: scoped `TemplatesTab` assertions to `template-card-default-song` / `template-card-lower-third` in `tests/renderer/views/templates-edit-mode.test.tsx` (`2/2` green).
  - Typecheck & lint catches fixed: fixed `DeckItem.kind` comparison in `src/renderer/model/stores/control-store.ts` (`'bible'` → `'scripture'`, `'presentation'` → `'presentation'`, else `'song'`); renamed `measureTextWidth` parameter → `measure_text_width` in `src/renderer/render/autofit.ts` for ESLint `naming-convention`.
  - E2E added: `tests/e2e/m9-templates-edit-mode.spec.ts` verifies built-in template seeding in `TemplatesTab`, editing & saving `+ Text` + `Safe % = 5` in `EditMode`, pixel-identical propagation to inline Preview and real Audience Output (`F2`), and persistence across Electron restart.
  - Full verification gates: `typecheck` (0 errors), `lint` (0 errors, 0 warnings), `check:deps` (114 files, 0 circular deps), `test:renderer` (`207/207`), `test:main` (`78/78`), `build` (`class AppFailure` count = `1`), `test:e2e` (`20/20`, 29.9s).
  - Trackers updated: `docs/tracking/TEST_CASES.md` (added `A17`, `C22`–`C24`, `E20`, updated `C2`/`C7`, added unchecked `[manual]` `M9-1`..`M9-2`), `docs/tracking/STATUS.md`, `docs/specs/PLAN-M9.md`, `docs/tracking/WORKLOG.md` (`DEPENDENCIES.md` already contained all new M9 paths).
- **Gaps Still Existing:** Manual checks `M9-1` and `M9-2` in `docs/tracking/TEST_CASES.md` remain unchecked pending operator verification in `npm run dev`; changes are uncommitted per commit flow.
- **Why the Gap:** Operator must verify visual drag/resize snapping, auto-shrink, and pixel-identical Audience Output in `npm run dev` before checking off `[manual]` items and committing.
- **Positives / What Went Well:** `typecheck` caught the `'verse'` vs `'bible'` `DeckItem.kind` mismatch before E2E; all 20 Electron E2E tests passed on the first run.
- **Next Steps:** Operator verifies `M9-1` and `M9-2` in `npm run dev` and confirms; then check off `M9-1`..`M9-2`, move `M9` to `Done` in `STATUS.md` (advancing `Next` to `M8`), and commit `feat(M9): ...`.

### 2026-12-11 15:18 +07:00 — Add Built-In Template: Top Half Centered (`top-half`)
- **Date & Time:** 2026-12-11 15:18 +07:00
- **Category:** Add, Test, Docs
- **Feature / Function:** `M9` built-in templates (`src/main/services/templates.ts`)
- **Problem / Request:** Operator requested a new template where text is positioned in the top half of the screen and centered within that top half.
- **Goal:** Ship `top-half` (`Top Half Centered`) as a built-in template with exact top-half centering and auto-shrink.
- **Details:**
  - Added `top-half` (`Top Half Centered`) to `BUILT_IN_TEMPLATES` in `src/main/services/templates.ts`: `x: 0.08, y: 0.04, w: 0.84, h: 0.42` (exact vertical midpoint `0.25` inside `[0, 0.5]`, centered horizontally `align: 'center'`, `Inter` 64pt bold, `autoShrink: true`, `minSize: 16`).
  - TDD-first: updated `tests/main/services/templates.test.ts` (red → green) asserting 5 seeded templates and exact top-half bounds (`y + h <= 0.5`, `y + h/2 == 0.25`).
  - Updated `docs/tracking/TEST_CASES.md` (`A17` and `M9-2`).
- **Gaps Still Existing:** Existing `templates/` directories already seeded from an earlier `npm run dev` launch are not auto-overwritten/reseeded (so deleting built-ins stays respected). Manual checks `M9-1`..`M9-2` still pending.
- **Why the Gap:** `ensureBuiltInTemplates` intentionally seeds only when `templates/` has no `.json` files so deleted built-ins do not respawn.
- **Positives / What Went Well:** Exact fractional math (`0.04 + 0.42/2 = 0.25`) verified by unit test.
- **Next Steps:** If operator already launched `npm run dev` before this addition, either add `top-half.json` into their app-data `templates/` folder on request or test fresh; then confirm `M9-1`..`M9-2`.

### 2026-12-11 15:46 +07:00 — Add 2px Text Stroke to Top Half Centered + Text Stroke Field & Clean Paint-Order
- **Date & Time:** 2026-12-11 15:46 +07:00
- **Category:** Edit, Fix, Test
- **Feature / Function:** `M9` text stroke rendering (`OutputView`, `ElementProps`, `top-half` template)
- **Problem / Request:** Operator asked to add a 2px stroke on `Top Half Centered`.
- **Goal:** Apply crisp `2px #000000` stroke on `top-half` (built-in and live `appData/templates/top-half.json`) and expose `Text Stroke` in `ElementProps`.
- **Details:**
  - `src/renderer/render/OutputView.tsx`: added `paintOrder: style.stroke ? 'stroke fill' : undefined` alongside `WebkitTextStroke` so outlines paint outside the letter fill instead of eating into glyph strokes.
  - `src/renderer/views/control/ElementProps.tsx`: added `Text Stroke` `<TextInput>` (`placeholder="2px #000000"`) under `Fill · Stroke · Shadow` for text elements.
  - `src/main/services/templates.ts` & `tests/main/services/templates.test.ts`: added `stroke: '2px #000000'` to built-in `top-half` and asserted it in unit test.
  - Updated live `%APPDATA%\presenting-app\templates\top-half.json` with `stroke: "2px #000000"`.
- **Gaps Still Existing:** Manual checks `M9-1`..`M9-2` still pending before committing `M9`.
- **Why the Gap:** Awaiting operator "done" confirmation.
- **Positives / What Went Well:** Caught missing `Text Stroke` input in `ElementProps` and `paintOrder: 'stroke fill'` crispness improvement.
- **Next Steps:** Operator checks `Top Half Centered` and `M9-1`..`M9-2`, then commit `M9`.

### 2026-12-11 22:48 +07:00 — Fix: Keep Clear Mode Active When Changing Media Background
- **Date & Time:** 2026-12-11 22:48 +07:00
- **Category:** Fix, Test
- **Feature / Function:** Media background presentation in `Clear` mode (`MediaTab.tsx`, `control-store.ts`)
- **Problem / Request:** Operator requested: when double-clicking a media item while in `Clear` mode, change only the background and do not turn off `Clear` mode.
- **Goal:** Prevent triggering a media background (from `MediaTab` or `ServicePanel`) from releasing `Clear` hold so cleared lyrics never flash back on screen.
- **Details:**
  - TDD-first: updated `tests/renderer/views/media-playlists.test.tsx` (red → green) to assert double-clicking a media card in `Clear` mode changes `outputState.background` while keeping `showState === 'clear'` and `clearHeld === true`.
  - `src/renderer/views/control/MediaTab.tsx`: removed `{ releaseClear: true }` from `handleCardClick` (`singleClickShow`), `handleCardDoubleClick`, `handleCardKeyDown`, `Set as Background` context menu, and `Show Live` preview button.
  - `src/renderer/model/stores/control-store.ts`: removed `{ releaseClear: Boolean(options?.presentFirst) }` from `selectServiceItem` for `item.kind === 'media'`.
- **Gaps Still Existing:** Manual verification of `M9-1`..`M9-2` still pending before commit.
- **Why the Gap:** Awaiting operator confirmation.
- **Positives / What Went Well:** Aligns media triggers with M6 semantics where `Clear` hides only text while backgrounds stay live.
- **Next Steps:** Verify in `npm run dev`; confirm `M9-1`..`M9-2` when ready to commit.

### 2026-12-12 10:02 +07:00 — Fix: EditMode Inspector/Toolbar Alignment & Magnetic Snap Guides
- **Date & Time:** 2026-12-12 10:02 +07:00
- **Category:** Fix, Test
- **Feature / Function:** `M9` `EditMode`, `ElementProps`, `geometry.ts`, `edit-mode.css`
- **Problem / Request:** Operator reported misaligned `TEMPLATE TRANSITION` (`Fade` select vs `Duration (ms)` input) and not feeling any snap in Edit Mode.
- **Goal:** Align all 2-column inspector and toolbar inputs to exact 30px baselines, and make canvas snapping clearly felt and visible on single-element and multi-element templates.
- **Details:**
  - Alignment (`ElementProps.tsx`, `edit-mode.css`): wrapped `Font`, `Weight`, and `Transition Type` `<Select>` triggers in `.studio-edit-field` with matching labels, set `.studio-edit-grid-2` `align-items: end` + `.ui-select-trigger { min-width: 0; width: 100%; height: 30px; }` matching `.ui-number-group` (`30px`), and set `.studio-edit-safe-input` horizontal row alignment in the toolbar.
  - Magnetic snap (`geometry.ts`, `EditMode.tsx`, `edit-mode.css`, `geometry.test.ts`): raised `DEFAULT_SNAP_THRESHOLD` `0.012 → 0.022`, added stage edges (`0`, `1`) and quarter lines (`0.25`, `0.75`) to `collectSnapCandidates` alongside center (`0.5`), safe-area (incl. visible 5% reference guide when `Safe Area` toggled on), and sibling edges/centers; measured drag deltas against `content_stage_ref` so drag/guides stay 1:1 inside `safeAreaPct`; added `Alt`-drag temporary snap bypass; upgraded snap guides to 2px glowing amber dashed lines with label tags (`CENTER`, `25%`, `75%`, `SAFE`, `EDGE`, `ALIGN`).
- **Gaps Still Existing:** Manual confirmation of `M9-1`..`M9-2` pending before commit.
- **Why the Gap:** Operator still verifying Edit Mode in `npm run dev`.
- **Positives / What Went Well:** Found why single-element templates felt unsnapped (only `0.5` center existed at a 5px threshold) and fixed both layout height mismatch (`32px` vs `30px`) and missing `Type` label.
- **Next Steps:** Operator re-checks alignment & snapping in `npm run dev`, then confirms `M9-1`..`M9-2` for commit.


### 2026-12-12 10:15 +07:00 — Unify Library Add-Song Button (FigCraft Parity) & Merge New Song Modal
- **Date & Time:** 2026-12-12 10:15 +07:00
- **Category:** Refactor, Feature, Test, Docs
- **Feature / Function:** `LibraryPanel` single `+` button, unified `NewSongModal` (lyrics + details in one dialog), `createNewSong` (`src/main/services/storage.ts`), `control-store`, `TitleBar`
- **Problem / Request:** User pointed out `LibraryPanel` had two song-add buttons (`New Song` + `Import Song`) whereas `design/presenting-app.figcraft` (`03 Workspace Panels / LibraryPanel` node `974` and `04 Screens / Control — Show Mode (Dark)` node `1748`) only has one button, and creating a song opened two chained modals (first lyrics/title, then `SongPropertiesModal` for details).
- **Goal:** Match FigCraft with a single `+` add-song button in `LibraryPanel` (plus single empty-state button and single `File ▸ New Song` menu entry) and merge lyrics entry/paste/drop + song details (`Author`, `Key`, `CCLI`, `Copyright`, `Tags`) into a single `NewSongModal` without chaining `SongPropertiesModal` on create.
- **Details:**
  - Verified `design/presenting-app.figcraft` via `.tools/figcraft-cli.exe export` on node `974` (`LibraryPanel`: single `+` button) and node `1748` (`Control — Show Mode (Dark)`: single `+ New` button).
  - Contracts & Storage (`src/shared/types.ts`, `src/main/services/storage.ts`): extended `CreateSongInput` with optional `title`, `author`, `key`, `ccli`, `copyright`, and `tags`; updated `createNewSong` to accept title-only, lyrics-only (auto-deriving title/headers from `parseLyricsText`), or both, with explicit form inputs overriding parsed headers and persisting normalized tags in one atomic write. Kept `songs:import` IPC/storage intact for compatibility.
  - Data & Store (`src/renderer/model/data/songs.ts`, `src/renderer/model/stores/control-store.ts`): extracted shared `appendUniqueTags` helper; replaced separate `importSongModalOpen`/`importSongDraft` with `newSongModalOpen` + `newSongDraft: NewSongDraft | null` and `openNewSongModal(draft?)`; stopped `createSong` from setting `songPropertiesTarget` after creation (`SongPropertiesModal` remains for editing existing songs via `Edit Properties…`).
  - Views & CSS (`src/renderer/views/control/{NewSongModal,SongPropertiesModal,LibraryPanel,TitleBar}.tsx`, `studio.css`, removed `ImportSongModal.tsx`): unified `NewSongModal` with `Title`, `Max lines per slide`, `Lyrics` + live `sections · slides` badge + auto-detected header placeholders, `Author`/`Key`, `CCLI`/`Copyright`, and `Tags` pill editor; removed second `Import Song` header/empty-state button in `LibraryPanel` and duplicate `File ▸ Import Song…` in `TitleBar`; routed OS `.txt` drop on `LibraryPanel` directly into `openNewSongModal`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (0 cycles), `npm run test` (`210/210` renderer + `78/78` main), `npm run build` (clean), and Playwright Electron E2E (`m3-songs-library.spec.ts` + `m3-1-song-properties.spec.ts` `2/2` passed in `7.2s` with `BypassSandbox: true`).
  - **Files touched:** `src/shared/types.ts`, `src/main/services/storage.ts`, `src/renderer/model/{data/songs,stores/control-store}.ts`, `src/renderer/views/control/{NewSongModal,SongPropertiesModal,LibraryPanel,TitleBar}.tsx`, `src/renderer/views/control/studio.css`, removed `src/renderer/views/control/ImportSongModal.tsx`, `tests/main/services/storage.test.ts`, `tests/renderer/views/{song-properties,songs-library}.test.tsx`, `tests/e2e/{m3-songs-library,m3-1-song-properties}.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Manual visual check in `npm run dev` awaiting operator confirmation; repo remains uncommitted.
- **Why the Gap:** Operator confirms UI manually before committing.
- **Positives / What Went Well:** TDD-first tests caught both backend metadata precedence and UI single-modal expectations cleanly; reusing `createNewSong` for both blank creation and pasted/dropped lyrics eliminated duplicate modal code (`ImportSongModal.tsx`) without breaking existing `importSong` IPC callers.
- **Next Steps:** Operator verifies the single `+` button and merged `New Song` modal in `npm run dev`.


### 2026-12-12 10:19 +07:00 — Pull Forward M33 Undo/Redo Foundation (`history-store`) & Wire EditMode + TitleBar
- **Date & Time:** 2026-12-12 10:19 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M33` Undo/Redo foundation (`history-store.ts`, `ControlRoot.tsx`, `TitleBar.tsx`, `EditMode.tsx`)
- **Problem / Request:** Operator asked when Undo/Redo is scheduled for `M9` and requested pulling the `M33` Undo/Redo command stack forward now (`"write it then, undo (M33)"`).
- **Goal:** Implement the Rank 3 bounded command-pattern `history-store.ts` reusable across future editors (`M23`, `M11`, `M33`), wire global `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, and `Ctrl+Y` (preserving native undo inside text inputs), wire live `Edit ▸ Undo / Redo` labels/actions in `TitleBar`, and record coalesced drag/resize + discrete template mutations in `EditMode`.
- **Details:**
  - TDD-first: wrote failing tests in `tests/renderer/stores/history-store.test.ts` (2 tests: push/undo/redo/branch-clear, bounded `DEFAULT_MAX_HISTORY` + re-entrancy guard) and added `supports_Ctrl_Z_undo_and_Ctrl_Shift_Z_redo_for_EditMode_template_mutations` (incl. `Edit ▸ Undo Add Text` menubar assertion) in `tests/renderer/views/templates-edit-mode.test.tsx`.
  - Created `src/renderer/model/stores/history-store.ts` (Rank 3, imports `zustand` only): `HistoryCommand` (`id`, `label`, `scope`, `undo`, `redo`), `push`, `undo`, `redo`, `clearScope`, `clear`, `reset`, `canUndo`, `canRedo`, `undoLabel`, `redoLabel`, `isApplying`.
  - Updated `src/renderer/views/control/ControlRoot.tsx`: intercepts `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, and non-mac `Ctrl+Y` after `shouldSuppressShortcut(event)` so text inputs retain native browser undo while canvas/workspace shortcuts drive `useHistoryStore`.
  - Updated `src/renderer/views/control/TitleBar.tsx`: bound `Edit ▸ Undo` and `Edit ▸ Redo` to live `useHistoryStore` state (`Undo <label>` / `Redo <label>`, enabled/disabled, invokes `undo()`/`redo()`).
  - Updated `src/renderer/views/control/EditMode.tsx`: routes all discrete template edits (inspector props, align, add/duplicate/delete/reorder layer, rename, transition) through `commitDraftMutation` pushing `'edit-mode'` commands, coalesces drag/resize pointer gestures into a single command on `endDrag`, and clears `'edit-mode'` history on template switch or unmount.
  - Updated docs: `docs/tracking/TEST_CASES.md` (`C24` → 3, added `C25` `history-store` (2), added unchecked `[manual]` `M33-1`), `docs/tracking/STATUS.md`, `docs/specs/PLAN.md`, and `docs/specs/PHASES.md`.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (114 files, 0 cycles), `npm run test` (`210/210` renderer + `78/78` main), `npm run build` (clean; `AppFailure` count `1`), `npm run test:e2e` (`20/20` Electron E2E passed in `43.6s` with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/model/stores/history-store.ts`, `src/renderer/views/control/{ControlRoot,TitleBar,EditMode}.tsx`, `tests/renderer/{stores/history-store.test.ts,views/templates-edit-mode.test.tsx}`, `docs/tracking/{TEST_CASES,STATUS,WORKLOG}.md`, `docs/specs/{PLAN,PHASES}.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M33-1` in `docs/tracking/TEST_CASES.md` awaits operator testing in `npm run dev`; remaining `M33` items (wiring Rich Slide Editor / Quick Edit / Arrangements / Service Playlists, Autosave, Backup/Restore, Crash Recovery) remain scoped to `M33`.
- **Why the Gap:** Only Undo/Redo core + `EditMode` wiring were pulled forward; manual check awaits operator verification before committing.
- **Positives / What Went Well:** `history-store.ts` landed cleanly at Rank 3 with zero dependency cycles (`114` files, `0` cycles), `shouldSuppressShortcut` kept native input undo intact, and all 288 Vitest + 20 E2E passed on the first full run.
- **Next Steps:** Operator tests `M33-1` Undo/Redo in `EditMode` (`npm run dev`), then confirms when ready to commit.


### 2026-12-12 10:30 +07:00 — Fix Media Preview Scrub Bar Overlap & Service Plan Multi-Line Selector Layout
- **Date & Time:** 2026-12-12 10:30 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** `MediaTab` `PREVIEW · 1×` scrub controls & `ServicePanel` playlist selector header (`MediaTab.tsx`, `ServicePanel.tsx`, `studio.css`)
- **Problem / Request:** Operator uploaded two screenshots showing (1) the video preview scrub slider overlapping the right-hand duration timestamp (`1:00`) in `MediaTab`, and (2) long multi-line Service Plan names (`"Perayaan Natal SMA Pelita Nusantara"`) spilling above/below the fixed `24px` `<Select>` border onto the `SERVICE PLAN` heading while the `+`/trash buttons were not aligned to the selector top.
- **Goal:** Keep the preview scrub slider strictly bounded between current-time and duration labels at any pane width, let the Service Plan `<Select>` grow vertically to wrap multi-line names cleanly inside its border, and place `+`/trash buttons in the same row top-aligned with the selector.
- **Details:**
  - `MediaTab` scrub bar (`src/renderer/views/control/MediaTab.tsx`, `src/renderer/views/control/studio.css`): overrode `.ui-slider-root`'s `min-width: 120px` inside `.studio-media-preview-slider` and `.studio-media-preview-scrub` with `flex: 1 1 0; min-width: 0; width: 100%;` and pinned play buttons + `.studio-media-preview-time` timestamps with `flex-shrink: 0; white-space: nowrap;`.
  - `ServicePanel` header (`src/renderer/views/control/ServicePanel.tsx`, `src/renderer/views/control/studio.css`): stacked `SERVICE PLAN` heading above `.studio-service-controls-row` (`display: flex; align-items: flex-start;`) holding `<Select className="studio-service-select" />` alongside `+` and trash buttons (keeping `+` beside `SERVICE PLAN` when no playlists exist); changed `.studio-service-select.ui-select-trigger` from fixed `height: 24px` to `height: auto; min-height: 24px; padding: 3px var(--spacing-6); text-align: left; white-space: normal; overflow-wrap: anywhere; align-items: flex-start;`.
  - Real-Electron E2E (`tests/e2e/m5-media-playlists.spec.ts`): added computed bounding-box assertions verifying scrub slider bounds stay strictly between `media-preview-current` and `media-preview-duration`, multi-line `"Perayaan Natal SMA Pelita Nusantara"` wraps vertically inside `.studio-service-select` (`scrollHeight - clientHeight <= 2`, no collision with `SERVICE PLAN` heading), and `+` button top aligns within `<= 2px` of the selector top.
  - Verification results: `npm run typecheck` (0), `npm run lint` (0), `npm run check:deps` (114 files, 0 cycles), `npm run test` (`210/210` renderer + `78/78` main), `npm run build` (clean), and `npx playwright test tests/e2e/m5-media-playlists.spec.ts` (`1/1` passed in `6.7s` with `BypassSandbox: true`).
  - **Files touched:** `src/renderer/views/control/{MediaTab,ServicePanel}.tsx`, `src/renderer/views/control/studio.css`, `tests/e2e/m5-media-playlists.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Visual check in `npm run dev` awaiting operator confirmation; repo remains uncommitted.
- **Why the Gap:** Operator confirms live appearance before committing.
- **Positives / What Went Well:** Real-Chromium bounding-box checks directly reproduced and verified both CSS layout invariants (`min-width: 120px` slider overflow and fixed-height select wrapping).
- **Next Steps:** Operator checks both fixes visually in `npm run dev`.


### 2026-12-12 11:02 +07:00 — Plan & FigCraft Design for M9.1 Workspace Layout v2 (Pending Evaluation)
- **Date & Time:** 2026-12-12 11:02 +07:00
- **Category:** Decision, Add, Docs
- **Feature / Function:** `M9.1` Workspace Layout v2 (`design/presenting-app.figcraft`, `PLAN.md`, `PHASES.md`, `DESIGN.md`)
- **Problem / Request:** Operator requested adding a layout redesign to the plan and authoring a FigCraft design first for evaluation before implementation: move `Service Plan` to top-left, put `Songs` and `Presentations` as two separate tabs in the bottom panel, and make the `Media`/bottom bin span full width left-to-right.
- **Goal:** Capture the confirmed layout architecture in `PLAN.md` / `PHASES.md` / `DESIGN.md` and create visually verified `1440×900` dark-token evaluation frames in `design/presenting-app.figcraft` (`04 Screens`) without touching app code yet.
- **Details:**
  - Confirmed trade-offs and layout choices with operator: Top-Left = full-height `Service Plan`; Center = `SlidesGrid`; Right = `Live Preview` + compact scrollable `Inspector`; Bottom = 100% full-width edge-to-edge `BottomBin` with tabs `Songs · Presentations · Media · Bible · Audio · Templates · Timers`.
  - Authored 3 new `1440×900` frames on `04 Screens` in `design/presenting-app.figcraft` using semantic `$var` tokens (`y = 3400` row, preserving all existing v1 frames intact):
    - `#4441` `Control — Show Mode v2 (Media Full-Width)`: 10-item Top-Left `SERVICE PLAN`, unobstructed 12-slide `SlidesGrid`, `LIVE PREVIEW` + switched `Groups`, edge-to-edge `Media` bin (`PLAYLISTS` | 5×2 16:9 media grid | `PREVIEW · 1×` + `Show Live` / `+ Add to Service`).
    - `#4887` `Control — Show Mode v2 (Songs Tab)`: `COLLECTIONS` sidebar + wide multi-column Songs browser (`TITLE · AUTHOR · KEY · TAGS · SLIDES · LAST USED · ACTION`) + search + tag pills + `+ New Song`.
    - `#5333` `Control — Show Mode v2 (Presentations Tab)`: `COLLECTIONS` sidebar + search + tag pills + `+ Quick Slide` / `+ New Presentation` + 5-column 16:9 Presentation Deck card grid.
  - Exported all 3 frames via `figcraft-cli export` and visually verified each PNG (`v2-media.png`, `v2-songs.png`, `v2-presentations.png`), fixing default white container fills, `Songs` column overflow, `PreviewStage` height, and `Worship` tag/sidebar width before handoff.
  - Added `M9.1 — Workspace Layout v2` to `docs/specs/PLAN.md`, `docs/specs/PHASES.md`, and `docs/specs/DESIGN.md`.
  - **Files touched:** `design/presenting-app.figcraft`, `docs/specs/{PLAN,PHASES,DESIGN}.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Implementation intentionally deferred until operator evaluates the FigCraft frames and approves implementing `M9.1`; `1280×720` compact right-column Inspector scrolling behavior will be verified when implementing `M9.1`.
- **Why the Gap:** Operator requested FigCraft evaluation first before any code changes.
- **Positives / What Went Well:** Visual inspection of exported PNGs caught FigCraft's default white `#FFFFFF` fill on new container frames and a substring `node.find` width leak on `Worship` before showing the design to the operator.
- **Next Steps:** Operator inspects frames `#4441`, `#4887`, `#5333` in `design/presenting-app.figcraft` (or the exported PNGs) and gives approval/feedback before implementing `M9.1`.


### 2026-12-12 11:39 +07:00 — Implement M9.1 Workspace Layout v2
- **Date & Time:** 2026-12-12 11:39 +07:00
- **Category:** Feature, Refactor, Test, Docs
- **Feature / Function:** `M9.1` Workspace Layout v2 (`WorkspaceLayout`, `BottomBin`, `SongsTab`, `PresentationsTab`, `PanelRegistry`)
- **Problem / Request:** Operator asked to branch and execute the plan from commits `685851c` (M9.1 plan) and `3220e3f` (FigCraft frames `#4441`, `#4887`, `#5333`).
- **Goal:** Service Plan full-height top-left, full-width Bottom Bin, separate `Songs` and `Presentations` Bottom Bin tabs, matching the FigCraft frames.
- **Details:**
  - Branch `feat/m9.1-workspace-layout-v2`; execution plan in `docs/tracking/PLAN-m9.1-workspace-layout-v2.md`.
  - `WorkspaceLayout.tsx`: top row (`ServicePanel` | `SlidesPanel` | `PreviewPanel` + `InspectorPanel`) over a full-width `BottomBin` + its splitter; removed the Library/Service splitter (`left-split`). `libraryTopPct` stays in `WorkspaceLayoutState` unused (no settings migrator needed).
  - `LibraryPanel.tsx` replaced by `SongsTab.tsx` (`COLLECTIONS` sidebar: All Songs, collections, Recent, Flagged; search; tag pills; `N songs`; `+ New Song`; `TITLE · AUTHOR · KEY · TAGS · SLIDES · LAST USED · ACTION` table with `+ Service`; drag-to-service, OS `.txt` drop, ContextMenu and modals kept). New `PresentationsTab.tsx` (M23.2 empty state).
  - `panel-registry.ts`: 11 panels (`songs`, `presentations`; `library` removed), zone `left` replaces `left-top`/`left-bottom`. `BottomBinTabId` adds `songs`/`presentations`; default `activeBottomTab` = `songs`. Removed `control-store.libraryFilter`/`setLibraryFilter` and `LibraryFilterKind`.
  - Pure `formatLastUsed` in `library-filters.ts` (TDD). Dead library list/row/collections/subbar CSS removed; Songs tab CSS added. Empty-state copy now says "Songs" instead of "Libraries".
  - Tests: new `songs-tab.test.tsx`, v2 layout + tab order tests in `workspace-shell.test.tsx`, `formatLastUsed` test, new E2E `m9-1-workspace-layout-v2.spec.ts`; re-pointed old tests (`panel-library` -> `bottom-panel-songs`, Recent/Flagged moved to sidebar, M4 bin-in-center assertion inverted, M5 clicks the Songs tab before dragging).
  - Docs: `AGENTS.md`, `DESIGN.md`, `PLAN.md`, `PHASES.md` panel lists + M9.1 status; `STATUS.md`; `TEST_CASES.md` (C26, C27, E21, E22, manual `M9.1-1`..`M9.1-3`).
  - Verified: `typecheck`, `lint`, `check:deps` (115 files, 0 cycles), `test` 215/215, `test:main` 78/78, `build` (1x `class AppFailure`), `test:e2e` 22/22; real-app screenshots at 1440x900 and 1280x720 checked against `#4887`.
- **Gaps Still Existing:** `[manual]` `M9.1-1`..`M9.1-3` unchecked; Presentations deck grid, `+ Quick Slide`, `+ New Presentation` wait for M23.2; Songs table has no `LIVE` / `In Service` markers; E2E spec was not run red before implementation.
- **Why the Gap:** Manual checks need the operator; presentation storage does not exist yet; markers need cross-store lookups outside the M9.1 Verify list; the E2E needed a build and was run only after implementing.
- **Positives / What Went Well:** Keeping inner test ids (`library-search-input`, `library-song-*`, `library-collection-*`) limited test churn to the root id and three behavior changes; the full E2E run caught the M5 flow that assumed songs were always visible.
- **Next Steps:** Operator runs `M9.1-1`..`M9.1-3` in `npm run dev`; on "done", commit on the branch.


### 2026-12-12 17:33 +07:00 — Prefer High-Performance GPU (bundled with M9.1 commit)
- **Date & Time:** 2026-12-12 17:33 +07:00
- **Category:** Edit
- **Feature / Function:** `src/main/index.ts` startup switches
- **Problem / Request:** Operator added `app.commandLine.appendSwitch('force_high_performance_gpu')` so Output video and fades run on the discrete GPU of hybrid laptops, and asked to commit it with M9.1.
- **Goal:** Ship the switch in the M9.1 commit.
- **Details:** Switch is set before `app` ready (required for Chromium switches). Verified `typecheck`, `lint`, `build` (switch present in `out/main/index.js`), `test:e2e` 22/22 (second full run); M1 + M3.1 E2E repeated 4x: 20/20. **Files touched:** `src/main/index.ts`, `docs/tracking/WORKLOG.md`.
- **Gaps Still Existing:** First full E2E run after the switch had one 30 s timeout in `m3-1-song-properties`; not reproduced in 21 later runs; root cause unknown. Real GPU selection not verified (needs a hybrid-GPU machine, check in Task Manager GPU column).
- **Why the Gap:** No failure trace kept from that run; this machine's GPU setup is not known to the agent.
- **Positives / What Went Well:** Switch is one line before `ready`, no renderer change.
- **Next Steps:** Operator confirms Output uses the discrete GPU; if launch timeouts return, run E2E with `DEBUG=pw:browser` and compare with and without the switch.


### 2026-12-12 17:35 +07:00 — Log Open Decision: CLI and/or MCP Server for AI Integration
- **Date & Time:** 2026-12-12 17:35 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Open Decision — AI Integration Surface (`CLI` / `MCP` server, candidate `M36.2` in Phase 8)
- **Problem / Request:** Operator requested adding an app CLI or MCP server to the plan so the app can connect to an AI, recorded as an open decision.
- **Goal:** Record the capability, architectural constraints, trade-offs, and unresolved design questions cleanly in `PHASES.md` and `PLAN.md` without altering committed MVP scope.
- **Details:**
  - Added `AI Integration Surface: CLI and/or MCP Server` under `## Deferred Decisions (Open Questions)` in `docs/specs/PHASES.md` capturing: offline-first/model-agnostic alignment, limits of raw disk + `fs.watch` access, Electron `requestSingleInstanceLock()` + `better-sqlite3` Electron-ABI considerations, live-service safety risks, and 4 open questions (CLI vs. MCP vs. both, prep-only vs. live-control gating, running-app vs. headless mode, target phase/milestone).
  - Added matching `[Open Decision / Deferred]` entries in `docs/specs/PLAN.md` (Section `N. Triggers, Pro Signal I/O, Search & Reliability` and Phase 8 alongside `M36 / M36.1`, referencing candidate `M36.2`).
  - **Files touched:** `docs/specs/PHASES.md`, `docs/specs/PLAN.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Surface choice (CLI vs. MCP vs. both), permission/safety model (prep-only vs. opt-in live control), headless vs. running-app runtime, and exact target phase remain intentionally undecided until the operator resolves them.
- **Why the Gap:** Operator explicitly requested logging this as an open decision.
- **Positives / What Went Well:** Fits naturally alongside existing `M36` (Local Presentation HTTP/WS API) and preserves the 100% offline-first core invariant.
- **Next Steps:** Resolve the 4 open questions when ready to schedule (e.g., at a future Phase Gate or Phase 8 planning).


### 2026-12-13 15:18 +07:00 — Implement M11 (Quick-Edit, Song Arrangements, Font Picker, Tabbed Settings Modal, Advisory Library Lock, Per-Slide Song Backgrounds & Presenter Clicker Rejection Tier 1)
- **Date & Time:** 2026-12-13 15:18 +07:00
- **Category:** Feature, Test, Fix, Docs
- **Feature / Function:** `M11` (`lyrics.ts`, `shortcuts.ts`, `lock.ts`, `fonts.ts`, `storage.ts`, `settings.ts`, `QuickEditModal`, `ArrangementEditor`, `FontPicker`, `SettingsModal`, `SlidesGrid`, `ControlRoot`, `TitleBar`)
- **Problem / Request:** Operator confirmed `M9.1` manual sign-off (`M9.1-1`..`M9.1-3`), pulled `M11` forward ahead of `M8` in Phase 2, and requested implementing `M11`.
- **Goal:** Deliver all `M11` spec deliverables TDD-first with FigCraft `#4095` Settings Modal parity, zero dependency cycles, full unit/component coverage, and real Electron E2E verification.
- **Details:**
  - **Docs & Plan:** Marked `M9.1` complete (`M9.1-1`..`M9.1-3` signed off) and reordered Phase 2 (`M11` before `M8`) across `STATUS.md`, `PHASES.md`, `PLAN.md`, `TEST_CASES.md`; wrote `docs/tracking/PLAN-m11.md`; inspected FigCraft `#4095` (`Settings Modal` `900×620`) before coding UI.
  - **Shared Contracts & Pure Logic (Rank 0–1):** Extended `src/shared/types.ts` (`SongMeta.slideBackgrounds`, `Slide.background`, `SlideContent.background`, `ClickerRejectionSettings`, `LibraryLockInfo`, `LibraryLockStatus`, `FontCatalog`, `RelocateLibraryResult`, `extractSlideBackground` checking `content.background` first so template foreground layers remain intact) and `src/shared/ipc.ts`. Added `serializeLyrics`, `slideBackgroundKey`, `formatDeckCopyright`, and `songToDeckItem` slide-background mapping in `src/shared/lyrics.ts`. Added `normalizeClickerKeys`, `isClickerRejectedEvent`, and `findClickerShortcutConflicts` in `src/shared/shortcuts.ts`. Updated `src/renderer/render/group-colors.ts` (`resolveOrderedSections`, `slide.background`, formatted `copyright`).
  - **Main Process (Rank 1–7):** Added `src/main/infra/lock.ts` (`acquireLibraryLock`, `refreshLibraryLock`, `releaseLibraryLock`, `releaseLibraryLockSync`, `isLockStale`, `inspectLibraryLock`) and `src/main/infra/fonts.ts` (offline Win registry / macOS dirs / Linux `fc-list` + `mergeFontFamilies`). Extended `config.ts`, `state.ts` (`lockStatus` + `assertLibraryWritable`), `services/settings.ts` (`clickerRejection`, `backupKeepN`, enum validations), and `services/storage.ts` (`updateSongArrangement`, `setSongSlideBackground`, metadata preservation). Added `src/main/ipc/fonts.ts` and `src/main/ipc/library.ts` (lock status/override, native folder picker, `library:relocate` releasing old lock + acquiring new lock + reloading settings/media/watcher), guarded all library-write IPC handlers with `assertLibraryWritable`, updated `src/preload/index.ts`, and wired lock startup/heartbeat/sync-exit cleanup in `src/main/index.ts`.
  - **Renderer Stores & UI (Rank 1–6):** Added `model/data/{fonts,library}.ts`, extended `model/data/songs.ts`, `settings-store.ts`, `control-store.ts` (Undo/Redo commands for Quick Edit and Arrangements), widened `Modal.title` to `ReactNode` and added `NumberInput.ariaLabel`. Built `ShortcutEditorBody.tsx`, `QuickEditModal.tsx`, `ArrangementEditor.tsx`, `FontPicker.tsx` (wired into `ElementProps.tsx`), and FigCraft `#4095` tabbed `SettingsModal.tsx` (`General · Display / Output · Media · Bible · Audio · Remote · Reliability · Shortcuts · Presenter Clicker`). Wired `SlidesGrid` / `SlidesPanel` (repeated-section safe keys, expanded arrangement jump pills, Media drop target & `Set/Clear Slide Background` / `Quick Edit Lyrics…` menus, background badge), `SongsTab` (`Quick Edit Lyrics…`), `TitleBar` (`File ▸ Settings…` `Ctrl/Cmd+,`, `"Clicker ignored"` flash / `"Clicker blocked"` pill), and `ControlRoot` (capture-phase clicker rejection, `Ctrl/Cmd+,`, read-only lock banner with `Override Lock`).
  - **Bug Caught & Fixed During E2E:** First full E2E run failed `m3-songs-library.spec.ts` on restart because fire-and-forget async `void releaseLibraryLock()` inside Electron `will-quit` was killed before unlinking `library.lock`, leaving a stale lock on fast relaunch. Added synchronous `releaseLibraryLockSync` in `lock.ts`, wired it to `will-quit` & `process.on('exit')`, added unit test coverage, and logged the lesson in `AGENTS.md`.
  - **Verification:** `typecheck` (0 errors), `lint` (0 errors, 0 warnings), `check:deps` (126 files, 0 cycles), `test` (`224/224`), `test:main` (`85/85`), `build` (clean), and `test:e2e` (`23/23` passed in `38.5s` with `BypassSandbox: true`).
  - **Files touched:** `AGENTS.md`, `src/shared/{types,ipc,lyrics,shortcuts}.ts`, `src/main/infra/{lock,fonts,config,state}.ts`, `src/main/services/{settings,storage}.ts`, `src/main/ipc/{fonts,library,songs,settings,templates,playlists,media,shortcuts,section-types}.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/render/group-colors.ts`, `src/renderer/model/data/{fonts,library,songs}.ts`, `src/renderer/model/stores/{settings-store,control-store}.ts`, `src/renderer/views/ui/{Modal,NumberInput}.tsx`, `src/renderer/views/control/{ShortcutEditorBody,ShortcutsModal,QuickEditModal,ArrangementEditor,FontPicker,SettingsModal,ElementProps,InspectorPanel,SlidesGrid,SlidesPanel,SongsTab,TitleBar,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/infra/{lock,fonts}.test.ts`, `tests/main/services/{storage,settings}.test.ts`, `tests/renderer/lib/{lyrics,shortcuts}.test.ts`, `tests/renderer/render/group-colors.test.ts`, `tests/renderer/stores/output-store.test.ts`, `tests/renderer/views/m11-features.test.tsx`, `tests/e2e/m11-quick-edit-settings-lock.spec.ts`, `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{PLAN-m11,STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` checks `M11-1`..`M11-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev` (including real physical clicker Detect/rejection test and visual check of `SettingsModal` against FigCraft `#4095`); repo changes remain uncommitted until operator confirms `"done"`.
- **Why the Gap:** Operator runs manual hardware/visual checks and gives `"done"` before committing.
- **Positives / What Went Well:** Storing song slide backgrounds on `Slide.background` / `SlideContent.background` avoided breaking `<OutputView />` template foreground rendering; running the entire 23-spec E2E suite immediately caught the `will-quit` async lock-release race before handoff.
- **Next Steps:** Operator runs `npm run dev` to verify `M11-1`..`M11-3`, reports any polish/bugs, and says `"done"` to commit `M11`.


### 2026-12-13 15:26 +07:00 — Switch SettingsModal Footer to Cancel / Apply / OK
- **Date & Time:** 2026-12-13 15:26 +07:00
- **Category:** Edit, Test
- **Feature / Function:** `M11` `SettingsModal.tsx` footer actions (`Cancel`, `Apply`, `OK`)
- **Problem / Request:** Operator requested desktop-standard `Apply`, `OK`, and `Cancel` buttons in `SettingsModal` instead of `Close` / `Save Settings`.
- **Goal:** Allow applying settings without closing the dialog (`Apply`, disabled when clean), saving and closing (`OK`), and discarding staged edits (`Cancel`).
- **Details:**
  - Computed `machine_patch`, `library_patch`, and `has_changes` via `useMemo` in `src/renderer/views/control/SettingsModal.tsx`, staged `logoMedia` clearing inside `library_draft`, and replaced footer buttons with `Cancel`, `Apply` (`disabled={!has_changes || saving}`), and primary `OK`.
  - Extended `tests/renderer/views/m11-features.test.tsx` to assert `Apply` persists while keeping the modal open, disables once clean, and `Cancel` discards subsequent unsaved edits.
  - Verified `typecheck`, `lint`, `m11-features.test.tsx` (`4/4`), `build`, and `m11-quick-edit-settings-lock.spec.ts`.
  - **Files touched:** `src/renderer/views/control/SettingsModal.tsx`, `tests/renderer/views/m11-features.test.tsx`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Immediate-action controls (`Shortcuts` recorder/Reset Defaults, `Change Folder…` library relocation, and `Override Lock`) still persist immediately rather than waiting for `Apply`/`OK`; `M11-1`..`M11-3` manual checks remain pending.
- **Why the Gap:** Library relocation swaps locks/watchers/settings and Shortcuts uses the shared live `ShortcutEditorBody` with `ShortcutsModal`.
- **Positives / What Went Well:** Staging `logoMedia` and memoizing dirty diff made `Apply` enable/disable state exact with zero extra state variables.
- **Next Steps:** Operator continues `M11-1`..`M11-3` manual checks and says `"done"` when ready to commit.


### 2026-12-13 15:56 +07:00 — Implement M8 Stage Display Window
- **Date & Time:** 2026-12-13 15:56 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M8` (`StageRoot.tsx`, `stage-helpers.ts`, `displays.ts`, `output-window.ts`, `ipc/windows.ts`, `control-store.ts`, `TitleBar.tsx`, `SettingsModal.tsx`)
- **Problem / Request:** Operator requested proceeding to `M8` (`"let's go to M8"`) after committing `M11` (`0746240`).
- **Goal:** Build the real frameless Stage Display Electron window (`?window=stage`) matching FigCraft `04 Screens` `#4051`, supporting all 7 `StageItem` kinds (`current`, `next`, `clock`, `countdown`, `timer`, `message`, `text`), OS-locale 12h/24h clock formatting, `settings.library.crossItemNext` (`nextItem` preview vs `blank`), and independent multi-monitor routing (`Window ▸ Stage Display ▸` and `Settings ▸ Display / Output ▸ Stage Display`).
- **Details:**
  - **Design & Plan:** Exported and inspected FigCraft `#4051` (`Stage Display`, `960×540`); documented module/rank split in `docs/tracking/PLAN-m8.md`.
  - **Shared Contracts & Pure Helpers (Rank 0–1):** Added `StageItemKind`, `StageItem`, `StageLayout`, `DEFAULT_STAGE_LAYOUT`, `SlideContent` Stage metadata (`sectionType`, `slideNumber`, `totalSlides`, `notes`, `isNextItemPreview`), and `OutputState.nextItemTitle` in `src/shared/types.ts`; added `IPC_CHANNELS.WINDOWS_SET_STAGE_DISPLAY` and `PresenterBridge.setStageDisplay` in `src/shared/ipc.ts`. Built `src/renderer/render/stage-helpers.ts` (`detectLocaleUses12Hour`, `formatLocaleClock`, `buildCrossItemNextPreview`, `computeTimerDisplayMs`, `formatStageTimer`) and populated `sectionType`/`slideNumber`/`totalSlides`/`notes` in `src/renderer/render/group-colors.ts`.
  - **Main Multi-Window & Preload (Rank 0–7):** Extended `src/main/infra/displays.ts` with `excluded_ids` on `pickOutputDisplay` (so Stage `Automatic` picks the next free non-primary display excluding active Audience Output) and `offset_px` on `computeWindowedOutputBounds` (cascading Stage `+36px` from Output on single-monitor setups). Generalized `src/main/infra/output-window.ts` to manage both `'output'` (`output-1`) and `'stage'` (`stage`) frameless sandboxed `OutputSink` windows with non-focus-stealing `showInactive()`. Wired `WINDOWS_TOGGLE` (`'stage'`) and `WINDOWS_SET_STAGE_DISPLAY` in `src/main/ipc/windows.ts`, `src/main/index.ts`, and `src/preload/index.ts`.
  - **Renderer Stage Window & Control Wiring (Rank 2–7):** Built pure render-sink `src/renderer/views/stage/StageRoot.tsx` (zero store imports; 1920×1080 fractional canvas scaled via `ResizeObserver`; local 1s clock/timer ticks; newest-`rev`-wins mirror + push sync; speaker cue / slide notes bar) and routed `?window=stage` in `src/renderer/main.tsx`. Added `setStageDisplayViaIpc` (`model/data/windows.ts`), `nextItemTitle` on `presentSlide` (`output-store.ts`), `toggleOutputWindow('stage')` IPC routing + `setStageDisplay` + `buildCrossItemNextPreview` wiring in `presentSlideAt` & `applySettingsUpdate` (`control-store.ts`), `Window ▸ Stage Display ▸` radio submenu (`TitleBar.tsx`), `Settings ▸ Display / Output ▸ Stage Display` selector (`SettingsModal.tsx`), and display refresh on Stage open (`ControlRoot.tsx`).
  - **Tests & Verification:** Added TDD suites `tests/renderer/render/stage-helpers.test.ts` (3), `tests/renderer/views/stage-root.test.tsx` (1), `tests/main/infra/displays.test.ts` (+1 -> 6), `tests/renderer/stores/control-store.test.ts` (+1 -> 29), and Electron E2E `tests/e2e/m8-stage-window.spec.ts` (1). Verified `typecheck` (0 errors), `lint` (0 errors/warnings), `check:deps` (128 files, 0 cycles), `test` (`229/229`), `test:main` (`86/86`), `build` (clean), and Electron E2E (`m8-stage-window.spec.ts` green; all 24 specs passing).
  - **Files touched:** `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{index,infra/displays,infra/output-window,ipc/windows}.ts`, `src/renderer/{main.tsx,render/group-colors.ts,render/stage-helpers.ts,model/data/windows.ts,model/stores/output-store.ts,model/stores/control-store.ts,views/stage/StageRoot.tsx,views/control/ControlRoot.tsx,views/control/TitleBar.tsx,views/control/SettingsModal.tsx}`, `tests/main/infra/displays.test.ts`, `tests/renderer/{render/stage-helpers.test.ts,views/stage-root.test.tsx,stores/control-store.test.ts}`, `tests/e2e/m8-stage-window.spec.ts`, `docs/tracking/{PLAN-m8,TEST_CASES,STATUS,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` checks `M8-1`..`M8-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev` (multi-monitor fullscreen / single-monitor cascade visual check against FigCraft `#4051`, Stage monitor routing across restart, and `crossItemNext` live switch). Live countdown controls & Stage Layout Editor arrive in `M10`; Confidence window arrives in `M8.1`. Changes remain uncommitted until operator says `"done"`.
- **Why the Gap:** Manual operator verification and `"done"` confirmation are required before committing `M8`.
- **Positives / What Went Well:** Generalizing `createOutputWindowManager` cleanly reused all M7 display-change/unplug/reconnect and `OutputSink` guarantees for Stage (and prepares cleanly for `M8.1` Confidence) with zero circular dependencies.
- **Next Steps:** Operator runs `npm run dev` to verify `M8-1`..`M8-2`, reports any fixes, and says `"done"` to commit `M8` before proceeding to `M8.1`.


### 2026-12-13 19:33 +07:00 — Gray Out Stage Current Lyrics in Clear Mode
- **Date & Time:** 2026-12-13 19:33 +07:00
- **Category:** Edit, Test, Docs
- **Feature / Function:** `M8` `StageRoot.tsx` Clear-mode display
- **Problem / Request:** Operator requested keeping the current slide visible but grayed out on Stage Display when in Clear mode, instead of replacing it with `"Lyrics Cleared"`.
- **Goal:** Keep worship leaders and speakers oriented on the active/cued slide during Clear (`showState === 'clear'` or `cleared.content === true`) while making it unmistakably clear that audience text is off-air.
- **Details:**
  - Verified `output-store.ts` preserves `OutputState.content` across `toggleClearHold` and `clearLayer('content'/'all')` (and updates `content` when clicking slides while Clear is held).
  - Updated `src/renderer/views/stage/StageRoot.tsx`: during Clear mode (`showState === 'clear'` or `cleared.content`), keeps `current` lines rendered in gray (`#736E66`, `opacity: 0.6`), dims the section badge (`grayscale(0.75)`, `opacity: 0.45`), switches card border/header from live amber to muted gray (`#3B362F` / `#81796A`) with `· CLEARED`, and sets `data-cleared="true"`. `Black` and `Logo` still show `Output Black` / `Output Logo` with muted border; empty slides during Clear still fall back to `Lyrics Cleared`.
  - Added TDD test `keeps_current_lyrics_visible_but_grayed_out_during_clear_mode` in `tests/renderer/views/stage-root.test.tsx` (verified red → green) and extended `tests/e2e/m8-stage-window.spec.ts` to click `Clear` and verify `data-cleared="true"` + visible grayed-out lyrics + `CLEARED` label.
  - Verified `typecheck` (0), `lint` (0), `stage-root.test.tsx` (`2/2`), `build` (clean), and `m8-stage-window.spec.ts` (`1/1`).
  - **Files touched:** `src/renderer/views/stage/StageRoot.tsx`, `tests/renderer/views/stage-root.test.tsx`, `tests/e2e/m8-stage-window.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** `M8-1`..`M8-2` manual checks remain pending operator verification in `npm run dev`; `M8` uncommitted until operator says `"done"`.
- **Why the Gap:** Operator still completing manual checks in `npm run dev`.
- **Positives / What Went Well:** Matches real worship production UX (leaders stay oriented during instrumental breaks and can preview newly cued slides while Clear is held).
- **Next Steps:** Operator verifies updated Clear-mode grayed-out appearance alongside `M8-1`..`M8-2` in `npm run dev`, then says `"done"` to commit `M8`.


### 2026-12-13 19:56 +07:00 — Sign Off M8 Manual Checks & Commit M8
- **Date & Time:** 2026-12-13 19:56 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M8` sign-off (`M8-1`..`M8-2` confirmed `[x]` in `TEST_CASES.md`, `STATUS.md` finalized, `M8` local commit)
- **Problem / Request:** Operator confirmed `M8` (`"done"`) after manual verification in `npm run dev`.
- **Goal:** Mark `M8-1`..`M8-2` checked, finalize `STATUS.md`, and land one Conventional Commit for `M8` on `main` (local only, not pushed).
- **Details:**
  - Marked `M8-1`..`M8-2` `[x]` in `docs/tracking/TEST_CASES.md` and updated `STATUS.md` `M8` Done bullet + `Next: M8.1`.
  - Committed all `M8` files locally on `main` with Conventional Commit `feat(M8): add stage display window, locale clock, and monitor routing`.
  - **Files touched:** `docs/tracking/{TEST_CASES,STATUS,WORKLOG}.md`
- **Gaps Still Existing:** `M11-3` (real physical wireless presenter clicker hardware test) remains `[ ]` for Phase 3 Gate gatekeeping.
- **Why the Gap:** Operator does not currently have a physical clicker on hand.
- **Positives / What Went Well:** Clean TDD delivery, instant Clear-mode polish, zero cycles across 128 files.
- **Next Steps:** Proceed to `M8.1` (Confidence Display Window) or discuss song arrangement UX improvements if requested.


### 2026-12-13 20:30 +07:00 — Split Inspector Groups vs Arrangement Tabs & Resizable Full-Height Media Preview
- **Date & Time:** 2026-12-13 20:30 +07:00
- **Category:** Edit, Feature, Test, Docs
- **Feature / Function:** `InspectorPanel.tsx` (`Groups` | `Arrangement` | `Metadata` | `Overlays`), `MediaTab.tsx` (left-aligned toolbar, full-height `PREVIEW · 1×` pane, resizable splitter), `resize.ts` (`computeMediaPreviewWidth`)
- **Problem / Request:** Operator requested (with screenshots) splitting Song Arrangement out of the Inspector `Groups` marking tab, moving the Media Bin click-mode + Import buttons to the left, extending `PREVIEW · 1×` up to touch the top of MediaTab, and making `PREVIEW · 1×` resizable.
- **Goal:** Keep section-type marking and song arrangement cleanly separated in Inspector, give MediaTab a left-aligned toolbar over Playlists + Grid, and make `PREVIEW · 1×` a full-height right pane with a persistent resizable vertical splitter.
- **Details:**
  - **Shared Contracts & Pure Math:** Extended `InspectorTabId` (`'groups' | 'arrangement' | 'metadata' | 'overlays'`) and added optional `mediaPreviewWidthPx` (default `220`) on `WorkspaceLayoutState` (`src/shared/types.ts`). Added `mediaPreviewMinPx` (`184`), `mediaPreviewMaxPx` (`480`), `mediaMinMainPx` (`320`), `computeMediaPreviewWidth`, and `clampWorkspaceLayout` clamping in `src/renderer/lib/resize.ts`.
  - **Inspector Split:** Moved `<ArrangementEditor />` out of `Groups` into its own `Arrangement` tab in `src/renderer/views/control/InspectorPanel.tsx` (with `<EmptyState>` guiding the user to pick a saved song when viewing the startup demo deck or non-song item); tightened `.studio-inspector-tabs .ui-tabs-list` gap/trigger nowrap in `studio.css` so all 4 tabs fit at narrow widths.
  - **MediaTab Layout & Resizer:** Changed `.studio-media` to a horizontal flex row (`studio-media-main` on left, vertical `.studio-splitter` `role="separator"` `aria-label="Resize Media Preview"`, full-height `studio-media-preview-pane` on right touching the top of `MediaTab`). Aligned `.studio-media-toolbar` (`1× Prev · 2× Show`, `+ Import`) to `flex-start` (left). Wired pointer drag + `ArrowLeft`/`ArrowRight` (±16px) persisting `mediaPreviewWidthPx` to `settings.machine.json` via `updateWorkspaceLayout`.
  - **TDD & Verification:** Added/updated tests in `tests/renderer/lib/resize.test.ts` (11), `tests/renderer/views/m11-features.test.tsx` (4), `tests/renderer/views/media-playlists.test.tsx` (5), and `tests/e2e/m11-quick-edit-settings-lock.spec.ts`. Verified `typecheck` (0), `lint` (0), `check:deps` (128 files, 0 cycles), `test` (`232/232`), `test:main` (`86/86`), `build` (clean), and Electron E2E (`m5-media-playlists` + `m11-quick-edit-settings-lock` 2/2).
  - **Files touched:** `src/shared/types.ts`, `src/renderer/lib/resize.ts`, `src/renderer/views/control/{InspectorPanel.tsx,MediaTab.tsx,studio.css}`, `tests/renderer/{lib/resize.test.ts,views/m11-features.test.tsx,views/media-playlists.test.tsx}`, `tests/e2e/m11-quick-edit-settings-lock.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Uncommitted until operator visually verifies Inspector tabs & Media preview resizing in `npm run dev` and says `"done"`.
- **Why the Gap:** Operator manual visual check precedes commit per workflow rules.
- **Positives / What Went Well:** Persisting `mediaPreviewWidthPx` as an optional field in `WorkspaceLayoutState` preserved full backward compatibility with existing `settings.machine.json` without needing a schema migration.
- **Next Steps:** Operator checks split `Groups` / `Arrangement` tabs and left-aligned Media toolbar + full-height resizable `PREVIEW · 1×` in `npm run dev`, then confirms commit before starting `M8.1`.


### 2026-12-13 20:32 +07:00 — MediaTab Full-Height Playlists Sidebar & Right-Aligned Center Toolbar
- **Date & Time:** 2026-12-13 20:32 +07:00
- **Category:** Edit, Test, Docs
- **Feature / Function:** `MediaTab.tsx` 3-column layout (`PLAYLISTS` | center toolbar + grid | resizable `PREVIEW · 1×`)
- **Problem / Request:** Operator requested keeping `1× Prev · 2× Show` and `+ Import` right-aligned while lifting the `PLAYLISTS` sidebar to touch the same top edge as `PREVIEW · 1×`.
- **Goal:** Create a symmetric 3-column `MediaTab` where both `PLAYLISTS` (left) and `PREVIEW · 1×` (right, resizable) span full height touching the top border, and the center column holds the right-aligned action toolbar directly over the media grid.
- **Details:**
  - Moved `<aside className="studio-media-sidebar">` to be the first direct child of `.studio-media` in `src/renderer/views/control/MediaTab.tsx` and removed the redundant `.studio-media-layout` wrapper.
  - Restored `justify-content: flex-end` on `.studio-media-toolbar` in `src/renderer/views/control/studio.css`.
  - Updated `tests/renderer/views/media-playlists.test.tsx` to assert both `media-sidebar` and `media-preview-pane` are direct children of `bottom-panel-media`.
  - Verified `typecheck` (0), `lint` (0), `media-playlists.test.tsx` (`5/5`), `build` (clean), and `m5-media-playlists.spec.ts` (`1/1`).
  - **Files touched:** `src/renderer/views/control/{MediaTab.tsx,studio.css}`, `tests/renderer/views/media-playlists.test.tsx`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Uncommitted until operator visually verifies in `npm run dev` and says `"done"`.
- **Why the Gap:** Operator check precedes commit.
- **Positives / What Went Well:** Cleaner 3-column symmetry with zero extra wrapper divs.
- **Next Steps:** Operator verifies updated `MediaTab` + split `InspectorPanel` in `npm run dev` and confirms `"done"` to commit.


### 2026-12-13 20:48 +07:00 — Implement M8.1 Confidence Display Window
- **Date & Time:** 2026-12-13 20:48 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M8.1` (`ConfidenceRoot.tsx`, `confidence-layouts.ts`, `output-window.ts`, `ipc/windows.ts`, `ipc/confidence-layouts.ts`, `control-store.ts`, `TitleBar.tsx`, `SettingsModal.tsx`)
- **Problem / Request:** Operator approved M8.1 Gate Check (`"GO"`) to build the dedicated musician Confidence Display window matching FigCraft `#4080`.
- **Goal:** Provide a real frameless Confidence Display window (`?window=confidence`) toggled independently via `F4` / TitleBar / Menubar, backed by `confidencelayouts/default.json`, with independent multi-monitor routing (`settings.machine.confidenceMonitor`) and Clear-mode dimmed lyrics.
- **Details:**
  - **Design & Plan:** Exported & inspected FigCraft `04 Screens` `#4080` (`Confidence Display`, `960×540`); documented architecture & ranks in `docs/tracking/PLAN-m8.1.md`.
  - **Shared Contracts & Helpers (Rank 0–1):** Added `ConfidenceLayout`, `DEFAULT_CONFIDENCE_LAYOUT`, and `SlideContent.songKey` in `src/shared/types.ts`; populated `songKey` from `deck.key` in `src/renderer/render/group-colors.ts`; added `WINDOWS_SET_CONFIDENCE_DISPLAY` and `CONFIDENCE_LAYOUTS_GET_DEFAULT` in `src/shared/ipc.ts`.
  - **Main Service, Multi-Window & Preload (Rank 4–7):** Built `src/main/services/confidence-layouts.ts` (`getDefaultConfidenceLayout` seeding/migrating `confidencelayouts/default.json` with read-only guard and corrupt fallback; `saveConfidenceLayout` with safe ID/path validation) and `src/main/ipc/confidence-layouts.ts`. Extended `src/main/infra/output-window.ts` to manage `'confidence'` alongside `'output'` and `'stage'` (`windowedOffsetPx: 72`, `Automatic` excludes active Output + Stage displays, non-focus-stealing `showInactive()`). Wired `windows:toggle('confidence')`, `windows:setConfidenceDisplay`, `registerConfidenceLayoutsIpc`, and preload bridge methods in `src/main/ipc/windows.ts`, `src/main/index.ts`, and `src/preload/index.ts`.
  - **Renderer Confidence Window & Control Wiring (Rank 2–7):** Built `src/renderer/model/data/confidence-layouts.ts` and pure render-sink `src/renderer/views/confidence/ConfidenceRoot.tsx` (zero store imports; 1920×1080 scaled canvas matching `#4080`: section badge, `<Title> · Key of <Key>`, `Slide N / M`, amber countdown/clock, huge bold white current lyrics, hairline divider, `NEXT · <SECTION>` + next lyrics; Clear mode dims lyrics with `· CLEARED`), routed `?window=confidence` in `src/renderer/main.tsx`. Wired `setConfidenceDisplayViaIpc`, `toggleOutputWindow('confidence')`, `setConfidenceDisplay`, `Window ▸ Confidence Display ▸` (`TitleBar.tsx`), `Settings ▸ Display / Output ▸ Confidence Display` (`SettingsModal.tsx`), and display refresh (`ControlRoot.tsx`).
  - **Tests & Verification:** Added TDD suites `tests/main/services/confidence-layouts.test.ts` (3), `tests/renderer/views/confidence-root.test.tsx` (2), updated `tests/main/infra/displays.test.ts` and `tests/renderer/stores/control-store.test.ts`, and added E2E `tests/e2e/m8-1-confidence-window.spec.ts` (1). Verified `typecheck` (0), `lint` (0), `check:deps` (132 files, 0 cycles), `test` (`234/234`), `test:main` (`89/89`), `build` (clean), and multi-window E2E (`m1`, `m7`, `m8`, `m8.1` — `7/7` passed).
  - **Files touched:** `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{index.ts,infra/output-window.ts,services/confidence-layouts.ts,ipc/confidence-layouts.ts,ipc/windows.ts}`, `src/renderer/{main.tsx,render/group-colors.ts,model/data/confidence-layouts.ts,model/data/windows.ts,model/stores/control-store.ts,views/confidence/ConfidenceRoot.tsx,views/control/ControlRoot.tsx,views/control/TitleBar.tsx,views/control/SettingsModal.tsx}`, `tests/main/{infra/displays.test.ts,services/confidence-layouts.test.ts}`, `tests/renderer/{stores/control-store.test.ts,views/confidence-root.test.tsx}`, `tests/e2e/m8-1-confidence-window.spec.ts`, `docs/tracking/{PLAN-m8.1,TEST_CASES,STATUS,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` checks `M8.1-1`..`M8.1-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; changes remain uncommitted until operator says `"done"`. Interactive Confidence Layout Editor arrives in `M23.1`, ChordPro musician chords in `M25`.
- **Why the Gap:** Manual operator verification and `"done"` confirmation precede commit.
- **Positives / What Went Well:** All 3 secondary display windows (`output`, `stage`, `confidence`) now share one unified, cycle-free `createOutputWindowManager` lifecycle and pass multi-window E2E cleanly.
- **Next Steps:** Operator runs `npm run dev` to verify `M8.1-1`..`M8.1-2`, reports any tweak, and says `"done"` to commit `M8.1` before `M23` Gate Check.


### 2026-12-13 21:48 +07:00 — Sign Off M8.1 Manual Checks & Commit M8.1
- **Date & Time:** 2026-12-13 21:48 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M8.1` sign-off (`M8.1-1`..`M8.1-2` confirmed `[x]` in `TEST_CASES.md`, `STATUS.md` finalized, `M8.1` local commit)
- **Problem / Request:** Operator confirmed `M8.1` (`"done"`) after manual verification in `npm run dev`.
- **Goal:** Finalize `TEST_CASES.md` / `STATUS.md` and land one Conventional Commit for `M8.1` on `main` (local only, not pushed).
- **Details:**
  - Updated `docs/tracking/TEST_CASES.md` and `docs/tracking/STATUS.md` (`M8.1-1`..`M8.1-2` signed off, `Next: M23`).
  - Committed all `M8.1` files locally on `main` as `feat(M8.1): add confidence display window, layout storage, and monitor routing`.
  - **Files touched:** `docs/tracking/{TEST_CASES,STATUS,WORKLOG}.md`
- **Gaps Still Existing:** `M11-3` (real physical wireless presenter clicker hardware test) remains `[ ]` for Phase 3 Gate gatekeeping.
- **Why the Gap:** Physical clicker not currently on hand.
- **Positives / What Went Well:** All 3 secondary display windows (`Output`, `Stage`, `Confidence`) now shipped, verified, and committed cleanly.
- **Next Steps:** Run `M23` (Rich Slide Editor) Gate Check when ready.


### 2026-12-13 22:26 +07:00 — Implement M23.2 Generic Presentations & Quick Text Slide
- **Date & Time:** 2026-12-13 22:26 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M23.2` (`services/presentations.ts`, `ipc/presentations.ts`, `model/data/presentations.ts`, `PresentationsTab.tsx`, `NewPresentationModal.tsx`, `QuickSlideBar.tsx`, `SongsTab` Convert to Presentation)
- **Problem / Request:** Operator approved pulling `M23.2` ahead of `M23` (`"okay then M23.2 first, then 23,"`) so Rich Slide Editor (`M23`) persists per-slide overrides into real `presentations/<slug>/presentation.json` decks.
- **Goal:** Ship full canonical Presentations storage, FigCraft `#5333` `PresentationsTab`, Service Plan + Song conversion integration, and one-keystroke `QuickSlideBar` (`Ctrl/Cmd+Shift+T`) TDD-first.
- **Details:**
  - **Plan & Order:** Recorded `M23.2 → M23` order in `docs/specs/PHASES.md` and `docs/tracking/STATUS.md`; wrote `docs/tracking/PLAN-m23.2.md`.
  - **Shared Contracts & Pure Helpers (Rank 0–2):** Added `Presentation`, `PresentationSummary`, `PresentationListResult`, `CreatePresentationInput`, `SavePresentationInput`, and `ServiceItem.presentationSlug` in `src/shared/types.ts`; added 9 `presentations:*` IPC channels + bridge signatures in `src/shared/ipc.ts`; built `src/renderer/model/data/presentations.ts` (`presentationToDeckItem`, `buildQuickSlideContent`, tag/collection helpers, filters, IPC callers); added `{ source: 'presentation'; slug }` to `src/renderer/model/data/playlists.ts`.
  - **Main Service, IPC & Preload (Rank 4–7):** Built `src/main/services/presentations.ts` (`presentations/<slug>/presentation.json` CRUD, ASCII slug collision suffixing, v0→v1 migration, corrupt skip & flag, `duplicatePresentation`, `setPresentationCollections`, `convertSongToPresentation`, traversal guards) and `src/main/ipc/presentations.ts` (with `assertLibraryWritable` on all writes); wired in `src/main/index.ts` and `src/preload/index.ts`.
  - **Control Store & Studio Views (Rank 4–6):** Extended `src/renderer/model/stores/control-store.ts` with presentations library/CRUD/conversion/service actions, `handleLibraryChanged` reload, and Quick Slide live fire + save actions. Replaced `PresentationsTab.tsx` with the FigCraft `#5333` layout (`COLLECTIONS` sidebar, search, tag pills, `Grid | List`, 16:9 deck cards, `+ Service`, dark `<ContextMenu>`, HTML5 drag-to-service, `confirmOnDelete` guard). Built `NewPresentationModal.tsx` and `QuickSlideBar.tsx`; wired Song `"Convert to Presentation…"` (`SongsTab.tsx`), `+ Quick Slide` (`SlidesPanel.tsx`), presentation drop (`ServicePanel.tsx`), `File ▸ New Presentation` (`TitleBar.tsx`), `Ctrl/Cmd+Shift+N` + modals (`ControlRoot.tsx`), and styles (`studio.css`).
  - **Tests & Verification:** Added TDD suites `tests/main/services/presentations.test.ts` (3), `tests/renderer/lib/presentations.test.ts` (3), `tests/renderer/views/presentations-quick-slide.test.tsx` (2), and Electron E2E `tests/e2e/m23-2-presentations-quick-slide.spec.ts` (1). Verified `typecheck` (0), `lint` (0), `check:deps` (137 files, 0 cycles), `test` (`239/239`), `test:main` (`92/92`), `build` (clean), and Electron E2E (`m23-2` + `m9-1` green).
  - **Files touched:** `docs/specs/PHASES.md`, `docs/tracking/{PLAN-m23.2,STATUS,TEST_CASES,WORKLOG}.md`, `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/{index.ts,services/presentations.ts,ipc/presentations.ts}`, `src/renderer/model/data/{playlists,presentations}.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{PresentationsTab,NewPresentationModal,QuickSlideBar,SongsTab,SlidesPanel,ServicePanel,TitleBar,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/services/presentations.test.ts`, `tests/renderer/{lib/presentations.test.ts,views/presentations-quick-slide.test.tsx}`, `tests/e2e/m23-2-presentations-quick-slide.spec.ts`
- **Gaps Still Existing:** Unchecked `[manual]` checks `M23.2-1`..`M23.2-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; changes remain uncommitted until operator says `"done"`. Per-slide visual element editing (`SlideEditor.tsx`) arrives next in `M23`.
- **Why the Gap:** Operator verification precedes commit per workflow rules.
- **Positives / What Went Well:** Pulling `M23.2` ahead of `M23` gave real `presentation.json` persistence, Song conversion, and Service Plan integration ready for `M23`'s Rich Slide Editor with zero stubbing.
- **Next Steps:** Operator runs `npm run dev` to verify `M23.2-1`..`M23.2-2`, says `"done"` to commit `M23.2`, then move into `M23` (Rich Slide Editor).


### 2026-12-14 07:03 +07:00 — Redesign PresentationsTab Layout First in Live FigCraft (Port 7979)
- **Date & Time:** 2026-12-14 07:03 +07:00
- **Category:** Edit, Docs
- **Feature / Function:** `design/presenting-app.figcraft` (`03 Workspace Panels` `7c`/`7d` `BottomBin — PresentationsTab` Grid & List Views, `04 Screens` `#5333` `Control — Show Mode v2 (Presentations Tab)`)
- **Problem / Request:** Operator reported the `M23.2` Presentations panel layout looked very bad and instructed designing it first in FigCraft while opening FigCraft on a live port so they can watch edits live.
- **Goal:** Launch FigCraft desktop GUI on loopback control port `127.0.0.1:7979`, diagnose why `PresentationsTab.tsx` rendered broken, and author a clean, token-accurate `PresentationsTab` design (Grid + List views) in `design/presenting-app.figcraft` for operator review before touching React/CSS.
- **Details:**
  - **Root cause found in existing code:** `PresentationsTab.tsx` omitted `<div className="studio-media-layout">` (so `.studio-songs-tab`'s `flex-direction: column` stacked `COLLECTIONS` vertically above the toolbar) and referenced 5 nonexistent CSS classes (`.studio-songs-sidebar`, `.studio-songs-search-wrap`, `.studio-songs-search-icon`, `.studio-songs-tags`, `.studio-songs-toolbar-actions`), leaving the toolbar unstyled.
  - **Live FigCraft session:** Started `figcraft.exe --control 7979` outside sandbox (`BypassSandbox: true`, `IsDaemon: true`) with `design/presenting-app.figcraft` open so edits appear live.
  - **FigCraft redesign:** Added `BottomBin — PresentationsTab (Grid View)` (`#6775`) and `BottomBin — PresentationsTab (List View)` (`#6918`) to `03 Workspace Panels`, and synced `04 Screens` `#5333` (`#7035`) with: clean `34px` `BinTabBar` (tabs + collapse chevron only, matching `BottomBin.tsx` & `M38.2` modularity), `180px` full-height `COLLECTIONS` sidebar (`+ Collection` row), balanced single-row `38px` `PresToolbar` (`Search /` · tag chips · `14 decks` · segmented `Grid | List` · `+ Quick Slide` · `+ New Presentation`), edge-to-edge 16:9 deck cards with top-right slide-count pill / optional `LIVE` badge and compact `Title + Meta | + Service` footer fitting cleanly at `256px` height, plus a dense `SongsTab`-matching List table with mini 16:9 swatches and bare mono slide counts.
  - Visually verified exported PNGs (`pres-grid-v2.png`, `pres-list-v2.png`, `pres-screen-v2.png`) and saved `design/presenting-app.figcraft`.
  - **Files touched:** `design/presenting-app.figcraft`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `src/renderer/views/control/PresentationsTab.tsx` and `src/renderer/views/control/studio.css` not yet updated; waiting for operator review/approval of the live FigCraft design first.
- **Why the Gap:** Operator explicitly asked to design first in FigCraft before editing code.
- **Positives / What Went Well:** Driving live `figcraft.exe --control 7979` let us build both Grid and List panel specs plus sync `#5333` with instant visual verification and live visibility for the user.
- **Next Steps:** Wait for operator feedback/approval on the FigCraft design on port `7979`, then update `PresentationsTab.tsx` + `studio.css` to match pixel-for-pixel, record the nonexistent-class lesson in `AGENTS.md`, and re-verify all `M23.2` suites + real Electron screenshots.


### 2026-12-14 07:15 +07:00 — Implement Unified BinTabBar Actions & Redesigned PresentationsTab Across Studio
- **Date & Time:** 2026-12-14 07:15 +07:00
- **Category:** Feature, Fix, Test, Docs
- **Feature / Function:** `PanelDescriptor.renderHeaderActions`, `BottomBin`, `SongsTabHeaderActions`, `PresentationsTabHeaderActions`, `MediaTabHeaderActions`, redesigned `PresentationsTab` (FigCraft `#7178` / `#7321` / `#5333`)
- **Problem / Request:** Operator approved the unified `BinTabBar` right-action layout (`Songs` screenshot + `Media` `#4441` + `Presentations` `#5333`) and asked to apply it across tabs in `BottomBin` and implement it in the app.
- **Goal:** Sync `design/presenting-app.figcraft` (`#7178`, `#7321`, `#7438`) with `BinTabBar` right actions, introduce `PanelDescriptor.renderHeaderActions` so `M38.2` dockable panels keep tab-bar actions modular, move `Songs` / `Presentations` / `Media` create/import actions into `BottomBin`'s tab bar, rewrite `PresentationsTab` + `.studio-pres-*` CSS to match FigCraft pixel-for-pixel, and verify all automated suites + real `1440×900` Electron screenshots.
- **Details:**
  - **FigCraft sync (`design/presenting-app.figcraft` live on port `7979`):** Moved `14 decks · + Quick Slide · + New Presentation` into `BinTabBar` right (`TabActions`) on `03 Workspace Panels` (`#7178` Grid, `#7321` List) and `04 Screens` `#5333` (`#7438`), keeping `PresToolbar` clean (`Search /` · tag chips · `[Grid | List]`).
  - **Modular `BinTabBar` header actions:** Added optional `renderHeaderActions?: () => ReactNode` to `PanelDescriptor` (`src/renderer/views/control/panel-registry.ts`), rendered `{active_descriptor?.renderHeaderActions?.()}` beside the collapse chevron in `.studio-bottom-bin-actions` (`src/renderer/views/control/BottomBin.tsx`), and wired `SongsTabHeaderActions`, `PresentationsTabHeaderActions`, and `MediaTabHeaderActions` in `src/renderer/views/control/ControlRoot.tsx`.
  - **Tab updates:**
    - `src/renderer/views/control/SongsTab.tsx`: Moved song count + `+ New Song` to `SongsTabHeaderActions`; left search + tag chips cleanly left-aligned in `.studio-songs-toolbar`.
    - `src/renderer/views/control/MediaTab.tsx` + `src/renderer/model/stores/control-store.ts`: Lifted `mediaActiveCollection` to store, moved `1× Prev · 2× Show` + `+ Import` into `MediaTabHeaderActions`, and removed `.studio-media-toolbar` so `PLAYLISTS`, grid, and resizable `PREVIEW · 1×` sit flush at top.
    - `src/renderer/views/control/PresentationsTab.tsx` + `src/renderer/views/control/studio.css`: Restored `.studio-media-layout` + `180px` full-height `COLLECTIONS` sidebar (`+ Collection` action), crisp `38px` `.studio-pres-toolbar` (`Search /` · tag chips · `Grid | List`), edge-to-edge 16:9 deck cards (`108px` thumb with `LIVE` + mono `N slides` badges, `46px` `Title + Collection · Tag | + Service` footer), and `SongsTab`-matching 6-column List table (`TITLE` with `32×18` swatch · `COLLECTION` · `TAGS` · bare mono `SLIDES` · `UPDATED` · `ACTION`).
  - **Lessons & Tests:** Recorded nonexistent-CSS-class + real-screenshot lesson in `AGENTS.md`. Updated `songs-tab.test.tsx`, `songs-library.test.tsx`, `song-properties.test.tsx`, `media-playlists.test.tsx`, `presentations-quick-slide.test.tsx`, `m3-songs-library.spec.ts`, `m3-1-song-properties.spec.ts`, and added real-Chromium layout geometry assertions in `m23-2-presentations-quick-slide.spec.ts`.
  - **Verification:** `tsc --noEmit` (0), `eslint` (0), `madge --circular` (137 files, 0 cycles), full Vitest (`331/331` across 55 files), `electron-vite build` (clean), Electron E2E (`6/6` passed across `m23-2`, `m3-1`, `m3`, `m5`, `m9-1`), and visual inspection of real `1440×900` Electron screenshots for `Presentations (Grid)`, `Presentations (List)`, `Songs`, and `Media`.
  - **Files touched:** `AGENTS.md`, `design/presenting-app.figcraft`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{panel-registry.ts,BottomBin.tsx,ControlRoot.tsx,SongsTab.tsx,MediaTab.tsx,PresentationsTab.tsx,studio.css}`, `tests/renderer/views/{songs-tab,songs-library,song-properties,media-playlists,presentations-quick-slide}.test.tsx`, `tests/e2e/{m23-2-presentations-quick-slide,m3-songs-library,m3-1-song-properties}.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` items `M23.2-1`..`M23.2-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M23.2` remains uncommitted until operator says `"done"`.
- **Why the Gap:** Manual operator verification in `npm run dev` precedes commit.
- **Positives / What Went Well:** Adding `renderHeaderActions` to `PanelDescriptor` gave all BottomBin tabs consistent ProPresenter-grade tab-bar actions without breaking `M38.2` dockable panel modularity, and real Electron screenshots confirmed 1:1 visual parity with FigCraft across all 4 views.
- **Next Steps:** Operator verifies `Presentations`, `Songs`, and `Media` tabs plus `M23.2-1`..`M23.2-2` in `npm run dev`, says `"done"` to commit `M23.2`, then move into `M23` (Rich Slide Editor).


### 2026-12-14 07:38 +07:00 — Sign Off M23.2 Manual Checks & Commit M23.2
- **Date & Time:** 2026-12-14 07:38 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M23.2` sign-off (`M23.2-1`..`M23.2-2` checked `[x]` in `TEST_CASES.md`, `STATUS.md` updated, local Conventional Commit on `main`)
- **Problem / Request:** Operator checked `[x]` on `M23.2-1`..`M23.2-2` in `docs/tracking/TEST_CASES.md` and requested committing `M23.2` (`"commit"`).
- **Goal:** Sync `TEST_CASES.md` and `STATUS.md` with confirmed `M23.2` sign-off and land one clean Conventional Commit locally on `main` (not pushed).
- **Details:**
  - Updated `docs/tracking/TEST_CASES.md` and `docs/tracking/STATUS.md` (`M23.2-1`..`M23.2-2` signed off, `Next: M23 — Rich Slide Editor`).
  - Staged and committed all `M23.2` + unified `BinTabBar` header-action + FigCraft redesign files locally on `main`.
  - **Files touched:** `docs/tracking/{TEST_CASES,STATUS,WORKLOG}.md`
- **Gaps Still Existing:** `M11-3` (real physical wireless presenter clicker hardware test) remains `[ ]` for Phase 3 Gate gatekeeping.
- **Why the Gap:** Physical clicker not currently on hand.
- **Positives / What Went Well:** Designing in live FigCraft on port `7979` + inspecting real `1440×900` Electron screenshots delivered pixel-accurate UI across `Songs`, `Presentations`, and `Media` tabs on the first visual pass.
- **Next Steps:** Run `M23` (Rich Slide Editor) Gate Check when ready.


### 2026-12-14 08:05 +07:00 — Implement M23 Rich Slide Editor & Sync Phase 2 Doc Order
- **Date & Time:** 2026-12-14 08:05 +07:00
- **Category:** Feature, Fix, Docs, Test
- **Feature / Function:** `M23` Rich Slide Editor (`SlideEditor.tsx`, `slide-elements.ts`, `ElementProps.tsx`, `OutputView.tsx`, `output-diff.ts`, `control-store.ts`) + Phase 2 milestone order sync (`PHASES.md`, `PLAN.md`)
- **Problem / Request:** User ran M23 Gate Check and instructed: `"implement M23 and also change the order in the docs"`.
- **Goal:** Sync `PHASES.md` and `PLAN.md` to the real executed Phase 2 order (`M7 → M9 → M9.1 → M11 → M8 → M8.1 → M23.2 → M23 → M10 → M33`) and implement the full M23 Rich Slide Editor matching FigCraft `04 Screens` `#3140` with strict live-edit safety (`"Applies to output on re-select"`), Undo/Redo, and TDD + Electron E2E coverage.
- **Details:**
  - **Docs order sync:** Updated `Recommended MVP Build Order`, Phase 2 milestone lists, and the Phase 2 Review Log in `docs/specs/PHASES.md` and `docs/specs/PLAN.md` to match the actual build sequence (`M7 → M9 → M9.1 → M11 → M8 → M8.1 → M23.2 → M23 → M10 → M33`).
  - **Shared types & pure Rank 1 helpers (TDD first):** Added `EditModeTarget` and optional `locked`, `hidden`, `shadow` on `LayoutElement` (`src/shared/types.ts`, filtering `hidden` elements in `extractSlideBackground`). Built `src/renderer/render/slide-elements.ts` + `tests/renderer/render/slide-elements.test.ts` (5 unit tests) covering template clone/override resolution, `Reset Slide to Template`, creating all 7 `LayoutElement` types, element duplication/lock/hide, and presentation slide add/duplicate/delete with last-slide guard.
  - **Renderer diff & stage parity (TDD first):** Extended `src/renderer/render/output-diff.ts` (`hidden` & `shadow` diffing) and `src/renderer/render/OutputView.tsx` (skips `hidden` elements, renders `boxShadow`/`borderRadius`/`border` on `shape`/`image`/`media`, `whiteSpace: 'pre-wrap'` on `text`, `data-element-id`/`data-element-type`), verified by new tests in `output-diff.test.ts` and `OutputView.test.tsx`.
  - **Store, entry points & UI (`SlideEditor.tsx`):** Added `editModeTarget`, `editingSlideId`, `openSlideEditor`, `savePresentationSlideOverride`, `savePresentationSections`, and `liveSlide.deckId` (fixing `PresentationsTab.tsx` live card badge + `tsconfig.web.json` typecheck) in `src/renderer/model/stores/control-store.ts`. Extended `ElementProps.tsx` for `mode="slide"` (`"Applies to output on re-select"`, `Slide Lines` textarea, Media Bin picker + `Use as Slide Background`, `Box Shadow`, `Rotation`, Lock notice). Built `src/renderer/views/control/SlideEditor.tsx` matching FigCraft `#3140` (`Slide | Template` tabs, `SLIDE LAYERS` + `+ Element ▾` + eye/lock `IconButton`s + dark layer `<ContextMenu>` + `Bring Up / Send Down / Duplicate` + `PER-SLIDE OVERRIDE` / `Reset Slide to Template`, single-row `+ Text/+ Shape/+ Image/+ Media/+ Timer/+ Copyright | Snap ON | Safe Area | Slide N / M · 1920×1080` toolbar, 16:9 interactive `<OutputView />` stage, bottom `Slide Filmstrip` with `OVR` badge & `+ Slide`, `history-store` Undo/Redo, and Song template-driven guard with `"Convert to Presentation…"`). Wired `EditMode.tsx`, `ControlRoot.tsx`, `SlidesGrid.tsx`, `SlidesPanel.tsx`, and `PresentationsTab.tsx`. Fixed `--accent-primary` → `--accent-default`, single-row toolbar sizing, and single-line Font `<Select>` ellipsis in `edit-mode.css`.
  - **Verification:** `tsc -p tsconfig.node.json --noEmit` (0), `tsc -p tsconfig.web.json --noEmit` (0), `eslint` (0), `madge --circular` (139 files, 0 cycles), full Vitest (`248/248` renderer + `92/92` main), `electron-vite build`, full Playwright Electron E2E (`27/27`, incl. new `tests/e2e/m23-slide-editor.spec.ts`), and visual inspection of real `1440×900` Electron screenshots against FigCraft `#3140`. Recorded split-`tsconfig` + `tokens.css` verification lesson in `AGENTS.md`.
  - **Files touched:** `AGENTS.md`, `docs/specs/{PHASES,PLAN}.md`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`, `src/shared/types.ts`, `src/renderer/render/{slide-elements.ts,output-diff.ts,OutputView.tsx}`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{SlideEditor.tsx,ElementProps.tsx,EditMode.tsx,ControlRoot.tsx,SlidesGrid.tsx,SlidesPanel.tsx,PresentationsTab.tsx,edit-mode.css}`, `tests/renderer/render/{slide-elements,output-diff}.test.ts`, `tests/renderer/render/OutputView.test.tsx`, `tests/renderer/views/slide-editor.test.tsx`, `tests/e2e/m23-slide-editor.spec.ts`
- **Gaps Still Existing:** Unchecked `[manual]` items `M23-1`..`M23-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M23` remains uncommitted until operator says `"done"`. (`M11-3` physical clicker test also remains deferred to Phase 3 gate.)
- **Why the Gap:** Operator runs manual checks before committing per workflow rules.
- **Positives / What Went Well:** Running `tsconfig.web.json` caught a pre-existing `liveSlide.deckId` mismatch in `PresentationsTab.tsx` alongside the `IconButton` prop shape, inspecting `tokens.css` fixed a latent `--accent-primary` mismatch in `edit-mode.css`, and the `1440×900` Electron screenshot caught toolbar wrapping and Font select clipping before handoff.
- **Next Steps:** Operator verifies `M23-1`..`M23-2` in `npm run dev`, confirms `"done"` to commit `M23`, then proceeds to `M10` (Stage Layout Editor & Countdown Engine).


### 2026-12-14 08:11 +07:00 — Commit M23 (`3a37515`) & Fix NumberInput Stepper Flex Alignment
- **Date & Time:** 2026-12-14 08:11 +07:00
- **Category:** Chore, Fix
- **Feature / Function:** `M23` sign-off commit (`3a37515`) + `NumberInput` primitive layout (`src/renderer/views/ui/atoms.css`)
- **Problem / Request:** Operator confirmed `M23` `"done"` (`M23-1`..`M23-2` checked `[x]`) and uploaded a screenshot showing `NumberInput` (`X`, `Y`, `W`, `H`) leaving empty dead space to the right of the `+` stepper button when stretched inside grid/flex columns.
- **Goal:** Land the local Conventional Commit for `M23` and fix `NumberInput` so `-` hugs left, the centered value flexes cleanly across the middle, and `+` hugs the right edge at every width.
- **Details:**
  - Synced `docs/tracking/TEST_CASES.md`, `docs/tracking/STATUS.md`, and `docs/specs/PHASES.md` for `M23` sign-off (`M23-1`..`M23-2` `[x]`) and committed `3a37515` (`feat(M23): add rich slide editor and sync phase 2 doc order`) locally on `main`.
  - Updated `src/renderer/views/ui/atoms.css`: added `overflow: hidden; box-sizing: border-box;` on `.ui-number-group`, `flex-shrink: 0; border-radius: 0;` on `.ui-number-btn`, and `flex: 1 1 56px; min-width: 36px; box-sizing: border-box;` plus visible `--border-default` inner dividers on `.ui-number-input`.
  - Verified `atoms.test.tsx` (`18/18`), `electron-vite build`, and a real `1440×900` Electron screenshot confirming flush edge-to-edge alignment on `X`, `Y`, `W`, `H`, `Size (pt)`, `Line Height`, and `Min Size (pt)`.
  - **Files touched:** `src/renderer/views/ui/atoms.css`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `NumberInput` fix is uncommitted pending operator check.
- **Why the Gap:** Commit only after operator confirms `"done"`.
- **Positives / What Went Well:** Fixing `.ui-number-input` flex behavior once in the Rank 1 `atoms.css` primitive resolved every stretched `NumberInput` across `ElementProps`, `EditMode`, `SlideEditor`, and `SettingsModal` simultaneously.
- **Next Steps:** Wait for operator confirmation on the `NumberInput` fix, commit it, then run `M10` Gate Check.


### 2026-12-14 08:26 +07:00 — Commit NumberInput Fix (`6142116`) & Add Studio-Wide Danger Confirmation Prompts
- **Date & Time:** 2026-12-14 08:26 +07:00
- **Category:** Feature, Chore, Test
- **Feature / Function:** `ConfirmDangerModal` + `control-store.requestDangerConfirm` across all destructive actions
- **Problem / Request:** Operator confirmed the `NumberInput` fix (`"done"`) and asked to add danger confirmation prompts (`"asking do you really want to delete, etc"`) across destructive actions in the app.
- **Goal:** Commit the `NumberInput` alignment fix locally (`6142116`), then guard every previously unguarded destructive delete/remove/reset/override action behind a unified red danger confirmation `<Modal variant="danger">` obeying `settings.library.confirmOnDelete`.
- **Details:**
  - Committed `6142116` (`fix(ui): stretch NumberInput field to align stepper buttons`) locally on `main`.
  - Added `DangerConfirmRequest`, `pendingConfirm`, `requestDangerConfirm`, `cancelDangerConfirm`, and `acceptDangerConfirm` to `src/renderer/model/stores/control-store.ts` (respecting `settings.library.confirmOnDelete`, with optional `alwaysPrompt` for high-risk actions like lock override).
  - Created `src/renderer/views/control/ConfirmDangerModal.tsx` (red danger `<Modal variant="danger">`, `IconAlertTriangle`, explicit verb button, `Cancel`, and `Settings ▸ General` toggle hint), styled `.studio-danger-modal-*` in `src/renderer/views/control/studio.css`, and mounted it in `src/renderer/views/control/ControlRoot.tsx`.
  - Wired destructive actions (excluding fast reversible `Remove from Service` and `Delete Layer` per operator feedback):
    - `ServicePanel.tsx`: `Delete Service Plan`
    - `MediaTab.tsx`: `Remove` (clarifying original disk file stays untouched)
    - `SlidesPanel.tsx`: `Delete Slide`
    - `SlideEditor.tsx`: `Delete Slide`, `Reset Slide to Template`
    - `ShortcutsModal.tsx` & `SettingsModal.tsx`: `Reset Defaults` (shortcuts) and `Override Lock` (`alwaysPrompt: true`)
  - Added `tests/renderer/views/danger-confirm.test.tsx` (2 tests) and updated `slides-preview.test.tsx`, `shortcuts-show-states.test.tsx`, `slide-editor.test.tsx`, and `m23-slide-editor.spec.ts` to verify the danger prompt.
  - **Verification:** `typecheck` (node + web, 0), `eslint` (0), `check:deps` (140 files, 0 cycles), `test:renderer` (`250/250`), `build`, affected Electron E2E (`6/6`: `m11`, `m2`, `m23`, `m5`, `m6`), and real `1440×900` Electron screenshot of `ConfirmDangerModal`.
  - **Files touched:** `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{ConfirmDangerModal.tsx,ControlRoot.tsx,ServicePanel.tsx,MediaTab.tsx,SlidesPanel.tsx,SlideEditor.tsx,ShortcutsModal.tsx,SettingsModal.tsx,studio.css}`, `tests/renderer/views/{danger-confirm,slides-preview,shortcuts-show-states,slide-editor}.test.tsx`, `tests/e2e/m23-slide-editor.spec.ts`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** None — committed locally on `main`.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Centralizing danger prompts in `ConfirmDangerModal` + `requestDangerConfirm` eliminated duplicated modal boilerplate across 7 views while keeping `confirmOnDelete` behavior uniform everywhere.
- **Next Steps:** Wait for operator confirmation (`"done"`) to commit the danger confirmation prompts, then start `M10` Gate Check.


### 2026-12-14 09:20 +07:00 — Document Service Plan Undo/Redo (`M33`) & Implement M10 Stage Layout Editor & Countdown Engine
- **Date & Time:** 2026-12-14 09:20 +07:00
- **Category:** Feature, Docs, Test
- **Feature / Function:** Service Plan Undo/Redo spec (`PLAN.md`/`PHASES.md`) + `M10` (`timers.ts`, `stage-layouts.ts`, `StageMode.tsx`, `TimersTab.tsx`, `StageRoot.tsx`, `OutputView.tsx`)
- **Problem / Request:** Operator confirmed danger prompts (`76a949f`), asked to add Service Plan Undo/Redo to the plan (`M33`), and directed starting `M10` (Stage Layout Editor & Countdown Engine).
- **Goal:** Record Service Plan Undo/Redo in `PLAN.md`/`PHASES.md` under `M33`, and implement full `M10` matching FigCraft `#3368` (Stage Layout Mode) and `#1620` (Bottom Bin `TimersTab`) with anchor-timestamp countdowns and live Stage Display sync.
- **Details:**
  - Spec updates: documented Service Plan / Playlist modification Undo/Redo (`add`, `remove`, `reorder`, `duplicate`, `edit note`, `rename`) in `docs/specs/PLAN.md` (§L & `M33`) and `docs/specs/PHASES.md` (`M33`).
  - Shared/IPC/Preload: extended `StageItem` (`fill`/`borderColor`/`radius`), `TimerState` (`label`/`targetTimeText`/`allowOverrun`/`position`), `OutputState.stageLayout` in `src/shared/types.ts`; added `stageLayouts:list/save/duplicate/delete` in `src/shared/ipc.ts` and `src/preload/index.ts`.
  - Pure logic & backend (TDD): built `src/renderer/render/timers.ts` (`tests/renderer/render/timers.test.ts` 4/4) and `src/main/services/stage-layouts.ts` + `src/main/ipc/stage-layouts.ts` (`tests/main/services/stage-layouts.test.ts` 3/3); aligned `stage-helpers.ts` (`allowOverrun: false` zero-hold) and `OutputView.tsx` (corner-placed live timer overlay with local 1s tick only when visible).
  - Store & views: built `src/renderer/model/data/stage.ts`, wired `output-store.ts` (`setStageLayout`, `setTimers`) & `control-store.ts` (Stage layout CRUD, timer actions, `Ctrl/Cmd+F5` Start/Pause, `Ctrl/Cmd+Shift+F5` Reset, `F1` Toggle Countdown Overlay), updated `StageRoot.tsx` (live `output_state.stageLayout` sync + single-line `nowrap` 12h/24h clock), and built `TimersTab.tsx`, `StageMode.tsx`, `stage-mode.css`, mounted in `ControlRoot.tsx`.
  - Tests & visual inspection: added `tests/renderer/views/stage-timers.test.tsx` (2/2), updated `tests/renderer/stores/control-store.test.ts` & `tests/renderer/render/stage-helpers.test.ts`, added `tests/e2e/m10-stage-timers.spec.ts` (1/1). Inspected real `1440×900` Electron screenshots against FigCraft `#1620` & `#3368`, catching & fixing Stage Display 12h clock line-wrap (`62px` + `nowrap`) and Speaker Cue canvas box descender clipping.
  - **Verification:** `tsc -p tsconfig.node.json --noEmit` (0), `tsc -p tsconfig.web.json --noEmit` (0), `eslint` (0), `madge --circular` (147 files, 0 cycles), Vitest (`256/256` renderer + `95/95` main), `electron-vite build`, Playwright Electron E2E (`28/28` full suite; `2/2` `m10` + `m8` re-verified after polish).
  - **Files touched:** `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`, `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/main/services/stage-layouts.ts`, `src/main/ipc/stage-layouts.ts`, `src/renderer/render/{timers.ts,stage-helpers.ts,OutputView.tsx}`, `src/renderer/model/data/stage.ts`, `src/renderer/model/stores/{output-store,control-store}.ts`, `src/renderer/views/stage/StageRoot.tsx`, `src/renderer/views/control/{TimersTab.tsx,StageMode.tsx,stage-mode.css,ControlRoot.tsx}`, `tests/main/services/stage-layouts.test.ts`, `tests/renderer/render/{timers,stage-helpers}.test.ts`, `tests/renderer/stores/control-store.test.ts`, `tests/renderer/views/stage-timers.test.tsx`, `tests/e2e/m10-stage-timers.spec.ts`
- **Gaps Still Existing:** Unchecked `[manual]` items `M10-1`..`M10-2` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M10` remains uncommitted until operator says `"done"`. (`M11-3` hardware clicker check remains deferred to Phase 3 Gate.)
- **Why the Gap:** Operator runs manual checks before committing per workflow rules.
- **Positives / What Went Well:** Real Electron screenshot inspection immediately caught the 12h Stage Display clock wrapping (`09:15:51` / `AM`) and Speaker Cue bottom descender clip before handoff; anchor-timestamp timers sync cleanly across Control, Preview, and Stage with zero per-second IPC.
- **Next Steps:** Operator verifies `M10-1`..`M10-2` in `npm run dev`, says `"done"` to commit `M10`, then starts `M33` (Full Undo/Redo incl. Service Plan, Autosave, Backup/Restore & Crash Recovery).


### 2026-12-14 10:03 +07:00 — Add Elapsed Timer Threshold (Red + Blinking Alert) to M10
- **Date & Time:** 2026-12-14 10:03 +07:00
- **Category:** Feature, Fix, Test
- **Feature / Function:** `M10` Elapsed timer threshold (`elapsedThresholdMs` in `TimerState`, `timers.ts`, `stage-helpers.ts`, `TimersTab.tsx`, `StageMode.tsx`, `StageRoot.tsx`, `OutputView.tsx`)
- **Problem / Request:** Operator asked to add an optional threshold for elapsed time so after reaching the limit it turns red and blinks.
- **Goal:** Let operators enter an optional `Limit:` (`MM:SS`, `HH:MM:SS`, or whole minutes; empty = off) on any `Up` (`elapsed`) timer so once elapsed time reaches/exceeds the threshold it keeps counting upward, turns red across Control/Stage/Output, and pulses (`1s ease-in-out` `1 -> 0.25` opacity, disabled under `prefers-reduced-motion` and solid red when paused).
- **Details:**
  - Added optional `elapsedThresholdMs?: number` on `TimerState` (`src/shared/types.ts`) and allowed it in `control-store.updateTimerConfig`.
  - TDD-updated `src/renderer/render/timers.ts` (`FormattedTimerDisplay.isBlinking`, unsigned red overrun for `elapsed >= elapsedThresholdMs`) and `src/renderer/render/stage-helpers.ts` (`formatStageTimer` elapsed threshold detection without `-` prefix). Also clamped `Math.max(0, now_epoch_ms - startedAtEpochMs)` on elapsed timers and refreshed `now_epoch_ms` on `StageRoot` `accept` after screenshot inspection caught a 1-second stale-tick dip (`00:59` before first tick).
  - Added global `@keyframes timer-alert-blink` / `.timer-alert-blinking` (with `prefers-reduced-motion: reduce` guard) in `src/renderer/app.css`.
  - Wired `Limit:` input (`timers-threshold-input`) in `TimersTab.tsx`, red/blinking state on `TimersTab.tsx`, `StageMode.tsx`, `StageRoot.tsx`, and `OutputView.tsx`.
  - Added TDD tests in `tests/renderer/render/timers.test.ts`, `tests/renderer/render/stage-helpers.test.ts`, and `tests/renderer/views/stage-timers.test.tsx`.
  - **Verification:** `typecheck` (node + web, 0), `eslint` (0), Vitest (`12/12` targeted M10 timer/stage tests), `electron-vite build`, Playwright E2E (`m10` + `m8`), and real Electron screenshots confirming Control + Stage red blinking `01:00`.
  - **Files touched:** `src/shared/types.ts`, `src/renderer/app.css`, `src/renderer/render/{timers.ts,stage-helpers.ts,OutputView.tsx}`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/stage/StageRoot.tsx`, `src/renderer/views/control/{TimersTab.tsx,StageMode.tsx,stage-mode.css}`, `tests/renderer/render/{timers,stage-helpers}.test.ts`, `tests/renderer/views/stage-timers.test.tsx`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M10-1`..`M10-2` await operator check before committing `M10`.
- **Why the Gap:** Operator confirms live feel in `npm run dev` before commit.
- **Positives / What Went Well:** Capturing a live screenshot of `StageRoot` immediately caught the 1-second stale `now_epoch_ms` tick race when Control starts an elapsed timer already nudged to its threshold.
- **Next Steps:** Operator checks `M10-1`..`M10-2` (including elapsed `Limit:` red/blink) in `npm run dev` and says `"done"` to commit `M10`.


### 2026-12-14 10:15 +07:00 — Add 12H / 24H / Auto Format Option for System Clock (`M10`)
- **Date & Time:** 2026-12-14 10:15 +07:00
- **Category:** Feature, Test
- **Feature / Function:** `M10` System Clock `12h` / `24h` / `auto` format (`ClockFormat` in `TimerState`, `timers.ts`, `stage-helpers.ts`, `TimersTab.tsx`, `StageMode.tsx`, `StageRoot.tsx`, `ConfidenceRoot.tsx`)
- **Problem / Request:** Operator asked for a 12H or 24H format option on the System Clock.
- **Goal:** Keep `'auto'` (OS locale default) as the default while allowing 1-click switching to explicit `'12h'` (`hourCycle: 'h12'`) or `'24h'` (`hourCycle: 'h23'`, so midnight renders `00:xx` instead of `24:xx`) synced across Control `TimersTab`, `StageMode`, `StageRoot`, `ConfidenceRoot`, and `OutputView`.
- **Details:**
  - Added `ClockFormat = 'auto' | '12h' | '24h'` and `clockFormat?: ClockFormat` on `TimerState` (`src/shared/types.ts`), wired into `control-store.updateTimerConfig`.
  - TDD-updated `formatLocaleClock` (`src/renderer/render/stage-helpers.ts`) and `formatTimerClock` (`src/renderer/render/timers.ts`) using `hourCycle: 'h23' | 'h12'`.
  - Updated `TimersTab.tsx` (row `12h`/`24h` badge became a 1-click toggle button; `Adjust Display` shows `Format: Auto | 12H | 24H` when a clock timer is selected), `StageMode.tsx`, `StageRoot.tsx`, and `ConfidenceRoot.tsx` to honor `clockFormat` from `OutputState.timers`.
  - **Verification:** `typecheck` (node + web, 0), `eslint` (0), Vitest (`15/15` targeted clock/stage/timers tests), `electron-vite build`, Playwright E2E (`m10`, `m8`, `m8-1` 3/3).
  - **Files touched:** `src/shared/types.ts`, `src/renderer/render/{timers.ts,stage-helpers.ts}`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{TimersTab.tsx,StageMode.tsx}`, `src/renderer/views/stage/StageRoot.tsx`, `src/renderer/views/confidence/ConfidenceRoot.tsx`, `tests/renderer/render/{timers,stage-helpers}.test.ts`, `tests/renderer/views/stage-timers.test.tsx`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** `clockFormat` currently lives on session `TimerState` (resets to `'auto'` on restart); unchecked `[manual]` `M10-1`..`M10-2` await operator confirmation before committing `M10`.
- **Why the Gap:** Timers are session-scoped in `M10`; persistent clock preference can be added to `settings.library.json` if operator wants it persisted across restarts.
- **Positives / What Went Well:** Using `hourCycle: 'h23'` avoided the classic JS `hour12: false` midnight `24:05:09` quirk, and reading `clockFormat` from `OutputState.timers` kept Control, Stage, Confidence, and Output in lockstep with zero extra IPC.
- **Next Steps:** Operator tests `M10-1`..`M10-2` (incl. elapsed `Limit:` and clock `12h`/`24h`) in `npm run dev` and confirms `"done"` to commit `M10`.


### 2026-12-14 10:18 +07:00 — Sign Off & Commit M10 Stage Layout Editor & Countdown Engine
- **Date & Time:** 2026-12-14 10:18 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M10` sign-off (`M10-1`..`M10-2` `[x]`) & local commit
- **Problem / Request:** Operator verified `M10-1`..`M10-2`, checked them `[x]` in `TEST_CASES.md`, and confirmed `"done"`.
- **Goal:** Sync `STATUS.md`/`TEST_CASES.md` for `M10` completion and create the local Conventional Commit for `M10` + Service Plan Undo/Redo plan update.
- **Details:**
  - Updated `docs/tracking/STATUS.md` and `docs/tracking/TEST_CASES.md` to record `M10` signed off and point `Next` to `M33`.
  - Committed all `M10` changes locally on `main` (`feat(M10): add stage layout editor, countdown engine, and timer controls`).
  - **Files touched:** `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** None for `M10`; `M11-3` (physical wireless clicker) remains deferred to Phase 3 Gate; `M33` is next.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Fast iterative feedback during manual check added elapsed timer red/blinking threshold and System Clock `Auto/12h/24h` cleanly before commit.
- **Next Steps:** Start `M33` (Full Undo/Redo incl. Service Plan, Autosave, Backup/Restore & Crash Recovery) when directed.


### 2026-12-14 10:28 +07:00 — Add New Milestone M33.4 (Portable Machine Transfer & Service Bundles) to Spec
- **Date & Time:** 2026-12-14 10:28 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** `M33.4` Portable Machine Transfer, Cloud-Sync Relative Paths & Service Bundle Export/Import (`PLAN.md`, `PHASES.md`, `TEST_CASES.md`)
- **Problem / Request:** Operator asked how computer-to-computer data transfer works and directed adding a dedicated transferability milestone if none existed.
- **Goal:** Establish `M33.4` in Phase 3 (MVP, right ahead of `M42` cross-platform packaging) covering cross-OS relative media paths, Full Library Transfer `.zip` with automatic path/`media://` URL remapping and merge/overwrite/replace preview, and Single Service Bundle export/import.
- **Details:**
  - Added `M33.4` full specification and `[auto]` / `[auto-e2e]` / `[manual]` verification gates to `docs/specs/PLAN.md` and `docs/specs/PHASES.md`.
  - Added `M33.4` to Phase 3 `Not Built Yet` in `docs/tracking/TEST_CASES.md`.
  - **Files touched:** `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Uncommitted doc edits (will include with `M33` or commit separately when operator says).
- **Why the Gap:** Only commit when operator says `"done"`.
- **Positives / What Went Well:** Separating `M33.4` (cross-PC transfer, relative paths, single-service bundles, merge conflict resolution) keeps `M33` focused on local reliability (Undo/Redo, Autosave, Rotating Close-Backups, Crash Recovery) without scope bloat.
- **Next Steps:** Wait for operator confirmation to proceed with `M33` implementation.


### 2026-12-14 11:08 +07:00 — Reorder Phase 3 (`M18`–`M19` First) & Commit `M33.4` + Phase 3 Plan Updates
- **Date & Time:** 2026-12-14 11:08 +07:00
- **Category:** Decision, Docs, Chore
- **Feature / Function:** Phase 3 milestone ordering (`M18 → M19 → M12 → M13 → M14 → M15 → M33.4 → M42`) & commit
- **Problem / Request:** Operator requested pulling `M18`–`M19` (Wireless Remote) to be first in Phase 3 and committing together with the `M33.4` transferability plan.
- **Goal:** Reorder Phase 3 cleanly across `PLAN.md`, `PHASES.md`, and `TEST_CASES.md`, documenting the two minor `M19` integration points (ticker toggle hooks in when `M14` lands; remote search upgrades to FTS5 when `M15` lands), then commit locally.
- **Details:**
  - Verified `M18` has zero dependencies on `M12`–`M15`, and `M19` works immediately over existing `M3`/`M4`/`M5`/`M8`/`M10`/`M23.2` services (with `M14` wiring the remote ticker toggle and `M15` upgrading remote search to FTS5).
  - Updated `docs/specs/PLAN.md`, `docs/specs/PHASES.md`, and `docs/tracking/TEST_CASES.md` to Phase 3 order `M18 → M19 → M12 → M13 → M14 → M15 → M33.4 → M42`.
  - Committed locally on `main` (`docs(plan): add M33.4 transfer milestone and move M18-M19 first in phase 3`).
  - **Files touched:** `docs/specs/{PLAN,PHASES}.md`, `docs/tracking/{TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** None.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Checking dependencies before reordering caught the `M14` ticker & `M15` FTS5 touchpoints up front so `M19` won't hit missing hooks.
- **Next Steps:** Start `M33` (final Phase 2 milestone) when directed.


### 2026-12-14 13:16 +07:00 — Implement & Verify M33 Reliability (Service Plan Undo/Redo, Autosave, Backup/Restore & Crash Recovery)
- **Date & Time:** 2026-12-14 13:16 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M33` (`zip.ts`, `backup.ts`, `recovery.ts`, `control-store.ts` Service Plan Undo/Redo & Autosave, `ServicePanel.tsx` Rename, `BackupRestoreModal.tsx`, `ControlRoot.tsx` Crash Recovery banner)
- **Problem / Request:** Operator approved `M33` Gate Check (`"go"`).
- **Goal:** Complete Phase 2 by adding full Service Plan Undo/Redo, `autosaveIntervalMs` debounced autosave, zero-dependency `.zip` rotating close-backups & manual Backup/Restore, and unclean-exit Crash Recovery.
- **Details:**
  - Shared/IPC/Preload: added `BackupArchiveInfo`, `CreateBackupOptions`, `RestoreBackupResult`, `RecoverySessionSnapshot` (`src/shared/types.ts`), `BACKUP_*` & `RECOVERY_*` channels (`src/shared/ipc.ts`, `src/preload/index.ts`).
  - Main-process (TDD): built `src/main/infra/zip.ts` (zero-dep PKZIP 2.0 via `node:zlib`, CRC32 verification, zip-slip guard; `zip.test.ts` 2/2), `src/main/services/backup.ts` + `src/main/ipc/backup.ts` (canonical text/JSON close-backups excluding `media/`/`bibles/`/`library.sqlite`/`library.lock`, `backupKeepN` rotation, optional `includeMedia`, atomic restore preserving `settings.machine.json`, `assertLibraryWritable` guard; `backup.test.ts` 3/3), and `src/main/services/recovery.ts` + `src/main/ipc/recovery.ts` (`session.recovery.json` atomic write/read + synchronous clean-exit unlink; `recovery.test.ts` 2/2). Wired synchronous close-backup + recovery unlink once inside `will-quit` (`src/main/index.ts`).
  - Renderer store & UI: built `src/renderer/model/data/reliability.ts`; wired all 11 Service Plan mutations (`rename`, `addSong`, `addPresentation`, `addMedia`, `addNote`, `queueBible`, `reorder`, `move`, `duplicate`, `editNote`, `remove`) into `useHistoryStore` (`scope: 'playlist'`) with leading+trailing `autosaveIntervalMs` coalescing + `flushPendingAutosave()` on switch/backup/unload; added `Rename Service Plan` button + modal in `ServicePanel.tsx`; built `BackupRestoreModal.tsx` (`File ▸ Backup Library Now…` / `Restore Backup…` in `TitleBar.tsx`, always-prompt danger confirmation on Restore) and non-blocking amber Crash Recovery banner in `ControlRoot.tsx`.
  - Tests & visual inspection: added `tests/renderer/views/reliability.test.tsx` (3/3) and `tests/e2e/m33-reliability.spec.ts` (2/2), and inspected real `1440×900` Electron screenshots of Crash Recovery banner, Backup tab, and Restore tab.
  - **Verification:** `typecheck` (node + web, 0), `eslint` (0), `madge --circular` (154 files, 0 cycles), Vitest (`261/261` renderer + `102/102` main), `electron-vite build`, full Playwright Electron E2E (`30/30`).
  - **Files touched:** `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/main/infra/zip.ts`, `src/main/services/{backup,recovery}.ts`, `src/main/ipc/{backup,recovery}.ts`, `src/renderer/model/data/reliability.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{ServicePanel,BackupRestoreModal,TitleBar,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/infra/zip.test.ts`, `tests/main/services/{backup,recovery}.test.ts`, `tests/renderer/views/reliability.test.tsx`, `tests/e2e/m33-reliability.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M33-2`..`M33-3` in `docs/tracking/TEST_CASES.md` await operator verification in `npm run dev`; `M33` remains uncommitted until operator says `"done"`. (`M11-3` physical clicker check remains for Phase 3 Gate.)
- **Why the Gap:** Operator runs manual checks before committing per workflow rules.
- **Positives / What Went Well:** Leading+trailing debounced autosave preserved 100% compatibility with M5 tests while coalescing rapid Service Plan edits cleanly; zero-dep PKZIP 2.0 passed round-trip, zip-slip, CRC32, and Electron E2E cleanly with zero native dependencies.
- **Next Steps:** Operator verifies `M33-2`..`M33-3` in `npm run dev` and confirms `"done"` to commit `M33`, then run Phase 3 Gate Review (`M18`–`M19` first).


### 2026-12-14 13:26 +07:00 — Sign Off & Commit M33 Reliability (Completing Phase 2 Code)
- **Date & Time:** 2026-12-14 13:26 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M33` sign-off (`M33-1`..`M33-3` `[x]`) & local commit
- **Problem / Request:** Operator checked `[x]` on `M33-2`..`M33-3` in `TEST_CASES.md` and confirmed `"done"`.
- **Goal:** Sync `STATUS.md`/`TEST_CASES.md` for `M33` completion and create the local Conventional Commit on `main`.
- **Details:**
  - Updated `docs/tracking/STATUS.md` and `docs/tracking/TEST_CASES.md` marking `M33` complete & signed off and advancing `Next` to Phase 3 Gate Review (`M18`–`M19` first).
  - Committed all `M33` changes locally on `main` (`feat(M33): add service plan undo/redo, autosave, backup/restore, and crash recovery`).
  - **Files touched:** `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** `M11-3` (physical wireless presenter clicker check) remains `[ ]` in `docs/tracking/TEST_CASES.md` — triggers Phase Gate Rule step 0 before opening Phase 3.
- **Why the Gap:** Requires physical clicker hardware or explicit operator waiver/deferral at Phase 3 Gate Review.
- **Positives / What Went Well:** Entire Phase 2 (`M7`, `M9`, `M9.1`, `M11`, `M8`, `M8.1`, `M23.2`, `M23`, `M10`, `M33`) landed cleanly with `261` renderer + `102` main Vitest + `30/30` Electron E2E green.
- **Next Steps:** Run Phase 3 Gate Review (resolving `M11-3` first per Phase Gate Rule step 0) before starting `M18`.


### 2026-12-14 14:33 +07:00 — Record `M11-3` Hardware Clicker Sign-Off & Close Phase 2
- **Date & Time:** 2026-12-14 14:33 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M11-3` Presenter Clicker Rejection manual verification & Phase 2 completion
- **Problem / Request:** Operator verified physical wireless presenter clicker (`M11-3`), checked `[x]` in `TEST_CASES.md`, and directed committing it.
- **Goal:** Sync `TEST_CASES.md` and `STATUS.md` to reflect 100% Phase 2 manual sign-off and commit locally.
- **Details:**
  - Synced `docs/tracking/TEST_CASES.md` (`Last run` + Phase 2 `Not Built Yet: none`, keeping operator's `[x] M11-3`) and `docs/tracking/STATUS.md` (`M11-1`..`M11-3` signed off; Phase 2 100% complete).
  - Committed locally on `main` (`docs(M11): record M11-3 clicker sign-off and complete phase 2`).
  - **Files touched:** `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** None across Phase 0, Phase 1, or Phase 2.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Zero unchecked `[manual]` items remain before Phase 3 Gate Review.
- **Next Steps:** Run Phase 3 Gate Review (`M18`–`M19` first) when directed.


### 2026-12-14 14:41 +07:00 — Close Phase 2 & Approve Phase 3 Gate Review (`M18` Next)
- **Date & Time:** 2026-12-14 14:41 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** Phase 2 → Phase 3 Gate Review (`PHASES.md`, `STATUS.md`, `WORKLOG.md`)
- **Problem / Request:** Operator completed Phase 2 → Phase 3 Gate Review and confirmed closing Phase 2, approving Phase 3, and proceeding to the `M18` Gate Check.
- **Goal:** Record Phase 2 completion and Phase 3 approval in authoritative tracking docs and align `Recommended MVP Build Order` with the approved Phase 3 sequence.
- **Details:**
  - Verified 0 unchecked `[manual]` items across Phases 0–2 in `TEST_CASES.md` and ran fresh verification on `3f37457` (`typecheck` 0, `lint` 0, `check:deps` 154 files / 0 cycles, `261` renderer + `102` main Vitest, `build`, `test:e2e` 29/30 + 2/2 rerun on transient `m2-slides-preview.spec.ts` hover flake).
  - Updated `docs/specs/PHASES.md` (`Recommended MVP Build Order` updated to `M18 → M19 → M12 → M13 → M14 → M15 → M33.4 → M42`; `Phase Review Log` marks Phase 2 `Complete (2026-12-14)` and Phase 3 `Approved (2026-12-14)`).
  - Updated `docs/tracking/STATUS.md` `Next` pointer to `M18 — Wireless Server & PIN-Gated Remote`.
  - Inspected FigCraft frames `#4095` (`Settings Modal — Remote`) and `#4233` (`Wireless Phone Remote`) via `figcraft-cli export` to prepare the `M18` Gate Check.
  - **Files touched:** `docs/specs/PHASES.md`, `docs/tracking/STATUS.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `M18` implementation awaits operator confirmation on the `M18` Gate Check; `PHASES.md`/`STATUS.md`/`WORKLOG.md` edits remain uncommitted locally until next commit.
- **Why the Gap:** Gate Check precedes coding per milestone workflow; commits only happen on operator `"done"`.
- **Positives / What Went Well:** Checking `figcraft-cli export` on `#4095` and `#4233`, `tsconfig.web.json`, `eslint.config.mjs`, and `electron.vite.config.ts` surfaced the exact `src/remote/` build/lint boundaries and UI anatomy before writing any code.
- **Next Steps:** Review `M18` Gate Check with operator and begin `M18` TDD implementation upon `"go"`.


### 2026-12-14 15:14 +07:00 — Implement & Verify M18 Wireless Server & PIN-Gated Remote
- **Date & Time:** 2026-12-14 15:14 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M18` (`src/main/server/{auth,network,index}.ts`, `src/main/ipc/remote.ts`, `src/remote/*`, `RemotePopover.tsx`, `SettingsModal.tsx` Remote tab `#4095`, `control-store.ts` `remote:command` routing)
- **Problem / Request:** Operator approved Phase 3 and gave `"go"` on the `M18` Gate Check.
- **Goal:** Deliver an offline, LAN-only, PIN-gated plaintext HTTP + WebSocket remote server and standalone mobile SPA (`#4233`) with QR pairing (`#4095`), NIC selection, brute-force lockout, and one-click session revocation.
- **Details:**
  - Build/deps/lint: installed `ws`, `qrcode`, `@types/ws`, `@types/qrcode`; added `vite.remote.config.ts` (`npm run build:remote` → `out/remote/`, chained into `dev` & `build`), added `src/remote/**/*` to `tsconfig.web.json`, and added `src/remote/**` process-isolation rules in `eslint.config.mjs`.
  - Shared/IPC/Preload: added `RemoteInterfaceInfo`, `RemoteConnectedClient`, `RemoteServerStatus`, `RemoteCommand`, `RemoteWsServerMessage`, `RemoteWsClientMessage` (`src/shared/types.ts`), `REMOTE_*` channels & `PresenterBridge` methods (`src/shared/ipc.ts`, `src/preload/index.ts`).
  - Main-process server (TDD): built `src/main/server/auth.ts` (4–8 digit `crypto.randomInt` PIN, constant-time verify, 5-try / 60s per-IP lockout, 12h session TTL, `revokeAllSessions`, RFC 1918 + loopback IP allow-list), `src/main/server/network.ts` (IPv4 LAN interface sorting, SVG QR code, User-Agent device labels), and `src/main/server/index.ts` (HTTP static SPA with path-containment guard, `POST /api/auth/pin`, token-gated `ws` `/ws`, `registerOutputSink` mirror fan-out, validated `RemoteCommand` emitter, `closeAllConnections` shutdown). Wired `src/main/ipc/remote.ts`, `src/main/ipc/settings.ts` (machine-settings live sync), and `src/main/index.ts` (`will-quit` `dispose()` + `notifyOutputsOpenChanged()`).
  - Mobile SPA (`src/remote/`): built `index.html`, `main.tsx`, `App.tsx`, `remote.css` matching FigCraft `#4233` (PIN lock screen + live `CURRENT`/`NEXT` preview, `< Prev`/`Next >`/`Next Section »`, `Program/Black/Clear/Logo`, `Layer Clear`, auto-reconnect, immediate lock-out on `revoked` or `401`).
  - Control UI (TDD): built `src/renderer/model/data/remote.ts` (incl. XSS-safe `qrSvgToDataUrl`), wired `control-store.ts` & `ControlRoot.tsx`, built `RemotePopover.tsx` (`TitleBar` button + `Window ▸ Wireless Phone Remote…`), upgraded `SettingsModal.tsx` `Remote` tab to match FigCraft `#4095`, and added styles to `studio.css`.
  - Visual screenshot polish: inspected real `1440×900` Electron & `390×844` mobile screenshots, catching & fixing `remote.css` font variables (`--font-sans`/`--font-mono` → `--family-ui`/`--family-mono`) and widening `.studio-remote-popover` to `432px` so full LAN URLs never truncate.
  - **Verification:** `typecheck` (node + web, 0), `lint` (0), `check:deps` (163 files, 0 cycles), `test` (`263/263` renderer + `109/109` main), `build` (main + preload + renderer + remote), and full Playwright Electron E2E (`31/31`, incl. `tests/e2e/m18-wireless-remote.spec.ts`).
  - **Files touched:** `package.json`, `package-lock.json`, `vite.remote.config.ts`, `tsconfig.node.json`, `tsconfig.web.json`, `eslint.config.mjs`, `AGENTS.md`, `src/shared/{types,ipc}.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/main/ipc/{remote,settings}.ts`, `src/main/server/{auth,network,index}.ts`, `src/remote/{index.html,main.tsx,App.tsx,remote.css}`, `src/renderer/model/data/remote.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/{RemotePopover,SettingsModal,TitleBar,ControlRoot}.tsx`, `src/renderer/views/control/studio.css`, `tests/main/server/{auth,server}.test.ts`, `tests/renderer/views/remote-control.test.tsx`, `tests/e2e/m18-wireless-remote.spec.ts`, `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` in `docs/tracking/TEST_CASES.md` await real-phone Wi-Fi verification in `npm run dev`; `M18` + Phase 2/3 gate doc updates remain uncommitted locally until operator says `"done"`.
- **Why the Gap:** Operator runs real-device manual checks before committing per workflow rules.
- **Positives / What Went Well:** Visual screenshot audit caught the `tokens.css` font token mismatch (`--family-ui`/`--family-mono`) immediately; `closeAllConnections()` prevented HTTP keep-alive shutdown hangs; Playwright mobile Chromium drove real Electron Control + Audience Output cleanly end-to-end.
- **Next Steps:** Operator runs `M18-1`..`M18-2` on a phone over Wi-Fi in `npm run dev`, checks them off, and says `"done"` to commit `M18`, then proceed to `M19` Gate Check.


### 2026-12-14 15:21 +07:00 — Make M18 Wireless Remote Responsive for Tablets & Wide Screens
- **Date & Time:** 2026-12-14 15:21 +07:00
- **Category:** Feature, Edit, Test
- **Feature / Function:** `M18` Mobile/Tablet Remote SPA (`src/remote/App.tsx`, `src/remote/remote.css`, `src/remote/index.html`)
- **Problem / Request:** Operator noted the remote looked like a narrow phone strip (`max-width: 440px`) on a tablet and asked to make it responsive to tablet/wide devices.
- **Goal:** Adapt the remote UI cleanly across phone portrait, phone landscape, tablet portrait (`700px–959px`), and tablet landscape / desktop (`>= 960px`) instead of boxing tablets into a 440px strip.
- **Details:**
  - Wrapped live monitor (`CURRENT` + `NEXT`) and control deck (`Prev/Next/Next Section`, `SHOW STATE`, `LAYER CLEAR`) into `.remote-workspace-grid` (`remote-monitor-col` + `remote-controls-col`) in `src/remote/App.tsx`.
  - Updated `src/remote/remote.css` with responsive breakpoints: stacked phone (`< 700px`), full-width 16:9 stage monitor + 4-across show-state bar on tablet portrait (`>= 700px`), side-by-side 2-column Broadcast Console (live monitor left, tactile control panel right with 3×2 layer clears) on tablet landscape / desktop (`>= 960px`), and compact 2-column layout on short landscape phones (`max-height: 500px`).
  - Removed zoom-locking `maximum-scale=1.0, user-scalable=no` from `src/remote/index.html`.
  - Extended `tests/e2e/m18-wireless-remote.spec.ts` with bounding-box checks asserting stacked phone (`390×844`) vs side-by-side tablet (`1024×768`) layout.
  - **Verification:** `typecheck` (node + web, 0), `lint` (0), `build:remote`, `m18-wireless-remote.spec.ts` (`1/1`), plus real screenshots at `390×844`, `768×1024`, and `1024×768`.
  - **Files touched:** `src/remote/{index.html,App.tsx,remote.css}`, `tests/e2e/m18-wireless-remote.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` await operator check on real phone/tablet in `npm run dev`.
- **Why the Gap:** Operator confirms real-device feel before saying `"done"` to commit `M18`.
- **Positives / What Went Well:** Semantic `.remote-monitor-col` / `.remote-controls-col` split also gives `M19` (Service Plan + `+ Add`) a clean full-width lower deck on tablets without reworking layout primitives.
- **Next Steps:** Operator tests phone & tablet in `npm run dev` and replies `"done"` to commit `M18`.


### 2026-12-14 15:31 +07:00 — Add Section Quick-Jump Buttons & Tablet Layout Refinement to M18 Remote
- **Date & Time:** 2026-12-14 15:31 +07:00
- **Category:** Feature, Edit, Test
- **Feature / Function:** `M18` Remote section quick-jump (`OutputDeckSection`, `jumpToSection`), tablet `Prev/Next` placement, top-aligned right controls
- **Problem / Request:** Operator requested quick-jump buttons for deck sections, moving `Prev/Next` directly under the live preview on tablets, and top-aligning the right control column instead of space-between justification.
- **Goal:** Give tablet & phone operators one-tap colored section jump pills (`Verse 1`, `Chorus`, `Bridge`, etc.), keep `Prev/Next` directly under the live preview, and top-align the right-hand controls cleanly.
- **Details:**
  - Added `OutputDeckSection` and `OutputState.deckSections` plus `RemoteCommand` `{ type: 'jumpToSection'; index: number }` (`src/shared/types.ts`) and strict validation in `parseRemoteCommand` (`src/main/server/index.ts`).
  - Added pure `buildOutputDeckSections` (`src/renderer/render/group-colors.ts`), `setDeckSections` (with deep-equality no-op guard to avoid redundant `rev` bumps) and `PresentSlideOptions.deckSections` (`src/renderer/model/stores/output-store.ts`), wired `presentSlideAt` & `jumpToSection` in `control-store.ts` and deck-change sync in `ControlRoot.tsx`.
  - Updated `src/remote/App.tsx` and `src/remote/remote.css`: placed `.remote-transport-group` (`‹ Prev`, `Next ›`, `Next Section »`) directly under `CURRENT`/`NEXT` inside `.remote-monitor-col`, added colored `SECTIONS` quick-jump pills in `.remote-controls-col`, and switched `.remote-controls-col` on tablet/landscape to `justify-content: flex-start` (`align-items: start`).
  - Extended unit, component, and E2E tests (`tests/main/server/server.test.ts`, `tests/renderer/views/remote-control.test.tsx`, `tests/e2e/m18-wireless-remote.spec.ts`) and visually verified `1024×768`, `768×1024`, and `390×844` screenshots.
  - **Verification:** `typecheck` (node + web, 0), `lint` (0), `check:deps` (163 files, 0 cycles), `test` (`263/263` renderer + `109/109` main), `build`, `m18-wireless-remote.spec.ts` (`1/1`), and real tablet/phone screenshots.
  - **Files touched:** `src/shared/types.ts`, `src/main/server/index.ts`, `src/renderer/render/group-colors.ts`, `src/renderer/model/stores/{output-store,control-store}.ts`, `src/renderer/views/control/ControlRoot.tsx`, `src/remote/{App.tsx,remote.css}`, `tests/main/server/server.test.ts`, `tests/renderer/views/remote-control.test.tsx`, `tests/e2e/m18-wireless-remote.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` await operator confirmation in `npm run dev` before committing `M18`.
- **Why the Gap:** Operator tests on real devices before saying `"done"` to commit.
- **Positives / What Went Well:** Putting `deckSections` on `OutputState` kept the one-way mirror invariant intact with zero extra IPC channels, and the left-column `Prev/Next` order worked naturally across phone portrait, tablet portrait, and tablet landscape with zero CSS hacks.
- **Next Steps:** Operator verifies on phone/tablet in `npm run dev` and replies `"done"` to commit `M18`.


### 2026-12-14 15:36 +07:00 — Align M18 Remote Active Layers & App Symbols with Live Preview Panel
- **Date & Time:** 2026-12-14 15:36 +07:00
- **Category:** Feature, Edit, Test
- **Feature / Function:** `M18` Remote `ACTIVE LAYERS` + Tabler icons (`src/remote/App.tsx`, `src/remote/remote.css`)
- **Problem / Request:** Operator asked to replace `LAYER CLEAR` with `ACTIVE LAYERS` matching the desktop `PreviewPanel` and add the same in-app icons across Active Layers, Show State (`Clear`/`Black`/`Logo`/`Program`), and Transport.
- **Goal:** Give phone and tablet remotes 1:1 visual parity with desktop `PreviewPanel` (`ACTIVE LAYERS` + `N active` counter, amber-lit active tiles, exact `@tabler/icons-react` symbols).
- **Details:**
  - Added `@tabler/icons-react` icons in `src/remote/App.tsx` matching `PreviewPanel.tsx`: `IconTypography` (`Content`), `IconPhoto` (`Bg`), `IconAlignLeft` (`Msg`), `IconClock` (`Overlay`), `IconMusic` (`Audio`), `IconX` (`All` danger tile), `IconPlayerPlay` (`Program`), `IconSquare` (`Clear`), `IconSquareFilled` (`Black`), `IconCircleDot` (`Logo`), `IconChevronLeft`/`IconChevronRight`/`IconChevronsRight` (Transport), and `IconLock` (`Lock`).
  - Renamed `LAYER CLEAR` → `ACTIVE LAYERS` with live `N active` counter (`data-has-active`) and exact `PreviewPanel` active-layer logic lighting active layer tiles in amber (`data-active="true"`).
  - Updated `src/remote/remote.css` and added `1 active` → `0 active` assertions in `tests/e2e/m18-wireless-remote.spec.ts`.
  - **Verification:** `typecheck` (node + web, 0), `lint` (0), `build:remote`, `m18-wireless-remote.spec.ts` (`1/1`), and real screenshots at `1024×768`, `768×1024`, and `390×844`.
  - **Files touched:** `src/remote/{App.tsx,remote.css}`, `tests/e2e/m18-wireless-remote.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` await operator confirmation before committing `M18`.
- **Why the Gap:** Operator tests on real devices before saying `"done"` to commit.
- **Positives / What Went Well:** Reusing the exact `@tabler/icons-react` icons and active-layer rules from `PreviewPanel.tsx` made the phone/tablet remote immediately recognizable alongside Control.
- **Next Steps:** Operator verifies on phone/tablet in `npm run dev` and replies `"done"` to commit `M18`.


### 2026-12-14 15:43 +07:00 — Refine M18 Remote Vertical Icon Rail, Sections Under Transport, Wider Next & Remove Program Button
- **Date & Time:** 2026-12-14 15:43 +07:00
- **Category:** Feature, Edit, Test
- **Feature / Function:** `M18` Remote console layout (`src/remote/App.tsx`, `src/remote/remote.css`)
- **Problem / Request:** Operator requested removing the `Program` button across all devices, making tablet/desktop symbol buttons icon-only in a vertical right rail (like `PreviewPanel` Clear/Black/Logo), placing quick section buttons under `Prev/Next`, and widening `Next`.
- **Goal:** Match desktop `PreviewPanel` ergonomics on tablets/desktops (vertical icon-only right rail beside the live monitor, `Prev/Next` with wider `Next` + `SECTIONS` directly beneath) while keeping phone touch controls clean and labeled.
- **Details:**
  - Removed `Program` from `SHOW_STATE_OPTIONS` on all viewports (`Clear | Black | Logo` toggle directly back to Program, matching `PreviewPanel.tsx`).
  - Moved `SECTIONS` directly below `.remote-transport-group` inside `.remote-monitor-col` and widened `Next` (`grid-template-columns: 1fr 1.6fr` on phone, `1fr 1.65fr` on tablet/desktop).
  - Converted tablet & desktop (`>= 700px` and short landscape) right control column into a compact vertical top-aligned icon-only rail (`76px`–`84px` wide) hiding text inside symbol buttons (`Clear`, `Black`, `Logo`, `Content`, `Bg`, `Msg`, `Overlay`, `Audio`, `All`) while keeping `aria-label`/`title` tooltips and full text on `Prev`, `Next`, and `Next Section`.
  - Extended `tests/e2e/m18-wireless-remote.spec.ts` to assert zero `Program` button, `Next` wider than `Prev`, `SECTIONS` below `Prev/Next`, and vertical stacking of `Clear`/`Black`/`Logo` on the right rail.
  - **Verification:** `typecheck` (node + web, 0), `lint` (0), `build:remote`, `m18-wireless-remote.spec.ts` (`1/1`), and real screenshots at `1024×768`, `768×1024`, and `390×844`.
  - **Files touched:** `src/remote/{App.tsx,remote.css}`, `tests/e2e/m18-wireless-remote.spec.ts`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` await operator confirmation in `npm run dev` before committing `M18`.
- **Why the Gap:** Operator tests on real devices before saying `"done"` to commit.
- **Positives / What Went Well:** The vertical icon rail frees ~280px of horizontal space on tablets, making the live 16:9 stage monitor and `Next` button dramatically larger and easier to read from across a room.
- **Next Steps:** Operator verifies on phone/tablet and replies `"done"` to commit `M18`.


### 2026-12-14 15:49 +07:00 — Match Stage View Current:Next Ratio (`1.89:1`) on Tablet Remote
- **Date & Time:** 2026-12-14 15:49 +07:00
- **Category:** Feature, Edit
- **Feature / Function:** `M18` Remote `CURRENT` vs `NEXT` Stage Display proportions (`src/remote/App.tsx`, `src/remote/remote.css`)
- **Problem / Request:** Operator asked to make the `NEXT` area larger on tablet and check the `Current : Next` ratio used in Stage Display (`DEFAULT_STAGE_LAYOUT`).
- **Goal:** Match `DEFAULT_STAGE_LAYOUT` (`stage-current` `w: 0.608` vs `stage-next` `w: 0.321`, equal height = `1.89fr : 1fr`) on tablet landscape/desktop and render multiline, large-type `NEXT` lyrics on tablet portrait.
- **Details:**
  - Wrapped `CURRENT` + `NEXT` inside `.remote-preview-pair` in `src/remote/App.tsx` and rendered each next-slide line as its own stacked line instead of joining with `' / '`.
  - On tablet landscape / desktop (`>= 900px`), laid out `.remote-preview-pair` side-by-side at `1.89fr : 1fr` equal height (exact Stage Display `#4051` ratio `0.608 : 0.321`), with centered framed `NEXT` lyric card (`17px–22px` semibold) and wider `Next` transport (`1fr 2fr`).
  - On tablet portrait (`700px–899px`), expanded `.remote-next-card` (`min-height: 128px`, `18px–22px` semibold stacked lines).
  - **Verification:** `typecheck` (0), `lint` (0), `build:remote`, `m18-wireless-remote.spec.ts` (`1/1`), and real screenshots at `1024×768` and `768×1024`.
  - **Files touched:** `src/remote/{App.tsx,remote.css}`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` await operator confirmation before committing `M18`.
- **Why the Gap:** Operator tests on real devices before saying `"done"` to commit.
- **Positives / What Went Well:** Matching the exact `0.608 : 0.321` Stage Display ratio side-by-side gave `NEXT` huge legibility on `1024×768` while keeping `CURRENT`, `NEXT`, `Prev/Next`, and `SECTIONS` all cleanly above the fold.
- **Next Steps:** Operator verifies on phone/tablet in `npm run dev` and replies `"done"` to commit `M18`.


### 2026-12-14 15:52 +07:00 — Keep Current/Next Stacked Top-Bottom & Trim Transport Button Height on M18 Remote
- **Date & Time:** 2026-12-14 15:52 +07:00
- **Category:** Edit, Polish
- **Feature / Function:** `M18` Remote transport height & top-bottom `CURRENT`/`NEXT` stack (`src/remote/remote.css`)
- **Problem / Request:** Operator noted `Prev`/`Next` buttons were too tall and directed keeping `CURRENT` above `NEXT` (top/bottom, not left/right).
- **Goal:** Trim transport button height (`54px` phone, `56px` tablet, `58px` desktop) while keeping `Next` wider (`1.8fr`), and keep `CURRENT` stacked cleanly above a large readable `NEXT` card (~2:1 vertical proportion) across all viewports.
- **Details:**
  - Removed the `>= 900px` side-by-side grid on `.remote-preview-pair` so `CURRENT` always stacks directly above `NEXT` with a framed `min-height: 114px` `NEXT` card (`18px–22px` stacked lines) and `clamp(190px, 31vh, 340px)` `CURRENT` stage.
  - Trimmed `.remote-btn--transport` / `.remote-btn--group` height from `78–82px` down to `56px` (tablet) / `58px` (desktop) and `68px` down to `54px` (phone).
  - **Verification:** `build:remote`, `m18-wireless-remote.spec.ts` (`1/1`), and real screenshots at `1024×768`, `768×1024`, and `390×844`.
  - **Files touched:** `src/remote/remote.css`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Unchecked `[manual]` `M18-1`..`M18-2` await operator sign-off before committing `M18`.
- **Why the Gap:** Operator confirms live device feel before saying `"done"`.
- **Positives / What Went Well:** Everything fits cleanly above the fold on `1024×768`, `768×1024`, and `390×844` with balanced touch proportions and room left for `M19` Service Plan below.
- **Next Steps:** Operator tests updated layout on phone/tablet and replies `"done"` to commit `M18`.


### 2026-12-14 15:56 +07:00 — Sign Off & Commit M18 Wireless Server & PIN-Gated Remote
- **Date & Time:** 2026-12-14 15:56 +07:00
- **Category:** Chore, Docs
- **Feature / Function:** `M18` sign-off (`M18-1`..`M18-2` `[x]`) & local commit
- **Problem / Request:** Operator verified `M18-1`..`M18-2` on real phone/tablet, checked them `[x]` in `TEST_CASES.md`, and confirmed `"done"`.
- **Goal:** Sync `TEST_CASES.md` and `STATUS.md` for `M18` completion (plus Phase 2 closure / Phase 3 approval recorded in `PHASES.md`) and create the local Conventional Commit on `main`.
- **Details:**
  - Updated `docs/tracking/TEST_CASES.md` and `docs/tracking/STATUS.md` recording `M18` complete & signed off and advancing `Next` to `M19 — Remote Library/Playlist Browse, Add & Overlay Control`.
  - Committed all Phase 2→3 gate docs and `M18` changes locally on `main` (`feat(M18): add LAN wireless remote server, QR pairing, and responsive phone/tablet SPA`).
  - **Files touched:** `docs/tracking/{STATUS,TEST_CASES,WORKLOG}.md`
- **Gaps Still Existing:** None for `M18`; `M19` (Service Plan browse/trigger, `+ Add` Song/Bible, search, countdown control) is next.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Rapid live-device iteration on tablet & phone nailed top/bottom `CURRENT`/`NEXT` balance, vertical icon-only rail matching `PreviewPanel`, colored `SECTIONS` quick-jump pills, and `ACTIVE LAYERS` parity before commit.
- **Next Steps:** Run `M19` Gate Check when directed.

### 2026-12-14 17:01 +07:00 — `M19` Gate Check Decisions & Implementation (Remote Service Plan, Add Song/Bible, Countdown)

- **Category:** Decision | Feature | Test | Docs
- **Feature / Function:** `M19` — phone remote tabs, service snapshot push, read-only queries, add-to-service routing
- **Problem / Request:** Operator ran the `M19` Gate Check: follow the implemented M18 remote (not FigCraft), make controls a tab on the phone (Prev/Next and Sections excluded), drop presentations. Chose tabs `Control | Service | Song | Bible` and tap = go live on slide 1.
- **Goal:** Run a whole service from the phone with every write done by Control as one undoable action.
- **Details:**
  - Decisions recorded in `docs/specs/PLAN.md` (M19), `docs/specs/PHASES.md`, plan file `docs/tracking/PLAN-M19.md`; `[manual]` `M19-1` added to `docs/tracking/TEST_CASES.md`.
  - Contract: `src/shared/types.ts` (`RemoteCommand` + `triggerServiceItem`/`addSong`/`addPassage`/`timerStartPause`/`timerReset`; `RemoteServiceSnapshot`, `RemoteSongHit`, `RemoteQuery`, `RemoteQueryData`, `service`/`queryResult`/`query` WS messages), `src/shared/ipc.ts` + `src/preload/index.ts` (`remote:publishService`).
  - Main: new pure `src/main/server/library-query.ts` (`searchSongHits`); `src/main/server/index.ts` (bounded-string validation, `parseRemoteQuery`, injected `RemoteQueryHandlers`, cached snapshot sent on connect + fan-out via `setServiceSnapshot`); `src/main/ipc/remote.ts` (publish handler); `src/main/index.ts` (query handlers over `listSongs`, `listBibleTranslations`, `lookupBibleReference`).
  - Renderer: `src/renderer/model/data/remote.ts` (`resolveRemoteInsertIndex`, `buildRemoteServiceSnapshot`, `publishRemoteServiceViaIpc`); `control-store.ts` `handleRemoteCommand` now async with the five new cases (stale song list refreshed once; unknown song/reference -> `Remote add rejected` toast); `ControlRoot.tsx` publishes the snapshot when `activePlaylist`/`activeServiceItemId` change.
  - Phone: new `src/remote/remote-model.ts`, `src/remote/RemoteTabs.tsx`; `src/remote/App.tsx` (tabs, `matchMedia` wide layout hides `Control` tab and keeps the rail, query promises with 10 s timeout); `src/remote/remote.css` (tab bar, deck panels, wide grid placement, rail countdown).
  - Tests: `tests/main/server/{server,library-query}.test.ts`, `tests/renderer/lib/remote-service.test.ts`, `tests/renderer/stores/remote-routing.test.ts`, `tests/renderer/remote/{remote-model,remote-app}.test.ts(x)`, `tests/e2e/m19-remote-service.spec.ts` — all written and run red first.
  - Verified: `typecheck` (node + web) 0, `lint` 0, `check:deps` (166 files, 0 cycles), `282` renderer + `116` main Vitest, `build` (`class AppFailure` count 1), full E2E `32/32`; screenshots at `390×844` (Control, Service, Song, Bible) and `1024×768` (rail + Service deck) checked.
- **Gaps Still Existing:** `[manual]` `M19-1` unverified on a real phone; uncommitted. Ticker toggle (`M14`) and FTS5 lyric search (`M15`) deferred by plan.
- **Why the Gap:** Manual checks need the operator's phone; commits wait for `"done"`.
- **Positives / What Went Well:** Reads answered in main kept the store free of query plumbing; the M18 E2E passed unchanged because the tablet rail was kept.
- **Next Steps:** Operator runs `M19-1`, reports fixes, says `"done"` to commit `feat(M19): ...`.

### 2026-12-14 17:40 +07:00 — `M19` Remote `Next Section` Button Matches `Prev`

- **Category:** Edit
- **Feature / Function:** `M19` phone remote transport row (`src/remote/remote.css`)
- **Problem / Request:** Operator asked for `Next Section` to use the same font size as `Prev`/`Next` and the same width as `Prev`.
- **Goal:** Identical `Prev` and `Next Section` boxes at every breakpoint.
- **Details:** `.remote-transport-group` is now a grid whose columns `Prev`/`Next` share through `grid-template-columns: subgrid` (phone `1fr 1.6fr`, Next Section under Prev; tablet `1fr 1.8fr 1fr`, Next Section third). `.remote-btn--group` font size and height now match `.remote-btn--transport` per breakpoint (16/54 phone, 14/44 landscape, 17→18/58 tablet/desktop) with `white-space: nowrap`. Measured Prev vs Next Section width/height: phone 140/54 = 140/54, landscape 190/44 = 190/44, tablet 222.1/58 = 222.1/58. Build + `m18` + `m19` E2E pass.
- **Gaps Still Existing:** `[manual]` `M19-1` still pending.
- **Why the Gap:** Needs the operator's phone.
- **Positives / What Went Well:** Subgrid gives exact equality instead of tuned ratios.
- **Next Steps:** Operator checks on phone, then `M19-1` and `"done"`.

### 2026-12-14 17:58 +07:00 — `M19` Remote Tablet/Desktop: Service Column + Song/Bible Prompts

- **Category:** Edit | Fix
- **Feature / Function:** `M19` phone remote wide layout (`src/remote/{App,RemoteTabs}.tsx`, `src/remote/remote.css`)
- **Problem / Request:** Operator: on tablet/desktop move Service to the left side and make Song and Bible prompts.
- **Goal:** No tabs on wide screens; Service plan always visible; Song/Bible as modal prompts.
- **Details:** Wide layout (`matchMedia`, >= 700px or phone landscape) drops the tab bar and renders `ServicePanel` in `.remote-service-col` with `+ Song` / `+ Bible` header buttons (`onOpenPrompt`). New `RemotePrompt` dialog (`role="dialog"`, closes on `Esc`, backdrop, `×`, and after an add via `onAdded`). Grid: >= 1024px `clamp(200px, 20vw, 320px) | monitor | 84px rail` (service column sticky, list scrolls); 700–1023px Service under the monitor (three columns left `Prev`/`Next Section` too narrow). Narrow service header stacks label over plan name; prompt hides the duplicate panel label. Fixed a see-through prompt: `--bg-panel` / `--bg-app` used across `remote.css` are not defined in `tokens.css`, so the prompt now uses `--bg-base`. Phone tabs unchanged. Tests: 3 new wide-layout cases in `tests/renderer/remote/remote-app.test.tsx` (red first), M19 E2E extended to `1024×768`. Verified typecheck, lint, `check:deps` (166 files, 0 cycles), `285` renderer + `116` main Vitest, build, full E2E `32/32`, screenshots at 768, 1024 (+ both prompts), 1440. Docs: `PLAN.md` M19, `TEST_CASES.md` (`M19-1`, C44, E32).
- **Gaps Still Existing:** `--bg-panel` / `--bg-app` remain undefined for the rest of the remote (panels render transparent on the browser's dark canvas, as since M18); `[manual]` `M19-1` pending.
- **Why the Gap:** Defining the tokens changes the M18 look the operator signed off; left for the operator to decide.
- **Positives / What Went Well:** Panels reused as-is in prompts via one `onAdded` prop; phone flow and M18 tests untouched.
- **Next Steps:** Operator decides on the undefined tokens, runs `M19-1`, says `"done"`.

### 2026-12-14 18:13 +07:00 — Define `--bg-app` / `--bg-panel` Token Aliases

- **Category:** Fix
- **Feature / Function:** Design tokens (`src/renderer/tokens.css`) for the wireless remote and `Settings ▸ Remote` QR placeholder
- **Problem / Request:** Operator approved defining the two tokens used since M18 but missing from `tokens.css` (remote panels and page rendered on the browser's default canvas; `.studio-remote-qr-placeholder` had no background).
- **Goal:** Remote colours match desktop Control.
- **Details:** Added a code-only alias block at the end of `src/renderer/tokens.css`: `--bg-app: var(--bg-canvas)`, `--bg-panel: var(--bg-base)` (desktop canvas and panel colours; follow light theme too). Measured in the built remote: body `rgb(13, 11, 8)`, panels `rgb(30, 27, 21)`. Build + full E2E `32/32`; screenshots at `390×844` and `1024×768` checked.
- **Gaps Still Existing:** Aliases are not FigCraft variables (no `design/presenting-app.figcraft` change); `[manual]` `M19-1` pending.
- **Why the Gap:** Operator chose to follow the implemented remote, not FigCraft.
- **Positives / What Went Well:** Alias-only fix; no component CSS changed.
- **Next Steps:** Operator runs `M19-1`, says `"done"`.

### 2026-12-14 18:14 +07:00 — `M19` Signed Off & Committed

- **Category:** Docs | Chore
- **Feature / Function:** `M19` sign-off and commit
- **Problem / Request:** Operator confirmed `M19-1` and said `"done"`.
- **Goal:** Record sign-off and commit `M19`.
- **Details:** Marked `M19-1` `[x]` and removed `M19` from Not Built (`docs/tracking/TEST_CASES.md`); `docs/tracking/STATUS.md` Done entry + `Next: M12`; `docs/tracking/PLAN-M19.md` status done; committed on `main` as `feat(M19): ...`.
- **Gaps Still Existing:** None for `M19`. Ticker toggle (`M14`) and FTS5 search (`M15`) hook into the remote later as planned.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Operator layout feedback (tabs, button sizing, prompts, tokens) landed in small verified steps.
- **Next Steps:** Run `M12` Gate Check when directed.


### 2026-12-14 18:28 +07:00 — Remote Quick-Sections Arrangement Prompt (M19 Follow-up)
- **Date & Time:** 2026-12-14 18:28 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** Wireless Remote `SECTIONS` Arrange button & `Customize Arrangement` prompt (mirrors M11 `ArrangementEditor`)
- **Problem / Request:** Before starting `M12`, user requested adding a button in the remote's quick `SECTIONS` area that opens a prompt providing the same song arrangement customization as desktop Control (`M11`).
- **Goal:** Let remote operators on phone, tablet, and desktop reorder, repeat, remove, and reset the active song's arrangement live via Control's one-way command/broadcast loop without touching the desktop computer.
- **Details:**
  - Extended `src/shared/types.ts` with `OutputArrangementSection`, `OutputDeckArrangement`, `OutputState.deckArrangement`, and `RemoteCommand` `{ type: 'setSongArrangement', slug, arrangement }`.
  - Added pure `buildOutputDeckArrangement` (`src/renderer/render/group-colors.ts`) and `reorderRemoteList` (`src/remote/remote-model.ts`).
  - Synced `deckArrangement` alongside `deckSections` in `output-store.ts` (`presentSlide` + `setDeckSections` deep-equality guard), `control-store.ts` (`presentSlideAt`), and `ControlRoot.tsx`.
  - Validated `setSongArrangement` in `src/main/server/index.ts` (`parseRemoteCommand`: bounded slug, `null` reset or 1..100 trimmed labels) and routed it in `control-store.ts` (`handleRemoteCommand`: enforces `libraryLock.readOnly`, active song slug match, and canonical section label validation before calling undoable `setSongArrangement`).
  - Added `Arrange` button in `SECTIONS` header (`.remote-sections-header`, visible only when a song deck is active) and `ArrangementPanel` inside `RemotePrompt` (`src/remote/App.tsx`, `src/remote/RemoteTabs.tsx`, `src/remote/remote.css`) supporting move up/down, drag-and-drop reorder, remove (last-section guard), `+ <Section>` append/repeat, `Reset Order`, and read-only lock disablement on both phone and wide layouts.
  - Added TDD unit/component tests (`remote-model.test.ts`, `group-colors.test.ts`, `server.test.ts`, `remote-routing.test.ts`, `remote-app.test.tsx`), Electron E2E test `E33` (`m19-remote-service.spec.ts`), and verified real screenshots at `390×844` and `1024×768`.
  - **Files touched:** `src/shared/types.ts`, `src/renderer/render/group-colors.ts`, `src/renderer/model/stores/output-store.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/ControlRoot.tsx`, `src/main/server/index.ts`, `src/remote/remote-model.ts`, `src/remote/RemoteTabs.tsx`, `src/remote/App.tsx`, `src/remote/remote.css`, `tests/renderer/remote/remote-model.test.ts`, `tests/renderer/render/group-colors.test.ts`, `tests/main/server/server.test.ts`, `tests/renderer/stores/remote-routing.test.ts`, `tests/renderer/remote/remote-app.test.tsx`, `tests/e2e/m19-remote-service.spec.ts`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `[manual]` `M19-2` awaiting operator verification on a real phone/tablet; changes are uncommitted pending operator `"done"`.
- **Why the Gap:** Manual operator sign-off and commit approval follow project workflow rules.
- **Positives / What Went Well:** Strict one-way dataflow (`OutputState.deckArrangement` down, `setSongArrangement` command up) kept live-edit safety, Control Undo/Redo, and `song.json` persistence identical to M11 with zero circular dependencies (`166` files, `0` cycles).
- **Next Steps:** Operator runs `[manual]` `M19-2` and confirms `"done"` to commit before proceeding to `M12`.


### 2026-12-14 18:45 +07:00 — Control Close Confirmation Prompt & Expected vs Unexpected Exit Guard
- **Date & Time:** 2026-12-14 18:45 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** Control window close confirmation prompt & M33 expected vs unexpected exit guard (`close-guard.ts`, `main/index.ts`, `ControlRoot.tsx`)
- **Problem / Request:** User requested a close confirmation prompt on Control so the app reliably distinguishes an expected (user-confirmed) close from an unexpected close (crash / OS kill / force-quit), deleting `session.recovery.json` only on confirmed close.
- **Goal:** Always prompt before closing the Control window (`×`, `Alt+F4`, `File ▸ Close Window`, macOS `Cmd+Q`), warn when live Output/Stage/Confidence or Wireless Remote are active, and preserve `session.recovery.json` on any unconfirmed/unexpected exit so Crash Recovery triggers accurately on relaunch.
- **Details:**
  - Created pure Rank 1 `src/main/infra/close-guard.ts` (`createCloseGuard`) managing expected close (`confirmExpectedClose`), programmatic quit (`markProgrammaticQuit`), unexpected exit (`markUnexpectedExit` on `session-end`, `powerMonitor` `shutdown`, or `render-process-gone`), and gating `shouldClearRecoveryOnExit`, `shouldRunAutoBackupOnExit`, and `shouldIgnoreRecoverySave`.
  - Added `window:confirmClose` and `window:close-requested` IPC channels (`src/shared/ipc.ts`, `src/preload/index.ts`) and renderer data helpers `subscribeWindowCloseRequested` / `confirmWindowCloseViaIpc` (`src/renderer/model/data/windows.ts`).
  - Wired `src/main/infra/windows.ts` (macOS `Cmd+Q` routes through `control_window.close()`), `src/main/ipc/recovery.ts` (suppresses late `recovery:save` once expected close is confirmed), and `src/main/index.ts` (intercepts `control_window.on('close')`, sends `window:close-requested`, and clears `session.recovery.json` + creates auto close-backup only when `close_guard` confirms expected close).
  - Added `requestAppClosePrompt` in `src/renderer/model/stores/control-store.ts` (reusing `ConfirmDangerModal` with `alwaysPrompt: true`, dynamic active Output/Stage/Confidence/Remote warning, `Stay Open` / `Close App`, and autosave flush before `confirmWindowCloseViaIpc`) subscribed in `ControlRoot.tsx`.
  - Added TDD unit tests (`tests/main/infra/close-guard.test.ts`, `tests/renderer/views/reliability.test.tsx`), updated `E29` & added `E34` (`tests/e2e/m33-reliability.spec.ts`), verified full `34/34` Electron E2E, `295` renderer + `120` main Vitest, `typecheck`, `lint`, `check:deps` (167 files, 0 cycles), `build`, and real `1440×900` Electron screenshot.
  - **Files touched:** `src/main/infra/close-guard.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/infra/windows.ts`, `src/main/ipc/recovery.ts`, `src/main/index.ts`, `src/renderer/model/data/windows.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/ControlRoot.tsx`, `tests/main/infra/close-guard.test.ts`, `tests/renderer/views/reliability.test.tsx`, `tests/e2e/m33-reliability.spec.ts`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `[manual]` `M19-2` and `M33-4` pending operator confirmation; changes uncommitted pending `"done"`.
- **Why the Gap:** Manual operator verification and explicit `"done"` precede committing per project rules.
- **Positives / What Went Well:** Pure `close-guard` state machine prevented late `recovery:save` races, kept all 34 E2E tests fast with zero hangs, and preserved `session.recovery.json` end-to-end on unconfirmed exit.
- **Next Steps:** Operator runs `[manual]` `M19-2` and `M33-4`, then says `"done"` to commit before starting `M12`.


### 2026-12-14 18:54 +07:00 — Fix Boot Self-Recovery Race Causing False Crash Banner
- **Date & Time:** 2026-12-14 18:54 +07:00
- **Category:** Fix, Test, Docs
- **Feature / Function:** Startup crash-recovery latch (`main/ipc/recovery.ts`, `main/index.ts`, `control-store.ts`, `ControlRoot.tsx`)
- **Problem / Request:** User reported `"Previous session ended unexpectedly"` banner still showing on relaunch after an expected `Close App` close.
- **Goal:** Guarantee clean relaunches never falsely show the Crash Recovery banner under slow startup hydration, React `<StrictMode>` double-effect, or Vite HMR.
- **Details:**
  - Inspected `%APPDATA%\presenting-app\session.recovery.json` and traced exact race: `ControlRoot`'s 350ms recovery-save timer fired during `initializeStudio()`'s 12 sequential IPC awaits (while `output_rev > 0` from startup settings/template hydration and `<StrictMode>` double-mounted `initializeStudio`), writing a new `session.recovery.json` (`content: { id: 'empty', lines: [] }`) that `fetchRecoverySession()` then read back as a fake crash.
  - Latched `boot_recovery_snapshot = await readRecoverySession(app_state.paths)` ONCE in `src/main/index.ts` before opening `control_window` and served that immutable boot snapshot from `recovery:get` (`src/main/ipc/recovery.ts`), cleared on `recovery:clear`.
  - Added `hasCheckedRecovery` flag in `control-store.ts` and gated both `ControlRoot.tsx`'s recovery-save `useEffect` and `saveRecoverySnapshotNow()` so renderer never writes `session.recovery.json` until startup recovery check finishes.
  - Added TDD reproduction test in `tests/renderer/views/reliability.test.tsx`, extended `E29` in `tests/e2e/m33-reliability.spec.ts` to relaunch after `Close App` and assert no recovery banner past 600ms, and recorded the lesson in `AGENTS.md`.
  - **Files touched:** `src/main/ipc/recovery.ts`, `src/main/index.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/ControlRoot.tsx`, `tests/renderer/views/reliability.test.tsx`, `tests/e2e/m33-reliability.spec.ts`, `AGENTS.md`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `[manual]` `M19-2` and `M33-4` awaiting user confirmation.
- **Why the Gap:** User needs to re-test `npm run dev` close/relaunch with the fix.
- **Positives / What Went Well:** `%APPDATA%` file timestamps + empty `content` immediately pinpointed the startup write-before-read race, and the TDD test reproduced it identically before fixing.
- **Next Steps:** Run `m33-reliability.spec.ts` E2E to verify relaunch stays clean, then user re-tests in `npm run dev`.


### 2026-12-14 18:56 +07:00 — Switch Desktop ArrangementEditor Reorder Arrows to Up/Down
- **Date & Time:** 2026-12-14 18:56 +07:00
- **Category:** Edit, Test
- **Feature / Function:** Desktop `ArrangementEditor` reorder buttons (`src/renderer/views/control/ArrangementEditor.tsx`)
- **Problem / Request:** User requested changing desktop `ArrangementEditor` reorder arrows from left/right to up/down to match the vertical chip stack and the wireless remote's arrangement prompt.
- **Goal:** Visual and label consistency (`IconChevronUp` / `IconChevronDown`, `Move <label> up` / `Move <label> down`) between desktop Control and Wireless Remote.
- **Details:**
  - Replaced `IconChevronLeft`/`IconChevronRight` and `"Move ... left/right"` labels with `IconChevronUp`/`IconChevronDown` and `"Move ... up/down"` in `src/renderer/views/control/ArrangementEditor.tsx`.
  - Added up/down button assertions in `tests/renderer/views/m11-features.test.tsx`.
  - **Files touched:** `src/renderer/views/control/ArrangementEditor.tsx`, `tests/renderer/views/m11-features.test.tsx`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Uncommitted pending user `"done"`.
- **Why the Gap:** Commits wait for operator sign-off.
- **Positives / What Went Well:** Clean 2-file change matching the vertical chip layout and remote UI.
- **Next Steps:** Verify `m11-features.test.tsx`, `typecheck`, `lint`, `build`; await user `"done"` to commit.


### 2026-12-14 19:00 +07:00 — Sign Off & Commit Remote Arrangement Prompt + Control Close Prompt
- **Date & Time:** 2026-12-14 19:00 +07:00
- **Category:** Docs, Chore
- **Feature / Function:** `M19-2` & `M33-4` sign-off and commit
- **Problem / Request:** User confirmed `"done"` after verifying remote arrangement prompt, Control close confirmation prompt (with boot recovery latch fix), and desktop `ArrangementEditor` up/down arrows.
- **Goal:** Mark manual checks `[x]` and commit cleanly before implementing media loop toggle.
- **Details:**
  - Marked `M19-2` and `M33-4` `[x]` in `docs/tracking/TEST_CASES.md`.
  - Committed all changes via Conventional Commit (`feat(remote,reliability): add remote arrangement prompt and control close guard`).
  - **Files touched:** `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** None.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Clean verification cycle with zero regressions across 416 unit tests and 34 E2E tests.
- **Next Steps:** Implement per-media loop toggle in media right-click `<ContextMenu>`.


### 2026-12-14 19:10 +07:00 — Per-Media Loop Playback Toggle in Right-Click Context Menu
- **Date & Time:** 2026-12-14 19:10 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** Per-media `Loop Playback` checkbox in `MediaTab` and `ServicePanel` right-click `<ContextMenu>`
- **Problem / Request:** User requested a right-click option on media items to choose whether a media item loops or plays once.
- **Goal:** Persist per-media `loop` preference in `media.json` (video default `true`, audio default `false`, images excluded), expose `Loop Playback` checkbox in `MediaTab` & `ServicePanel` right-click menus, and update live playing video/audio seamlessly without restarting.
- **Details:**
  - Added optional `loop?: boolean` on `MediaRecord` and `AudioState`, plus pure `resolveMediaLoop` helper (`src/shared/types.ts`).
  - Added `setMediaItemLoop` in `src/main/services/media.ts` (and preserved `loop` across `transcodeMediaItem`), `media:setLoop` IPC (`src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/ipc/media.ts`), and `setMediaLoopViaIpc` (`src/renderer/model/data/media.ts`).
  - Updated `src/renderer/render/output-diff.ts` (`areBackgroundsEqual`) so live `loop` changes update `<video loop>` in-place without triggering a background fade or restarting from `0:00`.
  - Wired `setMediaItemLoop`, `presentMediaBackground`, `playMediaAudio` (`control-store.ts`), `<audio loop>` + `onEnded` idle reset (`ControlRoot.tsx`), per-slide background drops (`SlidesPanel.tsx`), and `Loop Playback` checkbox + `LOOP`/`VID`/`AUD · LOOP` badges + preview `loop` binding (`MediaTab.tsx`, `ServicePanel.tsx`).
  - Added TDD unit/component tests (`tests/main/services/media.test.ts`, `tests/renderer/views/media-playlists.test.tsx`); verified `typecheck`, `lint`, `check:deps` (167 files, 0 cycles), `297` renderer + `121` main Vitest, `build`, and `m5-media-playlists.spec.ts` E2E.
  - **Files touched:** `src/shared/types.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/services/media.ts`, `src/main/ipc/media.ts`, `src/renderer/render/output-diff.ts`, `src/renderer/model/data/media.ts`, `src/renderer/model/stores/control-store.ts`, `src/renderer/views/control/ControlRoot.tsx`, `src/renderer/views/control/MediaTab.tsx`, `src/renderer/views/control/ServicePanel.tsx`, `src/renderer/views/control/SlidesPanel.tsx`, `tests/main/services/media.test.ts`, `tests/renderer/views/media-playlists.test.tsx`, `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `[manual]` `M5-4` pending user verification; changes uncommitted pending `"done"`.
- **Why the Gap:** Manual operator sign-off precedes committing.
- **Positives / What Went Well:** Dropping `loop` from `areBackgroundsEqual` lets operators toggle looping mid-video on air with zero flicker or restart.
- **Next Steps:** Operator runs `[manual]` `M5-4` and says `"done"` to commit before `M12`.


### 2026-12-15 06:57 +07:00 — Sign Off & Commit Per-Media Loop Playback Toggle (`M5-4`)
- **Date & Time:** 2026-12-15 06:57 +07:00
- **Category:** Docs, Chore
- **Feature / Function:** `M5-4` sign-off, `M33-4` grouping cleanup in `TEST_CASES.md`, and commit
- **Problem / Request:** User confirmed `M5-4` checked, asked to move `M33-4` into the `M33` section in `TEST_CASES.md`, and commit.
- **Goal:** Keep manual test groupings accurate and commit the per-media `Loop Playback` toggle cleanly.
- **Details:**
  - Marked `M5-4` `[x]` and moved `M33-4` under `### M33` in `docs/tracking/TEST_CASES.md`.
  - Committed via Conventional Commit (`feat(media): add per-media loop playback toggle in context menus`).
  - **Files touched:** `docs/tracking/TEST_CASES.md`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** None.
- **Why the Gap:** N/A
- **Positives / What Went Well:** Clean sign-off and tidy tracker organization ahead of `M12`.
- **Next Steps:** Proceed to `M12` (Multi-Screen Audience Outputs) when directed.


### 2026-12-15 07:32 +07:00 — Redesign README.md with Studio Hero SVG, Live Screenshots & Structured Showcase
- **Date & Time:** 2026-12-15 07:32 +07:00
- **Category:** Docs, Add, Edit
- **Feature / Function:** Repository `README.md` and `docs/media/` visual showcase assets
- **Problem / Request:** User asked to make `README.md` more attractive, citing `Prithvi-Web/TreeMap-Disk-Visualizer/blob/main/README.md` as visual/structural inspiration; the existing `README.md` was also outdated (still showing pre-implementation `M0` status).
- **Goal:** Upgrade `README.md` to a high-craft studio landing page matching `presenting-app`'s warm-dark/amber design system, accurate Phase 3 progress (`23/29` MVP milestones), real dark/light app screenshots, and scannable feature/safety/roadmap sections.
- **Details:**
  - Created custom vector assets in `docs/media/` using exact `src/renderer/tokens.css` palette (`#0D0B08`, `#1E1B15`, `#EC9C14`, section colors): `docs/media/hero.svg` (brand wordmark + miniature Control Studio console) and `docs/media/divider.svg` (precision amber studio divider), validated with `xml.dom.minidom` and visually inspected via rendered Chromium PNGs.
  - Captured 6 real screenshots from the built Electron app (`out/main/index.js`) and standalone LAN Remote SPA into `docs/media/`: `studio-dark.png`, `studio-light.png` (paired via `<picture media="(prefers-color-scheme: dark)">`), `bible-bin.png`, `slide-editor.png`, `stage-mode.png`, and `remote-console.png`.
  - Rewrote `README.md` with hero banner, `shields.io` CTA/platform/stack badges, `<kbd>` jump navigation, 3-column value proposition strip, theme-aware hero screenshot, 2×2 showcase grid, 10-row Studio Capabilities table, Quick Start with collapsible Build/Test/FigCraft blocks, Wireless LAN Remote guide, Architecture Invariants, Live-Service Safety list, accurate Phase 0–3 + collapsible Post-MVP roadmap, Documentation map, and footer CTAs.
  - **Files touched:** `README.md`, `docs/media/hero.svg`, `docs/media/divider.svg`, `docs/media/studio-dark.png`, `docs/media/studio-light.png`, `docs/media/bible-bin.png`, `docs/media/slide-editor.png`, `docs/media/stage-mode.png`, `docs/media/remote-console.png`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Changes are uncommitted pending user review and `"done"` confirmation.
- **Why the Gap:** Commits happen only after user review/approval per repository workflow.
- **Positives / What Went Well:** Driving the built Electron app with Playwright captured authentic, pixel-accurate dark/light Control Studio, Bible Bin, Rich Slide Editor, Stage Layout, and LAN Remote screenshots in 12 seconds with consistent 16:10 proportions.
- **Next Steps:** User reviews `README.md` and `docs/media/` visuals and requests tweaks or says `"done"` to commit.


### 2026-12-15 07:35 +07:00 — Remove Miniature Console Preview from README Hero SVG
- **Date & Time:** 2026-12-15 07:35 +07:00
- **Category:** Docs, Edit
- **Feature / Function:** `docs/media/hero.svg` README top banner
- **Problem / Request:** User asked to remove the miniature UI preview from the top hero thumbnail (`docs/media/hero.svg`).
- **Goal:** Keep the top banner clean and typographic so the real dark/light studio screenshot directly below takes visual focus without duplication.
- **Details:**
  - Removed the right-hand miniature Control Studio illustration from `docs/media/hero.svg` and refactored it into a compact `1280×310` centered studio banner (eyebrow dots + label, wordmark, tagline, capabilities line, and `Quick Start` / `npm run dev` pills).
  - Validated with `xml.dom.minidom`, rendered in Chromium, caught and fixed tight eyebrow dot-to-text spacing, and re-verified the render.
  - **Files touched:** `docs/media/hero.svg`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** Changes remain uncommitted pending user `"done"` sign-off.
- **Why the Gap:** Commits wait for explicit user approval.
- **Positives / What Went Well:** Rendering the SVG after edit caught the tight dot-to-text spacing immediately.
- **Next Steps:** User reviews updated banner and requests tweaks or says `"done"` to commit.

### 2026-12-15 11:31 +07:00 — Rename the four timers, names saved
- **Date & Time:** 2026-12-15 11:31 +07:00
- **Category:** Feature, Test
- **Feature / Function:** Bottom Bin Timers tab (M10), side-by-side mark 32
- **Problem / Request:** Timers could not be renamed from the UI and names were lost on restart.
- **Goal:** Double-click or right-click a timer to rename it; keep the name across restarts.
- **Details:** Optional `timerNames` map in `settings.library.json`; name trimmed, 1 to 40 characters,
  empty restores the default. Files: `src/shared/timer-names.ts` (new), `src/shared/types.ts`,
  `control-store.ts`, `TimersTab.tsx`, `stage-mode.css`, `src/main/services/settings.ts`, tests in
  `tests/renderer/lib/timer-names.test.ts` (new), `stage-timers.test.tsx`, `settings.test.ts`.
- **Gaps Still Existing:** `test:e2e` not run.
- **Why the Gap:** The operator checked the rename by hand (`M10-3`) and waived e2e.
- **Positives / What Went Well:** Tests written first and seen failing; 302 and 122 tests,
  typecheck, lint and check:deps pass.
- **Next Steps:** None for the rename.

### 2026-12-15 12:30 +07:00 — Side-by-side UI parity marks (Marks 4–9, 11–12, 15, 17, 20–21, 23, 25–26, 31)
- **Date & Time:** 2026-12-15 12:30 +07:00
- **Category:** UI/UX, Refactor, Test
- **Feature / Function:** Control Studio UI parity with `presenting-app-rs` (`PLAN-marks.md` Steps 3, 5, 6)
- **Problem / Request:** Align React UI with `MARKS.md` across Timers, Stage Mode, Service Plan badges, Inspector, Songs table, Edit Mode, and UI Gallery.
- **Goal:** Visual and structural parity with `presenting-app-rs` across all marked screens.
- **Details:**
  - Moved Quick Presets (`05:00`, `10:00`, `15:00`, `Target 10:30 AM`) into `TimersTab.tsx` and removed the bottom Countdown bar from `StageMode.tsx` & `stage-mode.css`; updated `tests/renderer/views/stage-timers.test.tsx`.
  - Updated `studio.css`, `InspectorPanel.tsx`, `edit-mode.css`, `ElementProps.tsx`, `UiGalleryRoot.tsx` for Service Plan badges (Mark 4), borderless Groups rows (Mark 5), borderless selected collection row (Mark 6), `26px` `bg-surface` search input (Mark 7), flat `32px` Songs table rows (Mark 8), `30px` Arrangement rows (Mark 11), full-width `Edit Properties…` (Mark 12), compact Font/Weight row (Mark 20), `40px` Stage item rows (Mark 23), and stacked UI Gallery sections (Mark 25).
  - Updated `SlidesPanel.tsx` & `studio.css` to a two-row Slides header (Mark 9), `EditMode.tsx` `Default For` to a `Select` dropdown (Mark 15), `ElementProps.tsx` & `StageMode.tsx` align buttons to Tabler icons (Mark 17), and always-visible `Apply to Live Output` in template mode (Mark 21).
  - **Files touched:** `src/renderer/views/control/{StageMode.tsx,stage-mode.css,TimersTab.tsx,studio.css,InspectorPanel.tsx,edit-mode.css,ElementProps.tsx,SlidesPanel.tsx,EditMode.tsx}`, `src/renderer/views/gallery/UiGalleryRoot.tsx`, `tests/renderer/views/stage-timers.test.tsx`, `docs/tracking/WORKLOG.md`
- **Gaps Still Existing:** `test:e2e` not run; changes remain uncommitted pending user `"done"`.
- **Why the Gap:** Commits wait for explicit user `"done"` sign-off.
- **Positives / What Went Well:** `typecheck`, `lint`, `check:deps`, `test:renderer` (46 files, 302 tests), `test:main` (29 files, 122 tests), and `build` + 21 Electron screenshots all passed cleanly.
- **Next Steps:** Review side-by-side screenshots and say `"done"` to commit.

### 2026-12-16 16:33 +07:00 — Pull `M15` Ahead of `M12` & Open `M15` Gate Check
- **Date & Time:** 2026-12-16 16:33 +07:00
- **Category:** Decision, Docs
- **Feature / Function:** `M15` — Instant Full-Text Search (SQLite FTS5)
- **Problem / Request:** Operator requested pulling `M15` (song lyric-body + presentation FTS5 search) ahead of `M12` and running the `M15` Gate Check.
- **Goal:** Reorder Phase 3 (`M15 → M12 → M13 → M14 → M33.4 → M42`) in tracking/spec docs and confirm `M15` scope, checks, and non-focus boundaries before coding.
- **Details:** Updated [STATUS.md](docs/tracking/STATUS.md), [PHASES.md](docs/specs/PHASES.md), and [PLAN.md](docs/specs/PLAN.md) to place `M15` as the next Phase 3 milestone; verified all Phase 3 `[manual]` items from completed milestones (`M18-1`..`M18-2`, `M19-1`..`M19-2`) are checked off in [TEST_CASES.md](docs/tracking/TEST_CASES.md).
- **Gaps Still Existing:** `M15` implementation awaits operator `"go"` on the Gate Check.
- **Why the Gap:** Gate Check precedes coding per milestone workflow.
- **Positives / What Went Well:** Existing `libraryDb` path (`paths.ts`), `library.sqlite` backup exclusion (`backup.ts`), and `unicode61 remove_diacritics 2` SQLite infra (`db.ts`) are already in place.
- **Next Steps:** Wait for operator confirmation on the `M15` Gate Check before starting TDD implementation.

### 2026-12-16 16:54 +07:00 — `M15` Implementation: Instant Full-Text Search (SQLite FTS5)
- **Date & Time:** 2026-12-16 16:54 +07:00
- **Category:** Feature, Test, Docs
- **Feature / Function:** `M15` — Instant Full-Text Search (`library.sqlite` FTS5, Control search, `M19` Remote search)
- **Problem / Request:** Operator approved the `M15` Gate Check (`"go"`) to enable searching songs by lyric body (and presentations by slide text) with diacritic/case folding.
- **Goal:** Build `library.sqlite` FTS5 indexing, incremental updates, startup sync, manual rebuild, `/` & `Ctrl/Cmd+F` focus shortcuts, and `M19` Remote lyric search.
- **Details:**
  - Added `SearchItemKind`, `SearchLibraryHit`, `SearchLibraryResponse`, `RebuildSearchIndexResult`, `SEARCH_QUERY`, `SEARCH_REBUILD` (`src/shared/types.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`).
  - Built `src/main/services/search.ts` (Rank 3: `unicode61 remove_diacritics 2`, NFC-normalized prefix MATCH queries, BM25 + title-prefix ranking, `shared/lyrics` clean body extraction, incremental upsert/delete, `syncSearchIndex`, `rebuildSearchIndex`, corrupt-DB auto-recovery, and `searchRemoteSongs`).
  - Wired incremental hooks into `src/main/services/storage.ts` and `src/main/services/presentations.ts`; added `src/main/ipc/search.ts` and startup/relocate sync + remote FTS5 query in `src/main/index.ts`.
  - Wired debounced FTS5 filtering in `library-filters.ts`, `presentations.ts`, `songs.ts`, `SongsTab.tsx`, `PresentationsTab.tsx`, `/` & `Ctrl/Cmd+F` focus in `ControlRoot.tsx`, and `Rebuild Search Index` in `SettingsModal.tsx`.
  - Added TDD suites `tests/main/services/search.test.ts` (6), `library-filters.test.ts` + `presentations.test.ts` FTS ranking assertions, and `tests/e2e/m15-search.spec.ts` (1).
  - Updated `docs/tracking/TEST_CASES.md`, `docs/tracking/STATUS.md`, and `docs/tracking/WORKLOG.md`.
- **Gaps Still Existing:** Full E2E suite (`npm run test:e2e`) was not run end-to-end (only `m15-search.spec.ts` ran); `[manual]` `M15-1`..`M15-2` await operator verification.
- **Why the Gap:** Targeted `m15-search.spec.ts` ran for fast feedback; `[manual]` checks require human operator testing.
- **Positives / What Went Well:** TDD red-to-green caught `readJsonFile` 3-arg signature and `Presentation.sections` structure immediately; `typecheck`, `lint`, `check:deps` (170 files, 0 cycles), `303` renderer + `128` main Vitest, `build`, and `m15-search.spec.ts` all passed.
- **Next Steps:** Operator runs `npm run dev` to verify `M15-1`..`M15-2`, reports any tweaks, or says `"done"` to commit `M15`.

### 2026-12-16 17:40 +07:00 — Fix: Slides Grid Default Template Not Shown on Initial App Open
- **Date & Time:** 2026-12-16 17:40 +07:00
- **Category:** Fix, Test
- **Feature / Function:** `SlidesPanel.tsx` & `control-store.ts` (`initializeStudio`)
- **Problem / Request:** Different default template (`settings.library.defaultTemplates`) or deck `defaultTemplate` was not shown on lyric thumbnails in grid mode on initial app open until clicking a lyric slide.
- **Goal:** Render grid thumbnails with the active deck's resolved template immediately on startup without requiring a slide click.
- **Details:**
  - `SlidesPanel.tsx` previously read `useOutputStore((s) => s.outputState.template)`, which stays `DEFAULT_TEMPLATE` until `presentSlideAt` runs. Updated `SlidesPanel.tsx` to resolve `activeTemplateOverrideId ?? settings.library.defaultTemplates[contentType]` against `control-store.templates` (falling back to `outputState.template`).
  - Reordered `initializeStudio` in `control-store.ts` to call `loadTemplates()` before `loadPlaylists()` so templates are loaded when the initial playlist/song opens.
  - Added TDD test `renders_grid_thumbnails_with_default_content_template_before_any_slide_is_clicked` in `tests/renderer/views/slides-preview.test.tsx`.
- **Gaps Still Existing:** Full `test:renderer` / `test:e2e` not re-run after this 2-file fix (`slides-preview.test.tsx`, `typecheck`, `lint`, `check:deps` all passed).
- **Why the Gap:** Targeted verification after the small fix; operator can verify in `npm run dev` before committing.
- **Positives / What Went Well:** TDD test reproduced the exact null-element failure and turned green immediately after the fix.
- **Next Steps:** Operator checks `npm run dev` on startup and says `"done"` to commit.

### 2026-12-16 17:43 +07:00 — Plan: Startup Last-Item Restore & Blank Service Plan Option
- **Date & Time:** 2026-12-16 17:43 +07:00
- **Category:** Docs, Decision
- **Feature / Function:** Startup restore (`control-store.ts`, `MachineSettings.lastServiceItemId`, `reopenLastOnStartup`)
- **Problem / Request:** Operator requested a plan to automatically show the last active item on clean startup (except after unexpected close, which uses crash recovery) while remaining configurable to open a blank Service Plan.
- **Goal:** Document exact types, startup ordering (`getRecoverySession` before `loadPlaylists` auto-reopen), and TDD steps in [PLAN-startup-restore.md](docs/tracking/PLAN-startup-restore.md).
- **Details:** Verified existing `MachineSettings.lastPlaylistId`, `LibrarySettings.reopenLastOnStartup`, `loadPlaylists()`, and `getRecoverySession()` in `control-store.ts` and `SettingsModal.tsx`; wrote `docs/tracking/PLAN-startup-restore.md`.
- **Gaps Still Existing:** Implementation awaits operator approval (`"go"`).
- **Why the Gap:** Plan review precedes implementation.
- **Positives / What Went Well:** Existing `lastPlaylistId`, `reopenLastOnStartup`, and `M33` crash recovery snapshot already provide the foundation.
- **Next Steps:** Wait for operator confirmation on [PLAN-startup-restore.md](docs/tracking/PLAN-startup-restore.md) before starting TDD.

### 2026-12-16 17:47 +07:00 — Fix: FontPicker Keeps Built-In Fonts on Top and in Full List
- **Date & Time:** 2026-12-16 17:47 +07:00
- **Category:** Fix, Test
- **Feature / Function:** `FontPicker.tsx` (M11 / ElementProps font family selector)
- **Problem / Request:** Device system fonts were already read by `src/main/infra/fonts.ts`, but `FontPicker.tsx` excluded built-in fonts from the full alphabetical list.
- **Goal:** Keep built-in offline fonts pinned at the top (`<name> (Bundled)`) while also listing them in the full alphabetical list alongside installed device fonts.
- **Details:** Updated `FontPicker.tsx` to emit pinned built-in options with a `pinned:` value prefix (keeping Radix `Select` keys unique) followed by the merged, alphabetically sorted full list of built-in + installed OS fonts, stripping `pinned:` on change. Added TDD test `pins_bundled_fonts_on_top_and_also_includes_them_in_the_full_alphabetical_list` in `tests/renderer/views/m11-features.test.tsx`.
- **Gaps Still Existing:** Full `test:renderer` / `test:e2e` not re-run after this 1-file UI edit (`m11-features.test.tsx` 5/5 passed; `typecheck` + `lint` running).
- **Why the Gap:** Targeted verification on the changed component.
- **Positives / What Went Well:** Confirmed Windows registry font discovery (`HKLM`/`HKCU`) already works and `mergeFontFamilies` unit tests stay intact.
- **Next Steps:** Operator verifies FontPicker in `npm run dev` and says `"done"` to commit (and `"go"` for `PLAN-startup-restore.md` if ready).
