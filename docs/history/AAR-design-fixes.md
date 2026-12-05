# AAR: FigCraft design review fixes

**Event**: Apply review fixes 1, 2, 3, 5, 6 to `design/presenting-app.figcraft` and `DESIGN.md` ([plan](PLAN-design-fixes.md))
**Date**: 2026-12-05
**Participants**: user (approval), Claude (review, script, renders)

## 2026-12-05 — Milestone: fixes applied

### 1. What was expected
- Goal: amber means on air; contrast meets PRODUCT.md floors; every screen shows the same live slide;
  no internal names in UI copy.
- Plan: generate one `figcraft-cli run` script from an inspect dump, run it on a scratch copy, render,
  copy over the unchanged original, update DESIGN.md.
- Success: renders show neutral selection, amber live; variables list has `select/*`, `accent/text`,
  Dark `text/muted` = n400; all counters 12; no `M10`/`Fractional`/`machine`/`Grp` strings.
- Assumptions: screens are plain frames (verified); the CLI resolves `$ref` ids of new variables (held).

### 2. What happened
| Time | Event |
|------|-------|
| 18:17 | Other sessions idle; original unchanged since 17:58:07 |
| 18:20 | Script generated: 43 selection roots, 39 amber texts, 47 canvases |
| 18:21 | Run 1: 54/54 steps ok; Palette Current Slide missed (stroke-only) → match widened |
| 18:22 | Render: preview credit truncated (`CCLI #22`) |
| 18:23 | Credit shortened on Output + preview; run 2: 55/55 ok; renders clean |
| 18:24 | Copied over original; MCP reload: 152 variables |
| 18:26 | DESIGN.md §2.1, §4.2 and WORKLOG updated |

| Expected | Actual | Gap |
|----------|--------|-----|
| One script run | Two runs | Stroke-only selection + credit overflow |
| Remote frame rendered by name | CLI `--node` picked a same-named text layer | Checked via MCP screenshot by id |

### 3. Why the difference
| Problem | Root cause |
|---------|-----------|
| Missed selection layer | Match keyed on `accent/subtle` fill only |
| Credit overflow | Preview canvases are not scaled copies of Output; text keeps its own size and width |
| Wrong export | `figcraft-cli export --node` matches the first layer with that name |

Went well: scratch copy + render before copy kept the source file clean; generated script beat ~300 hand calls.

### 4. Next
| Action | Owner | By when |
|--------|-------|---------|
| Choose section-strip, duplicate-control, mono-label options | user | before `M0.2` |
| Sync `select/*`, `accent/text`, `text/muted` to `tokens.css` | Claude | `M0.2` |

**Key takeaways**
1. Key bulk rebinds on every binding a role uses (fill and stroke), not one.
2. Render after any text change inside a preview canvas; it does not scale.
3. Export frames by id (MCP screenshot) when names repeat.
