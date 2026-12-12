# DESIGN.md

The **visual & interaction design** specification for `presenting-app`.
- [AGENTS.md](../../AGENTS.md) — architecture & workflow ("what & why")
- [CONVENTION.md](CONVENTION.md) — coding standards ("how to write code")
- [DEPENDENCIES.md](DEPENDENCIES.md) — module rank & import DAG ("what imports what")
- **DESIGN.md (this file)** — visual language, **FigCraft** source-of-truth workflow, workspace anatomy, desktop context-menu spec, design tokens, and the `views/ui/` primitive library.

---

## 1. Authoritative Design Tooling: FigCraft (Not Cloud Figma)

We do **not** use cloud Figma. Our design system and all screen layouts live **100% offline in git** inside **[`design/presenting-app.figcraft`](../../design/presenting-app.figcraft)**, authored and inspected with **FigCraft** (`figcraft-cli` on PATH, or `.tools/figcraft-cli.exe`, gitignored). That `.figcraft` file is the single source of truth: tasks "Verify & sync" from it, never re-create it.

### FigCraft Workflow Rules
1. **Single Source of Truth**: Variables/tokens in `design/presenting-app.figcraft`, this document (`DESIGN.md`), and CSS custom properties in `src/renderer/tokens.css` must stay 1:1 synchronized (`group/name` in FigCraft `codeSyntax.WEB` → `--group-name` in `tokens.css`). Never hardcode raw hex or pixel magic numbers in feature components.
2. **Design Before Building UI**: Before implementing a new screen, modal, or workspace panel, inspect or create its frame in `design/presenting-app.figcraft` using FigCraft's MCP server (`figcraft-cli mcp` / `figcraft-cli mcp --attach <port>`) or CLI (`figcraft-cli info`, `design_context`, `inspect.code` for React, `screenshot` / `figcraft-cli render`).
3. **Component & Code Connect Discipline**:
   - Repeated UI controls are FigCraft **Component Sets** (`Property=Value` variants, Auto-Layout everywhere — never manual `x/y` inside components; use `hug` / `fill` / `fixed` sizing and `instanceSwap` properties for icons).
   - Map `views/ui/*` React primitives to FigCraft components in **`figcraft.connect.json`** (`figcraft-cli connect publish design/presenting-app.figcraft --mappings figcraft.connect.json`) so `design_context` and Developer Mode emit real `<Button />`, `<IconButton />`, `<Select />` JSX calls.
4. **Pages inside `design/presenting-app.figcraft`**:
   - `01 Tokens & Typography` — color ramps, semantic Dark/Light variable swatches, spacing/radius/shadow scales, bundled font specimens.
   - `02 Primitives` — all 22 `views/ui/` component sets in every variant & state (including `ContextMenu` & `Menubar`).
   - `03 Workspace Panels` — `TitleBar`, `LibraryPanel`, `ServicePanel`, `SlidesGrid`, `QuickSlideBar`, `PreviewPanel`, `BottomBin`, `Inspector` tabs, empty/loading/error states.
   - `04 Screens` — full-window frames: Control (`Show` mode Dark/Light/List/Timers, `Rich Slide Editor` mode, `Stage` layout mode; `Edit` template mode added in `M9`), Audience `Output`, `Stage`, `Confidence`, `Settings` modal, and `Wireless Remote` mobile frames (`Wireless Phone Remote` with a `+ Add` button on its Service Plan header; `Add Song` and `Add Bible Verse` sheets for the M19 add-to-service flow).

---

## 2. Design Language & Workspace Anatomy

### 2.1 Visual Identity
- **Dark-first studio instrument** (warm-gray neutral surfaces `#0D0B08` → `#2B2622` so the screen doesn't glow in a dark sound booth), with **full Light-theme parity** (`:root[data-theme="light"]`).
- **Accent = Amber / Gold (`#F59E0B` / `#EC9C14` dim) = on air.** Reserved for live state (live slide ring, `LIVE` badges, active outputs and layers, running timers), primary action buttons, and keyboard focus rings (`--ring-focus`). Selection, active tabs, and mode switches use the neutral `select/*` tokens, so a selected item never looks live.
- **Two surfaces, one token file**: Operator UI binds semantic theme tokens (`--bg-*`, `--text-*`, `--border-*`); Audience/Stage/Confidence canvases and thumbnails bind **theme-independent `--display-*` tokens** so flipping Control to Light mode never alters how slides look on the projector (**Preview == Output**).

### 2.2 Integrated Studio Shell (ProPresenter 7 Style in MVP → Dockable in `M38.2`)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ [Icon] File  Edit  View  Presentation  Window  Help    [Show | Edit | Stage]  [Out][Stg] [─ □ ✕] │ <- Integrated Dark TitleBar (36px)
├────────────────────┬───────────────────────────────────────────────┬─────────────────────┤
│ LIBRARIES          │ [Search /] [Quick Slide…]       [Grid | List] │ LIVE PREVIEW (16:9) │
│ ├ Songs            │ ┌──────────┐ ┌──────────┐ ┌──────────┐        │ ┌─────────────────┐ │
│ ├ Presentations    │ │ 1 Verse 1│ │ 2 Verse 1│ │ 3 Chorus │        │ │                 │ │
│ ├ Smart Filters    │ │  lyrics  │ │  lyrics  │ │  lyrics  │        │ │   OutputView    │ │
│ │ (song/deck list) │ └──────────┘ └──────────┘ └──────────┘        │ └─────────────────┘ │
├────────────────────┤                                               │ [‹] [Next ›] [»] [🔒]│
│ SERVICE PLAN       │                                               │ [Prog][Blk][Clr][Lg]│
│ ├ Pre-Service      ├───────────────────────────────────────────────┤ Clears: [Bg][Txt]…  │
│ ├ Amazing Grace    │ ▼ BIN: [Media] [Bible] [Audio] [Templates] [Timers]├─────────────────────┤
│ ├ Sermon Deck      │  (Collapsible bottom bin — scripture, media,    │ [Groups | Meta | …] │
│ └ Benediction      │   audio, timers/countdown/clock adjust, tmpl)  │  Inspector / Props  │
└────────────────────┴───────────────────────────────────────────────┴─────────────────────┘
```

- **Panel Modularity Rule (Prepares `M38.2` Dockable Panels)**: Every leaf panel (`Service`, `Slides`, `Preview`, `Inspector`, `Songs`, `Presentations`, `Media`, `Bible`, `Audio`, `Templates`, `Timers`) must be built as a self-contained panel registered in `PanelRegistry` (`BottomBin` only composes its tabs) (no hardcoded viewport coordinates; uses flex/container sizing). In MVP (`M1`), `WorkspaceLayout` mounts them in the ProPresenter 3-column + collapsible bottom-bin split; **`M9.1` Workspace Layout v2** (designed for operator evaluation in `design/presenting-app.figcraft` `04 Screens`: `#4441` Media Full-Width, `#4887` Songs Tab, `#5333` Presentations Tab) moves `Service Plan` to full-height Top-Left, splits `Songs` and `Presentations` into separate Bottom Bin tabs, and spans `BottomBin` 100% edge-to-edge left-to-right; in `M38.2`, a full OBS/Adobe/VS Code dock-tree & floating-window host renders the exact same panels.
- **Section-Grouped Lyrics (`Grid` & `List` Modes)**:
  - **Grid mode (`SlidesGrid`)**: Continuous dense slide grid where every card carries a **thin 3–4px top color strip** (`Primitives/section/*`) above a dark neutral card header (`bg/surface`), matching List view restraint so the amber `LIVE` ring stands out; the section text marker (`Verse 1`, `Chorus`, `Bridge`) appears **only on the first slide of each section group** (continuation slides show only the slide number and optional `LIVE` badge).
  - **List mode (`SlidesList`)**: Slides grouped inside color-coded Section Group cards with a single shared header above `# · Lyrics · Status` rows. (Code layer `content` = UI "Slide".)
  - **Inspector & Control Deduplication**: Keep compact arrangement/section-jump pills in the `SlidesGrid` header (`V1 · CH · V2 · BR`); render Right Inspector tabs (`Groups | Metadata | Overlays`) as real switched single-panel tabs (`Groups` edits section types/arrangement rather than duplicating the jump strip); clearly distinguish Show-State `Clear` vs layer-clear `Clear All`.
- **ProPresenter-Style Media Bin (`BottomBin — MediaTab`)**: Left Media Playlists sidebar (`All Media`, `Backgrounds`, `Foregrounds`, `Stills & Logos`, `Outside Folder`) + edge-to-edge 16:9 visual thumbnail grid with `LIVE` / `PREVIEW` / FFmpeg transcode indicators + dismissible single-click scrubbable preview strip. Default click action is **single-click Preview, double-click Show**, configurable in `Settings ▸ Media` (`settings.mediaClickBehavior`).
- **Timers / Countdown / Clock Bin (`BottomBin — TimersTab`)**: Dedicated bottom-bin tab listing active Countdown, Countdown-to-Time, Elapsed, and System Clock items with independent `Out` / `Stg` display visibility toggles on the left, paired with a live Adjust Display pane on the right (mode switch, duration, `-1m / +1m / +5m` nudges, overlay placement, `Output`/`Stage`/`Overrun` routing, and `Start/Pause (F5)` / `Reset (Shift+F5)` / `Hide Timer`).

---

## 3. Desktop Ergonomics & Context-Menu Specification

To ensure `presenting-app` **never feels like a website**:

1. **Zero Browser Defaults**: Native Chromium context menus, UI text selection (`user-select: none`), ghost image dragging, and unused browser hotkeys (`Ctrl/Cmd+R` reload, `Ctrl/Cmd+P`, zoom) are disabled globally in `M0`; `F5` and `Ctrl/Cmd+F` are never blocked and reach the app's shortcut handler.
2. **Dark FigCraft-Token Context Menus (`views/ui/ContextMenu.tsx`)**:
   - Portaled to `document.body` (`z/popover: 500`) via Radix `ContextMenu` — **never clipped** by panel scrollbars or splitters.
   - Surface: `bg/elevated` with `1px border/default`, `radius/md` (`6px`), `shadow/lg`, `4px` inner padding.
   - Row anatomy: `16px` left Tabler icon (`icon/sm`) · `13px` Inter Medium label · right-aligned muted shortcut badge (`Ctrl+E`) or submenu chevron (`›`). Hover uses `bg/active`; destructive actions (`Delete…`) use `danger/fg` + `danger/bg` on hover.
   - **Every interactive object AND every text input** binds an intentional `<ContextMenu>`:
     - *TextInput / Textarea*: `Undo` · `Redo` · `─` · `Cut` · `Copy` · `Paste` · `Paste as Plain Text` · `─` · `Select All`.
     - *Slides, Songs, Presentations, Bible Verses, Media Clips, Playlist Rows, Canvas Layers, Live Preview*: full domain actions (see [PLAN.md](PLAN.md#native-desktop-experience--context-menu-architecture-anti-website-rules)).

---

## 4. Color Tokens

### 4.1 Primitives (Raw Ramps — Alias Only, Never Used Directly in Components)

#### Amber / Accent — seed `#F59E0B` (+ `-dim` twin at −8% HSL saturation for Dark mode)
| Family | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **amber** | `#FFFBEB` | `#FEF3C7` | `#FDE68A` | `#FCD34D` | `#FBBF24` | `#F59E0B` | `#D97706` | `#B45309` | `#92400E` | `#78350F` | `#451A03` |
| **amber-dim** | `#FEFBEC` | `#FCF2C9` | `#F8E38F` | `#F5CF54` | `#F2BB2D` | `#EC9C14` | `#D1760E` | `#AD5410` | `#8D4113` | `#743613` | `#421B06` |

#### Neutral / Warm Studio Gray — seed `#81796A`
| 0 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `#FFFFFF` | `#FAFAF9` | `#F5F5F4` | `#E8E6E3` | `#D8D5CF` | `#ACA59A` | `#81796A` | `#5B574A` | `#474339` | `#2B2622` | `#1E1B15` | `#0D0B08` |

#### Status Ramps
| Family | 100 | 400 | 500 | 600 | 700 | 950 |
|---|---|---|---|---|---|---|
| **green / green-dim** | `#DCFCE7` / `#DDFBE7` | `#4ADE80` / `#50D882` | `#22C55E` / `#29BE60` | `#16A34A` / `#1C9D4B` | — | `#052E16` / `#072C16` |
| **red / red-dim** | `#FEE2E2` / `#FDE3E3` | `#F87171` / `#F37676` | `#EF4444` / `#E84B4B` | `#DC2626` / `#D52D2D` | `#B91C1C` / `#B32222` | `#450A0A` / `#430C0C` |
| **blue / blue-dim** | `#DBEAFE` / `#DCEAFD` | `#60A5FA` / `#66A6F4` | `#3B82F6` / `#4284EF` | `#2563EB` / `#2D66E3` | — | `#172554` / `#192652` |

### 4.2 Semantic Theme Tokens (`src/renderer/tokens.css`)

| Token (`--group-name`) | Dark (default) | Light | Purpose |
|---|---|---|---|
| `bg/titlebar` | neutral 950 (`#0D0B08`) | neutral 200 (`#E8E6E3`) | Integrated desktop titlebar + menubar |
| `bg/canvas` | neutral 950 | neutral 100 | App backdrop & recessed wells |
| `bg/base` | neutral 900 | neutral 0 | Primary sidebar / panel background |
| `bg/surface` | neutral 800 | neutral 50 | Cards, inputs, buttons |
| `bg/elevated` | neutral 700 | neutral 0 | Context menus, menubar popovers, modals |
| `bg/hover` | neutral 700 | neutral 100 | Hover state on `bg/surface` |
| `bg/active` | neutral 600 | neutral 200 | Pressed state & menu item hover |
| `text/primary` | neutral 50 | neutral 900 | Primary UI labels & body |
| `text/secondary` | neutral 300 | neutral 600 | Secondary metadata & headers |
| `text/muted` | neutral 400 | neutral 500 | Shortcuts, hints, placeholders (Dark ≥ 4.04:1 on every surface incl. `bg/elevated`) |
| `text/on-accent` | neutral 950 | neutral 950 | High-contrast dark ink on amber buttons |
| `border/subtle` | neutral 800 | neutral 200 | Panel splitters & menu separators |
| `border/default` | neutral 700 | neutral 300 | Input & menu borders |
| `border/strong` | neutral 600 | neutral 400 | Active/emphasized borders |
| `accent/default` | amber-dim 500 | amber 600 | Active/live indicator, primary button |
| `accent/hover` | amber-dim 400 | amber 500 | Accent hover |
| `accent/active` | amber-dim 600 | amber 700 | Accent pressed |
| `accent/subtle` | amber-dim 950 | amber 100 | Live row / live slide tint (never selection) |
| `accent/text` | amber-dim 500 | amber 700 | Amber text on UI surfaces (Light ≥ 4.8:1) |
| `select/bg` | neutral 700 | neutral 200 | Selected row, chip, active tab / mode pill |
| `select/border` | neutral 300 | neutral 400 | Selected outline, active tab indicator |
| `ring/focus` | amber-dim 400 | amber 700 | 2px keyboard focus ring |
| `success/fg` · `/bg` | green-dim 400 · 950 | green 600 · 100 | Transcode complete / connected |
| `danger/fg` · `/bg` · `/hover` | red-dim 400 · 950 · 500 | red 600 · 100 · 700 | Destructive actions & errors |
| `warning/fg` · `/bg` | amber-dim 400 · 950 | amber 600 · 100 | Out-of-folder / transcode warnings |
| `info/fg` · `/bg` | blue-dim 400 · 950 | blue 600 · 100 | Informational badges |
| `overlay/scrim` | `rgba(0,0,0,0.60)` | `rgba(0,0,0,0.50)` | Modal backdrop |
| `display/bg` · `/text` · `/text-muted` · `/accent` | `#000000` · `#FFFFFF` · `rgba(255,255,255,0.6)` · `#F2BB2D` | *(identical in Light)* | Theme-independent Output/Preview canvas |

### 4.3 Section-Type Color Registry (`sectiontypes.json`)
Maps strictly to explicit `Section.type` (never guessed from text):
- `verse` `#3B82F6` · `chorus` `#E11D48` · `bridge` `#A855F7` · `pre-chorus` `#06B6D4` · `tag` `#EC4899` · `intro` `#22C55E` · `outro` `#64748B` · `other` `#71717A` (+ user-defined custom types).

---

## 5. Scale, Typography & Iconography

- **Spacing (px, tighter desktop density)**: `0 · 2 · 4 · 6 · 8 · 10 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64`
- **Radius (px)**: `none 0 · sm 4 · md 6 · lg 10 · xl 14 · full 9999` *(tighter studio radii than consumer web apps)*
- **Z-index**: `base 0 · dropdown 10 · sticky 20 · titlebar 30 · overlay 40 · modal 100 · popover 500 · toast 1000`
- **Motion (ms)**: `instant 0 · fast 120 · base 180 · slow 300 (default output fade) · slower 400`
- **UI Font Sizes (px)**: `11 (badges/shortcuts) · 12 (compact rows/menus) · 13 (default studio UI) · 14 · 16 · 18 · 24 · 32 · 48 · 64`
- **Bundled Offline Font Suite (`resources/fonts/`)**:
  - `family/ui` = **Inter** (Control chrome + default slide sans)
  - `family/sans-alt` = **Noto Sans** (international fallback) & **Montserrat** (geometric worship display)
  - `family/serif` = **Lora** & **Playfair Display** (scripture & liturgy)
  - `family/condensed` = **Bebas Neue** (bold sermon/announcement titles)
  - `family/mono` = **JetBrains Mono** (`tnum` tabular figures — strictly for numeric/code values: timers, clocks, indices `01`/`02`, keyboard shortcuts, CCLI `#`, durations, resolutions, and `[G]` chords; prose/metadata labels like `Key: G`, `Song`, `Deck`, `Ch 1`, `v. 16`, and status footers use **Inter** `family/ui`)
- **Iconography**: **`@tabler/icons-react`** (MIT), 2px stroke, `currentColor`, optical sizes `16px` (menus/dense rows), `20px` (toolbars/inputs), `24px` (empty states/headers). Deep-import icons (`@tabler/icons-react/dist/esm/icons/IconChevronRight.mjs` or Vite optimized tree-shake) so Vitest stays instant. Every icon-only control requires both `aria-label` and a hover `<Tooltip />`.

---

## 6. Shared UI Primitive Library (`src/renderer/views/ui/`, `M0.2`)

**Component-before-use rule (mandatory)**: Every interactive control in feature views must compose primitives from `views/ui/` — **no raw `<button>`, `<input>`, or `<select>` elements scattered in feature panels**. Each primitive is designed in `design/presenting-app.figcraft`, mapped in `figcraft.connect.json`, TDD-tested with Vitest + `@testing-library/react`, and showcased in all states on the `#ui` dev gallery before `M1` consumes it.

1. `Button` — Primary / Secondary / Ghost / Danger × `sm`/`md`/`lg`, `loading` Spinner, keyboard.
2. `IconButton` — Ghost / Primary × `sm`(28px hit / 16px icon) / `md`(34px hit / 20px icon), optional inline label pill, mandatory `label` (`aria-label` + tooltip integration).
3. `Toggle` — Radix `Switch`, accessible `role="switch"`, sliding thumb.
4. `Checkbox` — Radix `Checkbox`, tri-state (`checked` / `indeterminate`).
5. `RadioGroup` & `Radio` — Radix `RadioGroup`, arrow-key roving tabindex.
6. `Spinner` — SVG ring (`sm`/`md`/`lg`), slows rather than freezes under `prefers-reduced-motion`.
7. `Divider` — Horizontal / vertical `1px` `border/subtle`.
8. `Badge` — 6 semantic tones (`neutral`, `accent`, `success`, `warning`, `danger`, `info`).
9. `TextInput` — Studio-dense input + label + helper/error + **built-in dark `ContextMenu` (`Undo/Redo/Cut/Copy/Paste/Paste as Plain Text/Select All`)**.
10. `Textarea` — Multiline sibling with auto-grow option + **built-in dark `ContextMenu`**.
11. `NumberInput` — Spinbutton with `-`/`+` `IconButton` steppers, min/max clamping.
12. `Chip` — Selectable / removable filter & arrangement pill.
13. `Card` — `default` / `elevated` / `selected` surface container.
14. `Tabs` — Radix `Tabs`, keyboard roving focus, neutral `select/border` active indicator.
15. `Tooltip` — Radix `Tooltip` with optional keyboard shortcut badge.
16. `ContextMenu` — Radix `ContextMenu` (portaled, submenus, checkbox/radio items, icons, shortcuts, danger variant).
17. `Menubar` — Radix `Menubar` for the integrated titlebar (`File · Edit · View · Presentation · Window · Help`).
18. `Select` — Radix `Select` portaled dropdown with keyboard typeahead.
19. `Slider` — Radix `Slider` (volume, opacity, speed, zoom).
20. `EmptyState` — Icon + concise title + guidance + optional primary action.
21. `Modal` — Radix `Dialog` (focus trap, Escape/scrim close, explicit verb buttons like `Save song` / `Discard changes`).
22. `ToastHost` — Non-blocking bottom-right toast stack (`success` / `warning` / `error` / `info`).

---

## 7. Live-Critical Non-Happy-Path States

- **Output Disconnected / Monitor Unplugged**: Calm neutral status in Preview (`Spinner` + `"Output 1 — display disconnected"`), never red/amber panic chrome; audience holds last frame if OS recovers.
- **Non-Native Media Codec Imported**: Automatic `ffprobe` badge + one-click/auto `"Transcoding to MP4 (42%)…"` inline progress via bundled FFmpeg; never silent black video.
- **Missing Media File**: Thumbnail shows `"Media missing"` + right-click `Relink File…`; Output falls back cleanly without broken-image icons.
- **Crash Recovery Banner (`M33`)**: Top non-blocking bar on relaunch after an unclean exit: `"Recovered Sunday Service — Resume last output?"` (`[Resume]` / `[Dismiss]`).
