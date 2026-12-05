#!/usr/bin/env python3
"""Generate design/scripts/03-workspace-panels.json for presenting-app.figcraft (Page 2: 03 Workspace Panels)."""
import json
import sys
from pathlib import Path

cmds: list[dict] = []
_seq = 0


def uid(prefix: str = "n") -> str:
    global _seq
    _seq += 1
    return f"{prefix}_{_seq}"


def add(command: str, params: dict, as_name: str | None = None) -> str | None:
    step: dict = {"command": command, "params": params}
    if as_name:
        step["as"] = as_name
    cmds.append(step)
    return as_name


def ref(name: str) -> dict:
    return {"$ref": name}


def v(name: str) -> dict:
    return {"$var": name}


def frame(
    name: str,
    width: int | float,
    height: int | float,
    parent: str | None = None,
    x: int | float | None = None,
    y: int | float | None = None,
    fill=None,
    stroke=None,
    stroke_weight: float = 1,
    radius: int = 0,
    clip: bool = False,
    layout: str | None = None,
    padding: int | list[int] = 0,
    gap: int = 0,
    main_align: str = "min",
    cross_align: str = "min",
    sizing_h: str = "fixed",
    sizing_v: str = "fixed",
    effects: list | None = None,
    absolute: bool = False,
    as_name: str | None = None,
) -> str:
    key = as_name or uid("frm")
    props: dict = {
        "fill": fill if fill is not None else "none",
        "cornerRadius": radius,
        "clip": clip,
        "sizingH": sizing_h,
        "sizingV": sizing_v,
    }
    if stroke is not None:
        props["stroke"] = stroke
        props["strokeWeight"] = stroke_weight
        props["strokeAlign"] = "inside"
    if layout is not None:
        props["layout"] = layout
        props["padding"] = padding
        props["gap"] = gap
        props["mainAlign"] = main_align
        props["crossAlign"] = cross_align
    if effects:
        props["effects"] = effects
    if absolute:
        props["absolute"] = True
    params: dict = {
        "type": "frame",
        "name": name,
        "width": width,
        "height": height,
        "props": props,
    }
    if parent is not None:
        params["parent"] = ref(parent)
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    add("node.create", params, key)
    return key


def rect(
    name: str,
    width: int | float,
    height: int | float,
    parent: str,
    fill=None,
    stroke=None,
    stroke_weight: float = 1,
    radius: int = 0,
    x: int | float | None = None,
    y: int | float | None = None,
    absolute: bool = False,
) -> str:
    key = uid("rect")
    props: dict = {
        "fill": fill if fill is not None else "none",
        "cornerRadius": radius,
    }
    if stroke is not None:
        props["stroke"] = stroke
        props["strokeWeight"] = stroke_weight
        props["strokeAlign"] = "inside"
    if absolute:
        props["absolute"] = True
    params: dict = {
        "type": "rectangle",
        "name": name,
        "parent": ref(parent),
        "width": width,
        "height": height,
        "props": props,
    }
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    add("node.create", params, key)
    return key


def ellipse(
    name: str,
    size: int | float,
    parent: str,
    fill=None,
    stroke=None,
    stroke_weight: float = 1,
    x: int | float | None = None,
    y: int | float | None = None,
    absolute: bool = False,
) -> str:
    key = uid("dot")
    props: dict = {"fill": fill if fill is not None else "none"}
    if stroke is not None:
        props["stroke"] = stroke
        props["strokeWeight"] = stroke_weight
        props["strokeAlign"] = "inside"
    if absolute:
        props["absolute"] = True
    params: dict = {
        "type": "ellipse",
        "name": name,
        "parent": ref(parent),
        "width": size,
        "height": size,
        "props": props,
    }
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    add("node.create", params, key)
    return key


def txt(
    content: str,
    parent: str | None = None,
    size: int = 12,
    style: str = "Regular",
    color=None,
    family: str = "Inter",
    align: str = "left",
    line_height: str = "135%",
    width: int | float | None = None,
    x: int | float | None = None,
    y: int | float | None = None,
    name: str | None = None,
) -> str:
    key = uid("txt")
    props: dict = {
        "fill": color if color is not None else v("Theme/text/primary"),
        "fontFamily": family,
        "fontStyle": style,
        "fontSize": size,
        "lineHeight": line_height,
        "textAlign": align,
        "textAutoResize": "height" if width is not None else "widthAndHeight",
    }
    params: dict = {
        "type": "text",
        "name": name or content[:28],
        "text": content,
        "props": props,
    }
    if parent is not None:
        params["parent"] = ref(parent)
    if width is not None:
        params["width"] = width
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    add("node.create", params, key)
    return key


def divider(parent: str, width: int | float, height: int | float = 1, name: str = "Divider"):
    return rect(name, width, height, parent, fill=v("Theme/border/subtle"))


def section_header(title: str, x: int, y: int):
    txt(title, size=13, style="SemiBold", color=v("Theme/text/secondary"), x=x, y=y, name=f"Header: {title}")


def pill(
    label: str,
    parent: str,
    fill,
    text_color,
    stroke=None,
    size: int = 11,
    style: str = "Medium",
    family: str = "Inter",
    pad_x: int = 8,
    pad_y: int = 3,
    radius: int = 4,
    dot_color=None,
    width: int | None = None,
    height: int | None = None,
) -> str:
    p = frame(
        f"Pill:{label}",
        width=width or 40,
        height=height or 22,
        parent=parent,
        fill=fill,
        stroke=stroke,
        radius=radius,
        layout="horizontal",
        padding=[pad_y, pad_x, pad_y, pad_x],
        gap=5,
        main_align="center",
        cross_align="center",
        sizing_h="fixed" if width else "hug",
        sizing_v="fixed" if height else "hug",
    )
    if dot_color is not None:
        ellipse("Dot", 6, p, fill=dot_color)
    txt(label, parent=p, size=size, style=style, color=text_color, family=family, line_height="110%")
    return p


# ---------------------------------------------------------------------------
# 0. Select Page 2 ("03 Workspace Panels")
# ---------------------------------------------------------------------------
add("page.select", {"index": 2})
add("page.setBackground", {"color": "#14120E"})


# ===========================================================================
# 1. TitleBar (Win/Linux at x:80, y:80 + macOS at x:80, y:140)
# ===========================================================================
def build_titlebar(x: int, y: int, macos: bool = False):
    label = "TitleBar (macOS)" if macos else "TitleBar (Win/Linux)"
    tb = frame(
        label,
        1440,
        36,
        x=x,
        y=y,
        fill=v("Theme/bg/titlebar"),
        stroke=v("Theme/border/subtle"),
        radius=6,
        clip=True,
        layout="horizontal",
        padding=[0, 8, 0, 12],
        gap=12,
        main_align="spaceBetween",
        cross_align="center",
    )

    # Left: traffic lights (macOS) + App Emblem + Menubar
    left = frame(
        "TitleBarLeft",
        600,
        36,
        parent=tb,
        layout="horizontal",
        gap=12,
        main_align="min",
        cross_align="center",
        sizing_h="hug",
        sizing_v="fixed",
    )
    if macos:
        lights = frame("TrafficLights", 52, 12, parent=left, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
        ellipse("Close", 12, lights, fill="#FF5F57")
        ellipse("Minimize", 12, lights, fill="#FEBC2E")
        ellipse("Zoom", 12, lights, fill="#28C840")

    emblem = frame(
        "AppEmblem",
        20,
        20,
        parent=left,
        fill=v("Theme/accent/default"),
        radius=4,
        layout="horizontal",
        main_align="center",
        cross_align="center",
    )
    txt("P", parent=emblem, size=12, style="Bold", color=v("Theme/text/on-accent"), line_height="100%")

    menubar = frame("Menubar", 360, 28, parent=left, layout="horizontal", gap=2, cross_align="center", sizing_h="hug", sizing_v="hug")
    for item in ["File", "Edit", "View", "Presentation", "Window", "Help"]:
        m_bg = v("Theme/bg/hover") if (not macos and item == "Presentation") else "none"
        m_fg = v("Theme/text/primary") if (not macos and item == "Presentation") else v("Theme/text/secondary")
        mi = frame(
            f"Menu:{item}",
            40,
            24,
            parent=menubar,
            fill=m_bg,
            radius=4,
            layout="horizontal",
            padding=[4, 8, 4, 8],
            main_align="center",
            cross_align="center",
            sizing_h="hug",
            sizing_v="hug",
        )
        txt(item, parent=mi, size=12, style="Medium", color=m_fg, line_height="110%")

    # Center: Show | Edit | Stage pill switcher
    switcher = frame(
        "ModeSwitcher",
        180,
        26,
        parent=tb,
        fill=v("Theme/bg/base"),
        stroke=v("Theme/border/subtle"),
        radius=6,
        layout="horizontal",
        padding=2,
        gap=2,
        cross_align="center",
        sizing_h="hug",
        sizing_v="hug",
    )
    for mode in ["Show", "Edit", "Stage"]:
        active = mode == "Show"
        pill(
            mode,
            switcher,
            fill=v("Theme/accent/default") if active else "none",
            text_color=v("Theme/text/on-accent") if active else v("Theme/text/secondary"),
            size=11,
            style="SemiBold" if active else "Medium",
            pad_x=12,
            pad_y=3,
            radius=4,
        )

    # Right: Screen toggles + Theme toggle + Window controls
    right = frame(
        "TitleBarRight",
        400,
        36,
        parent=tb,
        layout="horizontal",
        gap=8,
        main_align="max",
        cross_align="center",
        sizing_h="hug",
        sizing_v="fixed",
    )
    screens = frame("ScreenToggles", 240, 24, parent=right, layout="horizontal", gap=4, cross_align="center", sizing_h="hug", sizing_v="hug")
    pill(
        "Output",
        screens,
        fill=v("Theme/accent/subtle"),
        text_color=v("Theme/accent/hover"),
        stroke=v("Theme/accent/default"),
        size=11,
        style="SemiBold",
        pad_x=8,
        pad_y=3,
        dot_color=v("Theme/success/fg"),
    )
    pill(
        "Stage",
        screens,
        fill=v("Theme/bg/surface"),
        text_color=v("Theme/text/secondary"),
        stroke=v("Theme/border/default"),
        size=11,
        style="Medium",
        pad_x=8,
        pad_y=3,
        dot_color=v("Theme/text/muted"),
    )
    pill(
        "Confidence",
        screens,
        fill=v("Theme/bg/surface"),
        text_color=v("Theme/text/secondary"),
        stroke=v("Theme/border/default"),
        size=11,
        style="Medium",
        pad_x=8,
        pad_y=3,
        dot_color=v("Theme/text/muted"),
    )

    rect("Sep", 1, 16, right, fill=v("Theme/border/subtle"))

    # Theme toggle button
    theme_btn = frame(
        "ThemeToggle",
        24,
        24,
        parent=right,
        fill=v("Theme/bg/surface"),
        stroke=v("Theme/border/default"),
        radius=4,
        layout="horizontal",
        main_align="center",
        cross_align="center",
    )
    theme_ring = frame("ThemeIcon", 12, 12, parent=theme_btn, fill="none", stroke=v("Theme/text/secondary"), stroke_weight=1.4, radius=9999)
    ellipse("ThemeDot", 5, theme_ring, fill=v("Theme/text/secondary"), x=4, y=3.5, absolute=True)

    if not macos:
        winctrls = frame("WindowControls", 96, 28, parent=right, layout="horizontal", gap=2, cross_align="center", sizing_h="hug", sizing_v="hug")
        btn_min = frame("WinMin", 30, 26, parent=winctrls, radius=4, layout="horizontal", main_align="center", cross_align="center")
        rect("MinLine", 10, 1.5, btn_min, fill=v("Theme/text/secondary"))

        btn_max = frame("WinMax", 30, 26, parent=winctrls, radius=4, layout="horizontal", main_align="center", cross_align="center")
        rect("MaxBox", 9, 9, btn_max, fill="none", stroke=v("Theme/text/secondary"), stroke_weight=1.3, radius=1)

        btn_cls = frame("WinClose", 30, 26, parent=winctrls, radius=4, layout="horizontal", main_align="center", cross_align="center")
        txt("×", parent=btn_cls, size=15, style="Regular", color=v("Theme/text/secondary"), line_height="100%")


section_header("1. TitleBar — Integrated Dark Shell (Windows / Linux)", 80, 56)
build_titlebar(80, 80, macos=False)
txt("TitleBar — macOS Traffic Lights Variant", size=11, style="Medium", color=v("Theme/text/muted"), x=80, y=121, name="Label: macOS TitleBar")
build_titlebar(80, 140, macos=True)


# ===========================================================================
# 2. LibraryPanel (280x360 at x:80, y:240)
# ===========================================================================
section_header("2. LibraryPanel", 80, 216)
lib = frame(
    "LibraryPanel",
    280,
    360,
    x=80,
    y=240,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

# Header
lib_hdr = frame("Header", 280, 34, parent=lib, layout="horizontal", padding=[0, 10, 0, 10], main_align="spaceBetween", cross_align="center")
txt("LIBRARIES", parent=lib_hdr, size=11, style="SemiBold", color=v("Theme/text/muted"))
new_btn = frame("NewSongBtn", 22, 22, parent=lib_hdr, fill=v("Theme/bg/surface"), stroke=v("Theme/border/default"), radius=4, layout="horizontal", main_align="center", cross_align="center")
txt("+", parent=new_btn, size=14, style="Medium", color=v("Theme/text/primary"), line_height="100%")

# Tabs: Songs | Presentations
lib_tabs = frame("Tabs", 280, 30, parent=lib, layout="horizontal", padding=[0, 10, 0, 10], gap=16, cross_align="center")
tab_songs = frame("Tab:Songs", 42, 30, parent=lib_tabs, layout="vertical", main_align="spaceBetween", cross_align="center", sizing_h="hug", sizing_v="fixed")
rect("TopSpacer", 36, 2, tab_songs, fill="none")
txt("Songs", parent=tab_songs, size=12, style="SemiBold", color=v("Theme/text/primary"), line_height="110%")
rect("ActiveBar", 38, 2, tab_songs, fill=v("Theme/accent/default"))

tab_pres = frame("Tab:Presentations", 86, 30, parent=lib_tabs, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
txt("Presentations", parent=tab_pres, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")

divider(lib, 280)

# Search & Filter chips
lib_controls = frame("SearchAndFilters", 280, 74, parent=lib, layout="vertical", padding=[10, 10, 6, 10], gap=8, sizing_h="fixed", sizing_v="hug")
search_box = frame("SearchBox", 260, 28, parent=lib_controls, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=[0, 6, 0, 8], main_align="spaceBetween", cross_align="center")
search_left = frame("SearchLeft", 160, 20, parent=search_box, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
ellipse("SearchLens", 9, search_left, fill="none", stroke=v("Theme/text/muted"), stroke_weight=1.4)
txt("Search songs, lyrics…", parent=search_left, size=11, style="Regular", color=v("Theme/text/muted"))
keycap = frame("KeycapSlash", 18, 18, parent=search_box, fill=v("Theme/bg/surface"), stroke=v("Theme/border/default"), radius=3, layout="horizontal", main_align="center", cross_align="center")
txt("/", parent=keycap, size=10, style="Medium", color=v("Theme/text/muted"), family="JetBrains Mono", line_height="100%")

chips = frame("SmartFilters", 260, 22, parent=lib_controls, layout="horizontal", gap=6, cross_align="center", sizing_h="fixed", sizing_v="hug")
pill("All", chips, fill=v("Theme/accent/subtle"), text_color=v("Theme/accent/hover"), stroke=v("Theme/accent/default"), size=11, style="SemiBold", pad_x=9, pad_y=3, radius=9999)
pill("Sunday", chips, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/default"), size=11, style="Medium", pad_x=9, pad_y=3, radius=9999)
pill("Hymns", chips, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/default"), size=11, style="Medium", pad_x=9, pad_y=3, radius=9999)

# Tagged song rows
song_list = frame("SongRows", 280, 220, parent=lib, layout="vertical", padding=[4, 10, 8, 10], gap=5, sizing_h="fixed", sizing_v="fixed")
SONGS = [
    ("Amazing Grace", "John Newton", "G", "Hymn", "6s", True),
    ("Great Are You Lord", "All Sons & Daughters", "A", "Sunday", "4s", False),
    ("10,000 Reasons", "Matt Redman", "G", "Sunday", "5s", False),
    ("In Christ Alone", "Keith Getty", "Eb", "Hymn", "4s", False),
]
for title, author, key_sig, tag, slides_cnt, selected in SONGS:
    row = frame(
        f"Song:{title}",
        260,
        46,
        parent=song_list,
        fill=v("Theme/accent/subtle") if selected else v("Theme/bg/surface"),
        stroke=v("Theme/accent/default") if selected else v("Theme/border/subtle"),
        radius=5,
        layout="vertical",
        padding=[6, 8, 6, 8],
        gap=3,
        main_align="center",
    )
    top = frame("RowTop", 244, 16, parent=row, layout="horizontal", main_align="spaceBetween", cross_align="center")
    txt(title, parent=top, size=12, style="SemiBold" if selected else "Medium", color=v("Theme/text/primary"), line_height="110%")
    txt(key_sig, parent=top, size=11, style="Medium", color=v("Theme/accent/hover") if selected else v("Theme/text/muted"), family="JetBrains Mono", line_height="110%")

    bot = frame("RowBot", 244, 15, parent=row, layout="horizontal", main_align="spaceBetween", cross_align="center")
    txt(author, parent=bot, size=10, style="Regular", color=v("Theme/text/secondary") if selected else v("Theme/text/muted"), line_height="110%")
    meta = frame("Meta", 72, 15, parent=bot, layout="horizontal", gap=5, cross_align="center", sizing_h="hug", sizing_v="hug")
    pill(tag, meta, fill=v("Theme/bg/elevated") if selected else v("Theme/bg/canvas"), text_color=v("Theme/text/secondary"), size=9, style="Medium", pad_x=5, pad_y=1, radius=3)
    txt(slides_cnt, parent=meta, size=10, style="Regular", color=v("Theme/text/muted"), family="JetBrains Mono", line_height="110%")


# ===========================================================================
# 3. ServicePanel (280x340 at x:80, y:630)
# ===========================================================================
section_header("3. ServicePanel", 80, 608)
svc = frame(
    "ServicePanel",
    280,
    340,
    x=80,
    y=630,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

svc_hdr = frame("ServiceHeader", 280, 42, parent=svc, layout="horizontal", padding=[0, 10, 0, 10], main_align="spaceBetween", cross_align="center")
svc_title_col = frame("TitleCol", 190, 30, parent=svc_hdr, layout="vertical", gap=1, main_align="center", sizing_h="hug", sizing_v="hug")
txt("SERVICE PLAN", parent=svc_title_col, size=9, style="SemiBold", color=v("Theme/text/muted"), line_height="110%")
txt("Sunday Morning Service", parent=svc_title_col, size=13, style="SemiBold", color=v("Theme/text/primary"), line_height="120%")
pill("5 items", svc_hdr, fill=v("Theme/bg/surface"), text_color=v("Theme/text/muted"), size=10, style="Medium", family="JetBrains Mono", pad_x=6, pad_y=2, radius=4)

divider(svc, 280)

svc_list = frame("PlaylistItems", 280, 268, parent=svc, layout="vertical", padding=[8, 10, 8, 10], gap=6)

PLAYLIST = [
    ("VID", "Pre-Service Loop", "Loop · 10:00", v("Theme/info/bg"), v("Theme/info/fg"), False),
    ("SONG", "Amazing Grace", "Key G · Slide 2/6", v("Theme/accent/default"), v("Theme/text/on-accent"), True),
    ("BIBLE", "John 3:16-18", "KJV · 3 slides", v("Theme/success/bg"), v("Theme/success/fg"), False),
    ("DECK", "Sermon: Hope", "Presentation · 12 slides", v("Theme/bg/elevated"), v("Theme/text/secondary"), False),
]
for badge_lbl, item_title, sub, b_bg, b_fg, active in PLAYLIST:
    row = frame(
        f"Playlist:{item_title}",
        260,
        46,
        parent=svc_list,
        fill=v("Theme/accent/subtle") if active else v("Theme/bg/surface"),
        stroke=v("Theme/accent/default") if active else v("Theme/border/subtle"),
        stroke_weight=1.5 if active else 1,
        radius=5,
        layout="horizontal",
        padding=[6, 8, 6, 8],
        gap=8,
        cross_align="center",
    )
    pill(badge_lbl, row, fill=b_bg, text_color=b_fg, size=9, style="Bold", family="JetBrains Mono", pad_x=5, pad_y=2, radius=3, width=42, height=18)
    col = frame("Col", 180, 30, parent=row, layout="vertical", gap=2, main_align="center", sizing_h="hug", sizing_v="hug")
    txt(item_title, parent=col, size=12, style="SemiBold" if active else "Medium", color=v("Theme/text/primary"), line_height="115%")
    txt(sub, parent=col, size=10, style="Regular", color=v("Theme/accent/hover") if active else v("Theme/text/muted"), line_height="115%")

# Operator-only divider note row
note_row = frame(
    "Playlist:Benediction Note",
    260,
    36,
    parent=svc_list,
    fill=v("Theme/bg/canvas"),
    stroke=v("Theme/border/default"),
    radius=5,
    layout="horizontal",
    padding=[4, 8, 4, 8],
    main_align="spaceBetween",
    cross_align="center",
)
note_left = frame("NoteLeft", 170, 20, parent=note_row, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("NOTE", note_left, fill=v("Theme/warning/bg"), text_color=v("Theme/warning/fg"), size=9, style="Bold", family="JetBrains Mono", pad_x=5, pad_y=2, radius=3)
txt("Benediction Note", parent=note_left, size=11, style="Italic", color=v("Theme/text/secondary"), line_height="110%")
txt("Op only", parent=note_row, size=10, style="Regular", color=v("Theme/text/muted"), line_height="110%")

divider(svc, 280)
svc_ftr = frame("ServiceFooter", 280, 28, parent=svc, layout="horizontal", padding=[0, 10, 0, 10], main_align="spaceBetween", cross_align="center")
txt("Autosaved · 1.5s", parent=svc_ftr, size=10, style="Regular", color=v("Theme/text/muted"))
txt("Ctrl+S", parent=svc_ftr, size=10, style="Regular", color=v("Theme/text/muted"), family="JetBrains Mono")


# ===========================================================================
# 4. SlidesGrid + QuickSlideBar + ContextMenu (740x520 at x:400, y:240)
# ===========================================================================
section_header("4. SlidesGrid + QuickSlideBar + ContextMenu", 400, 216)
sg = frame(
    "SlidesGrid",
    740,
    520,
    x=400,
    y=240,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

# Header with QuickSlideBar + Grid|List toggle
sg_hdr = frame("SlidesHeader", 738, 46, parent=sg, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
sg_title = frame("DeckTitle", 165, 24, parent=sg_hdr, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
txt("Amazing Grace", parent=sg_title, size=13, style="SemiBold", color=v("Theme/text/primary"))
pill("6 slides", sg_title, fill=v("Theme/bg/surface"), text_color=v("Theme/text/muted"), size=10, style="Medium", family="JetBrains Mono", pad_x=6, pad_y=2, radius=4)

quick_bar = frame("QuickSlideBar", 320, 30, parent=sg_hdr, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=[0, 4, 0, 10], main_align="spaceBetween", cross_align="center")
txt("Quick Slide…  Type lyric & Enter", parent=quick_bar, size=11, style="Regular", color=v("Theme/text/muted"))
pill("Present", quick_bar, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=10, style="SemiBold", pad_x=8, pad_y=3, radius=3)

view_toggle = frame("GridListToggle", 92, 28, parent=sg_hdr, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=2, gap=2, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("Grid", view_toggle, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), size=11, style="SemiBold", pad_x=10, pad_y=3, radius=4)
pill("List", view_toggle, fill="none", text_color=v("Theme/text/muted"), size=11, style="Medium", pad_x=10, pad_y=3, radius=4)

divider(sg, 738)

# Arrangement strip
arr = frame("ArrangementBar", 738, 32, parent=sg, fill=v("Theme/bg/canvas"), layout="horizontal", padding=[0, 12, 0, 12], gap=6, cross_align="center")
txt("Arrangement:", parent=arr, size=11, style="Medium", color=v("Theme/text/muted"))
for sec_lbl, sec_var in [
    ("Verse 1", "Primitives/section/verse"),
    ("Chorus", "Primitives/section/chorus"),
    ("Verse 2", "Primitives/section/verse"),
    ("Chorus", "Primitives/section/chorus"),
    ("Bridge", "Primitives/section/bridge"),
]:
    pill(sec_lbl, arr, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/subtle"), size=10, style="Medium", pad_x=7, pad_y=2, radius=9999, dot_color=v(sec_var))

divider(sg, 738)

# 3-column grid body (2 rows x 3 cards; section text marker only on first slide of each group)
grid_body = frame("GridBody", 738, 438, parent=sg, layout="vertical", padding=16, gap=14, cross_align="center")

SLIDES = [
    [
        (1, "Verse 1", "Primitives/section/verse", "Amazing grace, how\nsweet the sound", False, True),
        (2, "Verse 1", "Primitives/section/verse", "That saved a wretch\nlike me", True, False),
        (3, "Chorus", "Primitives/section/chorus", "My chains are gone,\nI've been set free", False, True),
    ],
    [
        (4, "Chorus", "Primitives/section/chorus", "My God, my Savior\nhas ransomed me", False, False),
        (5, "Bridge", "Primitives/section/bridge", "The earth shall soon\ndissolve like snow", False, True),
        (6, "Bridge", "Primitives/section/bridge", "The sun forbear to\nshine", False, False),
    ],
]

for row_idx, row_slides in enumerate(SLIDES):
    grow = frame(f"GridRow_{row_idx+1}", 706, 150, parent=grid_body, layout="horizontal", gap=14)
    for num, sec_name, sec_var, lyric, is_live, is_first in row_slides:
        sw = 2 if is_live else 1
        inner_w = 226 - 2 * sw
        inner_h = 150 - 2 * sw
        card = frame(
            f"Slide_{num}",
            226,
            150,
            parent=grow,
            fill=v("Theme/display/bg"),
            stroke=v("Theme/accent/default") if is_live else v("Theme/border/default"),
            stroke_weight=sw,
            radius=6,
            clip=True,
            layout="vertical",
            gap=0,
        )
        strip = frame(
            f"Strip_{num}",
            inner_w,
            22,
            parent=card,
            fill=v(sec_var),
            layout="horizontal",
            padding=[0, 8, 0, 8],
            main_align="spaceBetween",
            cross_align="center",
        )
        strip_label = f"{num}  ·  {sec_name}" if is_first else str(num)
        txt(strip_label, parent=strip, size=11, style="SemiBold", color="#FFFFFF", line_height="110%")
        if is_live:
            pill("LIVE", strip, fill="#0D0B08", text_color=v("Theme/accent/hover"), size=9, style="Bold", family="JetBrains Mono", pad_x=5, pad_y=1, radius=3)

        stage = frame(
            f"Stage_{num}",
            inner_w,
            inner_h - 22,
            parent=card,
            fill=v("Theme/display/bg"),
            layout="vertical",
            padding=[12, 14, 12, 14],
            main_align="center",
            cross_align="center",
        )
        txt(lyric, parent=stage, size=12, style="Medium", color=v("Theme/display/text"), align="center", line_height="140%", width=inner_w - 28)

# Open Dark ContextMenu floating over Slide 3
ctx = frame(
    "ContextMenu (Slide 3)",
    212,
    218,
    parent=sg,
    x=514,
    y=176,
    fill=v("Theme/bg/elevated"),
    stroke=v("Theme/border/default"),
    radius=8,
    clip=True,
    layout="vertical",
    padding=4,
    gap=2,
    sizing_h="fixed",
    sizing_v="hug",
    absolute=True,
    effects=[{"type": "dropShadow", "color": "#000000AA", "offset": [0, 8], "radius": 24}],
)

CTX_ITEMS = [
    ("Present Live", "Enter", True, False),
    ("Quick Edit Lyrics…", "Ctrl+E", False, False),
    ("Open in Slide Editor", "E", False, False),
    ("---", "", False, False),
    ("Section Type", "›", False, False),
    ("Duplicate", "Ctrl+D", False, False),
    ("---", "", False, False),
    ("Delete", "Del", False, True),
]
for label, shortcut, hovered, danger in CTX_ITEMS:
    if label == "---":
        rect("CtxSep", 204, 1, ctx, fill=v("Theme/border/subtle"))
        continue
    row_bg = v("Theme/bg/active") if hovered else "none"
    fg = v("Theme/danger/fg") if danger else v("Theme/text/primary")
    sc_fg = v("Theme/danger/fg") if danger else (v("Theme/text/secondary") if hovered else v("Theme/text/muted"))
    mrow = frame(
        f"Ctx:{label}",
        204,
        26,
        parent=ctx,
        fill=row_bg,
        radius=4,
        layout="horizontal",
        padding=[0, 8, 0, 10],
        main_align="spaceBetween",
        cross_align="center",
    )
    txt(label, parent=mrow, size=12, style="Medium", color=fg, line_height="110%")
    txt(shortcut, parent=mrow, size=11, style="Regular", color=sc_fg, family="JetBrains Mono" if shortcut != "›" else "Inter", line_height="110%")


# ===========================================================================
# 5. PreviewPanel + InspectorPanel (360x680 at x:1180, y:240)
# ===========================================================================
section_header("5. PreviewPanel + InspectorPanel", 1180, 216)
prev = frame(
    "PreviewPanel + InspectorPanel",
    360,
    680,
    x=1180,
    y=240,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

prev_hdr = frame("PreviewHeader", 358, 34, parent=prev, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
txt("LIVE PREVIEW", parent=prev_hdr, size=11, style="SemiBold", color=v("Theme/text/muted"))
pill("OUTPUT 1", prev_hdr, fill=v("Theme/accent/subtle"), text_color=v("Theme/accent/hover"), stroke=v("Theme/accent/default"), size=10, style="Bold", family="JetBrains Mono", pad_x=7, pad_y=2, radius=9999, dot_color=v("Theme/accent/default"))

# Tier 1 — 16:9 <OutputView /> (272x153) + Side Output Override Rail (54x153: Clear / Black / Logo)
ov_wrap = frame("OutputViewWrap", 358, 163, parent=prev, layout="horizontal", padding=[0, 12, 10, 12], gap=8, cross_align="center")
ov = frame(
    "<OutputView />",
    272,
    153,
    parent=ov_wrap,
    fill=v("Theme/display/bg"),
    stroke=v("Theme/border/strong"),
    radius=5,
    clip=True,
    layout="vertical",
    padding=[14, 18, 12, 18],
    main_align="spaceBetween",
    cross_align="center",
)
rect("TopSpacer", 10, 6, ov, fill="none")
txt("That saved a wretch like me\nI once was lost, but now am found", parent=ov, size=13, style="SemiBold", color=v("Theme/display/text"), align="center", line_height="140%", width=234)
txt("Amazing Grace · Verse 1 (2/6)", parent=ov, size=10, style="Regular", color=v("Theme/display/text-muted"), align="center")

override_rail = frame(
    "OutputOverrideRail",
    54,
    153,
    parent=ov_wrap,
    fill=v("Theme/bg/canvas"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    layout="vertical",
    padding=4,
    gap=4,
    main_align="spaceBetween",
    cross_align="center",
)
for s_lbl in ["Clear", "Black", "Logo"]:
    obtn = frame(
        f"Override:{s_lbl}",
        44,
        45,
        parent=override_rail,
        fill=v("Theme/bg/surface"),
        stroke=v("Theme/border/default"),
        radius=5,
        layout="vertical",
        gap=4,
        main_align="center",
        cross_align="center",
    )
    if s_lbl == "Clear":
        frame("SymClear", 10, 10, parent=obtn, fill="none", stroke=v("Theme/text/secondary"), stroke_weight=1.4, radius=2)
    elif s_lbl == "Black":
        rect("SymBlack", 10, 10, obtn, fill=v("Theme/text/secondary"), radius=2)
    elif s_lbl == "Logo":
        logo_ic = frame("SymLogo", 10, 10, parent=obtn, fill="none", stroke=v("Theme/text/secondary"), stroke_weight=1.3, radius=99, layout="horizontal", main_align="center", cross_align="center")
        rect("SymLogoDot", 3.5, 3.5, logo_ic, fill=v("Theme/text/secondary"), radius=99)
    txt(s_lbl, parent=obtn, size=9, style="Medium", color=v("Theme/text/secondary"), line_height="100%")

# Tier 2 — Primary Cue Transport Row (Next › is sole solid accent CTA)
tr_row = frame("TransportRow", 358, 40, parent=prev, layout="horizontal", padding=[0, 12, 8, 12], gap=6, cross_align="center")
pill("‹ Prev", tr_row, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=11, style="Medium", width=70, height=30, radius=5)
pill("Next ›", tr_row, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=12, style="Bold", width=116, height=30, radius=5)
pill("Next Group »", tr_row, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=11, style="Medium", width=96, height=30, radius=5)
lock_btn = frame(
    "LockBtn",
    34,
    30,
    parent=tr_row,
    fill=v("Theme/bg/surface"),
    stroke=v("Theme/border/default"),
    radius=5,
    layout="vertical",
    gap=0,
    main_align="center",
    cross_align="center",
)
frame("Shackle", 6, 5, parent=lock_btn, fill="none", stroke=v("Theme/text/secondary"), stroke_weight=1.4, radius=3)
rect("LockBody", 10, 7, lock_btn, fill=v("Theme/text/secondary"), radius=1.5)

# Tier 3 — Horizontal Active Layer Clear Bar
al_wrap = frame("ActiveLayersBlock", 358, 60, parent=prev, layout="vertical", padding=[0, 12, 10, 12], gap=4, sizing_v="hug")
al_hdr = frame("ActiveLayersHdr", 334, 14, parent=al_wrap, layout="horizontal", main_align="spaceBetween", cross_align="center")
txt("ACTIVE LAYERS", parent=al_hdr, size=9, style="Bold", color=v("Theme/text/muted"), line_height="110%")
txt("1 active", parent=al_hdr, size=9, style="Medium", color=v("Theme/accent/hover"), family="JetBrains Mono", line_height="110%")

al_track = frame(
    "ActiveLayersTrack",
    334,
    32,
    parent=al_wrap,
    fill=v("Theme/bg/canvas"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    layout="horizontal",
    padding=3,
    gap=4,
    cross_align="center",
)
for lname, is_act in [("Slide", True), ("Bg", False), ("Msg", False), ("Ovly", False), ("Aud", False)]:
    lfg = v("Theme/accent/default") if is_act else v("Theme/text/muted")
    lbtn = frame(
        f"Layer:{lname}",
        50,
        24,
        parent=al_track,
        fill=v("Theme/accent/subtle") if is_act else v("Theme/bg/surface"),
        stroke=v("Theme/accent/default") if is_act else v("Theme/border/subtle"),
        radius=4,
        layout="horizontal",
        main_align="center",
        cross_align="center",
    )
    if lname == "Slide":
        txt("T", parent=lbtn, size=12, style="Bold", color=lfg, line_height="100%")
    elif lname == "Bg":
        pic = frame("Icon:Bg", 13, 10, parent=lbtn, fill="none", stroke=lfg, radius=1.5)
        rect("Sun", 2.5, 2.5, pic, fill=lfg, radius=99, x=2, y=2, absolute=True)
        rect("Hill", 6.5, 2.5, pic, fill=lfg, radius=1, x=4.5, y=5, absolute=True)
    elif lname == "Msg":
        msg_ic = frame("Icon:Msg", 13, 9, parent=lbtn, layout="vertical", gap=2, main_align="center", cross_align="min")
        rect("L1", 12, 1.5, msg_ic, fill=lfg, radius=1)
        rect("L2", 9, 1.5, msg_ic, fill=lfg, radius=1)
        rect("L3", 12, 1.5, msg_ic, fill=lfg, radius=1)
    elif lname == "Ovly":
        clk = frame("Icon:Ovly", 12, 12, parent=lbtn, fill="none", stroke=lfg, radius=99)
        rect("HandV", 1.5, 4, clk, fill=lfg, radius=1, x=5.25, y=2.3, absolute=True)
        rect("HandH", 3.5, 1.5, clk, fill=lfg, radius=1, x=5.25, y=5.25, absolute=True)
    elif lname == "Aud":
        txt("♫", parent=lbtn, size=12, style="Medium", color=lfg, line_height="100%")

    if is_act:
        rect("ActiveDot", 4, 4, lbtn, fill=v("Theme/accent/default"), radius=99, x=43, y=3, absolute=True)

rect("LayerSep", 1, 14, al_track, fill=v("Theme/border/default"))
clr_all_btn = frame(
    "ClearAllBtn",
    50,
    24,
    parent=al_track,
    fill=v("Theme/danger/bg"),
    stroke=v("Theme/danger/fg"),
    radius=4,
    layout="horizontal",
    main_align="center",
    cross_align="center",
)
txt("✕", parent=clr_all_btn, size=11, style="Bold", color=v("Theme/danger/fg"), line_height="100%")

divider(prev, 358)

# Inspector Tabs
insp_tabs = frame("InspectorTabs", 358, 32, parent=prev, layout="horizontal", padding=[0, 12, 0, 12], gap=16, cross_align="center")
t_grp = frame("Tab:Groups", 48, 32, parent=insp_tabs, layout="vertical", main_align="spaceBetween", cross_align="center", sizing_h="hug", sizing_v="fixed")
rect("Sp", 36, 2, t_grp, fill="none")
txt("Groups", parent=t_grp, size=12, style="SemiBold", color=v("Theme/text/primary"), line_height="110%")
rect("Ind", 44, 2, t_grp, fill=v("Theme/accent/default"))

for t_lbl in ["Metadata", "Countdown", "Ticker"]:
    t_f = frame(f"Tab:{t_lbl}", 60, 32, parent=insp_tabs, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
    txt(t_lbl, parent=t_f, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")

divider(prev, 358)

# Inspector Body (Groups view)
insp_body = frame("InspectorBody", 358, 347, parent=prev, layout="vertical", padding=12, gap=8)
txt("SONG SECTIONS (CLICK TO JUMP)", parent=insp_body, size=10, style="SemiBold", color=v("Theme/text/muted"))

GROUPS = [
    ("Verse 1", "Primitives/section/verse", "2 slides · Hotkey 1", True),
    ("Chorus", "Primitives/section/chorus", "2 slides · Hotkey 2", False),
    ("Bridge", "Primitives/section/bridge", "2 slides · Hotkey 3", False),
]
for g_name, g_var, g_meta, g_live in GROUPS:
    grow = frame(
        f"Group:{g_name}",
        334,
        42,
        parent=insp_body,
        fill=v("Theme/accent/subtle") if g_live else v("Theme/bg/surface"),
        stroke=v("Theme/accent/default") if g_live else v("Theme/border/subtle"),
        radius=5,
        layout="horizontal",
        padding=[0, 10, 0, 10],
        main_align="spaceBetween",
        cross_align="center",
    )
    gleft = frame("GLeft", 150, 24, parent=grow, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    rect("Swatch", 4, 20, gleft, fill=v(g_var), radius=2)
    txt(g_name, parent=gleft, size=12, style="SemiBold", color=v("Theme/text/primary"))
    txt(g_meta, parent=grow, size=11, style="Regular", color=v("Theme/accent/hover") if g_live else v("Theme/text/muted"), family="JetBrains Mono")

# Countdown & Ticker status card inside bottom of Inspector
overlay_box = frame("OverlayStatus", 334, 98, parent=insp_body, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/subtle"), radius=5, layout="vertical", padding=10, gap=6, sizing_v="hug")
ov_r1 = frame("CtdRow", 314, 20, parent=overlay_box, layout="horizontal", main_align="spaceBetween", cross_align="center")
txt("Global Countdown", parent=ov_r1, size=11, style="Medium", color=v("Theme/text/secondary"))
txt("05:00  ·  Ready", parent=ov_r1, size=11, style="Medium", color=v("Theme/text/primary"), family="JetBrains Mono")
rect("OvSep", 314, 1, overlay_box, fill=v("Theme/border/subtle"))
ov_r2 = frame("TkrRow", 314, 20, parent=overlay_box, layout="horizontal", main_align="spaceBetween", cross_align="center")
txt("Running Ticker", parent=ov_r2, size=11, style="Medium", color=v("Theme/text/secondary"))
txt("Idle · Welcome Banner", parent=ov_r2, size=11, style="Regular", color=v("Theme/text/muted"))
ov_r3 = frame("EndDeckRow", 314, 18, parent=overlay_box, layout="horizontal", main_align="spaceBetween", cross_align="center")
txt("End of Deck", parent=ov_r3, size=11, style="Medium", color=v("Theme/text/secondary"))
txt("Advance to next item", parent=ov_r3, size=11, style="Regular", color=v("Theme/text/muted"))


# ===========================================================================
# ROW 2 (y: 1018 — 48px clean gap below ServicePanel y=970)
# ===========================================================================
ROW2_Y = 1018

# ---------------------------------------------------------------------------
# 6. BottomBin — BibleTab (620x240 at x:80, y:1018)
# ---------------------------------------------------------------------------
section_header("6. BottomBin — BibleTab", 80, ROW2_Y - 24)
bible = frame(
    "BottomBin — BibleTab",
    620,
    240,
    x=80,
    y=ROW2_Y,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

b_hdr = frame("BinTabs", 620, 32, parent=bible, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
b_tabs_l = frame("TabList", 270, 32, parent=b_hdr, layout="horizontal", gap=14, cross_align="center", sizing_h="hug", sizing_v="fixed")
tb_bible = frame("Tab:Bible", 36, 32, parent=b_tabs_l, layout="vertical", main_align="spaceBetween", cross_align="center", sizing_h="hug", sizing_v="fixed")
rect("Sp", 28, 2, tb_bible, fill="none")
txt("Bible", parent=tb_bible, size=12, style="SemiBold", color=v("Theme/text/primary"), line_height="110%")
rect("Ind", 34, 2, tb_bible, fill=v("Theme/accent/default"))
for tl in ["Media", "Audio", "Timers", "Templates"]:
    tf = frame(f"Tab:{tl}", 54, 32, parent=b_tabs_l, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
    txt(tl, parent=tf, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")
txt("1 verse / slide · Superscript on  ▾", parent=b_hdr, size=10, style="Regular", color=v("Theme/text/muted"))

divider(bible, 620)

# Lookup bar
b_bar = frame("BibleLookupBar", 620, 42, parent=bible, layout="horizontal", padding=[0, 12, 0, 12], gap=8, main_align="spaceBetween", cross_align="center")
b_bar_l = frame("LookupInputs", 380, 28, parent=b_bar, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")

sel_trans = frame("TranslationSelect", 74, 28, parent=b_bar_l, fill=v("Theme/bg/surface"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
txt("KJV", parent=sel_trans, size=12, style="SemiBold", color=v("Theme/text/primary"))
txt("▾", parent=sel_trans, size=10, style="Regular", color=v("Theme/text/muted"))

pill("WEB", b_bar_l, fill=v("Theme/bg/surface"), text_color=v("Theme/text/muted"), stroke=v("Theme/border/subtle"), size=11, style="Medium", width=46, height=28, radius=5)

ref_input = frame("TypedRefInput", 240, 28, parent=b_bar_l, fill=v("Theme/bg/canvas"), stroke=v("Theme/accent/default"), radius=5, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
txt("John 3:16-18", parent=ref_input, size=12, style="Medium", color=v("Theme/text/primary"))
txt("↵", parent=ref_input, size=11, style="Regular", color=v("Theme/accent/hover"), family="JetBrains Mono")

b_bar_r = frame("LookupActions", 200, 28, parent=b_bar, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("Present", b_bar_r, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=11, style="SemiBold", width=74, height=28, radius=5)
pill("Add to Service", b_bar_r, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=11, style="Medium", width=108, height=28, radius=5)

divider(bible, 620)

# Book -> Chapter -> Verse columns + Preview
b_cols = frame("BibleColumns", 620, 164, parent=bible, layout="horizontal", gap=0)

col_book = frame("ColBook", 128, 164, parent=b_cols, layout="vertical", padding=6, gap=2)
for bk, act in [("Genesis", False), ("Psalms", False), ("Matthew", False), ("John", True), ("Romans", False)]:
    r = frame(f"Book:{bk}", 116, 26, parent=col_book, fill=v("Theme/accent/subtle") if act else "none", stroke=v("Theme/accent/default") if act else None, radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
    txt(bk, parent=r, size=11, style="SemiBold" if act else "Regular", color=v("Theme/text/primary") if act else v("Theme/text/secondary"))

divider(b_cols, 1, 164)

col_ch = frame("ColChapter", 74, 164, parent=b_cols, layout="vertical", padding=6, gap=2)
for ch, act in [("Ch 1", False), ("Ch 2", False), ("Ch 3", True), ("Ch 4", False), ("Ch 5", False)]:
    r = frame(f"Ch:{ch}", 62, 26, parent=col_ch, fill=v("Theme/accent/subtle") if act else "none", stroke=v("Theme/accent/default") if act else None, radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
    txt(ch, parent=r, size=11, style="SemiBold" if act else "Regular", color=v("Theme/accent/hover") if act else v("Theme/text/secondary"), family="JetBrains Mono")

divider(b_cols, 1, 164)

col_vs = frame("ColVerse", 88, 164, parent=b_cols, layout="vertical", padding=6, gap=2)
v15 = frame("Vs:v. 15", 76, 26, parent=col_vs, fill="none", radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
txt("v. 15", parent=v15, size=11, style="Regular", color=v("Theme/text/secondary"), family="JetBrains Mono")

vrange = frame(
    "VerseRange:16-18",
    76,
    82,
    parent=col_vs,
    fill=v("Theme/accent/subtle"),
    stroke=v("Theme/accent/default"),
    radius=4,
    clip=True,
    layout="vertical",
    gap=0,
    sizing_v="hug",
)
for v_idx, vs in enumerate(["v. 16", "v. 17", "v. 18"]):
    r = frame(f"Vs:{vs}", 74, 26, parent=vrange, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
    txt(vs, parent=r, size=11, style="SemiBold", color=v("Theme/accent/hover"), family="JetBrains Mono")
    if v_idx < 2:
        divider(vrange, 74)

v19 = frame("Vs:v. 19", 76, 26, parent=col_vs, fill="none", radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
txt("v. 19", parent=v19, size=11, style="Regular", color=v("Theme/text/secondary"), family="JetBrains Mono")

divider(b_cols, 1, 164)

col_prev = frame("VersePreview", 327, 164, parent=b_cols, fill=v("Theme/bg/canvas"), layout="vertical", padding=12, gap=6)
txt("John 3:16-18  (KJV)", parent=col_prev, size=11, style="SemiBold", color=v("Theme/accent/hover"))
txt(
    "16 For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.\n17 For God sent not his Son into the world to condemn the world…",
    parent=col_prev,
    size=11,
    style="Regular",
    color=v("Theme/text/primary"),
    line_height="145%",
    width=303,
)


# ---------------------------------------------------------------------------
# 7. BottomBin — MediaTab (620x240 at x:740, y:1018)
# ---------------------------------------------------------------------------
section_header("7. BottomBin — MediaTab", 740, ROW2_Y - 24)
media = frame(
    "BottomBin — MediaTab",
    620,
    240,
    x=740,
    y=ROW2_Y,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

m_hdr = frame("BinTabs", 618, 32, parent=media, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
m_tabs_l = frame("TabList", 270, 32, parent=m_hdr, layout="horizontal", gap=14, cross_align="center", sizing_h="hug", sizing_v="fixed")
tb_b = frame("Tab:Bible", 36, 32, parent=m_tabs_l, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
txt("Bible", parent=tb_b, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")

tb_m = frame("Tab:Media", 42, 32, parent=m_tabs_l, layout="vertical", main_align="spaceBetween", cross_align="center", sizing_h="hug", sizing_v="fixed")
rect("Sp", 34, 2, tb_m, fill="none")
txt("Media", parent=tb_m, size=12, style="SemiBold", color=v("Theme/text/primary"), line_height="110%")
rect("Ind", 40, 2, tb_m, fill=v("Theme/accent/default"))

for tl in ["Audio", "Timers", "Templates"]:
    tf = frame(f"Tab:{tl}", 54, 32, parent=m_tabs_l, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
    txt(tl, parent=tf, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")

m_hdr_r = frame("MediaHeaderRight", 210, 24, parent=m_hdr, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("1× Prev · 2× Show", m_hdr_r, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/subtle"), size=9, style="Medium", family="JetBrains Mono", pad_x=6, pad_y=2, radius=4)
pill("+ Import", m_hdr_r, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=10, style="Medium", pad_x=7, pad_y=2, radius=4)
txt("▾", parent=m_hdr_r, size=11, style="Regular", color=v("Theme/text/muted"))

divider(media, 618)

m_body = frame("MediaBody", 618, 205, parent=media, layout="horizontal", gap=0)

# Col 1: Media Playlists Sidebar (114x205)
m_pls = frame("MediaPlaylists", 114, 205, parent=m_body, fill=v("Theme/bg/base"), layout="vertical", padding=[8, 6, 8, 6], gap=2)
txt("PLAYLISTS", parent=m_pls, size=9, style="Bold", color=v("Theme/text/muted"))
for pl_name, pl_cnt, pl_act, pl_warn in [
    ("All Media", "24", False, False),
    ("Backgrounds", "12", True, False),
    ("Foregrounds", "6", False, False),
    ("Stills", "5", False, False),
    ("Outside", "! 1", False, True),
]:
    prow = frame(
        f"Playlist:{pl_name}",
        102,
        24,
        parent=m_pls,
        fill=v("Theme/accent/subtle") if pl_act else "none",
        stroke=v("Theme/accent/default") if pl_act else None,
        radius=4,
        layout="horizontal",
        padding=[0, 6, 0, 6],
        main_align="spaceBetween",
        cross_align="center",
    )
    txt(pl_name, parent=prow, size=10, style="SemiBold" if pl_act else "Regular", color=v("Theme/text/primary") if pl_act else v("Theme/text/secondary"))
    txt(pl_cnt, parent=prow, size=9, style="SemiBold" if (pl_act or pl_warn) else "Regular", color=v("Theme/warning/fg") if pl_warn else (v("Theme/accent/hover") if pl_act else v("Theme/text/muted")), family="JetBrains Mono")
pl_new = frame("NewPlaylist", 102, 18, parent=m_pls, layout="horizontal", padding=[0, 6, 0, 6], cross_align="center")
txt("+ Playlist", parent=pl_new, size=10, style="Medium", color=v("Theme/text/muted"))

divider(m_body, 1, 205)

# Col 2: ProPresenter 2x2 Thumbnail Grid (334x205)
m_cards = frame("MediaThumbGrid", 334, 205, parent=m_body, fill=v("Theme/bg/canvas"), layout="vertical", padding=8, gap=8)
PANEL_TILES = [
    [
        ("DuskWorship.mp4", "LOOP", "0:30", "live", "#151B3A"),
        ("ocean-waves.mp4", "!", "0:30", "preview", "#0D293E"),
    ],
    [
        ("Intro_Reel.mov", "MOV", "64%", "transcoding", "#271B0E"),
        ("Cross_Still.png", "IMG", "1080p", "normal", "#2A1F18"),
    ],
]
for r_idx, row_tiles in enumerate(PANEL_TILES):
    mrow = frame(f"MediaRow{r_idx+1}", 318, 90, parent=m_cards, layout="horizontal", gap=8)
    for mname, mtag, mdur, mstate, mbg in row_tiles:
        is_live = mstate == "live"
        is_prev = mstate == "preview"
        is_tr = mstate == "transcoding"
        sw = 2 if is_live else (1.5 if is_prev else 1)
        iw = 155 - 2 * sw
        ih = 90 - 2 * sw
        tile_stroke = v("Theme/accent/default") if is_live else (v("Theme/info/fg") if is_prev else v("Theme/border/default"))
        tile = frame(
            f"Tile:{mname}",
            155,
            90,
            parent=mrow,
            fill=v("Theme/bg/surface"),
            stroke=tile_stroke,
            stroke_weight=sw,
            radius=5,
            clip=True,
            layout="vertical",
            gap=0,
        )
        thumb = frame("Thumb", iw, ih - 20, parent=tile, fill=mbg, layout="vertical", padding=4, main_align="spaceBetween")
        t_top = frame("ThumbBadges", iw - 8, 16, parent=thumb, layout="horizontal", main_align="spaceBetween", cross_align="center")
        if mtag == "!":
            pill("! outside", t_top, fill=v("Theme/warning/bg"), text_color=v("Theme/warning/fg"), size=8, style="SemiBold", pad_x=4, pad_y=1, radius=3)
        else:
            pill(mtag, t_top, fill="#0D0B08CC", text_color="#E7E5E4", size=8, style="Bold", family="JetBrains Mono", pad_x=4, pad_y=1, radius=3)

        if is_live:
            pill("LIVE", t_top, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=8, style="Bold", family="JetBrains Mono", pad_x=4, pad_y=1, radius=3)
        elif is_prev:
            pill("PREVIEW", t_top, fill=v("Theme/info/bg"), text_color=v("Theme/info/fg"), size=8, style="Bold", family="JetBrains Mono", pad_x=4, pad_y=1, radius=3)
        elif is_tr:
            pill("64%", t_top, fill="#0D0B08CC", text_color=v("Theme/accent/hover"), size=8, style="Bold", family="JetBrains Mono", pad_x=4, pad_y=1, radius=3)

        if is_tr:
            tr_well = frame("ProgTrack", iw - 8, 4, parent=thumb, fill="#0D0B08CC", radius=9999, clip=True, layout="horizontal")
            rect("ProgFill", int((iw - 8) * 0.64), 4, tr_well, fill=v("Theme/accent/default"), radius=9999)

        cap = frame("Cap", iw, 20, parent=tile, fill=v("Theme/bg/surface"), layout="horizontal", padding=[0, 6, 0, 6], main_align="spaceBetween", cross_align="center")
        txt(mname, parent=cap, size=9, style="SemiBold" if (is_live or is_prev) else "Medium", color=v("Theme/text/primary") if (is_live or is_prev) else v("Theme/text/secondary"))
        txt(mdur, parent=cap, size=9, style="Regular", color=v("Theme/text/muted"), family="JetBrains Mono")

divider(m_body, 1, 205)

# Col 3: Dismissible Single-Click Scrubbable Preview Strip (168x205)
m_prev = frame("SingleClickPreview", 168, 205, parent=m_body, fill=v("Theme/bg/base"), layout="vertical", padding=8, gap=6)
mp_hdr = frame("PreviewStripHdr", 152, 14, parent=m_prev, layout="horizontal", main_align="spaceBetween", cross_align="center")
txt("PREVIEW · 1×", parent=mp_hdr, size=9, style="Bold", color=v("Theme/info/fg"), line_height="100%")
txt("✕", parent=mp_hdr, size=10, style="Medium", color=v("Theme/text/muted"), line_height="100%")

m_vid = frame("ScrubPreview", 152, 84, parent=m_prev, fill="#0D293E", stroke=v("Theme/info/fg"), radius=4, clip=True, layout="vertical", padding=5, main_align="spaceBetween", cross_align="center")
rect("Sp", 10, 4, m_vid, fill="none")
play_circle = frame("PlayBtn", 26, 26, parent=m_vid, fill="#0D0B08CC", stroke="#FFFFFF", radius=9999, layout="horizontal", main_align="center", cross_align="center")
txt("▶", parent=play_circle, size=10, style="Bold", color="#FFFFFF", line_height="100%")
scrub = frame("ScrubBar", 142, 12, parent=m_vid, layout="horizontal", gap=4, main_align="spaceBetween", cross_align="center")
txt("0:12", parent=scrub, size=8, style="Medium", color="#FFFFFF", family="JetBrains Mono", line_height="100%")
s_well = frame("ScrubTrack", 88, 4, parent=scrub, fill="#0D0B08B3", radius=9999, clip=True, layout="horizontal", cross_align="center")
rect("ScrubFill", 36, 4, s_well, fill=v("Theme/accent/default"), radius=9999)
txt("0:30", parent=scrub, size=8, style="Medium", color="#D6D3D1", family="JetBrains Mono", line_height="100%")

mp_info = frame("PreviewMeta", 152, 26, parent=m_prev, layout="vertical", gap=2, sizing_v="hug")
txt("ocean-waves.mp4", parent=mp_info, size=10, style="SemiBold", color=v("Theme/text/primary"), line_height="115%")
txt("H.264 · 0:30", parent=mp_info, size=9, style="Regular", color=v("Theme/text/muted"), family="JetBrains Mono", line_height="115%")

m_acts = frame("MediaActions", 152, 24, parent=m_prev, layout="horizontal", gap=6)
pill("Show Live", m_acts, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=10, style="SemiBold", width=88, height=24, radius=4)
pill("Copy In", m_acts, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=10, style="Medium", width=58, height=24, radius=4)


# ---------------------------------------------------------------------------
# 8. Live-Critical States Cluster (x:1400, y:1018)
# ---------------------------------------------------------------------------
section_header("8. Live-Critical States", 1400, ROW2_Y - 24)
lcs = frame(
    "Live-Critical States",
    380,
    520,
    x=1400,
    y=ROW2_Y,
    layout="vertical",
    gap=12,
    sizing_h="fixed",
    sizing_v="hug",
)

# 8a. Empty Service
s_empty = frame("State: Empty Service", 380, 102, parent=lcs, fill=v("Theme/bg/base"), stroke=v("Theme/border/subtle"), radius=6, layout="vertical", padding=14, gap=6, main_align="center", cross_align="center")
empty_ico = frame("EmptyIcon", 26, 26, parent=s_empty, fill=v("Theme/bg/surface"), stroke=v("Theme/border/default"), radius=9999, layout="horizontal", main_align="center", cross_align="center")
txt("+", parent=empty_ico, size=14, style="Medium", color=v("Theme/text/secondary"), line_height="100%")
txt("Empty Service Plan", parent=s_empty, size=12, style="SemiBold", color=v("Theme/text/primary"))
txt("Drag songs or click + to build today's service", parent=s_empty, size=11, style="Regular", color=v("Theme/text/muted"))

# 8b. No Search Results
s_nosrch = frame("State: No Search Results", 380, 96, parent=lcs, fill=v("Theme/bg/base"), stroke=v("Theme/border/subtle"), radius=6, layout="vertical", padding=14, gap=6, main_align="center", cross_align="center")
txt('No search results for "graceful"', parent=s_nosrch, size=12, style="SemiBold", color=v("Theme/text/primary"))
txt("Check spelling or clear smart filter chips", parent=s_nosrch, size=11, style="Regular", color=v("Theme/text/muted"))
pill("Clear Search", s_nosrch, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/default"), size=10, style="Medium", pad_x=10, pad_y=3, radius=4)

# 8c. Output Disconnected (calm neutral + spinner, NO amber/red panic)
s_disc = frame("State: Output Disconnected", 380, 68, parent=lcs, fill=v("Theme/bg/surface"), stroke=v("Theme/border/default"), radius=6, layout="horizontal", padding=[12, 14, 12, 14], gap=12, cross_align="center")
spinner = frame("NeutralSpinner", 22, 22, parent=s_disc, fill="none", stroke=v("Theme/border/strong"), stroke_weight=2, radius=9999)
ellipse("SpinnerDot", 5, spinner, fill=v("Theme/text/primary"), x=8.5, y=-0.5, absolute=True)
disc_col = frame("DiscText", 300, 38, parent=s_disc, layout="vertical", gap=2, main_align="center", sizing_h="hug", sizing_v="hug")
txt("Output 1 — display disconnected", parent=disc_col, size=12, style="SemiBold", color=v("Theme/text/primary"))
txt("Holding last frame calmly · Waiting for display", parent=disc_col, size=11, style="Regular", color=v("Theme/text/muted"))

# 8d. Crash Recovery Banner
s_crash = frame("State: Crash Recovery Banner", 380, 66, parent=lcs, fill=v("Theme/bg/elevated"), stroke=v("Theme/accent/default"), radius=6, layout="horizontal", padding=[10, 12, 10, 12], main_align="spaceBetween", cross_align="center")
crash_txt = frame("CrashText", 200, 38, parent=s_crash, layout="vertical", gap=2, main_align="center", sizing_h="hug", sizing_v="hug")
txt("Recovered Sunday Service", parent=crash_txt, size=12, style="SemiBold", color=v("Theme/text/primary"))
txt("Resume last output?", parent=crash_txt, size=11, style="Regular", color=v("Theme/text/secondary"))
crash_btns = frame("CrashBtns", 132, 28, parent=s_crash, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("Resume", crash_btns, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=11, style="SemiBold", pad_x=10, pad_y=5, radius=4)
pill("Dismiss", crash_btns, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/default"), size=11, style="Medium", pad_x=8, pad_y=5, radius=4)

# 8e. Toast Stack
s_toasts = frame("State: Toast Stack", 380, 96, parent=lcs, layout="vertical", gap=8, sizing_h="fixed", sizing_v="hug")
t1 = frame("Toast:Success", 380, 40, parent=s_toasts, fill=v("Theme/bg/elevated"), stroke=v("Theme/success/fg"), radius=6, layout="horizontal", padding=[0, 12, 0, 12], gap=8, cross_align="center", effects=[{"type": "dropShadow", "color": "#00000066", "offset": [0, 4], "radius": 12}])
ellipse("OkDot", 8, t1, fill=v("Theme/success/fg"))
txt("Transcode complete: intro-drone.mp4", parent=t1, size=11, style="Medium", color=v("Theme/text/primary"))

t2 = frame("Toast:Warning", 380, 40, parent=s_toasts, fill=v("Theme/bg/elevated"), stroke=v("Theme/warning/fg"), radius=6, layout="horizontal", padding=[0, 12, 0, 12], gap=8, cross_align="center", effects=[{"type": "dropShadow", "color": "#00000066", "offset": [0, 4], "radius": 12}])
ellipse("WarnDot", 8, t2, fill=v("Theme/warning/fg"))
txt("ocean-waves.mp4 is outside media folder", parent=t2, size=11, style="Medium", color=v("Theme/text/primary"))


# ===========================================================================
# 4b. SlidesList (Lyrics Panel — List Mode, 740x520 at x:80, y:1560)
# ===========================================================================
LIST_Y = 1560
section_header("4b. SlidesList (Lyrics Panel — List Mode)", 80, LIST_Y - 24)
sl = frame(
    "SlidesList",
    740,
    520,
    x=80,
    y=LIST_Y,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

# Header with QuickSlideBar + Grid|List toggle (List active)
sl_hdr = frame("SlidesListHeader", 740, 46, parent=sl, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
sl_title = frame("DeckTitle", 165, 24, parent=sl_hdr, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
txt("Amazing Grace", parent=sl_title, size=13, style="SemiBold", color=v("Theme/text/primary"))
pill("7 slides", sl_title, fill=v("Theme/bg/surface"), text_color=v("Theme/text/muted"), size=10, style="Medium", family="JetBrains Mono", pad_x=6, pad_y=2, radius=4)

sl_quick = frame("QuickSlideBar", 320, 30, parent=sl_hdr, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=[0, 4, 0, 10], main_align="spaceBetween", cross_align="center")
txt("Quick Slide…  Type lyric & Enter", parent=sl_quick, size=11, style="Regular", color=v("Theme/text/muted"))
pill("Present", sl_quick, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=10, style="SemiBold", pad_x=8, pad_y=3, radius=3)

sl_toggle = frame("GridListToggle", 92, 28, parent=sl_hdr, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=2, gap=2, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("Grid", sl_toggle, fill="none", text_color=v("Theme/text/muted"), size=11, style="Medium", pad_x=10, pad_y=3, radius=4)
pill("List", sl_toggle, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), size=11, style="SemiBold", pad_x=10, pad_y=3, radius=4)

divider(sl, 740)

# Arrangement strip
sl_arr = frame("ArrangementBar", 740, 32, parent=sl, fill=v("Theme/bg/canvas"), layout="horizontal", padding=[0, 12, 0, 12], gap=6, cross_align="center")
txt("Arrangement:", parent=sl_arr, size=11, style="Medium", color=v("Theme/text/muted"))
for sec_lbl, sec_var in [
    ("Verse 1", "Primitives/section/verse"),
    ("Chorus", "Primitives/section/chorus"),
    ("Verse 2", "Primitives/section/verse"),
    ("Chorus", "Primitives/section/chorus"),
    ("Bridge", "Primitives/section/bridge"),
]:
    pill(sec_lbl, sl_arr, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/subtle"), size=10, style="Medium", pad_x=7, pad_y=2, radius=9999, dot_color=v(sec_var))

divider(sl, 740)

# Grouped list body (sections hold clean unlabelled lyric rows)
list_body = frame("ListBody", 740, 411, parent=sl, fill=v("Theme/bg/canvas"), layout="vertical", padding=10, gap=8)

LIST_GROUPS = [
    (
        "Verse 1",
        "Primitives/section/verse",
        "Key 1",
        [
            ("01", "Amazing grace, how sweet the sound", "normal", "2 lines"),
            ("02", "That saved a wretch like me, I once was lost", "live", "LIVE"),
        ],
    ),
    (
        "Chorus",
        "Primitives/section/chorus",
        "Key 2",
        [
            ("03", "My chains are gone, I've been set free", "hover", "Edit · ⋯"),
            ("04", "My God, my Savior has ransomed me", "normal", "2 lines"),
            ("05", "And like a flood His mercy reigns, unending love", "override", "Custom"),
        ],
    ),
    (
        "Bridge",
        "Primitives/section/bridge",
        "Key 3",
        [
            ("06", "The earth shall soon dissolve like snow", "normal", "2 lines"),
            ("07", "The sun forbear to shine", "normal", "2 lines"),
        ],
    ),
]

for sec_name, sec_tok, hotkey, group_rows in LIST_GROUPS:
    grp = frame(
        f"ListGroup_{sec_name}",
        720,
        96,
        parent=list_body,
        fill=v("Theme/bg/base"),
        stroke=v("Theme/border/subtle"),
        radius=6,
        clip=True,
        layout="vertical",
        gap=0,
        sizing_v="hug",
    )
    ghdr = frame(
        f"ListGroupHdr_{sec_name}",
        718,
        26,
        parent=grp,
        fill=v("Theme/bg/surface"),
        layout="horizontal",
        padding=[0, 10, 0, 10],
        main_align="spaceBetween",
        cross_align="center",
    )
    ghdr_l = frame(f"ListGroupHdrL_{sec_name}", 240, 20, parent=ghdr, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    rect(f"ListGroupBar_{sec_name}", 4, 14, ghdr_l, fill=v(sec_tok), radius=2)
    txt(sec_name, parent=ghdr_l, size=11, style="SemiBold", color=v("Theme/text/primary"), line_height="110%")
    txt(f"{len(group_rows)} slides", parent=ghdr_l, size=10, style="Medium", color=v("Theme/text/muted"), family="JetBrains Mono")
    pill(hotkey, ghdr, fill=v("Theme/bg/elevated"), text_color=v("Theme/text/muted"), stroke=v("Theme/border/subtle"), size=9, style="Medium", family="JetBrains Mono", pad_x=5, pad_y=1, radius=3)

    divider(grp, 718)

    grows = frame(
        f"ListGroupRows_{sec_name}",
        718,
        44,
        parent=grp,
        layout="vertical",
        padding=[6, 8, 6, 8],
        gap=4,
        sizing_v="hug",
    )
    for r_num, r_lyric, r_state, r_meta in group_rows:
        is_live = r_state == "live"
        is_hover = r_state == "hover"
        row_fill = v("Theme/accent/subtle") if is_live else (v("Theme/bg/hover") if is_hover else v("Theme/bg/surface"))
        row_stroke = v("Theme/accent/default") if is_live else (v("Theme/border/default") if is_hover else v("Theme/border/subtle"))
        lrow = frame(
            f"ListRow_{r_num}",
            702,
            32,
            parent=grows,
            fill=row_fill,
            stroke=row_stroke,
            stroke_weight=1.5 if is_live else 1,
            radius=5,
            layout="horizontal",
            padding=[0, 10, 0, 10],
            gap=10,
            cross_align="center",
        )
        c_num = frame("CNum", 24, 20, parent=lrow, layout="horizontal", cross_align="center")
        txt(r_num, parent=c_num, size=11, style="SemiBold" if is_live else "Medium", color=v("Theme/accent/hover") if is_live else v("Theme/text/muted"), family="JetBrains Mono")

        c_lyr = frame("CLyr", 538, 20, parent=lrow, layout="horizontal", cross_align="center")
        txt(r_lyric, parent=c_lyr, size=12, style="SemiBold" if is_live else "Regular", color=v("Theme/text/primary") if (is_live or is_hover) else v("Theme/text/secondary"))

        c_st = frame("CStatus", 100, 22, parent=lrow, layout="horizontal", main_align="max", cross_align="center")
        if is_live:
            pill("LIVE", c_st, fill=v("Theme/accent/default"), text_color=v("Theme/text/on-accent"), size=9, style="Bold", family="JetBrains Mono", pad_x=7, pad_y=2, radius=3)
        elif is_hover:
            pill("Edit · ⋯", c_st, fill=v("Theme/bg/elevated"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=10, style="Medium", pad_x=7, pad_y=2, radius=4)
        elif r_state == "override":
            pill("Custom", c_st, fill=v("Theme/info/bg"), text_color=v("Theme/info/fg"), size=9, style="SemiBold", pad_x=6, pad_y=2, radius=3)
        else:
            txt(r_meta, parent=c_st, size=10, style="Regular", color=v("Theme/text/muted"), family="JetBrains Mono")

divider(sl, 740)
sl_ftr = frame("SlidesListFooter", 740, 28, parent=sl, fill=v("Theme/bg/canvas"), layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
txt("↑/↓ Navigate · Enter Present · Right-click for actions", parent=sl_ftr, size=10, style="Regular", color=v("Theme/text/muted"))
txt("7 slides · Auto-shrink min 16pt", parent=sl_ftr, size=10, style="Medium", color=v("Theme/text/secondary"), family="JetBrains Mono")


# ===========================================================================
# 7b. BottomBin — TimersTab (620x240 at x:860, y:1560)
# ===========================================================================
section_header("7b. BottomBin — TimersTab", 860, LIST_Y - 24)
timers_p = frame(
    "BottomBin — TimersTab",
    620,
    240,
    x=860,
    y=LIST_Y,
    fill=v("Theme/bg/base"),
    stroke=v("Theme/border/subtle"),
    radius=6,
    clip=True,
    layout="vertical",
    gap=0,
)

t_hdr = frame("BinTabs", 618, 32, parent=timers_p, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
t_tabs_l = frame("TabList", 270, 32, parent=t_hdr, layout="horizontal", gap=14, cross_align="center", sizing_h="hug", sizing_v="fixed")
for tl in ["Bible", "Media", "Audio"]:
    tf = frame(f"Tab:{tl}", 40, 32, parent=t_tabs_l, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
    txt(tl, parent=tf, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")

tb_tm = frame("Tab:Timers", 46, 32, parent=t_tabs_l, layout="vertical", main_align="spaceBetween", cross_align="center", sizing_h="hug", sizing_v="fixed")
rect("Sp", 36, 2, tb_tm, fill="none")
txt("Timers", parent=tb_tm, size=12, style="SemiBold", color=v("Theme/text/primary"), line_height="110%")
rect("Ind", 44, 2, tb_tm, fill=v("Theme/accent/default"))

tb_tp = frame("Tab:Templates", 64, 32, parent=t_tabs_l, layout="vertical", main_align="center", cross_align="center", sizing_h="hug", sizing_v="fixed")
txt("Templates", parent=tb_tp, size=12, style="Medium", color=v("Theme/text/secondary"), line_height="110%")

t_hdr_r = frame("TimersHeaderRight", 150, 24, parent=t_hdr, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
pill("F5", t_hdr_r, fill=v("Theme/bg/surface"), text_color=v("Theme/text/secondary"), stroke=v("Theme/border/subtle"), size=9, style="Medium", family="JetBrains Mono", pad_x=5, pad_y=2, radius=4)
pill("+ Timer", t_hdr_r, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=10, style="Medium", pad_x=7, pad_y=2, radius=4)
txt("▾", parent=t_hdr_r, size=11, style="Regular", color=v("Theme/text/muted"))

divider(timers_p, 618)

t_body = frame("TimersBody", 618, 205, parent=timers_p, layout="horizontal", gap=0)

# Left: Active Timers & Clocks List (356x205)
t_list_p = frame("TimersList", 356, 205, parent=t_body, fill=v("Theme/bg/canvas"), layout="vertical", padding=8, gap=6)
for p_name, p_mode, p_time, p_run, p_sel, p_out, p_stg, p_clk in [
    ("Pre-Service", "CD", "04:30", True, True, True, True, False),
    ("Start 10:00", "TO", "10:00", False, False, False, True, False),
    ("Sermon", "UP", "00:00", False, False, False, True, False),
    ("System Clock", "CLK", "09:45", True, False, False, True, True),
]:
    trow = frame(
        f"TimerRow:{p_name}",
        340,
        42,
        parent=t_list_p,
        fill=v("Theme/accent/subtle") if p_sel else v("Theme/bg/surface"),
        stroke=v("Theme/accent/default") if p_sel else v("Theme/border/subtle"),
        radius=5,
        layout="horizontal",
        padding=[0, 8, 0, 8],
        gap=6,
        main_align="spaceBetween",
        cross_align="center",
    )
    pill(
        p_mode,
        trow,
        fill=v("Theme/accent/default") if p_sel else v("Theme/bg/canvas"),
        text_color=v("Theme/text/on-accent") if p_sel else v("Theme/text/muted"),
        stroke=None if p_sel else v("Theme/border/subtle"),
        size=8,
        style="Bold",
        family="JetBrains Mono",
        width=34,
        height=20,
        radius=4,
    )
    t_title = frame("TName", 126, 20, parent=trow, layout="horizontal", cross_align="center")
    txt(p_name, parent=t_title, size=11, style="SemiBold" if p_sel else "Medium", color=v("Theme/text/primary") if p_sel else v("Theme/text/secondary"))

    t_time = frame("TVal", 62, 20, parent=trow, layout="horizontal", main_align="max", cross_align="center")
    txt(p_time, parent=t_time, size=12, style="Bold", color=v("Theme/accent/hover") if p_sel else v("Theme/text/primary"), family="JetBrains Mono")

    t_ctrl = frame("TCtrls", 84, 22, parent=trow, layout="horizontal", gap=3, main_align="max", cross_align="center")
    if not p_clk:
        pp = frame(
            "PP",
            22,
            22,
            parent=t_ctrl,
            fill=v("Theme/accent/default") if p_sel else v("Theme/bg/base"),
            stroke=None if p_sel else v("Theme/border/default"),
            radius=4,
            layout="horizontal",
            gap=2,
            main_align="center",
            cross_align="center",
        )
        if p_run:
            rect("B1", 2, 8, pp, fill=v("Theme/text/on-accent"), radius=1)
            rect("B2", 2, 8, pp, fill=v("Theme/text/on-accent"), radius=1)
        else:
            txt("▶", parent=pp, size=8, style="Bold", color=v("Theme/text/secondary"), line_height="100%")
    else:
        pill("12h", t_ctrl, fill=v("Theme/bg/base"), text_color=v("Theme/text/muted"), stroke=v("Theme/border/subtle"), size=8, family="JetBrains Mono", width=22, height=22, radius=4, pad_x=2)

    pill(
        "Out",
        t_ctrl,
        fill=v("Theme/accent/subtle") if p_out else v("Theme/bg/base"),
        text_color=v("Theme/accent/hover") if p_out else v("Theme/text/muted"),
        stroke=v("Theme/accent/default") if p_out else v("Theme/border/subtle"),
        size=8,
        style="SemiBold" if p_out else "Medium",
        width=28,
        height=22,
        radius=4,
        pad_x=3,
    )
    pill(
        "Stg",
        t_ctrl,
        fill=v("Theme/success/bg") if p_stg else v("Theme/bg/base"),
        text_color=v("Theme/success/fg") if p_stg else v("Theme/text/muted"),
        stroke=v("Theme/success/fg") if p_stg else v("Theme/border/subtle"),
        size=8,
        style="SemiBold" if p_stg else "Medium",
        width=28,
        height=22,
        radius=4,
        pad_x=3,
    )

divider(t_body, 1, 205)

# Right: Adjust Display Controls (261x205)
t_adj_p = frame("AdjustTimerDisplay", 261, 205, parent=t_body, fill=v("Theme/bg/base"), layout="vertical", padding=8, gap=7)
adj_hdr = frame("AdjHdr", 245, 14, parent=t_adj_p, layout="horizontal", main_align="spaceBetween", cross_align="center")
txt("ADJUST DISPLAY", parent=adj_hdr, size=9, style="Bold", color=v("Theme/text/muted"), line_height="110%")
txt("Top-Right", parent=adj_hdr, size=9, style="SemiBold", color=v("Theme/accent/hover"), family="JetBrains Mono", line_height="110%")

mode_tr_p = frame("TimerModeTrack", 245, 26, parent=t_adj_p, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/subtle"), radius=5, layout="horizontal", padding=2, gap=2, cross_align="center")
for m_lbl, m_act, mw in [("CD", True, 58), ("To Time", False, 59), ("Up", False, 58), ("Clock", False, 58)]:
    mseg = frame(
        f"TMode:{m_lbl}",
        mw,
        20,
        parent=mode_tr_p,
        fill=v("Theme/bg/elevated") if m_act else "none",
        stroke=v("Theme/accent/default") if m_act else None,
        radius=4,
        layout="horizontal",
        main_align="center",
        cross_align="center",
    )
    txt(m_lbl, parent=mseg, size=10, style="SemiBold" if m_act else "Medium", color=v("Theme/text/primary") if m_act else v("Theme/text/muted"), line_height="100%")

nudge_p = frame("DurationNudgeRow", 245, 26, parent=t_adj_p, layout="horizontal", gap=4, cross_align="center")
dur_p = frame("DurationInp", 56, 26, parent=nudge_p, fill=v("Theme/bg/canvas"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", main_align="center", cross_align="center")
txt("05:00", parent=dur_p, size=11, style="SemiBold", color=v("Theme/text/primary"), family="JetBrains Mono")
for nl in ["-1m", "+1m", "+5m"]:
    pill(nl, nudge_p, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=9, family="JetBrains Mono", width=38, height=26, radius=5, pad_x=4)
pos_p = frame("PosSel", 59, 26, parent=nudge_p, fill=v("Theme/bg/surface"), stroke=v("Theme/border/default"), radius=5, layout="horizontal", padding=[0, 5, 0, 5], main_align="spaceBetween", cross_align="center")
txt("Pos", parent=pos_p, size=10, style="Medium", color=v("Theme/text/secondary"))
txt("▾", parent=pos_p, size=9, style="Regular", color=v("Theme/text/muted"))

vis_p = frame("ShowOnRow", 245, 22, parent=t_adj_p, layout="horizontal", gap=5, cross_align="center")
txt("Show:", parent=vis_p, size=10, style="Medium", color=v("Theme/text/muted"))
pill("Out", vis_p, fill=v("Theme/accent/subtle"), text_color=v("Theme/accent/hover"), stroke=v("Theme/accent/default"), dot_color=v("Theme/accent/default"), size=9, pad_x=6, pad_y=2, height=22, radius=4)
pill("Stg", vis_p, fill=v("Theme/success/bg"), text_color=v("Theme/success/fg"), stroke=v("Theme/success/fg"), dot_color=v("Theme/success/fg"), size=9, pad_x=6, pad_y=2, height=22, radius=4)
pill("Overrun", vis_p, fill=v("Theme/bg/surface"), text_color=v("Theme/text/muted"), stroke=v("Theme/border/subtle"), dot_color=v("Theme/text/muted"), size=9, pad_x=6, pad_y=2, height=22, radius=4)

act_p = frame("TimerActionsRow", 245, 26, parent=t_adj_p, layout="horizontal", gap=5, cross_align="center")
pause_p = frame("PauseCTA", 88, 26, parent=act_p, fill=v("Theme/accent/default"), radius=5, layout="horizontal", gap=5, main_align="center", cross_align="center")
pico_p = frame("PIco", 7, 9, parent=pause_p, layout="horizontal", gap=2, cross_align="center")
rect("B1", 2, 9, pico_p, fill=v("Theme/text/on-accent"), radius=1)
rect("B2", 2, 9, pico_p, fill=v("Theme/text/on-accent"), radius=1)
txt("Pause", parent=pause_p, size=11, style="Bold", color=v("Theme/text/on-accent"), line_height="100%")
pill("Reset", act_p, fill=v("Theme/bg/surface"), text_color=v("Theme/text/primary"), stroke=v("Theme/border/default"), size=10, style="Medium", width=70, height=26, radius=5)
pill("Hide", act_p, fill=v("Theme/danger/bg"), text_color=v("Theme/danger/fg"), stroke=v("Theme/danger/fg"), size=10, style="SemiBold", width=77, height=26, radius=5)


if __name__ == "__main__":
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("design/scripts/03-workspace-panels.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(cmds, indent=2), encoding="utf-8")
    print(f"Wrote {len(cmds)} commands to {out_path}")
