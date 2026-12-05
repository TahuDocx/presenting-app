#!/usr/bin/env python3
"""Generate FigCraft commands for slice 02b-primitives-overlays on Page '02 Primitives'."""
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
    step = {"command": command, "params": params}
    if as_name:
        step["as"] = as_name
    cmds.append(step)
    return as_name


def ref(name: str) -> dict:
    return {"$ref": name}


def var(name: str) -> dict:
    return {"$var": name}


def make_text(
    parent: str | None,
    text: str,
    *,
    name: str | None = None,
    x: float | None = None,
    y: float | None = None,
    width: float | None = None,
    fill: str | dict = var("Theme/text/primary"),
    size: int = 13,
    style: str = "Regular",
    family: str = "Inter",
    line_height: str | int = "140%",
    align: str = "left",
    resize: str = "widthAndHeight",
    extra_props: dict | None = None,
) -> str:
    props: dict = {
        "fill": fill,
        "fontFamily": family,
        "fontStyle": style,
        "fontSize": size,
        "lineHeight": line_height,
        "textAlign": align,
        "textAutoResize": resize,
    }
    if extra_props:
        props.update(extra_props)
    params: dict = {
        "type": "text",
        "name": name or text[:32],
        "text": text,
        "props": props,
    }
    if parent is not None:
        params["parent"] = ref(parent)
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    if width is not None:
        params["width"] = width
    key = uid("txt")
    add("node.create", params, key)
    return key


def make_frame(
    parent: str | None,
    name: str,
    *,
    node_type: str = "frame",
    x: float | None = None,
    y: float | None = None,
    width: float | None = None,
    height: float | None = None,
    props: dict | None = None,
) -> str:
    params: dict = {
        "type": node_type,
        "name": name,
        "props": props or {},
    }
    if parent is not None:
        params["parent"] = ref(parent)
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    if width is not None:
        params["width"] = width
    if height is not None:
        params["height"] = height
    key = uid("frm")
    add("node.create", params, key)
    return key


def make_rect(
    parent: str,
    name: str,
    width: float,
    height: float,
    *,
    x: float | None = None,
    y: float | None = None,
    props: dict | None = None,
) -> str:
    params: dict = {
        "type": "rectangle",
        "parent": ref(parent),
        "name": name,
        "width": width,
        "height": height,
        "props": props or {},
    }
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    key = uid("rct")
    add("node.create", params, key)
    return key


def make_ellipse(
    parent: str,
    name: str,
    width: float,
    height: float,
    *,
    x: float | None = None,
    y: float | None = None,
    props: dict | None = None,
) -> str:
    params: dict = {
        "type": "ellipse",
        "parent": ref(parent),
        "name": name,
        "width": width,
        "height": height,
        "props": props or {},
    }
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    key = uid("elp")
    add("node.create", params, key)
    return key


def make_icon(
    parent: str,
    name: str,
    path_data: str,
    *,
    size: int = 16,
    stroke: dict | str = var("Theme/text/secondary"),
    stroke_weight: float = 1.6,
    fill: dict | str = "none",
) -> str:
    box = make_frame(
        parent,
        f"Icon/{name}",
        width=size,
        height=size,
        props={
            "fill": "none",
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    add(
        "node.create",
        {
            "type": "vector",
            "parent": ref(box),
            "name": "Glyph",
            "path": path_data,
            "props": {
                "fill": fill,
                "stroke": stroke,
                "strokeWeight": stroke_weight,
                "strokeCap": "round",
                "strokeJoin": "round",
            },
        },
        uid("vec"),
    )
    return box


def make_divider(parent: str, *, margin_v: int = 3) -> str:
    wrap = make_frame(
        parent,
        "Separator",
        height=1 + margin_v * 2,
        props={
            "fill": "none",
            "layout": "vertical",
            "mainAlign": "center",
            "crossAlign": "min",
            "padding": [margin_v, 4],
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )
    make_rect(
        wrap,
        "Line",
        10,
        1,
        props={
            "fill": var("Theme/border/subtle"),
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )
    return wrap


def combine_set(
    set_name: str,
    variant_keys: list[str],
    x: int,
    y: int,
    *,
    layout: str = "horizontal",
    gap: int = 20,
    cross_align: str = "min",
) -> str:
    # Sibling title above Component Set — never inside the Component Set
    make_text(
        None,
        set_name,
        name=f"Title · {set_name}",
        x=x,
        y=y - 22,
        fill=var("Theme/text/secondary"),
        size=13,
        style="SemiBold",
    )
    cs_key = uid("cset")
    add(
        "component.combineVariants",
        {"ids": [ref(k) for k in variant_keys]},
        cs_key,
    )
    add(
        "node.set",
        {
            "ids": [ref(cs_key)],
            "props": {
                "name": set_name,
                "x": x,
                "y": y,
                "fill": "none",
                "stroke": var("Theme/border/subtle"),
                "strokeWeight": 1,
                "strokeAlign": "inside",
                "dashes": [4, 4],
                "cornerRadius": 10,
                "layout": layout,
                "gap": gap,
                "padding": 16,
                "mainAlign": "min",
                "crossAlign": cross_align,
                "sizingH": "hug",
                "sizingV": "hug",
            },
        },
    )
    return cs_key


# Icon SVG paths (normalized on ~12-16px viewbox)
ICONS = {
    "grid": "M1 1 H6 V6 H1 Z M8 1 H13 V6 H8 Z M1 8 H6 V13 H1 Z M8 8 H13 V13 H8 Z",
    "list": "M2 2 H13 M2 7 H13 M2 12 H13",
    "play": "M3 2 L12 7.5 L3 13 Z",
    "edit": "M9 2 L12 5 L5 12 H2 V9 Z",
    "layers": "M7.5 1.5 L13.5 4.5 L7.5 7.5 L1.5 4.5 Z M1.5 7.5 L7.5 10.5 L13.5 7.5 M1.5 10.5 L7.5 13.5 L13.5 10.5",
    "tag": "M2 2 H7 L13 8 L8 13 L2 7 Z",
    "copy": "M5 5 H13 V13 H5 Z M2 9 V2 H9",
    "clear": "M3 3 L12 12 M12 3 L3 12",
    "trash": "M2 4 H13 M5 4 V2 H10 V4 M4 4 V13 H11 V4",
    "undo": "M4 6 H10 C12 6 13 7.5 13 9.5 C13 11.5 11.5 13 9.5 13 H6 M6 3 L3 6 L6 9",
    "redo": "M11 6 H5 C3 6 2 7.5 2 9.5 C2 11.5 3.5 13 5.5 13 H9 M9 3 L12 6 L9 9",
    "cut": "M5 3 C5 4.1 4.1 5 3 5 C1.9 5 1 4.1 1 3 C1 1.9 1.9 1 3 1 C4.1 1 5 1.9 5 3 Z M5 11 C5 12.1 4.1 13 3 13 C1.9 13 1 12.1 1 11 C1 9.9 1.9 9 3 9 C4.1 9 5 9.9 5 11 Z M4.5 4.5 L13 11 M4.5 9.5 L13 3",
    "paste": "M5 2 H10 V4 H5 Z M3 3 H12 V13 H3 Z",
    "selectAll": "M2 4 V2 H4 M10 2 H12 V4 M2 10 V12 H4 M10 12 H12 V10 M5 5 H9 V9 H5 Z",
    "chevronRight": "M5 3 L10 7.5 L5 12",
    "chevronDown": "M3 5 L7.5 10 L12 5",
    "check": "M2.5 7.5 L6 11 L12.5 4",
    "search": "M6.5 11.5 C9.26 11.5 11.5 9.26 11.5 6.5 C11.5 3.74 9.26 1.5 6.5 1.5 C3.74 1.5 1.5 3.74 1.5 6.5 C1.5 9.26 3.74 11.5 6.5 11.5 Z M10.2 10.2 L13.5 13.5",
    "music": "M5 11 V3 L13 2 V10 M5 11 C5 12.1 4.1 13 3 13 C1.9 13 1 12.1 1 11 C1 9.9 1.9 9 3 9 C4.1 9 5 9.9 5 11 Z M13 10 C13 11.1 12.1 12 11 12 C9.9 12 9 11.1 9 10 C9 8.9 9.9 8 11 8 C12.1 8 13 8.9 13 10 Z",
    "file": "M3 1.5 H9 L12.5 5 V13.5 H3 Z",
    "import": "M7.5 2 V10 M4 7 L7.5 10.5 L11 7 M2.5 12.5 H12.5",
    "backup": "M3 8.5 C2 8.5 1.5 7.5 1.5 6.5 C1.5 5 2.7 4 4.2 4 C4.8 2.5 6.2 1.5 8 1.5 C10.2 1.5 12 3.2 12 5.4 C13 5.7 13.5 6.6 13.5 7.5 C13.5 8.5 12.7 9 11.8 9 M7.5 7 V13 M5 10.5 L7.5 13 L10 10.5",
    "folder": "M1.5 3 H6 L7.5 5 H13.5 V12.5 H1.5 Z",
    "alert": "M7.5 2 L13.5 12.5 H1.5 Z M7.5 6 V9",
    "info": "M7.5 13.5 C10.8 13.5 13.5 10.8 13.5 7.5 C13.5 4.2 10.8 1.5 7.5 1.5 C4.2 1.5 1.5 4.2 1.5 7.5 C1.5 10.8 4.2 13.5 7.5 13.5 Z M7.5 7 V10.5",
    "close": "M3.5 3.5 L11.5 11.5 M11.5 3.5 L3.5 11.5",
}

SHADOW_LG = [{"type": "dropShadow", "color": "#00000080", "offset": [0, 8], "radius": 24}]
SHADOW_SM = [{"type": "dropShadow", "color": "#00000059", "offset": [0, 2], "radius": 6}]


def build_menu_row(
    parent: str,
    label: str,
    *,
    icon_name: str | None = None,
    shortcut: str | None = None,
    submenu: bool = False,
    hovered: bool = False,
    danger: bool = False,
    muted: bool = False,
    checked: bool = False,
):
    bg = "none"
    if hovered:
        bg = var("Theme/danger/bg") if danger else var("Theme/bg/active")
    elif danger:
        bg = "none"

    row = make_frame(
        parent,
        f"Row · {label}",
        height=30,
        props={
            "fill": bg,
            "cornerRadius": 4,
            "layout": "horizontal",
            "padding": [0, 8],
            "gap": 8,
            "mainAlign": "spaceBetween",
            "crossAlign": "center",
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )

    left = make_frame(
        row,
        "Left",
        props={
            "fill": "none",
            "layout": "horizontal",
            "gap": 8,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )

    icon_color = var("Theme/danger/fg") if danger else (
        var("Theme/accent/default") if (hovered or checked) else (
            var("Theme/text/muted") if muted else var("Theme/text/secondary")
        )
    )
    if icon_name == "spacer":
        make_frame(
            left,
            "IconSpacer",
            width=16,
            height=16,
            props={"fill": "none", "sizingH": "fixed", "sizingV": "fixed"},
        )
    elif icon_name:
        make_icon(left, icon_name, ICONS[icon_name], size=16, stroke=icon_color)

    text_color = var("Theme/danger/fg") if danger else (
        var("Theme/text/muted") if muted else var("Theme/text/primary")
    )
    make_text(
        left,
        label,
        fill=text_color,
        size=13,
        style="Medium" if (hovered or checked) else "Regular",
        line_height="120%",
    )

    if submenu:
        make_icon(row, "chevronRight", ICONS["chevronRight"], size=14, stroke=var("Theme/text/muted"))
    elif shortcut:
        make_text(
            row,
            shortcut,
            fill=var("Theme/text/muted"),
            size=11,
            style="Regular",
            family="JetBrains Mono",
            line_height="120%",
        )


def build_button(
    parent: str,
    label: str,
    *,
    tone: str = "secondary",
    size: str = "md",
):
    pad = [6, 12] if size == "sm" else [7, 14]
    if tone == "primary":
        fill = var("Theme/accent/default")
        stroke = "none"
        text_fill = var("Theme/text/on-accent")
        font_style = "SemiBold"
    elif tone == "danger":
        fill = var("Theme/danger/bg")
        stroke = var("Theme/danger/fg")
        text_fill = var("Theme/danger/fg")
        font_style = "SemiBold"
    else:
        fill = var("Theme/bg/surface")
        stroke = var("Theme/border/default")
        text_fill = var("Theme/text/primary")
        font_style = "Medium"

    btn = make_frame(
        parent,
        f"Button · {label}",
        props={
            "fill": fill,
            "stroke": stroke,
            "strokeWeight": 1 if stroke != "none" else 0,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": pad,
            "gap": 6,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    make_text(
        btn,
        label,
        fill=text_fill,
        size=12,
        style=font_style,
        line_height="120%",
    )
    return btn


# ---------------------------------------------------------------------------
# 0. Select Page 1 ("02 Primitives") + Section Header
# ---------------------------------------------------------------------------
add("page.select", {"index": 1})

make_text(
    None,
    "02B · UI Primitives — Navigation, Menus & Overlays",
    name="Header · 02B Navigation, Menus & Overlays",
    x=80,
    y=1580,
    fill=var("Theme/text/primary"),
    size=22,
    style="Bold",
)

# ---------------------------------------------------------------------------
# 1. Tabs (Style=Underline|Segmented) — Row 1: (80, 1650)
# ---------------------------------------------------------------------------
tabs_underline = make_frame(
    None,
    "Style=Underline",
    node_type="component",
    width=340,
    props={
        "fill": var("Theme/bg/base"),
        "layout": "vertical",
        "gap": 0,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "fixed",
        "sizingV": "hug",
    },
)
tabs_row = make_frame(
    tabs_underline,
    "TabList",
    props={
        "fill": "none",
        "layout": "horizontal",
        "padding": [0, 8],
        "gap": 16,
        "mainAlign": "min",
        "crossAlign": "center",
        "sizingH": "fill",
        "sizingV": "hug",
    },
)
for tab_label, active in [("Songs", True), ("Presentations", False), ("Smart Filters", False)]:
    tab_item = make_frame(
        tabs_row,
        f"Tab · {tab_label}",
        props={
            "fill": "none",
            "layout": "vertical",
            "gap": 0,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    tab_lbl_wrap = make_frame(
        tab_item,
        "LabelWrap",
        props={
            "fill": "none",
            "layout": "horizontal",
            "padding": [9, 4],
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    make_text(
        tab_lbl_wrap,
        tab_label,
        fill=var("Theme/text/primary") if active else var("Theme/text/secondary"),
        size=13,
        style="SemiBold" if active else "Medium",
        line_height="120%",
    )
    make_rect(
        tab_item,
        "ActiveIndicator" if active else "IndicatorSpacer",
        40,
        2,
        props={
            "fill": var("Theme/accent/default") if active else "none",
            "cornerRadius": 1,
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )
make_rect(
    tabs_underline,
    "BottomRule",
    340,
    1,
    props={
        "fill": var("Theme/border/subtle"),
        "sizingH": "fill",
        "sizingV": "fixed",
    },
)

tabs_segmented = make_frame(
    None,
    "Style=Segmented",
    node_type="component",
    props={
        "fill": var("Theme/bg/canvas"),
        "stroke": var("Theme/border/subtle"),
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 6,
        "layout": "horizontal",
        "padding": 3,
        "gap": 2,
        "mainAlign": "min",
        "crossAlign": "center",
        "sizingH": "hug",
        "sizingV": "hug",
    },
)
for seg_label, icon_key, active in [("Grid", "grid", True), ("List", "list", False)]:
    seg = make_frame(
        tabs_segmented,
        f"Segment · {seg_label}",
        props={
            "fill": var("Theme/bg/surface") if active else "none",
            "stroke": var("Theme/border/default") if active else "none",
            "strokeWeight": 1 if active else 0,
            "strokeAlign": "inside",
            "cornerRadius": 4,
            "layout": "horizontal",
            "padding": [5, 10],
            "gap": 6,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    make_icon(
        seg,
        icon_key,
        ICONS[icon_key],
        size=14,
        stroke=var("Theme/accent/default") if active else var("Theme/text/secondary"),
    )
    make_text(
        seg,
        seg_label,
        fill=var("Theme/text/primary") if active else var("Theme/text/secondary"),
        size=12,
        style="SemiBold" if active else "Medium",
        line_height="120%",
    )

combine_set("Tabs", [tabs_underline, tabs_segmented], 80, 1650, cross_align="center")

# ---------------------------------------------------------------------------
# 2. Tooltip (Placement=Top|Bottom) — Row 1: (670, 1650)
# ---------------------------------------------------------------------------
def build_tooltip(variant_name: str, text: str, shortcut: str, placement: str) -> str:
    comp = make_frame(
        None,
        variant_name,
        node_type="component",
        props={
            "fill": "none",
            "layout": "vertical",
            "gap": 0,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )

    def make_arrow(pointing_up: bool):
        path = "M0 6 L6 0 L12 6 Z" if pointing_up else "M0 0 L12 0 L6 6 Z"
        wrap = make_frame(
            comp,
            "Pointer",
            width=12,
            height=6,
            props={
                "fill": "none",
                "layout": "horizontal",
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "fixed",
                "sizingV": "fixed",
            },
        )
        add(
            "node.create",
            {
                "type": "vector",
                "parent": ref(wrap),
                "name": "Triangle",
                "path": path,
                "props": {
                    "fill": var("Theme/bg/elevated"),
                    "stroke": "none",
                },
            },
            uid("vec"),
        )

    if placement == "bottom":
        make_arrow(pointing_up=True)

    bubble = make_frame(
        comp,
        "Bubble",
        props={
            "fill": var("Theme/bg/elevated"),
            "stroke": var("Theme/border/default"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "effects": SHADOW_LG,
            "layout": "horizontal",
            "padding": [6, 10],
            "gap": 8,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    make_text(
        bubble,
        text,
        fill=var("Theme/text/primary"),
        size=12,
        style="Medium",
        line_height="120%",
    )
    kbd = make_frame(
        bubble,
        "ShortcutBadge",
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 4,
            "layout": "horizontal",
            "padding": [2, 6],
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    make_text(
        kbd,
        shortcut,
        fill=var("Theme/text/secondary"),
        size=11,
        style="Medium",
        family="JetBrains Mono",
        line_height="120%",
    )

    if placement == "top":
        make_arrow(pointing_up=False)

    return comp


tt_top = build_tooltip("Placement=Top", "Start Countdown", "F5", "top")
tt_bot = build_tooltip("Placement=Bottom", "Countdown Timer", "F5", "bottom")
combine_set("Tooltip", [tt_top, tt_bot], 670, 1650, cross_align="center")

# ---------------------------------------------------------------------------
# 3. Slider (State=Default|Disabled) — Row 1: (1160, 1650)
# ---------------------------------------------------------------------------
def build_slider(variant_name: str, disabled: bool) -> str:
    comp = make_frame(
        None,
        variant_name,
        node_type="component",
        width=260,
        props={
            "fill": "none",
            "opacity": 0.55 if disabled else 1.0,
            "layout": "horizontal",
            "padding": [4, 0],
            "gap": 12,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "hug",
        },
    )
    track_wrap = make_frame(
        comp,
        "TrackContainer",
        width=196,
        height=18,
        props={
            "fill": "none",
            "layout": None,
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    make_rect(
        track_wrap,
        "Track",
        196,
        4,
        x=0,
        y=7,
        props={
            "fill": var("Theme/bg/surface") if disabled else var("Theme/bg/active"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "cornerRadius": 9999,
        },
    )
    fill_w = 166  # 85% of 196
    make_rect(
        track_wrap,
        "Fill",
        fill_w,
        4,
        x=0,
        y=7,
        props={
            "fill": var("Theme/text/muted") if disabled else var("Theme/accent/default"),
            "cornerRadius": 9999,
        },
    )
    make_ellipse(
        track_wrap,
        "Thumb",
        14,
        14,
        x=fill_w - 7,
        y=2,
        props={
            "fill": var("Theme/text/secondary") if disabled else var("Theme/text/primary"),
            "stroke": var("Theme/border/default") if disabled else var("Theme/accent/default"),
            "strokeWeight": 2,
            "effects": [] if disabled else SHADOW_SM,
        },
    )
    make_text(
        comp,
        "85%",
        fill=var("Theme/text/muted") if disabled else var("Theme/text/secondary"),
        size=12,
        style="Medium",
        family="JetBrains Mono",
        line_height="120%",
    )
    return comp


sl_def = build_slider("State=Default", False)
sl_dis = build_slider("State=Disabled", True)
combine_set("Slider", [sl_def, sl_dis], 1160, 1650, layout="vertical", gap=12)

# ---------------------------------------------------------------------------
# 4. ContextMenu (Surface=SlideCard|TextInput) — Row 2: (80, 1810)
# ---------------------------------------------------------------------------
cm_slide = make_frame(
    None,
    "Surface=SlideCard",
    node_type="component",
    width=268,
    props={
        "fill": var("Theme/bg/elevated"),
        "stroke": var("Theme/border/default"),
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 8,
        "effects": SHADOW_LG,
        "layout": "vertical",
        "padding": 4,
        "gap": 2,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "fixed",
        "sizingV": "hug",
    },
)
build_menu_row(cm_slide, "Present Live", icon_name="play", shortcut="Enter", hovered=True)
build_menu_row(cm_slide, "Quick Edit Lyrics…", icon_name="edit", shortcut="Ctrl+E")
build_menu_row(cm_slide, "Open in Slide Editor", icon_name="layers")
build_menu_row(cm_slide, "Section Type", icon_name="tag", submenu=True)
make_divider(cm_slide)
build_menu_row(cm_slide, "Duplicate Slide", icon_name="copy", shortcut="Ctrl+D")
build_menu_row(cm_slide, "Clear Slide Text", icon_name="clear")
make_divider(cm_slide)
build_menu_row(cm_slide, "Delete Slide", icon_name="trash", shortcut="Del", danger=True)

cm_input = make_frame(
    None,
    "Surface=TextInput",
    node_type="component",
    width=272,
    props={
        "fill": var("Theme/bg/elevated"),
        "stroke": var("Theme/border/default"),
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 8,
        "effects": SHADOW_LG,
        "layout": "vertical",
        "padding": 4,
        "gap": 2,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "fixed",
        "sizingV": "hug",
    },
)
build_menu_row(cm_input, "Undo", icon_name="undo", shortcut="Ctrl+Z")
build_menu_row(cm_input, "Redo", icon_name="redo", shortcut="Ctrl+Y", muted=True)
make_divider(cm_input)
build_menu_row(cm_input, "Cut", icon_name="cut", shortcut="Ctrl+X")
build_menu_row(cm_input, "Copy", icon_name="copy", shortcut="Ctrl+C", hovered=True)
build_menu_row(cm_input, "Paste", icon_name="paste", shortcut="Ctrl+V")
build_menu_row(cm_input, "Paste as Plain Text", icon_name="paste", shortcut="Ctrl+Shift+V")
make_divider(cm_input)
build_menu_row(cm_input, "Select All", icon_name="selectAll", shortcut="Ctrl+A")

combine_set("ContextMenu", [cm_slide, cm_input], 80, 1810, gap=16)

# ---------------------------------------------------------------------------
# 5. Menubar (State=Closed|OpenFile) — Row 2: (680, 1810)
# ---------------------------------------------------------------------------
def build_menubar_strip(parent: str, *, file_open: bool = False):
    bar = make_frame(
        parent,
        "TitlebarMenubar",
        width=500,
        height=36,
        props={
            "fill": var("Theme/bg/titlebar"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": [0, 10],
            "gap": 6,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    emblem = make_frame(
        bar,
        "AppEmblem",
        width=18,
        height=18,
        props={
            "fill": var("Theme/accent/default"),
            "cornerRadius": 4,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    make_icon(emblem, "play", ICONS["play"], size=10, stroke=var("Theme/text/on-accent"), fill=var("Theme/text/on-accent"))

    for item in ["File", "Edit", "View", "Presentation", "Window", "Help"]:
        is_open = file_open and item == "File"
        trigger = make_frame(
            bar,
            f"Menu · {item}",
            props={
                "fill": var("Theme/bg/active") if is_open else "none",
                "cornerRadius": 4,
                "layout": "horizontal",
                "padding": [4, 8],
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "hug",
                "sizingV": "hug",
            },
        )
        make_text(
            trigger,
            item,
            fill=var("Theme/text/primary") if is_open else var("Theme/text/secondary"),
            size=12,
            style="Medium",
            line_height="120%",
        )
    return bar


mb_closed = make_frame(
    None,
    "State=Closed",
    node_type="component",
    props={
        "fill": "none",
        "layout": "vertical",
        "gap": 0,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "hug",
        "sizingV": "hug",
    },
)
build_menubar_strip(mb_closed, file_open=False)

mb_open = make_frame(
    None,
    "State=OpenFile",
    node_type="component",
    props={
        "fill": "none",
        "layout": "vertical",
        "gap": 4,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "hug",
        "sizingV": "hug",
    },
)
build_menubar_strip(mb_open, file_open=True)

file_wrap = make_frame(
    mb_open,
    "DropdownOffset",
    props={
        "fill": "none",
        "layout": "horizontal",
        "padding": [0, 0, 0, 32],
        "sizingH": "hug",
        "sizingV": "hug",
    },
)
file_menu = make_frame(
    file_wrap,
    "FileMenu",
    width=268,
    props={
        "fill": var("Theme/bg/elevated"),
        "stroke": var("Theme/border/default"),
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 8,
        "effects": SHADOW_LG,
        "layout": "vertical",
        "padding": 4,
        "gap": 2,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "fixed",
        "sizingV": "hug",
    },
)
build_menu_row(file_menu, "New Song", icon_name="music", shortcut="Ctrl+N")
build_menu_row(file_menu, "New Presentation", icon_name="file", shortcut="Ctrl+Shift+N")
build_menu_row(file_menu, "Import Lyrics…", icon_name="import", shortcut="Ctrl+I", hovered=True)
make_divider(file_menu)
build_menu_row(file_menu, "Backup Library Now…", icon_name="backup")
build_menu_row(file_menu, "Open Library Folder…", icon_name="folder")

combine_set("Menubar", [mb_closed, mb_open], 700, 1810, layout="vertical", gap=16)

# ---------------------------------------------------------------------------
# 6. Select (State=Closed|Open) — Row 2: (1250, 1810)
# ---------------------------------------------------------------------------
def build_select_trigger(parent: str, label: str, *, focused: bool = False):
    trig = make_frame(
        parent,
        "SelectTrigger",
        width=236,
        height=34,
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/ring/focus") if focused else var("Theme/border/default"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": [0, 10],
            "gap": 8,
            "mainAlign": "spaceBetween",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    make_text(
        trig,
        label,
        fill=var("Theme/text/primary"),
        size=13,
        style="Regular",
        line_height="120%",
    )
    make_icon(trig, "chevronDown", ICONS["chevronDown"], size=14, stroke=var("Theme/text/secondary"))
    return trig


sel_closed = make_frame(
    None,
    "State=Closed",
    node_type="component",
    props={
        "fill": "none",
        "layout": "vertical",
        "gap": 0,
        "sizingH": "hug",
        "sizingV": "hug",
    },
)
build_select_trigger(sel_closed, "KJV — King James", focused=False)

sel_open = make_frame(
    None,
    "State=Open",
    node_type="component",
    props={
        "fill": "none",
        "layout": "vertical",
        "gap": 4,
        "sizingH": "hug",
        "sizingV": "hug",
    },
)
build_select_trigger(sel_open, "KJV — King James", focused=True)

sel_pop = make_frame(
    sel_open,
    "SelectContent",
    width=236,
    props={
        "fill": var("Theme/bg/elevated"),
        "stroke": var("Theme/border/default"),
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 8,
        "effects": SHADOW_LG,
        "layout": "vertical",
        "padding": 4,
        "gap": 2,
        "sizingH": "fixed",
        "sizingV": "hug",
    },
)
build_menu_row(sel_pop, "KJV — King James", icon_name="check", hovered=True, checked=True)
build_menu_row(sel_pop, "WEB — World English", icon_name="spacer")
build_menu_row(sel_pop, "ASV — American Standard", icon_name="spacer")
make_divider(sel_pop)
build_menu_row(sel_pop, "Import XML Bible…", icon_name="import", muted=True)

combine_set("Select", [sel_closed, sel_open], 1264, 1810, gap=16)

# ---------------------------------------------------------------------------
# 7. EmptyState (Variant=Service|Search) — Row 3: (80, 2180)
# ---------------------------------------------------------------------------
def build_empty_state(
    variant_name: str,
    icon_key: str,
    title: str,
    guidance: str,
    btn_label: str,
    btn_tone: str,
    icon_tint: dict,
) -> str:
    card = make_frame(
        None,
        variant_name,
        node_type="component",
        width=332,
        props={
            "fill": var("Theme/bg/base"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 10,
            "layout": "vertical",
            "padding": [28, 24],
            "gap": 12,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "hug",
        },
    )
    circle = make_frame(
        card,
        "IconCircle",
        width=44,
        height=44,
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/border/default"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 9999,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    make_icon(circle, icon_key, ICONS[icon_key], size=20, stroke=icon_tint)

    text_grp = make_frame(
        card,
        "Copy",
        width=260,
        props={
            "fill": "none",
            "layout": "vertical",
            "gap": 6,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "hug",
        },
    )
    make_text(
        text_grp,
        title,
        width=260,
        fill=var("Theme/text/primary"),
        size=14,
        style="SemiBold",
        align="center",
        resize="height",
    )
    make_text(
        text_grp,
        guidance,
        width=260,
        fill=var("Theme/text/secondary"),
        size=12,
        style="Regular",
        align="center",
        resize="height",
    )

    build_button(card, btn_label, tone=btn_tone, size="md")
    return card


es_service = build_empty_state(
    "Variant=Service",
    "music",
    "No items in Service Plan",
    "Drag songs, scriptures, or media from the library or browse to build Sunday's service.",
    "Browse Library",
    "primary",
    var("Theme/accent/default"),
)
es_search = build_empty_state(
    "Variant=Search",
    "search",
    "No matching slides or songs",
    "Try another keyword, check spelling, or clear active library filters.",
    "Browse Library",
    "secondary",
    var("Theme/text/secondary"),
)
combine_set("EmptyState", [es_service, es_search], 80, 2180, gap=20)

# ---------------------------------------------------------------------------
# 8. ToastHost (Variant=Stack) — Row 3: (850, 2180)
# ---------------------------------------------------------------------------
toast_stack = make_frame(
    None,
    "Variant=Stack",
    node_type="component",
    width=404,
    props={
        "fill": var("Theme/bg/canvas"),
        "stroke": var("Theme/border/subtle"),
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 10,
        "layout": "vertical",
        "padding": 16,
        "gap": 8,
        "mainAlign": "max",
        "crossAlign": "min",
        "sizingH": "fixed",
        "sizingV": "hug",
    },
)

TOAST_ITEMS = [
    ("Success", "Backup saved", "sunday-service.zip written to backups/", "check", "Theme/success/fg", None),
    ("Warning", "Media outside folder", "intro-loop.mov is not in mediaFolder", "alert", "Theme/warning/fg", "Copy"),
    ("Error", "Missing media file", "sermon-bg.mp4 could not be located", "alert", "Theme/danger/fg", "Relink"),
    ("Info", "Remote connected", "Booth iPad paired on 192.168.1.42", "info", "Theme/info/fg", None),
]

for tone_name, title, desc, icon_key, fg_var, action_text in TOAST_ITEMS:
    toast = make_frame(
        toast_stack,
        f"Toast · {tone_name}",
        props={
            "fill": var("Theme/bg/elevated"),
            "stroke": var("Theme/border/default"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 8,
            "effects": SHADOW_LG,
            "layout": "horizontal",
            "padding": [10, 12],
            "gap": 10,
            "mainAlign": "spaceBetween",
            "crossAlign": "center",
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    left = make_frame(
        toast,
        "ToastLeft",
        props={
            "fill": "none",
            "layout": "horizontal",
            "gap": 10,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    bar = make_rect(
        left,
        "ToneBar",
        3,
        30,
        props={
            "fill": var(fg_var),
            "cornerRadius": 2,
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    make_icon(left, icon_key, ICONS[icon_key], size=16, stroke=var(fg_var))

    copy = make_frame(
        left,
        "ToastCopy",
        props={
            "fill": "none",
            "layout": "vertical",
            "gap": 2,
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    make_text(
        copy,
        title,
        fill=var("Theme/text/primary"),
        size=12,
        style="SemiBold",
        line_height="120%",
    )
    make_text(
        copy,
        desc,
        fill=var("Theme/text/secondary"),
        size=11,
        style="Regular",
        line_height="130%",
    )

    right = make_frame(
        toast,
        "ToastActions",
        props={
            "fill": "none",
            "layout": "horizontal",
            "gap": 6,
            "mainAlign": "max",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        },
    )
    if action_text:
        pill = make_frame(
            right,
            f"Action · {action_text}",
            props={
                "fill": var("Theme/bg/surface"),
                "stroke": var("Theme/border/default"),
                "strokeWeight": 1,
                "strokeAlign": "inside",
                "cornerRadius": 4,
                "layout": "horizontal",
                "padding": [3, 8],
                "sizingH": "hug",
                "sizingV": "hug",
            },
        )
        make_text(
            pill,
            action_text,
            fill=var("Theme/text/primary"),
            size=11,
            style="Medium",
            line_height="120%",
        )
    make_icon(right, "close", ICONS["close"], size=14, stroke=var("Theme/text/muted"))

combine_set("ToastHost", [toast_stack], 850, 2180, gap=16)

# ---------------------------------------------------------------------------
# 9. Modal (Variant=ConfirmDelete|SongProperties) — Row 4: (80, 2560)
# ---------------------------------------------------------------------------
def build_modal_shell(variant_name: str, scrim_w: int, scrim_h: int, dialog_w: int, title: str):
    scrim = make_frame(
        None,
        variant_name,
        node_type="component",
        width=scrim_w,
        height=scrim_h,
        props={
            "fill": var("Theme/overlay/scrim"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 10,
            "layout": "vertical",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
    )
    dialog = make_frame(
        scrim,
        "Dialog",
        width=dialog_w,
        props={
            "fill": var("Theme/bg/elevated"),
            "stroke": var("Theme/border/default"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 10,
            "clip": True,
            "effects": SHADOW_LG,
            "layout": "vertical",
            "gap": 0,
            "mainAlign": "min",
            "crossAlign": "min",
            "sizingH": "fixed",
            "sizingV": "hug",
        },
    )
    header = make_frame(
        dialog,
        "ModalHeader",
        props={
            "fill": "none",
            "layout": "horizontal",
            "padding": [14, 18],
            "mainAlign": "spaceBetween",
            "crossAlign": "center",
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    make_text(
        header,
        title,
        fill=var("Theme/text/primary"),
        size=15,
        style="SemiBold",
        line_height="120%",
    )
    make_icon(header, "close", ICONS["close"], size=16, stroke=var("Theme/text/muted"))

    make_rect(
        dialog,
        "HeaderDivider",
        dialog_w,
        1,
        props={
            "fill": var("Theme/border/subtle"),
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )

    body = make_frame(
        dialog,
        "ModalBody",
        props={
            "fill": "none",
            "layout": "vertical",
            "padding": [16, 18],
            "gap": 12,
            "mainAlign": "min",
            "crossAlign": "min",
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    make_rect(
        dialog,
        "FooterDivider",
        dialog_w,
        1,
        props={
            "fill": var("Theme/border/subtle"),
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )
    footer = make_frame(
        dialog,
        "ModalFooter",
        props={
            "fill": var("Theme/bg/base"),
            "layout": "horizontal",
            "padding": [12, 18],
            "gap": 8,
            "mainAlign": "max",
            "crossAlign": "center",
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    return scrim, body, footer


def build_field(parent: str, label: str, value: str):
    fld = make_frame(
        parent,
        f"Field · {label}",
        props={
            "fill": "none",
            "layout": "vertical",
            "gap": 4,
            "sizingH": "fill",
            "sizingV": "hug",
        },
    )
    make_text(
        fld,
        label,
        fill=var("Theme/text/secondary"),
        size=11,
        style="Medium",
        line_height="120%",
    )
    box = make_frame(
        fld,
        f"Input · {label}",
        height=32,
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/border/default"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": [0, 10],
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "fill",
            "sizingV": "fixed",
        },
    )
    make_text(
        box,
        value,
        fill=var("Theme/text/primary"),
        size=13,
        style="Regular",
        line_height="120%",
    )


# ConfirmDelete modal
m_del, del_body, del_foot = build_modal_shell(
    "Variant=ConfirmDelete",
    430,
    248,
    376,
    'Delete "Amazing Grace"?',
)
make_text(
    del_body,
    "This removes the song folder from disk and detaches it from any service playlists. You can undo within this session.",
    width=340,
    fill=var("Theme/text/secondary"),
    size=13,
    style="Regular",
    line_height="145%",
    resize="height",
)
build_button(del_foot, "Keep song", tone="secondary", size="sm")
build_button(del_foot, "Delete song", tone="danger", size="sm")

# SongProperties modal
m_props, prop_body, prop_foot = build_modal_shell(
    "Variant=SongProperties",
    490,
    350,
    436,
    "Song Properties",
)
build_field(prop_body, "Title", "Amazing Grace")

row_a = make_frame(
    prop_body,
    "RowA",
    props={
        "fill": "none",
        "layout": "horizontal",
        "gap": 10,
        "sizingH": "fill",
        "sizingV": "hug",
    },
)
build_field(row_a, "Author", "John Newton")
build_field(row_a, "Key", "G Major")

row_b = make_frame(
    prop_body,
    "RowB",
    props={
        "fill": "none",
        "layout": "horizontal",
        "gap": 10,
        "sizingH": "fill",
        "sizingV": "hug",
    },
)
build_field(row_b, "CCLI #", "22025")
build_field(row_b, "Tags", "Hymn · Classic")

build_button(prop_foot, "Discard changes", tone="secondary", size="sm")
build_button(prop_foot, "Save song", tone="primary", size="sm")

combine_set("Modal", [m_del, m_props], 80, 2560, gap=20)

# ---------------------------------------------------------------------------
# Write output JSON
# ---------------------------------------------------------------------------
def main():
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("design/scripts/02b-primitives-overlays.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(cmds, indent=2), encoding="utf-8")
    print(f"Wrote {len(cmds)} commands to {out_path}")


if __name__ == "__main__":
    main()
