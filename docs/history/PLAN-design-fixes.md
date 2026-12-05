# Plan: FigCraft design review fixes
Date: 2026-12-05. Status: done

Goal: apply review fixes 1, 2, 3, 5 and 6 (Preview == Output, amber only for live, contrast, consistent
demo content, no internal names in UI copy) to `design/presenting-app.figcraft` and `DESIGN.md`.
Done when: renders of `04 Screens` show (a) preview, thumbnails and Output with the same background,
ticker and credit; (b) selected rows/chips/tabs neutral, live items amber; (c) the variable list shows
`text/muted` Dark = `neutral/400`, new `select/bg`, `select/border`, `accent/text`; (d) every screen
says slide 2 of 12 with the same lyric; (e) no `M10`, `Fractional`, `settings.machine.json`,
`Machine + Library`, `Grp` strings remain.
Constraints: `.figcraft` is the single source (D16); edit with `figcraft-cli run` on a scratch copy,
render, then copy over; file must be unchanged (17:58:07, 249,375 bytes) before the copy.

Facts:
- Screens are plain frames, not instances: verified by `inspect_document` (no mainComponent on rows).
- Selection layers bind `accent/subtle` (VariableID:92) fill + `accent/default` (89) stroke: verified.
- Contrast: n500 on n700 2.29, n400 on n700 4.04, amber 600 on white 3.19, amber 700 on white 5.02:
  verified (WCAG formula, python).
- Media bin shows `DuskWorship.mp4` LIVE and the editor background is `Dusk.mp4`: the navy gradient
  is the live background, so black thumbnails/preview are the wrong side: verified (screenshots).
Decisions:
- Thumbnails and preview take Output's gradient (not Output → black): the design story says Dusk is
  live. Switch if the user wants a plain black demo template.
- Live slide 2 = "I once was lost, but now am found / Was blind, but now I see"; slide 1 keeps the
  first two lines. Removes the slide 1/2 duplicate with the fewest section changes.
- Dark `text/muted` → `neutral/400` everywhere, not a second muted token: one change, passes 3:1 on
  every surface (min 4.04 on n700).
- `accent/text` token (Dark amber-dim 500, Light amber 700) for amber text: Dark unchanged, Light
  passes 4.5.
- Primary buttons, App icon, toggles and the focus ring stay amber.
Left out:
- Section header strips (item 4), duplicate controls (7), mono overuse (8): need user choices.
- List-view grouping (9 slides, chorus of 3) still differs from the grid's 12.
- Pages 01-03 audit beyond the shared names below; tokens.css (no code yet).

## Steps
- [x] 1. Generate `scratchpad/fix.json` from the inspect dump (python, `gen_fix.py`).
- [x] 2. `figcraft-cli run --in design/presenting-app.figcraft fix.json --out scratch/fixed.figcraft`; all steps ok.
- [x] 3. Render `04 Screens` frames from the scratch file; check (a)-(e) by eye and by text grep.
- [x] 4. Re-check the original's mtime/size, copy scratch over it, reload in MCP.
- [x] 5. Update `DESIGN.md` §2.1, §4.2 rows; add WORKLOG entry; AAR.

Stop and ask if: the run fails twice; the original changed on disk; a render shows overflow that
needs layout changes.
