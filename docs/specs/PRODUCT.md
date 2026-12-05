# Product

## Register

`product` — an open-source (`GPL-3.0`), offline-first desktop broadcast instrument.

## Users

Church A/V operators in a dim sanctuary or booth, mid-service, under live time pressure across **Windows, macOS, and Linux**. Two overlapping profiles share the same console:

- **Trained operator / tech lead** — sets up monitors and projectors, curates songs and sermon presentations, designs slide templates, configures the LAN remote, and wants ProPresenter-class speed, keyboard muscle memory, rich slide editing, and right-click power actions everywhere.
- **Rotating volunteer** — runs Sunday service once a month. Needs the live path to be immediately legible, forgiving (Undo + confirm guards + autosave), and hard to break in front of a congregation.

The product must serve both simultaneously: **dense, tactile, and fast for the pro; calm, obvious, and safe on the live path for the volunteer.** Job to be done: **put the right content on the right screen, live, without hesitation or surprise.**

## Product Purpose

An open-source, cross-platform (**Windows, macOS, Linux**), offline-first ProPresenter/EasyWorship/FreeShow-class church presentation studio. We do **not** optimize for tiny installer megabytes at the expense of capability — we bundle FFmpeg, rich presentation fonts, and pre-indexed SQLite Bibles so media, typography, and scripture work out of the box without internet access or codec headaches.

Instead, we optimize ruthlessly for **live operational trust and native desktop feel**:
- Clicking a slide goes live immediately, and the inline preview always matches the audience projector pixel-for-pixel.
- Right-clicking any slide, song, verse, media clip, playlist item, or text field opens a fast, dark-themed studio context menu — never a browser popup.
- Errors surface quietly as non-blocking toasts + log entries, never freezing a live service with a modal dialog.

## Brand Personality

**Precise, tactile, calm, pro.** A studio console (like ProPresenter 7, OBS Studio, DaVinci Resolve, or FigCraft), never a website. Voice is plain and operator-facing — concrete verbs (`Save song`, `Transcode to MP4`, `Clear slide text`) over vague labels or marketing fluff. Confidence comes from predictability and muscle memory, not visual noise.

## Anti-References

- **"Wrapped website" desktop apps** — **zero** browser `Copy / Paste / Inspect` right-click menus, **zero** accidental blue text highlighting across toolbar buttons, **zero** `F5` / `Ctrl+R` page reloads, and **zero** clipped dropdowns inside scroll panes. Every surface behaves like a true desktop studio app.
- **Cluttered feature-maze** — ProPresenter-class power without burying the live service operator in cryptic modes or sluggish cold starts. Advanced depth is one right-click or mode tab away, never blocking the main present loop.
- **Toy / amateur churchware** — no cheap rainbow gradients, no emoji icons, no mismatched OS grey popups floating over a dark canvas. One icon family (Tabler), one FigCraft token system, consistent 4/8px rhythm everywhere.
- **Generic SaaS web dashboard** — no oversized marketing cards, whitespace-heavy light-mode web layouts, or decorative animations. Motion is functional (per-layer output crossfades, crisp menu transitions) and honors `prefers-reduced-motion`.

## Design Principles

1. **Preview is output.** Control's inline preview and slide grid thumbnails render through the exact same `<OutputView />` component as the audience windows on a fixed `1920×1080` fractional stage. What the operator sees is always what plays.
2. **Native studio ergonomics.** Integrated dark titlebar and menubar, rich contextual right-click menus on every object and text input, full keyboard navigation, and ProPresenter-style spatial organization (libraries + playlists on the left, slides/canvas center, live monitor + inspector right, collapsible Bible/Media/Audio bin below — evolving into full OBS/Adobe dockable panels post-MVP).
3. **Predictable over clever.** Direct present model by default: clicking a slide sends it live; editing a live slide commits on re-select so the congregation never sees mid-typo flicker. Undo/redo (`Ctrl/Cmd+Z`), autosave, and crash recovery back up every operator action.
4. **Zero dead-ends offline.** Bundled FFmpeg transcodes camera/phone `.mov` and HEVC clips locally; bundled fonts and pre-built SQLite Bibles render immediately on air-gapped sanctuary machines across Windows, macOS, and Linux.
5. **Hierarchy by size, spacing, and contrast — never color alone.** Warm-gray dark surfaces keep booths dark; amber/gold (`--accent`) is reserved strictly for active/live focus signals, paired always with icons or text labels.

## Accessibility & Inclusion

- Body text ≥ 4.5:1 contrast in both Dark (default) and Light themes; secondary labels ≥ 3:1.
- Visible 2px focus rings (`ring/focus`), complete roving-tabindex keyboard navigation across menus, tabs, grids, and dialogs.
- Color is never the sole indicator — status flags and live states always pair color with iconography and explicit text.
- Honors `prefers-reduced-motion` across both Control UI chrome and Audience Output transitions.
