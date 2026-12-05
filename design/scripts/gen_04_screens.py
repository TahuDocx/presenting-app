#!/usr/bin/env python3
"""Generate design/scripts/04-screens.json for Page '04 Screens' (index 3)."""
import json
import sys
from pathlib import Path

cmds: list[dict] = []
_id_counter = 0


def uid(prefix: str = "n") -> str:
    global _id_counter
    _id_counter += 1
    return f"{prefix}_{_id_counter}"


def ref(name: str) -> dict:
    return {"$ref": name}


def var_ref(name: str) -> dict:
    return {"$var": name}


def add(command: str, params: dict, as_name: str | None = None) -> str | None:
    step = {"command": command, "params": params}
    if as_name:
        step["as"] = as_name
    cmds.append(step)
    return as_name


def frame(
    name: str,
    parent: str | None,
    width: int,
    height: int,
    *,
    x: int | None = None,
    y: int | None = None,
    fill: str | dict | None = None,
    fills: list | None = None,
    stroke: str | dict | None = None,
    stroke_weight: float = 1,
    stroke_sides: dict | None = None,
    corner_radius: int | list[int] = 0,
    clip: bool = False,
    layout: str | None = None,
    padding: int | list[int] = 0,
    gap: int = 0,
    main_align: str = "min",
    cross_align: str = "min",
    sizing_h: str = "fixed",
    sizing_v: str = "fixed",
    absolute: bool = False,
    effects: list | None = None,
    dashes: list[int] | None = None,
    opacity: float | None = None,
    dev_status: str | None = None,
    as_name: str | None = None,
) -> str:
    nid = as_name or uid("f")
    props: dict = {
        "sizingH": sizing_h,
        "sizingV": sizing_v,
    }
    if fills is not None:
        props["fills"] = fills
    elif fill is not None:
        props["fill"] = fill
    else:
        props["fill"] = "none"

    if stroke is not None:
        props["stroke"] = stroke
        props["strokeWeight"] = stroke_weight
        props["strokeAlign"] = "inside"
    if stroke_sides:
        props.update(stroke_sides)
    if corner_radius:
        props["cornerRadius"] = corner_radius
    if clip:
        props["clip"] = True
    if layout:
        props["layout"] = layout
        props["padding"] = padding
        props["gap"] = gap
        props["mainAlign"] = main_align
        props["crossAlign"] = cross_align
    if absolute:
        props["absolute"] = True
    if effects:
        props["effects"] = effects
    if dashes:
        props["dashes"] = dashes
    if opacity is not None:
        props["opacity"] = opacity
    if dev_status:
        props["devStatus"] = dev_status

    params: dict = {
        "type": "frame",
        "name": name,
        "width": width,
        "height": height,
        "props": props,
    }
    if parent:
        params["parent"] = ref(parent)
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    add("node.create", params, nid)
    return nid


def rect(
    name: str,
    parent: str,
    width: int,
    height: int,
    *,
    x: int | None = None,
    y: int | None = None,
    fill: str | dict | None = None,
    fills: list | None = None,
    stroke: str | dict | None = None,
    stroke_weight: float = 1,
    corner_radius: int = 0,
    dashes: list[int] | None = None,
    absolute: bool = False,
    opacity: float | None = None,
    sizing_h: str | None = None,
    sizing_v: str | None = None,
) -> str:
    nid = uid("r")
    props: dict = {}
    if fills is not None:
        props["fills"] = fills
    elif fill is not None:
        props["fill"] = fill
    else:
        props["fill"] = "none"
    if stroke is not None:
        props["stroke"] = stroke
        props["strokeWeight"] = stroke_weight
        props["strokeAlign"] = "inside"
    if corner_radius:
        props["cornerRadius"] = corner_radius
    if dashes:
        props["dashes"] = dashes
    if absolute:
        props["absolute"] = True
    if opacity is not None:
        props["opacity"] = opacity
    if sizing_h:
        props["sizingH"] = sizing_h
    if sizing_v:
        props["sizingV"] = sizing_v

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
    add("node.create", params, nid)
    return nid


def text(
    parent: str,
    content: str,
    *,
    size: int = 12,
    style: str = "Regular",
    color: str | dict | None = None,
    family: str = "Inter",
    align: str = "left",
    line_height: str = "135%",
    width: int | None = None,
    x: int | None = None,
    y: int | None = None,
    absolute: bool = False,
    tnum: bool = False,
    effects: list | None = None,
    name: str | None = None,
    letter_spacing: str | None = None,
) -> str:
    nid = uid("t")
    fill_val = color if color is not None else var_ref("Theme/text/primary")
    props: dict = {
        "fill": fill_val,
        "fontFamily": family,
        "fontStyle": style,
        "fontSize": size,
        "lineHeight": line_height,
        "textAlign": align,
        "textAutoResize": "height" if width else "widthAndHeight",
    }
    if tnum:
        props["features"] = {"tnum": True}
    if absolute:
        props["absolute"] = True
    if effects:
        props["effects"] = effects
    if letter_spacing:
        props["letterSpacing"] = letter_spacing
    params: dict = {
        "type": "text",
        "parent": ref(parent),
        "text": content,
        "props": props,
    }
    if name:
        params["name"] = name
    if width:
        params["width"] = width
    if x is not None:
        params["x"] = x
    if y is not None:
        params["y"] = y
    add("node.create", params, nid)
    return nid


def pill(
    parent: str,
    label: str,
    *,
    bg: str | dict,
    fg: str | dict,
    border: str | dict | None = None,
    size: int = 11,
    style: str = "SemiBold",
    family: str = "Inter",
    pad_x: int = 8,
    pad_y: int = 4,
    radius: int = 4,
    dot_color: str | dict | None = None,
    height: int | None = None,
    width: int | None = None,
    tnum: bool = False,
) -> str:
    p = frame(
        f"Pill {label}",
        parent,
        width or 60,
        height or 24,
        fill=bg,
        stroke=border,
        corner_radius=radius,
        layout="horizontal",
        padding=[pad_y, pad_x, pad_y, pad_x],
        gap=5,
        main_align="center",
        cross_align="center",
        sizing_h="fixed" if width else "hug",
        sizing_v="fixed" if height else "hug",
    )
    if dot_color:
        rect("Dot", p, 6, 6, fill=dot_color, corner_radius=99)
    text(p, label, size=size, style=style, color=fg, family=family, line_height="110%", tnum=tnum)
    return p


def divider(parent: str, width: int, height: int = 1, color: str | dict | None = None) -> str:
    return rect("Divider", parent, width, height, fill=color or var_ref("Theme/border/subtle"))


def add_screen_caption(idx: int, label: str, x: int, y: int) -> None:
    text_props = {
        "fill": "#ACA59A",
        "fontFamily": "Inter",
        "fontStyle": "SemiBold",
        "fontSize": 15,
        "lineHeight": "120%",
        "textAutoResize": "widthAndHeight",
    }
    add(
        "node.create",
        {
            "type": "text",
            "name": f"HeaderLabel {idx}",
            "x": x,
            "y": y - 30,
            "text": label,
            "props": text_props,
        },
    )


def build_titlebar(parent: str, active_mode: str = "Show", is_light: bool = False) -> str:
    tb = frame(
        "TitleBar",
        parent,
        1440,
        36,
        fill=var_ref("Theme/bg/titlebar"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 12, 0, 12],
        gap=12,
        main_align="spaceBetween",
        cross_align="center",
    )
    # Left: App icon + Menubar
    left = frame(
        "TitleBar Left",
        tb,
        420,
        28,
        layout="horizontal",
        gap=14,
        cross_align="center",
        sizing_h="hug",
        sizing_v="hug",
    )
    icon_box = frame(
        "App Icon",
        left,
        20,
        20,
        fill=var_ref("Theme/accent/default"),
        corner_radius=4,
        layout="horizontal",
        main_align="center",
        cross_align="center",
    )
    text(icon_box, "P", size=12, style="Bold", color=var_ref("Theme/text/on-accent"), line_height="100%")
    menu = frame("Menubar", left, 320, 24, layout="horizontal", gap=14, cross_align="center", sizing_h="hug", sizing_v="hug")
    for m in ["File", "Edit", "View", "Presentation", "Window", "Help"]:
        text(menu, m, size=12, style="Medium", color=var_ref("Theme/text/secondary"), line_height="110%")

    # Center: Mode switcher Show | Edit | Stage
    switcher = frame(
        "Mode Switcher",
        tb,
        196,
        26,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=6,
        layout="horizontal",
        padding=2,
        gap=2,
        main_align="center",
        cross_align="center",
        sizing_h="hug",
        sizing_v="fixed",
    )
    for m in ["Show", "Edit", "Stage"]:
        active = m == active_mode
        pill(
            switcher,
            m,
            bg=var_ref("Theme/accent/default") if active else "none",
            fg=var_ref("Theme/text/on-accent") if active else var_ref("Theme/text/secondary"),
            size=11,
            style="SemiBold" if active else "Medium",
            pad_x=12,
            pad_y=3,
            radius=4,
            height=20,
        )

    # Right: Output/Stage/Confidence toggles + theme badge + window controls
    right = frame(
        "TitleBar Right",
        tb,
        380,
        26,
        layout="horizontal",
        gap=8,
        cross_align="center",
        sizing_h="hug",
        sizing_v="hug",
    )
    pill(
        right,
        "Output",
        bg=var_ref("Theme/accent/default"),
        fg=var_ref("Theme/text/on-accent"),
        dot_color=var_ref("Theme/text/on-accent"),
        pad_x=9,
        pad_y=3,
        height=22,
    )
    pill(
        right,
        "Stage",
        bg=var_ref("Theme/bg/surface"),
        fg=var_ref("Theme/text/secondary"),
        border=var_ref("Theme/border/default"),
        pad_x=9,
        pad_y=3,
        height=22,
    )
    pill(
        right,
        "Confidence",
        bg=var_ref("Theme/bg/surface"),
        fg=var_ref("Theme/text/secondary"),
        border=var_ref("Theme/border/default"),
        pad_x=9,
        pad_y=3,
        height=22,
    )
    pill(
        right,
        "Light" if is_light else "Dark",
        bg=var_ref("Theme/bg/surface"),
        fg=var_ref("Theme/text/muted"),
        border=var_ref("Theme/border/subtle"),
        pad_x=7,
        pad_y=3,
        height=22,
    )
    win_ctl = frame("Window Controls", right, 76, 22, layout="horizontal", gap=12, main_align="center", cross_align="center")
    for sym in ["—", "□", "✕"]:
        text(win_ctl, sym, size=11, style="Medium", color=var_ref("Theme/text/secondary"), line_height="100%")
    return tb


def build_output_canvas(
    parent: str,
    width: int,
    height: int,
    lyric_lines: str,
    *,
    lyric_size: int = 13,
    highlight_live: bool = False,
    show_overlay: bool = False,
    copyright_text: str | None = None,
    countdown_text: str | None = None,
    corner_radius: int = 4,
) -> str:
    c_sw = 2 if highlight_live else 1
    canvas = frame(
        "OutputView Canvas",
        parent,
        width,
        height,
        fill=var_ref("Theme/display/bg"),
        stroke=var_ref("Theme/accent/default") if highlight_live else var_ref("Theme/border/subtle"),
        stroke_weight=c_sw,
        corner_radius=corner_radius,
        clip=True,
        layout="vertical",
        padding=10,
        main_align="center",
        cross_align="center",
    )
    if countdown_text:
        cd = frame(
            "Countdown Pill",
            canvas,
            48,
            18,
            x=width - 56,
            y=8,
            absolute=True,
            fill="#0D0B08CC",
            stroke=var_ref("Theme/display/accent"),
            corner_radius=4,
            layout="horizontal",
            main_align="center",
            cross_align="center",
        )
        text(cd, countdown_text, size=10, style="Bold", color=var_ref("Theme/display/accent"), family="JetBrains Mono", tnum=True, line_height="100%")

    text(
        canvas,
        lyric_lines,
        size=lyric_size,
        style="Bold",
        color=var_ref("Theme/display/text"),
        align="center",
        line_height="128%",
        width=width - 20 - 2 * c_sw,
    )
    if copyright_text:
        text(
            canvas,
            copyright_text,
            size=8,
            style="Regular",
            color=var_ref("Theme/display/text-muted"),
            x=8,
            y=height - (30 if show_overlay else 16),
            absolute=True,
            line_height="100%",
        )
    if show_overlay:
        ticker = frame(
            "Ticker Bar",
            canvas,
            width,
            18,
            x=0,
            y=height - 18,
            absolute=True,
            fill="#0D0B08E6",
            stroke=var_ref("Theme/display/accent"),
            stroke_sides={"strokeTopWeight": 1, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
            layout="horizontal",
            padding=[0, 8, 0, 8],
            cross_align="center",
        )
        text(ticker, "Welcome to Grace Community Church · Nursery 104 open", size=8, style="Medium", color=var_ref("Theme/display/text"), line_height="100%")
    return canvas


def build_control_show_screen(
    name: str,
    x: int,
    y: int,
    *,
    is_light: bool = False,
    view_mode: str = "Grid",
    active_bin_tab: str = "Bible",
) -> str:
    screen = frame(
        name,
        None,
        1440,
        900,
        x=x,
        y=y,
        fill=var_ref("Theme/bg/canvas"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=8,
        clip=True,
        layout="vertical",
        dev_status="readyForDev",
    )
    if is_light:
        add("variable.setMode", {"ids": [ref(screen)], "collection": "Theme", "mode": "Light"})

    build_titlebar(screen, active_mode="Show", is_light=is_light)

    body = frame("Workspace Body", screen, 1440, 864, layout="horizontal", gap=0)

    # ── LEFT COLUMN (256 × 864) ──────────────────────────────────────────────
    left_col = frame(
        "Left Sidebar",
        body,
        256,
        864,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeRightWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeLeftWeight": 0},
        layout="vertical",
    )

    # LibraryPanel (256 × 480)
    lib = frame(
        "LibraryPanel",
        left_col,
        256,
        480,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="vertical",
        padding=10,
        gap=8,
    )
    lib_hdr = frame("Library Header", lib, 236, 22, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(lib_hdr, "LIBRARIES", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(lib_hdr, "+ New", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=7, pad_y=2, height=20)

    chips_row = frame("Library Filter Chips", lib, 236, 24, layout="horizontal", gap=6, cross_align="center")
    pill(chips_row, "All", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), pad_x=8, pad_y=3, height=22)
    pill(chips_row, "Songs", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), border=var_ref("Theme/accent/default"), pad_x=8, pad_y=3, height=22)
    pill(chips_row, "Decks", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), pad_x=8, pad_y=3, height=22)

    # Smart filters / folders
    col_box = frame("Collections", lib, 236, 86, fill=var_ref("Theme/bg/canvas"), corner_radius=6, layout="vertical", padding=6, gap=4)
    for cname, cnt in [("▸ Sunday Worship", "12"), ("▸ Recent Songs", "6"), ("▸ Sermon Decks", "4")]:
        crow = frame(f"Col {cname}", col_box, 224, 22, layout="horizontal", padding=[0, 6, 0, 6], main_align="spaceBetween", cross_align="center")
        text(crow, cname, size=11, style="Medium", color=var_ref("Theme/text/secondary"))
        text(crow, cnt, size=11, style="Medium", color=var_ref("Theme/text/muted"), family="JetBrains Mono", tnum=True)

    divider(lib, 236)

    # Library items
    lib_items = [
        ("♫ Amazing Grace", "Key: G", True),
        ("♫ Great Are You Lord", "Key: A", False),
        ("♫ Holy Forever", "Key: C", False),
        ("♫ 10,000 Reasons", "Key: G", False),
        ("♫ Living Hope", "Key: Eb", False),
        ("♫ Goodness of God", "Key: Ab", False),
        ("▤ Sunday Sermon — John 3", "Deck", False),
        ("▤ Welcome Announcements", "Deck", False),
    ]
    lib_list = frame("Library Items", lib, 236, 290, layout="vertical", gap=4)
    for title_txt, meta_txt, selected in lib_items:
        row = frame(
            f"LibRow {title_txt}",
            lib_list,
            236,
            30,
            fill=var_ref("Theme/accent/subtle") if selected else "none",
            stroke=var_ref("Theme/accent/default") if selected else None,
            stroke_sides={"strokeLeftWeight": 2, "strokeTopWeight": 0, "strokeRightWeight": 0, "strokeBottomWeight": 0} if selected else None,
            corner_radius=4,
            layout="horizontal",
            padding=[0, 8, 0, 8],
            main_align="spaceBetween",
            cross_align="center",
        )
        text(row, title_txt, size=12, style="SemiBold" if selected else "Regular", color=var_ref("Theme/text/primary"))
        text(row, meta_txt, size=10, style="Medium", color=var_ref("Theme/accent/default") if selected else var_ref("Theme/text/muted"), family="JetBrains Mono")

    # ServicePanel (256 × 384)
    svc = frame("ServicePanel", left_col, 256, 384, fill=var_ref("Theme/bg/base"), layout="vertical", padding=10, gap=8)
    svc_hdr = frame("Service Header", svc, 236, 22, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(svc_hdr, "SERVICE PLAN", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(svc_hdr, "Sunday AM", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), pad_x=6, pad_y=2, height=20)

    svc_items = [
        ("01", "Pre-Service Timer", "04:30", False),
        ("02", "♫ Amazing Grace", "LIVE", True),
        ("03", "📖 John 3:16–18", "KJV", False),
        ("04", "♫ Great Are You Lord", "Song", False),
        ("05", "▤ Sermon: Grace", "Deck", False),
        ("06", "♫ Doxology", "Song", False),
    ]
    svc_list = frame("Service Items", svc, 236, 310, layout="vertical", gap=5)
    for num, label_txt, badge_txt, is_live in svc_items:
        srow = frame(
            f"Svc {label_txt}",
            svc_list,
            236,
            38,
            fill=var_ref("Theme/accent/subtle") if is_live else var_ref("Theme/bg/surface"),
            stroke=var_ref("Theme/accent/default") if is_live else var_ref("Theme/border/subtle"),
            corner_radius=6,
            layout="horizontal",
            padding=[0, 8, 0, 8],
            main_align="spaceBetween",
            cross_align="center",
        )
        left_s = frame("Left", srow, 162, 24, layout="horizontal", gap=6, cross_align="center")
        text(left_s, num, size=11, style="Medium", color=var_ref("Theme/text/muted"), family="JetBrains Mono", tnum=True)
        text(left_s, label_txt, size=12, style="SemiBold" if is_live else "Medium", color=var_ref("Theme/text/primary"))
        if is_live:
            pill(srow, "LIVE", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=10, pad_x=6, pad_y=2, height=18)
        else:
            text(srow, badge_txt, size=10, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono")

    # ── CENTER COLUMN (844 × 864) ────────────────────────────────────────────
    center_col = frame("Center Column", body, 844, 864, fill=var_ref("Theme/bg/canvas"), layout="vertical")

    # Center Toolbar (844 × 44)
    ctool = frame(
        "Slides Toolbar",
        center_col,
        844,
        44,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 12, 0, 12],
        main_align="spaceBetween",
        cross_align="center",
    )
    ctool_left = frame("Title & Arrangement", ctool, 420, 28, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    text(ctool_left, "Amazing Grace", size=14, style="Bold", color=var_ref("Theme/text/primary"))
    for sec_lbl, sec_var in [
        ("V1", "Primitives/section/verse"),
        ("CH", "Primitives/section/chorus"),
        ("V2", "Primitives/section/verse"),
        ("BR", "Primitives/section/bridge"),
    ]:
        pill(
            ctool_left,
            sec_lbl,
            bg=var_ref("Theme/bg/surface"),
            fg=var_ref("Theme/text/secondary"),
            border=var_ref("Theme/border/subtle"),
            dot_color=var_ref(sec_var),
            size=10,
            pad_x=6,
            pad_y=2,
            height=20,
        )

    ctool_right = frame("Search & View Controls", ctool, 390, 28, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    search_box = frame(
        "Search Input",
        ctool_right,
        164,
        28,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=6,
        layout="horizontal",
        padding=[0, 8, 0, 8],
        main_align="spaceBetween",
        cross_align="center",
    )
    text(search_box, "Search library…", size=11, style="Regular", color=var_ref("Theme/text/muted"))
    pill(search_box, "/", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), size=10, family="JetBrains Mono", pad_x=5, pad_y=1, height=18)

    pill(ctool_right, "+ Quick Slide", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=9, pad_y=4, height=28, radius=6)
    gl_seg = frame(
        "Grid List Toggle",
        ctool_right,
        88,
        28,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=6,
        layout="horizontal",
        padding=2,
        gap=2,
        cross_align="center",
    )
    is_grid = view_mode == "Grid"
    pill(
        gl_seg,
        "Grid",
        bg=var_ref("Theme/bg/elevated") if is_grid else "none",
        fg=var_ref("Theme/text/primary") if is_grid else var_ref("Theme/text/muted"),
        size=11,
        style="SemiBold" if is_grid else "Medium",
        pad_x=8,
        pad_y=3,
        height=22,
        radius=4,
    )
    pill(
        gl_seg,
        "List",
        bg=var_ref("Theme/bg/elevated") if not is_grid else "none",
        fg=var_ref("Theme/text/primary") if not is_grid else var_ref("Theme/text/muted"),
        size=11,
        style="SemiBold" if not is_grid else "Medium",
        pad_x=8,
        pad_y=3,
        height=22,
        radius=4,
    )

    if is_grid:
        # SlidesGrid (844 × 560) — Continuous 4-col grid; section text label only on first slide of each group
        sgrid = frame("SlidesGrid", center_col, 844, 560, fill=var_ref("Theme/bg/canvas"), layout="vertical", padding=14, gap=12, main_align="spaceBetween", clip=True)

        slides_data = [
            (1, "Verse 1", "Primitives/section/verse", "Amazing grace,\nhow sweet the sound", False, True),
            (2, "Verse 1", "Primitives/section/verse", "Amazing grace, how sweet\nthe sound / That saved…", True, False),
            (3, "Chorus", "Primitives/section/chorus", "My chains are gone,\nI've been set free", False, True),
            (4, "Chorus", "Primitives/section/chorus", "My God, my Savior\nhas ransomed me", False, False),
            (5, "Verse 2", "Primitives/section/verse", "'Twas grace that taught\nmy heart to fear", False, True),
            (6, "Verse 2", "Primitives/section/verse", "And grace my fears\nrelieved", False, False),
            (7, "Bridge", "Primitives/section/bridge", "Praise God, praise God,\nfrom whom all blessings", False, True),
            (8, "Bridge", "Primitives/section/bridge", "Praise Him above,\nye heavenly host", False, False),
            (9, "Chorus", "Primitives/section/chorus", "My chains are gone,\nI've been set free", False, True),
            (10, "Chorus", "Primitives/section/chorus", "And like a flood\nHis mercy reigns", False, False),
            (11, "Tag", "Primitives/section/tag", "Unending love,\namazing grace", False, True),
            (12, "Outro", "Primitives/section/outro", "When we've been there\nten thousand years", False, True),
        ]

        srows_wrap = frame("Slides Rows", sgrid, 816, 444, layout="vertical", gap=12, sizing_v="hug")
        for row_idx in range(3):
            srow = frame(f"Slides Row {row_idx + 1}", srows_wrap, 816, 140, layout="horizontal", gap=12)
            for snum, slbl, sec_tok, slyric, is_live, is_first in slides_data[row_idx * 4 : (row_idx + 1) * 4]:
                sw = 2 if is_live else 1
                inner_w = 195 - 2 * sw
                inner_h = 140 - 2 * sw
                card = frame(
                    f"Slide Card {snum}",
                    srow,
                    195,
                    140,
                    fill=var_ref("Theme/bg/surface"),
                    stroke=var_ref("Theme/accent/default") if is_live else var_ref("Theme/border/default"),
                    stroke_weight=sw,
                    corner_radius=6,
                    clip=True,
                    layout="vertical",
                    padding=0,
                    gap=0,
                )
                hdr = frame(
                    "Section Header",
                    card,
                    inner_w,
                    24,
                    fill=var_ref(sec_tok),
                    layout="horizontal",
                    padding=[0, 8, 0, 8],
                    main_align="spaceBetween",
                    cross_align="center",
                )
                hdr_label = f"{snum} · {slbl}" if is_first else str(snum)
                text(hdr, hdr_label, size=11, style="SemiBold", color="#FFFFFF", line_height="100%")
                if is_live:
                    pill(hdr, "LIVE", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=9, pad_x=5, pad_y=1, height=16, radius=3)

                thumb_wrap = frame("Thumb Pad", card, inner_w, inner_h - 24, layout="vertical", padding=0, main_align="center", cross_align="center")
                build_output_canvas(thumb_wrap, 181, 102, slyric, lyric_size=11, highlight_live=False, corner_radius=4)

        # Compact status hint bar at bottom of SlidesGrid
        grid_hint = frame(
            "Slides Status Bar",
            sgrid,
            816,
            36,
            fill=var_ref("Theme/bg/base"),
            stroke=var_ref("Theme/border/subtle"),
            corner_radius=6,
            layout="horizontal",
            padding=[0, 12, 0, 12],
            main_align="spaceBetween",
            cross_align="center",
        )
        text(grid_hint, "Right-click any slide for actions · Space / → Next · F5 Countdown", size=11, style="Regular", color=var_ref("Theme/text/muted"))
        text(grid_hint, "12 slides · Auto-shrink min 16pt", size=11, style="Medium", color=var_ref("Theme/text/secondary"), family="JetBrains Mono")

        # Floating Dark ContextMenu over Slide 3 (absolute inside SlidesGrid)
        cmenu = frame(
            "Slide ContextMenu",
            sgrid,
            214,
            276,
            x=492,
            y=118,
            absolute=True,
            fill=var_ref("Theme/bg/elevated"),
            stroke=var_ref("Theme/border/default"),
            corner_radius=8,
            layout="vertical",
            padding=4,
            gap=2,
            sizing_v="hug",
            effects=[{"type": "dropShadow", "color": "#00000080", "offset": [0, 10], "radius": 24}],
        )
        ctx_rows = [
            ("Present Live", "Space", False, False),
            ("Quick Edit Lyrics…", "Ctrl+E", True, False),
            ("Open in Slide Editor", "", False, False),
            ("Section Type", "›", False, False),
            ("---", "", False, False),
            ("Insert Slide After", "", False, False),
            ("Duplicate Slide", "Ctrl+D", False, False),
            ("Clear Slide Text", "", False, False),
            ("---", "", False, False),
            ("Delete Slide", "Del", False, True),
        ]
        for lbl, sc, is_hover, is_danger in ctx_rows:
            if lbl == "---":
                divider(cmenu, 206)
                continue
            crow = frame(
                f"Ctx {lbl}",
                cmenu,
                206,
                26,
                fill=var_ref("Theme/bg/active") if is_hover else "none",
                corner_radius=4,
                layout="horizontal",
                padding=[0, 8, 0, 8],
                main_align="spaceBetween",
                cross_align="center",
            )
            fg = var_ref("Theme/danger/fg") if is_danger else var_ref("Theme/text/primary")
            text(crow, lbl, size=12, style="Medium", color=fg, line_height="110%")
            if sc:
                text(crow, sc, size=10, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono", line_height="110%")
    else:
        # SlidesList (844 × 560) — Grouped Lyrics Panel in List Mode
        slist = frame("SlidesList", center_col, 844, 560, fill=var_ref("Theme/bg/canvas"), layout="vertical", padding=12, gap=8, main_align="spaceBetween", clip=True)

        lrows_wrap = frame("ListGroups", slist, 820, 496, layout="vertical", gap=8, sizing_v="hug")
        list_groups = [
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
                    ("03", "My chains are gone, I've been set free", "hover", "Quick Edit"),
                    ("04", "My God, my Savior has ransomed me", "normal", "2 lines"),
                    ("05", "And like a flood His mercy reigns, unending love", "override", "Override"),
                ],
            ),
            (
                "Verse 2",
                "Primitives/section/verse",
                "Key 3",
                [
                    ("06", "'Twas grace that taught my heart to fear", "normal", "2 lines"),
                    ("07", "And grace my fears relieved", "normal", "2 lines"),
                ],
            ),
            (
                "Bridge",
                "Primitives/section/bridge",
                "Key 4",
                [
                    ("08", "Praise God, praise God, from whom all blessings flow", "normal", "2 lines"),
                    ("09", "Praise Him above, ye heavenly host", "normal", "2 lines"),
                ],
            ),
        ]

        for sec_lbl, sec_tok, hotkey, group_rows in list_groups:
            gcard = frame(
                f"ListGroup {sec_lbl}",
                lrows_wrap,
                820,
                96,
                fill=var_ref("Theme/bg/base"),
                stroke=var_ref("Theme/border/subtle"),
                corner_radius=6,
                clip=True,
                layout="vertical",
                padding=0,
                gap=0,
                sizing_v="hug",
            )
            ghdr = frame(
                f"ListGroupHdr {sec_lbl}",
                gcard,
                818,
                26,
                fill=var_ref("Theme/bg/surface"),
                layout="horizontal",
                padding=[0, 10, 0, 10],
                main_align="spaceBetween",
                cross_align="center",
            )
            ghdr_l = frame("ListGroupTitle", ghdr, 240, 20, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
            rect("SecBar", ghdr_l, 4, 14, fill=var_ref(sec_tok), corner_radius=2)
            text(ghdr_l, sec_lbl, size=11, style="SemiBold", color=var_ref("Theme/text/primary"), line_height="110%")
            text(ghdr_l, f"{len(group_rows)} slides", size=10, style="Medium", color=var_ref("Theme/text/muted"), family="JetBrains Mono")
            pill(ghdr, hotkey, bg=var_ref("Theme/bg/elevated"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), size=9, pad_x=5, pad_y=1, height=16, radius=3, family="JetBrains Mono")

            divider(gcard, 818)

            grows = frame(f"ListGroupRows {sec_lbl}", gcard, 818, 44, layout="vertical", padding=[6, 8, 6, 8], gap=4, sizing_v="hug")
            for rnum, rlyr, rstate, rmeta in group_rows:
                is_live = rstate == "live"
                is_hover = rstate == "hover"
                rfill = var_ref("Theme/accent/subtle") if is_live else (var_ref("Theme/bg/hover") if is_hover else var_ref("Theme/bg/surface"))
                rstroke = var_ref("Theme/accent/default") if is_live else (var_ref("Theme/border/default") if is_hover else var_ref("Theme/border/subtle"))
                row = frame(
                    f"ListRow {rnum}",
                    grows,
                    802,
                    31,
                    fill=rfill,
                    stroke=rstroke,
                    stroke_weight=1.5 if is_live else 1,
                    corner_radius=5,
                    layout="horizontal",
                    padding=[0, 10, 0, 10],
                    gap=10,
                    cross_align="center",
                )
                rn = frame("Num", row, 28, 20, layout="horizontal", cross_align="center")
                text(rn, rnum, size=11, style="SemiBold" if is_live else "Medium", color=var_ref("Theme/accent/default") if is_live else var_ref("Theme/text/muted"), family="JetBrains Mono", tnum=True)

                rl = frame("Lyr", row, 626, 20, layout="horizontal", cross_align="center")
                text(rl, rlyr, size=12, style="SemiBold" if is_live else "Regular", color=var_ref("Theme/text/primary") if (is_live or is_hover) else var_ref("Theme/text/secondary"))

                rst = frame("Stat", row, 108, 22, layout="horizontal", main_align="max", cross_align="center")
                if is_live:
                    pill(rst, "LIVE", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=9, pad_x=7, pad_y=2, height=18, radius=3)
                elif is_hover:
                    pill(rst, "Quick Edit", bg=var_ref("Theme/bg/elevated"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), size=10, style="Medium", pad_x=8, pad_y=2, height=20, radius=4)
                elif rstate == "override":
                    pill(rst, "Override", bg=var_ref("Theme/info/bg"), fg=var_ref("Theme/info/fg"), size=9, pad_x=6, pad_y=2, height=18, radius=3)
                else:
                    text(rst, rmeta, size=10, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono")

        list_hint = frame(
            "Slides Status Bar",
            slist,
            820,
            32,
            fill=var_ref("Theme/bg/base"),
            stroke=var_ref("Theme/border/subtle"),
            corner_radius=6,
            layout="horizontal",
            padding=[0, 12, 0, 12],
            main_align="spaceBetween",
            cross_align="center",
        )
        text(list_hint, "↑/↓ Select slide · Enter Present · Right-click for actions", size=11, style="Regular", color=var_ref("Theme/text/muted"))
        text(list_hint, "9 slides · Auto-shrink min 16pt", size=11, style="Medium", color=var_ref("Theme/text/secondary"), family="JetBrains Mono")

    # BottomBin (844 × 260) — True single-active-tab bottom panel
    bbin = frame(
        "BottomBin",
        center_col,
        844,
        260,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeTopWeight": 1, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="vertical",
        padding=0,
        gap=0,
    )
    bbin_tabs = frame("Bin Tabs", bbin, 844, 34, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
    tab_left = frame("Tabs Group", bbin_tabs, 380, 34, layout="horizontal", gap=16, cross_align="center", sizing_h="hug", sizing_v="fixed")
    for tname, tw in [("Bible", 40), ("Media", 44), ("Audio", 42), ("Timers", 46), ("Templates", 68)]:
        tactive = tname == active_bin_tab
        tf = frame(
            f"Tab:{tname}",
            tab_left,
            tw,
            34,
            layout="vertical",
            main_align="spaceBetween" if tactive else "center",
            cross_align="center",
            sizing_h="hug",
            sizing_v="fixed",
        )
        if tactive:
            rect("TopSp", tf, tw, 2, fill="none")
            text(tf, tname, size=12, style="SemiBold", color=var_ref("Theme/text/primary"), line_height="110%")
            rect("ActiveInd", tf, tw, 2, fill=var_ref("Theme/accent/default"))
        else:
            text(tf, tname, size=12, style="Medium", color=var_ref("Theme/text/secondary"), line_height="110%")

    if active_bin_tab == "Bible":
        text(bbin_tabs, "KJV SQLite FTS5 · 1 verse / slide  ▾", size=11, style="Medium", color=var_ref("Theme/text/muted"))
    elif active_bin_tab == "Timers":
        br = frame("BinRight", bbin_tabs, 280, 26, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
        pill(br, "F5 Start / Pause", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), size=10, style="Medium", family="JetBrains Mono", pad_x=7, pad_y=2, height=22, radius=4)
        pill(br, "+ New Timer", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), size=10, style="Medium", pad_x=8, pad_y=3, height=22, radius=4)
        text(br, "▾", size=11, style="Medium", color=var_ref("Theme/text/muted"))
    else:
        br = frame("BinRight", bbin_tabs, 300, 26, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
        pill(br, "1× Preview · 2× Show", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), size=10, style="Medium", family="JetBrains Mono", pad_x=7, pad_y=2, height=22, radius=4)
        pill(br, "+ Import", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), size=10, style="Medium", pad_x=8, pad_y=3, height=22, radius=4)
        text(br, "▾", size=11, style="Medium", color=var_ref("Theme/text/muted"))

    divider(bbin, 844)

    bbin_body = frame("Bin Body", bbin, 844, 225, layout="vertical", padding=[10, 12, 10, 12], gap=8)

    if active_bin_tab == "Bible":
        # Full-width Bible KJV Lookup (820 × 205)
        b_top = frame("Bible Search Row", bbin_body, 820, 28, layout="horizontal", main_align="spaceBetween", cross_align="center")
        b_top_l = frame("Bible Left", b_top, 600, 28, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
        pill(b_top_l, "KJV ▾", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=10, pad_y=4, height=28, radius=6)
        pill(b_top_l, "WEB", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), pad_x=9, pad_y=4, height=28, radius=6)
        b_inp = frame("Ref Input", b_top_l, 452, 28, fill=var_ref("Theme/bg/canvas"), stroke=var_ref("Theme/accent/default"), corner_radius=6, layout="horizontal", padding=[0, 10, 0, 10], main_align="spaceBetween", cross_align="center")
        text(b_inp, "John 3:16-18", size=12, style="Medium", color=var_ref("Theme/text/primary"))
        text(b_inp, "↵", size=11, style="Regular", color=var_ref("Theme/accent/default"), family="JetBrains Mono")

        b_top_r = frame("Bible Actions", b_top, 200, 28, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
        pill(b_top_r, "Present", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), pad_x=12, pad_y=4, height=28, radius=6)
        pill(b_top_r, "Add to Service", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=10, pad_y=4, height=28, radius=6)

        # Full-width 4-column scripture browser (820 × 168)
        b_cols = frame("Bible Browser", bbin_body, 820, 168, fill=var_ref("Theme/bg/canvas"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, clip=True, layout="horizontal", gap=0)

        col_bk = frame("Col Book", b_cols, 136, 168, layout="vertical", padding=6, gap=2)
        for bk, act in [("Genesis", False), ("Psalms", False), ("Matthew", False), ("John", True), ("Romans", False)]:
            brow = frame(f"Bk {bk}", col_bk, 124, 28, fill=var_ref("Theme/accent/subtle") if act else "none", stroke=var_ref("Theme/accent/default") if act else None, corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
            text(brow, bk, size=11, style="SemiBold" if act else "Regular", color=var_ref("Theme/text/primary") if act else var_ref("Theme/text/secondary"))

        divider(b_cols, 1, 168)

        col_ch = frame("Col Chapter", b_cols, 80, 168, layout="vertical", padding=6, gap=2)
        for ch, act in [("Ch 1", False), ("Ch 2", False), ("Ch 3", True), ("Ch 4", False), ("Ch 5", False)]:
            crow = frame(f"Ch {ch}", col_ch, 68, 28, fill=var_ref("Theme/accent/subtle") if act else "none", stroke=var_ref("Theme/accent/default") if act else None, corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
            text(crow, ch, size=11, style="SemiBold" if act else "Regular", color=var_ref("Theme/accent/default") if act else var_ref("Theme/text/secondary"), family="JetBrains Mono")

        divider(b_cols, 1, 168)

        col_vs = frame("Col Verse", b_cols, 92, 168, layout="vertical", padding=6, gap=2)
        v15 = frame("Vs v. 15", col_vs, 80, 28, fill="none", corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
        text(v15, "v. 15", size=11, style="Regular", color=var_ref("Theme/text/secondary"), family="JetBrains Mono")

        vrange = frame(
            "VerseRange 16-18",
            col_vs,
            80,
            88,
            fill=var_ref("Theme/accent/subtle"),
            stroke=var_ref("Theme/accent/default"),
            corner_radius=4,
            clip=True,
            layout="vertical",
            gap=0,
            sizing_v="hug",
        )
        for v_idx, vs in enumerate(["v. 16", "v. 17", "v. 18"]):
            vrow = frame(f"Vs {vs}", vrange, 78, 28, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
            text(vrow, vs, size=11, style="SemiBold", color=var_ref("Theme/accent/default"), family="JetBrains Mono")
            if v_idx < 2:
                divider(vrange, 78, 1)

        v19 = frame("Vs v. 19", col_vs, 80, 28, fill="none", corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], cross_align="center")
        text(v19, "v. 19", size=11, style="Regular", color=var_ref("Theme/text/secondary"), family="JetBrains Mono")

        divider(b_cols, 1, 168)

        col_prev = frame("Verse Preview", b_cols, 509, 168, layout="vertical", padding=12, gap=8)
        text(col_prev, "John 3:16–18  ·  King James Version (KJV)", size=12, style="SemiBold", color=var_ref("Theme/accent/default"))
        text(
            col_prev,
            "16 For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
            size=11,
            style="Regular",
            color=var_ref("Theme/text/primary"),
            width=485,
            line_height="140%",
        )
        text(
            col_prev,
            "17 For God sent not his Son into the world to condemn the world; but that the world through him might be saved.",
            size=11,
            style="Regular",
            color=var_ref("Theme/text/secondary"),
            width=485,
            line_height="140%",
        )
    elif active_bin_tab == "Timers":
        # Timer / Countdown / Clock Control Bin (820 × 205)
        t_wrap = frame(
            "Timers Bin",
            bbin_body,
            820,
            205,
            fill=var_ref("Theme/bg/canvas"),
            stroke=var_ref("Theme/border/subtle"),
            corner_radius=6,
            clip=True,
            layout="horizontal",
            gap=0,
        )

        # Left Zone: Timers & Clock List (490 × 203)
        t_list = frame("Timers List", t_wrap, 490, 203, layout="vertical", padding=8, gap=6)
        timers_data = [
            ("Pre-Service Countdown", "COUNTDOWN", "04:30", True, True, True, True, False),
            ("Service Starts 10:00", "TO TIME", "10:00 AM", False, False, False, True, False),
            ("Sermon Timer", "ELAPSED", "00:00", False, False, False, True, False),
            ("System Clock", "CLOCK", "09:45 AM", True, False, False, True, True),
        ]
        for tname, tmode, treadout, is_run, is_sel, show_out, show_stg, is_clk in timers_data:
            trow = frame(
                f"Timer {tname}",
                t_list,
                474,
                42,
                fill=var_ref("Theme/accent/subtle") if is_sel else var_ref("Theme/bg/surface"),
                stroke=var_ref("Theme/accent/default") if is_sel else var_ref("Theme/border/subtle"),
                corner_radius=5,
                layout="horizontal",
                padding=[0, 10, 0, 10],
                gap=8,
                main_align="spaceBetween",
                cross_align="center",
            )
            tl = frame("TLeft", trow, 212, 24, layout="horizontal", gap=8, cross_align="center")
            pill(
                tl,
                tmode,
                bg=var_ref("Theme/accent/default") if is_sel else var_ref("Theme/bg/canvas"),
                fg=var_ref("Theme/text/on-accent") if is_sel else var_ref("Theme/text/muted"),
                border=None if is_sel else var_ref("Theme/border/subtle"),
                size=8,
                style="Bold",
                family="JetBrains Mono",
                width=68,
                height=20,
                radius=4,
            )
            text(tl, tname, size=11, style="SemiBold" if is_sel else "Medium", color=var_ref("Theme/text/primary") if is_sel else var_ref("Theme/text/secondary"))

            tr_time = frame("TReadout", trow, 78, 22, layout="horizontal", main_align="max", cross_align="center")
            text(
                tr_time,
                treadout,
                size=13,
                style="Bold",
                color=var_ref("Theme/accent/default") if is_sel else var_ref("Theme/text/primary"),
                family="JetBrains Mono",
                tnum=True,
            )

            tr_acts = frame("TActions", trow, 144, 24, layout="horizontal", gap=4, main_align="max", cross_align="center")
            if is_clk:
                pill(tr_acts, "12h", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), size=9, family="JetBrains Mono", width=34, height=22, radius=4)
            else:
                pp_btn = frame(
                    "PlayPause",
                    tr_acts,
                    24,
                    22,
                    fill=var_ref("Theme/accent/default") if is_sel else var_ref("Theme/bg/base"),
                    stroke=None if is_sel else var_ref("Theme/border/default"),
                    corner_radius=4,
                    layout="horizontal",
                    gap=2,
                    main_align="center",
                    cross_align="center",
                )
                if is_run:
                    rect("Bar1", pp_btn, 2, 8, fill=var_ref("Theme/text/on-accent"), corner_radius=1)
                    rect("Bar2", pp_btn, 2, 8, fill=var_ref("Theme/text/on-accent"), corner_radius=1)
                else:
                    text(pp_btn, "▶", size=8, style="Bold", color=var_ref("Theme/text/secondary"), line_height="100%")
                pill(tr_acts, "R", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), size=9, family="JetBrains Mono", width=24, height=22, radius=4)

            pill(
                tr_acts,
                "Out",
                bg=var_ref("Theme/accent/subtle") if show_out else var_ref("Theme/bg/base"),
                fg=var_ref("Theme/accent/default") if show_out else var_ref("Theme/text/muted"),
                border=var_ref("Theme/accent/default") if show_out else var_ref("Theme/border/subtle"),
                size=9,
                style="SemiBold" if show_out else "Medium",
                width=36,
                height=22,
                radius=4,
            )
            pill(
                tr_acts,
                "Stg",
                bg=var_ref("Theme/success/bg") if show_stg else var_ref("Theme/bg/base"),
                fg=var_ref("Theme/success/fg") if show_stg else var_ref("Theme/text/muted"),
                border=var_ref("Theme/success/fg") if show_stg else var_ref("Theme/border/subtle"),
                size=9,
                style="SemiBold" if show_stg else "Medium",
                width=36,
                height=22,
                radius=4,
            )

        divider(t_wrap, 1, 203)

        # Right Zone: Live Display Adjuster (327 × 203)
        t_adj = frame("Adjust Timer Display", t_wrap, 327, 203, fill=var_ref("Theme/bg/base"), layout="vertical", padding=10, gap=8)
        adj_h = frame("Adj Header", t_adj, 307, 14, layout="horizontal", main_align="spaceBetween", cross_align="center")
        text(adj_h, "ADJUST DISPLAY", size=9, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%", line_height="110%")
        text(adj_h, "LIVE · Top-Right", size=9, style="SemiBold", color=var_ref("Theme/accent/default"), family="JetBrains Mono", line_height="110%")

        mode_tr = frame("Timer Mode Track", t_adj, 307, 26, fill=var_ref("Theme/bg/canvas"), stroke=var_ref("Theme/border/subtle"), corner_radius=5, layout="horizontal", padding=2, gap=2, cross_align="center")
        for m_lbl, m_act, mw in [("Countdown", True, 82), ("To Time", False, 71), ("Elapsed", False, 71), ("Clock", False, 71)]:
            m_seg = frame(
                f"TMode {m_lbl}",
                mode_tr,
                mw,
                20,
                fill=var_ref("Theme/bg/elevated") if m_act else "none",
                stroke=var_ref("Theme/accent/default") if m_act else None,
                corner_radius=4,
                layout="horizontal",
                main_align="center",
                cross_align="center",
            )
            text(m_seg, m_lbl, size=10, style="SemiBold" if m_act else "Medium", color=var_ref("Theme/text/primary") if m_act else var_ref("Theme/text/muted"), line_height="100%")

        nudge_row = frame("Duration & Nudge Row", t_adj, 307, 28, layout="horizontal", gap=6, cross_align="center")
        dur_inp = frame("Duration Input", nudge_row, 92, 28, fill=var_ref("Theme/bg/canvas"), stroke=var_ref("Theme/border/default"), corner_radius=5, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
        text(dur_inp, "05:00", size=12, style="SemiBold", color=var_ref("Theme/text/primary"), family="JetBrains Mono", tnum=True)
        text(dur_inp, "min", size=9, style="Regular", color=var_ref("Theme/text/muted"))
        for nl in ["-1m", "+1m", "+5m"]:
            pill(nudge_row, nl, bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), size=10, family="JetBrains Mono", width=42, height=28, radius=5)
        pos_sel = frame("Pos Select", nudge_row, 65, 28, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/default"), corner_radius=5, layout="horizontal", padding=[0, 6, 0, 6], main_align="spaceBetween", cross_align="center")
        text(pos_sel, "Top-R", size=10, style="Medium", color=var_ref("Theme/text/secondary"))
        text(pos_sel, "▾", size=9, style="Regular", color=var_ref("Theme/text/muted"))

        vis_row = frame("Show On Row", t_adj, 307, 22, layout="horizontal", gap=6, cross_align="center")
        text(vis_row, "Show:", size=10, style="Medium", color=var_ref("Theme/text/muted"))
        pill(vis_row, "Output", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), border=var_ref("Theme/accent/default"), dot_color=var_ref("Theme/accent/default"), size=10, pad_x=7, pad_y=2, height=22, radius=4)
        pill(vis_row, "Stage", bg=var_ref("Theme/success/bg"), fg=var_ref("Theme/success/fg"), border=var_ref("Theme/success/fg"), dot_color=var_ref("Theme/success/fg"), size=10, pad_x=7, pad_y=2, height=22, radius=4)
        pill(vis_row, "Overrun", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), dot_color=var_ref("Theme/text/muted"), size=10, pad_x=7, pad_y=2, height=22, radius=4)

        act_row = frame("Timer Actions Row", t_adj, 307, 26, layout="horizontal", gap=6, cross_align="center")
        pause_cta = frame("Pause CTA", act_row, 120, 26, fill=var_ref("Theme/accent/default"), corner_radius=5, layout="horizontal", gap=6, main_align="center", cross_align="center")
        p_ico = frame("PIco", pause_cta, 7, 9, layout="horizontal", gap=2, cross_align="center")
        rect("B1", p_ico, 2, 9, fill=var_ref("Theme/text/on-accent"), corner_radius=1)
        rect("B2", p_ico, 2, 9, fill=var_ref("Theme/text/on-accent"), corner_radius=1)
        text(pause_cta, "Pause (F5)", size=11, style="Bold", color=var_ref("Theme/text/on-accent"), line_height="100%")
        pill(act_row, "Reset", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), size=11, style="Medium", width=78, height=26, radius=5)
        pill(act_row, "Hide Timer", bg=var_ref("Theme/danger/bg"), fg=var_ref("Theme/danger/fg"), border=var_ref("Theme/danger/fg"), size=11, style="SemiBold", width=97, height=26, radius=5)
    else:
        # ProPresenter-style Media Bin (820 × 205): Playlists + 16:9 Grid + Single-Click Preview Strip
        m_wrap = frame(
            "ProPresenter Media Bin",
            bbin_body,
            820,
            205,
            fill=var_ref("Theme/bg/canvas"),
            stroke=var_ref("Theme/border/subtle"),
            corner_radius=6,
            clip=True,
            layout="horizontal",
            gap=0,
        )

        # Col 1: Media Playlists Sidebar (134 × 203)
        m_pls = frame("Media Playlists", m_wrap, 134, 203, fill=var_ref("Theme/bg/base"), layout="vertical", padding=[8, 6, 8, 6], gap=2)
        text(m_pls, "PLAYLISTS", size=9, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
        for pl_name, pl_cnt, pl_act, pl_warn in [
            ("All Media", "24", False, False),
            ("Backgrounds", "12", True, False),
            ("Foregrounds", "6", False, False),
            ("Stills & Logos", "5", False, False),
            ("Outside Folder", "! 1", False, True),
        ]:
            prow = frame(
                f"Playlist {pl_name}",
                m_pls,
                122,
                25,
                fill=var_ref("Theme/accent/subtle") if pl_act else "none",
                stroke=var_ref("Theme/accent/default") if pl_act else None,
                corner_radius=4,
                layout="horizontal",
                padding=[0, 7, 0, 7],
                main_align="spaceBetween",
                cross_align="center",
            )
            text(prow, pl_name, size=10, style="SemiBold" if pl_act else "Regular", color=var_ref("Theme/text/primary") if pl_act else var_ref("Theme/text/secondary"))
            text(prow, pl_cnt, size=9, style="SemiBold" if (pl_act or pl_warn) else "Regular", color=var_ref("Theme/warning/fg") if pl_warn else (var_ref("Theme/accent/default") if pl_act else var_ref("Theme/text/muted")), family="JetBrains Mono")
        pl_new = frame("New Playlist", m_pls, 122, 20, layout="horizontal", padding=[0, 7, 0, 7], cross_align="center")
        text(pl_new, "+ New Playlist", size=10, style="Medium", color=var_ref("Theme/text/muted"))

        divider(m_wrap, 1, 203)

        # Col 2: ProPresenter 16:9 Thumbnail Grid (505 × 203: 3x2 tiles)
        m_grid = frame("Media Thumb Grid", m_wrap, 505, 203, layout="vertical", padding=8, gap=8)
        media_tiles = [
            [
                ("DuskWorship.mp4", "LOOP", "0:30", "live", ["#0F172A", "#1E1B4B"]),
                ("ocean-waves.mp4", "!", "0:30", "preview", ["#0D293E", "#0C4A6E"]),
                ("Intro_Reel.mov", "MOV", "64%", "transcoding", ["#271B0E", "#1E1B15"]),
            ],
            [
                ("WarmBokeh.mp4", "LOOP", "0:45", "normal", ["#2C1A12", "#451A03"]),
                ("Cross_Still.png", "IMG", "1080p", "normal", ["#1A1712", "#3B2B13"]),
                ("WelcomeLoop.mp4", "LOOP", "0:20", "normal", ["#172554", "#1E1B4B"]),
            ],
        ]
        for r_idx, row_tiles in enumerate(media_tiles):
            trow = frame(f"Media Row {r_idx + 1}", m_grid, 487, 89, layout="horizontal", gap=8)
            for mname, mtag, mdur, mstate, grad in row_tiles:
                is_live = mstate == "live"
                is_prev = mstate == "preview"
                is_tr = mstate == "transcoding"
                sw = 2 if is_live else (1.5 if is_prev else 1)
                iw = 157 - 2 * sw
                ih = 89 - 2 * sw
                tile_stroke = var_ref("Theme/accent/default") if is_live else (var_ref("Theme/info/fg") if is_prev else var_ref("Theme/border/default"))
                tile = frame(
                    f"Tile {mname}",
                    trow,
                    157,
                    89,
                    fill=var_ref("Theme/bg/surface"),
                    stroke=tile_stroke,
                    stroke_weight=sw,
                    corner_radius=5,
                    clip=True,
                    layout="vertical",
                    gap=0,
                )
                thumb = frame(
                    "Thumb",
                    tile,
                    iw,
                    ih - 20,
                    fills=[{"type": "linearGradient", "stops": grad, "from": [0, 0], "to": [1, 1]}],
                    layout="vertical",
                    padding=4,
                    main_align="spaceBetween",
                )
                t_top = frame("ThumbBadges", thumb, iw - 8, 16, layout="horizontal", main_align="spaceBetween", cross_align="center")
                if mtag == "!":
                    pill(t_top, "! outside", bg=var_ref("Theme/warning/bg"), fg=var_ref("Theme/warning/fg"), size=8, pad_x=4, pad_y=1, height=14, radius=3)
                else:
                    pill(t_top, mtag, bg="#0D0B08CC", fg="#E7E5E4", size=8, family="JetBrains Mono", pad_x=4, pad_y=1, height=14, radius=3)

                if is_live:
                    pill(t_top, "LIVE", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=8, family="JetBrains Mono", pad_x=4, pad_y=1, height=14, radius=3)
                elif is_prev:
                    pill(t_top, "PREVIEW", bg=var_ref("Theme/info/bg"), fg=var_ref("Theme/info/fg"), size=8, family="JetBrains Mono", pad_x=4, pad_y=1, height=14, radius=3)
                elif is_tr:
                    pill(t_top, "64%", bg="#0D0B08CC", fg=var_ref("Theme/accent/default"), size=8, family="JetBrains Mono", pad_x=4, pad_y=1, height=14, radius=3)

                if is_tr:
                    tr_well = frame("ProgWell", thumb, iw - 8, 4, fill="#0D0B08CC", corner_radius=99, clip=True, layout="horizontal")
                    rect("ProgFill", tr_well, int((iw - 8) * 0.64), 4, fill=var_ref("Theme/accent/default"), corner_radius=99)

                cap = frame("Cap", tile, iw, 20, fill=var_ref("Theme/bg/surface"), layout="horizontal", padding=[0, 6, 0, 6], main_align="spaceBetween", cross_align="center")
                text(cap, mname, size=10, style="SemiBold" if (is_live or is_prev) else "Medium", color=var_ref("Theme/text/primary") if (is_live or is_prev) else var_ref("Theme/text/secondary"))
                text(cap, mdur, size=9, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono")

        divider(m_wrap, 1, 203)

        # Col 3: Dismissible Single-Click Scrubbable Preview Strip (177 × 203)
        m_prev = frame("Single-Click Preview", m_wrap, 177, 203, fill=var_ref("Theme/bg/base"), layout="vertical", padding=8, gap=6)
        mp_hdr = frame("PreviewStripHdr", m_prev, 161, 14, layout="horizontal", main_align="spaceBetween", cross_align="center")
        text(mp_hdr, "PREVIEW · 1×", size=9, style="Bold", color=var_ref("Theme/info/fg"), letter_spacing="4%", line_height="100%")
        text(mp_hdr, "✕", size=10, style="Medium", color=var_ref("Theme/text/muted"), line_height="100%")

        m_vid = frame(
            "Scrub Preview",
            m_prev,
            161,
            84,
            fills=[{"type": "linearGradient", "stops": ["#0D293E", "#0C4A6E"], "from": [0, 0], "to": [1, 1]}],
            stroke=var_ref("Theme/info/fg"),
            corner_radius=4,
            clip=True,
            layout="vertical",
            padding=5,
            main_align="spaceBetween",
            cross_align="center",
        )
        rect("Sp", m_vid, 10, 4, fill="none")
        pbtn = frame("PlayCircle", m_vid, 26, 26, fill="#0D0B08CC", stroke="#FFFFFF", corner_radius=99, layout="horizontal", main_align="center", cross_align="center")
        text(pbtn, "▶", size=10, style="Bold", color="#FFFFFF", line_height="100%")
        scrub = frame("ScrubBar", m_vid, 151, 12, layout="horizontal", gap=5, main_align="spaceBetween", cross_align="center")
        text(scrub, "0:12", size=8, style="Medium", color="#FFFFFF", family="JetBrains Mono", line_height="100%")
        s_well = frame("ScrubTrack", scrub, 98, 4, fill="#0D0B08B3", corner_radius=99, clip=True, layout="horizontal", cross_align="center")
        rect("ScrubFill", s_well, 40, 4, fill=var_ref("Theme/accent/default"), corner_radius=99)
        text(scrub, "0:30", size=8, style="Medium", color="#D6D3D1", family="JetBrains Mono", line_height="100%")

        mp_info = frame("PreviewMeta", m_prev, 161, 26, layout="vertical", gap=2, sizing_v="hug")
        text(mp_info, "ocean-waves.mp4", size=11, style="SemiBold", color=var_ref("Theme/text/primary"), line_height="115%")
        text(mp_info, "1920×1080 · H.264 · 0:30", size=9, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono", line_height="115%")

        m_acts = frame("Media Actions", m_prev, 161, 24, layout="horizontal", gap=5)
        pill(m_acts, "Show Live (2×)", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=10, style="SemiBold", width=98, height=24, radius=4)
        pill(m_acts, "Copy In", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), size=10, style="Medium", width=58, height=24, radius=4)

    # ── RIGHT COLUMN (340 × 864) ─────────────────────────────────────────────
    right_col = frame(
        "Preview & Inspector Column",
        body,
        340,
        864,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeLeftWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeRightWeight": 0},
        layout="vertical",
        padding=12,
        gap=10,
    )

    p_hdr = frame("Preview Header", right_col, 316, 20, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(p_hdr, "LIVE PREVIEW", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(p_hdr, "Output 1 · 1080p", bg=var_ref("Theme/success/bg"), fg=var_ref("Theme/success/fg"), dot_color=var_ref("Theme/success/fg"), size=10, pad_x=6, pad_y=2, height=18)

    # Tier 1 — Live Preview (256×144, 16:9) + Output Override Rail (52×144: Clear / Black / Logo)
    preview_stage_row = frame("Preview & Output Rail", right_col, 316, 144, layout="horizontal", gap=8, cross_align="center")
    build_output_canvas(
        preview_stage_row,
        256,
        144,
        "Amazing grace, how sweet the sound\nThat saved a wretch like me",
        lyric_size=12,
        highlight_live=True,
        show_overlay=True,
        copyright_text="CCLI #22025",
        countdown_text="04:30",
        corner_radius=6,
    )

    override_rail = frame(
        "Output Override Rail",
        preview_stage_row,
        52,
        144,
        fill=var_ref("Theme/bg/canvas"),
        stroke=var_ref("Theme/border/subtle"),
        corner_radius=6,
        layout="vertical",
        padding=4,
        gap=4,
        main_align="spaceBetween",
        cross_align="center",
    )
    for om_lbl in ["Clear", "Black", "Logo"]:
        obtn = frame(
            f"Override {om_lbl}",
            override_rail,
            42,
            42,
            fill=var_ref("Theme/bg/surface"),
            stroke=var_ref("Theme/border/default"),
            corner_radius=5,
            layout="vertical",
            gap=4,
            main_align="center",
            cross_align="center",
        )
        if om_lbl == "Clear":
            frame("Sym Clear", obtn, 10, 10, fill="none", stroke=var_ref("Theme/text/secondary"), stroke_weight=1.4, corner_radius=2)
        elif om_lbl == "Black":
            rect("Sym Black", obtn, 10, 10, fill=var_ref("Theme/text/secondary"), corner_radius=2)
        elif om_lbl == "Logo":
            logo_ic = frame("Sym Logo", obtn, 10, 10, fill="none", stroke=var_ref("Theme/text/secondary"), stroke_weight=1.3, corner_radius=99, layout="horizontal", main_align="center", cross_align="center")
            rect("Sym Logo Dot", logo_ic, 3.5, 3.5, fill=var_ref("Theme/text/secondary"), corner_radius=99)
        text(obtn, om_lbl, size=9, style="Medium", color=var_ref("Theme/text/secondary"), line_height="100%")

    # Tier 2 — Primary Cue Transport Row (316 × 34; Next › is sole solid accent CTA)
    trans = frame("Transport Row", right_col, 316, 34, layout="horizontal", gap=6)
    pill(trans, "‹ Prev", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=72, height=34, radius=6, size=12)
    pill(trans, "Next ›", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), width=128, height=34, radius=6, size=12, style="Bold")
    pill(trans, "Grp »", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=62, height=34, radius=6, size=12)
    lock_btn = frame(
        "Lock Button",
        trans,
        36,
        34,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=6,
        layout="vertical",
        gap=0,
        main_align="center",
        cross_align="center",
    )
    frame("Shackle", lock_btn, 6, 5, fill="none", stroke=var_ref("Theme/text/secondary"), stroke_weight=1.4, corner_radius=3)
    rect("LockBody", lock_btn, 10, 7, fill=var_ref("Theme/text/secondary"), corner_radius=1.5)

    # Tier 3 — Horizontal Active Layer Clear Bar (316 × hug)
    al_block = frame("Active Layers Block", right_col, 316, 52, layout="vertical", gap=4, sizing_v="hug")
    al_hdr = frame("Active Layers Header", al_block, 316, 14, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(al_hdr, "ACTIVE LAYERS", size=9, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%", line_height="110%")
    text(al_hdr, "3 active", size=9, style="Medium", color=var_ref("Theme/accent/default"), family="JetBrains Mono", line_height="110%")

    al_track = frame(
        "Active Layers Track",
        al_block,
        316,
        34,
        fill=var_ref("Theme/bg/canvas"),
        stroke=var_ref("Theme/border/subtle"),
        corner_radius=6,
        layout="horizontal",
        padding=3,
        gap=4,
        cross_align="center",
    )
    for lname, is_act in [("Slide", True), ("Bg", False), ("Msg", True), ("Ovly", True), ("Aud", False)]:
        lfg = var_ref("Theme/accent/default") if is_act else var_ref("Theme/text/muted")
        lbtn = frame(
            f"Layer {lname}",
            al_track,
            47,
            26,
            fill=var_ref("Theme/accent/subtle") if is_act else var_ref("Theme/bg/surface"),
            stroke=var_ref("Theme/accent/default") if is_act else var_ref("Theme/border/subtle"),
            corner_radius=4,
            layout="horizontal",
            main_align="center",
            cross_align="center",
        )
        if lname == "Slide":
            text(lbtn, "T", size=12, style="Bold", color=lfg, line_height="100%")
        elif lname == "Bg":
            pic = frame("Icon Bg", lbtn, 13, 10, fill="none", stroke=lfg, corner_radius=1.5)
            rect("Sun", pic, 2.5, 2.5, x=2, y=2, absolute=True, fill=lfg, corner_radius=99)
            rect("Hill", pic, 6.5, 2.5, x=4.5, y=5, absolute=True, fill=lfg, corner_radius=1)
        elif lname == "Msg":
            msg_ic = frame("Icon Msg", lbtn, 13, 9, layout="vertical", gap=2, main_align="center", cross_align="min")
            rect("L1", msg_ic, 12, 1.5, fill=lfg, corner_radius=1)
            rect("L2", msg_ic, 9, 1.5, fill=lfg, corner_radius=1)
            rect("L3", msg_ic, 12, 1.5, fill=lfg, corner_radius=1)
        elif lname == "Ovly":
            clk = frame("Icon Ovly", lbtn, 12, 12, fill="none", stroke=lfg, corner_radius=99)
            rect("HandV", clk, 1.5, 4, x=5.25, y=2.3, absolute=True, fill=lfg, corner_radius=1)
            rect("HandH", clk, 3.5, 1.5, x=5.25, y=5.25, absolute=True, fill=lfg, corner_radius=1)
        elif lname == "Aud":
            text(lbtn, "♫", size=12, style="Medium", color=lfg, line_height="100%")

        if is_act:
            rect("Active Dot", lbtn, 4, 4, x=40, y=3, absolute=True, fill=var_ref("Theme/accent/default"), corner_radius=99)

    rect("LayerSep", al_track, 1, 16, fill=var_ref("Theme/border/default"))
    clr_all_btn = frame(
        "Clear All Layers",
        al_track,
        47,
        26,
        fill=var_ref("Theme/danger/bg"),
        stroke=var_ref("Theme/danger/fg"),
        corner_radius=4,
        layout="horizontal",
        main_align="center",
        cross_align="center",
    )
    text(clr_all_btn, "✕", size=11, style="Bold", color=var_ref("Theme/danger/fg"), line_height="100%")

    divider(right_col, 316)

    # Inspector Section (316 × 482)
    insp_tabs = frame("Inspector Tabs", right_col, 316, 26, layout="horizontal", gap=6)
    for itab, iact in [("Groups", True), ("Metadata", False), ("Overlays", False)]:
        pill(
            insp_tabs,
            itab,
            bg=var_ref("Theme/accent/subtle") if iact else var_ref("Theme/bg/surface"),
            fg=var_ref("Theme/accent/default") if iact else var_ref("Theme/text/secondary"),
            border=var_ref("Theme/accent/default") if iact else var_ref("Theme/border/subtle"),
            pad_x=10,
            pad_y=3,
            height=24,
        )

    # Section Group quick jumps
    grp_card = frame(
        "Section Groups Card",
        right_col,
        316,
        130,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/subtle"),
        corner_radius=6,
        layout="vertical",
        padding=10,
        gap=8,
        sizing_v="hug",
    )
    text(grp_card, "QUICK SECTION JUMP (1–9)", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    grp_r1 = frame("Grp Row 1", grp_card, 296, 26, layout="horizontal", gap=6)
    pill(grp_r1, "1 Verse 1", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), dot_color=var_ref("Primitives/section/verse"), width=94, height=26)
    pill(grp_r1, "2 Chorus", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), dot_color=var_ref("Primitives/section/chorus"), width=94, height=26)
    pill(grp_r1, "3 Verse 2", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), dot_color=var_ref("Primitives/section/verse"), width=94, height=26)
    grp_r2 = frame("Grp Row 2", grp_card, 296, 26, layout="horizontal", gap=6)
    pill(grp_r2, "4 Bridge", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), dot_color=var_ref("Primitives/section/bridge"), width=94, height=26)
    pill(grp_r2, "5 Outro", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), dot_color=var_ref("Primitives/section/outro"), width=94, height=26)

    # Song Metadata Card
    meta_card = frame(
        "Song Metadata Card",
        right_col,
        316,
        142,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/subtle"),
        corner_radius=6,
        layout="vertical",
        padding=10,
        gap=6,
        sizing_v="hug",
    )
    text(meta_card, "METADATA & TEMPLATE", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for k, v in [
        ("Author", "John Newton (1779)"),
        ("CCLI #", "22025 · Public Domain"),
        ("Key / Tempo", "G Major · 72 BPM"),
        ("Template", "Worship Default (Fade 300ms)"),
        ("End of Deck", "Clear Slide"),
    ]:
        mrow = frame(f"Meta {k}", meta_card, 296, 18, layout="horizontal", main_align="spaceBetween", cross_align="center")
        text(mrow, k, size=11, style="Regular", color=var_ref("Theme/text/muted"))
        text(mrow, v, size=11, style="Medium", color=var_ref("Theme/text/primary"))

    # Active Overlays Card
    ov_card = frame(
        "Active Overlays Card",
        right_col,
        316,
        120,
        fill=var_ref("Theme/bg/surface"),
        stroke=var_ref("Theme/border/subtle"),
        corner_radius=6,
        layout="vertical",
        padding=10,
        gap=8,
        sizing_v="hug",
    )
    ov_h = frame("Ov Header", ov_card, 296, 20, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(ov_h, "ACTIVE OVERLAYS", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(ov_h, "Countdown 04:30", bg=var_ref("Theme/warning/bg"), fg=var_ref("Theme/warning/fg"), size=10, family="JetBrains Mono", pad_x=6, pad_y=2, height=18, tnum=True)

    tick_row = frame("Ticker Row", ov_card, 296, 36, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
    text(tick_row, "Ticker: Nursery 104 open", size=11, style="Medium", color=var_ref("Theme/text/primary"))
    pill(tick_row, "ON", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=9, pad_x=6, pad_y=2, height=18)

    return screen


def build_rich_slide_editor_screen(x: int, y: int) -> str:
    screen = frame(
        "Control — Rich Slide Editor (M23)",
        None,
        1440,
        900,
        x=x,
        y=y,
        fill=var_ref("Theme/bg/canvas"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=8,
        clip=True,
        layout="vertical",
        dev_status="readyForDev",
    )
    build_titlebar(screen, active_mode="Edit")
    body = frame("Editor Body", screen, 1440, 864, layout="horizontal", gap=0)

    # ── LEFT: Slide Layers Panel (260 × 864) ─────────────────────────────────
    layers_panel = frame(
        "Slide Layers Panel",
        body,
        260,
        864,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeRightWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeLeftWeight": 0},
        layout="vertical",
        padding=12,
        gap=10,
    )
    lhdr = frame("Layers Header", layers_panel, 236, 26, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(lhdr, "SLIDE LAYERS", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(lhdr, "+ Element ▾", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), pad_x=8, pad_y=3, height=24)

    layers_list = frame("Layers Stack", layers_panel, 236, 320, layout="vertical", gap=6)
    layer_rows = [
        ("T", "Lyric Content", "z: 5 · Selected", True, False),
        ("✦", "Scripture Badge", "z: 4 · Pill", False, False),
        ("▢", "Card Backdrop Shape", "z: 3 · Rect", False, False),
        ("©", "Copyright", "z: 2 · Footer", False, False),
        ("▣", "Background", "z: 1 · Dusk.mp4", False, True),
    ]
    for ico, lname, lmeta, sel, locked in layer_rows:
        lrow = frame(
            f"Layer {lname}",
            layers_list,
            236,
            46,
            fill=var_ref("Theme/accent/subtle") if sel else var_ref("Theme/bg/surface"),
            stroke=var_ref("Theme/accent/default") if sel else var_ref("Theme/border/subtle"),
            corner_radius=6,
            layout="horizontal",
            padding=[0, 10, 0, 10],
            main_align="spaceBetween",
            cross_align="center",
        )
        ll = frame("Icon+Name", lrow, 176, 34, layout="horizontal", gap=8, cross_align="center")
        pill(ll, ico, bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/accent/default") if sel else var_ref("Theme/text/secondary"), width=24, height=24, radius=4, size=11)
        ltxt = frame("Text Stack", ll, 140, 32, layout="vertical", gap=2)
        text(ltxt, lname, size=12, style="SemiBold" if sel else "Medium", color=var_ref("Theme/text/primary"))
        text(ltxt, lmeta, size=10, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono")
        text(lrow, "🔒" if locked else "👁", size=11, style="Regular", color=var_ref("Theme/text/muted"))

    lactions = frame("Z-Order Controls", layers_panel, 236, 30, layout="horizontal", gap=6)
    for act in ["Bring Up", "Send Down", "Duplicate"]:
        pill(lactions, act, bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/default"), width=74, height=28, size=10)

    divider(layers_panel, 236)
    ovr_box = frame("Slide Override Card", layers_panel, 236, 110, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(ovr_box, "PER-SLIDE OVERRIDE", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    text(ovr_box, "Slide 2 overrides Lyric Content box geometry & Card Backdrop.", size=11, style="Regular", color=var_ref("Theme/text/secondary"), width=216)
    pill(ovr_box, "Reset Slide to Template", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=216, height=28, size=11)

    # ── CENTER: Canvas Stage (860 × 864) ─────────────────────────────────────
    center = frame("Editor Center", body, 860, 864, fill=var_ref("Theme/bg/canvas"), layout="vertical")

    subbar = frame(
        "Editor Sub-Toolbar",
        center,
        860,
        42,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 14, 0, 14],
        main_align="spaceBetween",
        cross_align="center",
    )
    sb_l = frame("Tools Left", subbar, 430, 28, layout="horizontal", gap=6, cross_align="center", sizing_h="hug", sizing_v="hug")
    for tool_lbl in ["+ Text", "+ Shape", "+ Image", "+ Timer", "+ Copyright"]:
        pill(sb_l, tool_lbl, bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=8, pad_y=3, height=26)

    sb_r = frame("Tools Right", subbar, 320, 28, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    pill(sb_r, "Snap ON", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), border=var_ref("Theme/accent/default"), pad_x=8, pad_y=3, height=24)
    pill(sb_r, "Safe Area", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/default"), pad_x=8, pad_y=3, height=24)
    text(sb_r, "Slide 2 / 8 · 1920×1080", size=11, style="Medium", color=var_ref("Theme/text/muted"), family="JetBrains Mono")

    stage_area = frame("Stage Viewport", center, 860, 742, layout="vertical", padding=20, main_align="center", cross_align="center")

    # 16:9 Canvas (768 × 432)
    canvas = frame(
        "Slide Canvas 16:9",
        stage_area,
        768,
        432,
        fill=var_ref("Theme/display/bg"),
        stroke=var_ref("Theme/border/strong"),
        corner_radius=4,
        clip=True,
    )
    # Subtle Dusk background fill inside canvas
    rect("Background Layer", canvas, 768, 432, x=0, y=0, fills=[{"type": "linearGradient", "stops": ["#0F172A", "#1E1B4B", "#0D0B08"], "from": [0.2, 0], "to": [0.8, 1]}], opacity=0.85)
    # Title-safe subtle dashed guide
    rect("Safe Area Guide", canvas, 704, 384, x=32, y=24, stroke="#FFFFFF33", stroke_weight=1, dashes=[4, 4])

    # Card Backdrop Shape
    rect("Card Backdrop Shape", canvas, 588, 224, x=90, y=104, fill="#0D0B0880", stroke="#FFFFFF2E", stroke_weight=1, corner_radius=12)

    # Scripture Badge
    badge = frame("Scripture Badge", canvas, 204, 28, x=114, y=64, fill="#F59E0B33", stroke="#F2BB2D", corner_radius=6, layout="horizontal", main_align="center", cross_align="center")
    text(badge, "AMAZING GRACE · VERSE 1", size=10, style="Bold", color="#F2BB2D", letter_spacing="4%", line_height="100%")

    # Dashed Center Alignment Guides (H & V)
    rect("Vertical Center Guide", canvas, 1, 432, x=384, y=0, fill="none", stroke="#F59E0B", stroke_weight=1, dashes=[5, 4])
    rect("Horizontal Center Guide", canvas, 768, 1, x=0, y=216, fill="none", stroke="#F59E0B", stroke_weight=1, dashes=[5, 4])

    # Selected Lyric Content Box (540 × 156 at x=114, y=138)
    lyric_box = frame(
        "Selected Lyric Box",
        canvas,
        540,
        156,
        x=114,
        y=138,
        fill="none",
        stroke="#F59E0B",
        stroke_weight=2,
        layout="vertical",
        padding=12,
        main_align="center",
        cross_align="center",
    )
    text(
        lyric_box,
        "Amazing grace, how sweet\nthe sound / That saved a\nwretch like me",
        size=28,
        style="Bold",
        color=var_ref("Theme/display/text"),
        align="center",
        line_height="125%",
        width=516,
    )

    # 8 White/Amber Resize Handles around Selected Lyric Box (114..654, 138..294)
    handle_coords = [
        (110, 134), (380, 134), (650, 134),
        (110, 212),             (650, 212),
        (110, 290), (380, 290), (650, 290),
    ]
    for hx, hy in handle_coords:
        rect("Resize Handle", canvas, 8, 8, x=hx, y=hy, fill="#FFFFFF", stroke="#F59E0B", stroke_weight=2, corner_radius=1)

    # Copyright Footer
    text(canvas, "CCLI Song #22025 · Public Domain", size=10, style="Regular", color=var_ref("Theme/display/text-muted"), x=36, y=396)

    # Bottom Filmstrip (860 × 80)
    film = frame(
        "Slide Filmstrip",
        center,
        860,
        80,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeTopWeight": 1, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[10, 14, 10, 14],
        gap=10,
        cross_align="center",
    )
    for idx, txt in [(1, "Amazing grace\nhow sweet"), (2, "Amazing grace\nThat saved…"), (3, "My chains\nare gone"), (4, "My God,\nmy Savior"), (5, "'Twas grace\nthat taught"), (6, "And grace\nmy fears")]:
        build_output_canvas(film, 104, 58, txt, lyric_size=8, highlight_live=(idx == 2), corner_radius=4)

    # ── RIGHT: Element Inspector (320 × 864) ─────────────────────────────────
    insp = frame(
        "Element Inspector",
        body,
        320,
        864,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeLeftWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeRightWeight": 0},
        layout="vertical",
        padding=14,
        gap=12,
    )
    ihdr = frame("Inspector Header", insp, 292, 24, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(ihdr, "ELEMENT INSPECTOR", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(ihdr, "Lyric Content", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), size=10, pad_x=7, pad_y=2, height=20)

    # Explicit live-safety caption banner
    safety = frame(
        "Re-select Safety Banner",
        insp,
        292,
        36,
        fill=var_ref("Theme/warning/bg"),
        stroke=var_ref("Theme/warning/fg"),
        corner_radius=6,
        layout="horizontal",
        padding=[0, 10, 0, 10],
        gap=8,
        cross_align="center",
    )
    rect("Warn Dot", safety, 7, 7, fill=var_ref("Theme/warning/fg"), corner_radius=99)
    text(safety, "Applies to output on re-select", size=11, style="SemiBold", color=var_ref("Theme/warning/fg"))

    # X / Y / W / H Geometry Card
    geom = frame("Geometry Card", insp, 292, 134, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(geom, "GEOMETRY (FRACTIONAL 0..1)", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for row_vals in [[("X", "0.148"), ("Y", "0.319")], [("W", "0.703"), ("H", "0.361")]]:
        grow = frame("G Row", geom, 272, 30, layout="horizontal", gap=8)
        for lbl, val in row_vals:
            inp = frame(f"Field {lbl}", grow, 132, 30, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
            text(inp, lbl, size=11, style="SemiBold", color=var_ref("Theme/text/muted"))
            text(inp, val, size=12, style="Medium", color=var_ref("Theme/text/primary"), family="JetBrains Mono", tnum=True)

    align_row = frame("Align Row", geom, 272, 24, layout="horizontal", gap=4)
    for al in ["Left", "Ctr H", "Right", "Top", "Ctr V", "Bot"]:
        pill(align_row, al, bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), width=42, height=22, size=9, pad_x=4)

    # Typography Card
    typo = frame("Typography Card", insp, 292, 198, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(typo, "TYPOGRAPHY & AUTO-FIT", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")

    font_row = frame("Font Row", typo, 272, 30, layout="horizontal", gap=8)
    f_sel = frame("Font Family", font_row, 168, 30, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
    text(f_sel, "Inter", size=12, style="Medium", color=var_ref("Theme/text/primary"))
    text(f_sel, "▾", size=10, style="Regular", color=var_ref("Theme/text/muted"))
    w_sel = frame("Font Weight", font_row, 96, 30, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
    text(w_sel, "Bold", size=12, style="Bold", color=var_ref("Theme/text/primary"))
    text(w_sel, "▾", size=10, style="Regular", color=var_ref("Theme/text/muted"))

    sz_row = frame("Size Row", typo, 272, 30, layout="horizontal", gap=8)
    sz_inp = frame("Font Size", sz_row, 132, 30, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
    text(sz_inp, "Size", size=11, style="Regular", color=var_ref("Theme/text/muted"))
    text(sz_inp, "54 pt", size=12, style="SemiBold", color=var_ref("Theme/text/primary"), family="JetBrains Mono")
    lh_inp = frame("Line Height", sz_row, 132, 30, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
    text(lh_inp, "Line", size=11, style="Regular", color=var_ref("Theme/text/muted"))
    text(lh_inp, "1.25", size=12, style="Medium", color=var_ref("Theme/text/primary"), family="JetBrains Mono")

    # Auto-Shrink row
    shrink_row = frame("Auto-Shrink Row", typo, 272, 34, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
    text(shrink_row, "Auto-Shrink min 16pt", size=11, style="SemiBold", color=var_ref("Theme/accent/default"))
    tog = frame("Toggle ON", shrink_row, 34, 18, fill=var_ref("Theme/accent/default"), corner_radius=99, layout="horizontal", padding=2, main_align="max", cross_align="center")
    rect("Knob", tog, 14, 14, fill=var_ref("Theme/text/on-accent"), corner_radius=99)

    al_t_row = frame("Text Align Row", typo, 272, 26, layout="horizontal", gap=6)
    pill(al_t_row, "Left", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), width=86, height=26)
    pill(al_t_row, "Center", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), border=var_ref("Theme/accent/default"), width=86, height=26)
    pill(al_t_row, "Right", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/subtle"), width=88, height=26)

    # Fill / Stroke / Shadow Card
    fx = frame("Appearance Card", insp, 292, 160, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(fx, "FILL · STROKE · SHADOW", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for lbl, hex_c, detail in [
        ("Fill", "#FFFFFF", "#FFFFFF · 100%"),
        ("Stroke", "#000000", "0 px · None"),
        ("Shadow", "#000000", "0, 6px · Blur 24px"),
    ]:
        arow = frame(f"App {lbl}", fx, 272, 32, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
        al_l = frame("L", arow, 96, 20, layout="horizontal", gap=6, cross_align="center")
        rect("Swatch", al_l, 14, 14, fill=hex_c, stroke=var_ref("Theme/border/default"), corner_radius=3)
        text(al_l, lbl, size=11, style="Medium", color=var_ref("Theme/text/primary"))
        text(arow, detail, size=11, style="Regular", color=var_ref("Theme/text/secondary"), family="JetBrains Mono")

    # Bottom save button
    pill(insp, "Save Slide Override", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), width=292, height=34, radius=6, size=12)

    return screen


def build_stage_layout_mode_screen(x: int, y: int) -> str:
    screen = frame(
        "Control — Stage Layout Mode",
        None,
        1440,
        900,
        x=x,
        y=y,
        fill=var_ref("Theme/bg/canvas"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=8,
        clip=True,
        layout="vertical",
        dev_status="readyForDev",
    )
    build_titlebar(screen, active_mode="Stage")
    body = frame("Stage Mode Body", screen, 1440, 864, layout="horizontal", gap=0)

    # ── LEFT: Stage Item Palette (250 × 864) ─────────────────────────────────
    palette = frame(
        "Stage Item Palette",
        body,
        250,
        864,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeRightWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeLeftWeight": 0},
        layout="vertical",
        padding=12,
        gap=10,
    )
    text(palette, "STAGE ITEM PALETTE", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    preset_sel = frame("Layout Preset", palette, 226, 32, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/default"), corner_radius=6, layout="horizontal", padding=[0, 10, 0, 10], main_align="spaceBetween", cross_align="center")
    text(preset_sel, "Default Presenter Stage", size=12, style="Medium", color=var_ref("Theme/text/primary"))
    text(preset_sel, "▾", size=10, style="Regular", color=var_ref("Theme/text/muted"))

    pal_items = [
        ("Current Slide", "Active on canvas", True),
        ("Next Slide", "Active on canvas", True),
        ("Clock (OS Locale)", "Active on canvas", True),
        ("Countdown Timer", "Active on canvas", True),
        ("Speaker Message", "Active on canvas", True),
        ("Elapsed Timer", "+ Add to canvas", False),
        ("Custom Text", "+ Add to canvas", False),
    ]
    for iname, istat, in_use in pal_items:
        pcard = frame(
            f"Palette {iname}",
            palette,
            226,
            48,
            fill=var_ref("Theme/bg/surface"),
            stroke=var_ref("Theme/accent/default") if iname == "Current Slide" else var_ref("Theme/border/subtle"),
            corner_radius=6,
            layout="vertical",
            padding=[8, 10, 8, 10],
            gap=2,
        )
        text(pcard, iname, size=12, style="SemiBold", color=var_ref("Theme/text/primary"))
        text(pcard, istat, size=10, style="Regular", color=var_ref("Theme/accent/default") if in_use else var_ref("Theme/text/muted"))

    # ── CENTER: Stage 16:9 Canvas (870 × 864) ────────────────────────────────
    center = frame("Stage Center", body, 870, 864, fill=var_ref("Theme/bg/canvas"), layout="vertical")
    cbar = frame(
        "Stage Subbar",
        center,
        870,
        42,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 14, 0, 14],
        main_align="spaceBetween",
        cross_align="center",
    )
    text(cbar, "Stage Layout Canvas · 1920×1080", size=12, style="SemiBold", color=var_ref("Theme/text/primary"))
    cbar_r = frame("Stage Actions", cbar, 260, 26, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    pill(cbar_r, "Grid Snap: 16px", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/secondary"), border=var_ref("Theme/border/default"), pad_x=8, pad_y=3, height=24)
    pill(cbar_r, "Save Layout", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), pad_x=10, pad_y=3, height=24)

    cwrap = frame("Stage Canvas Wrap", center, 870, 620, layout="vertical", padding=24, main_align="center", cross_align="center")
    stage_c = frame(
        "Stage 16:9 Canvas",
        cwrap,
        800,
        450,
        fill=var_ref("Theme/display/bg"),
        stroke=var_ref("Theme/border/strong"),
        corner_radius=6,
        clip=True,
    )

    # Current Slide Box (Selected with Amber handles)
    cur_box = frame("Current Slide Box", stage_c, 476, 250, x=24, y=24, fill="#14120E", stroke="#F59E0B", stroke_weight=2, corner_radius=8, layout="vertical", padding=16, gap=10)
    pill(cur_box, "CURRENT SLIDE", bg="#F59E0B26", fg="#F59E0B", size=10, pad_x=8, pad_y=3, height=20)
    text(cur_box, "Amazing grace, how sweet the sound\nThat saved a wretch like me", size=22, style="Bold", color="#FFFFFF", width=444, line_height="130%")
    for hx, hy in [(20, 20), (258, 20), (496, 20), (20, 145), (496, 145), (20, 270), (258, 270), (496, 270)]:
        rect("Handle", stage_c, 8, 8, x=hx, y=hy, fill="#FFFFFF", stroke="#F59E0B", stroke_weight=2, corner_radius=1)

    # Next Slide Box
    nxt_box = frame("Next Slide Box", stage_c, 260, 164, x=516, y=24, fill="#14120E", stroke="#3B82F6", stroke_weight=1, dashes=[4, 3], corner_radius=8, layout="vertical", padding=12, gap=8)
    pill(nxt_box, "NEXT SLIDE", bg="#3B82F626", fg="#60A5FA", size=10, pad_x=7, pad_y=2, height=18)
    text(nxt_box, "My chains are gone,\nI've been set free", size=15, style="Medium", color="#D8D5CF", width=236)

    # Clock 10:42:15 (JetBrains Mono)
    clk_box = frame("Clock Box", stage_c, 260, 74, x=516, y=200, fill="#14120E", stroke="#06B6D4", stroke_weight=1, dashes=[4, 3], corner_radius=8, layout="vertical", padding=[10, 12, 8, 12], gap=4)
    text(clk_box, "CLOCK (24H)", size=9, style="Bold", color="#22D3EE", letter_spacing="4%", line_height="100%")
    text(clk_box, "10:42:15", size=24, style="Bold", color="#FFFFFF", family="JetBrains Mono", tnum=True, line_height="100%")

    # Countdown 04:30
    cd_box = frame("Countdown Box", stage_c, 232, 76, x=24, y=290, fill="#14120E", stroke="#F59E0B", stroke_weight=1, dashes=[4, 3], corner_radius=8, layout="vertical", padding=[10, 12, 8, 12], gap=4)
    text(cd_box, "COUNTDOWN", size=9, style="Bold", color="#F59E0B", letter_spacing="4%", line_height="100%")
    text(cd_box, "04:30", size=24, style="Bold", color="#F59E0B", family="JetBrains Mono", tnum=True, line_height="100%")

    # Message Box
    msg_box = frame("Message Box", stage_c, 504, 76, x=272, y=290, fill="#14120E", stroke="#A855F7", stroke_weight=1, dashes=[4, 3], corner_radius=8, layout="vertical", padding=[10, 12, 8, 12], gap=4)
    text(msg_box, "MESSAGE / SPEAKER CUE", size=9, style="Bold", color="#C084FC", letter_spacing="4%")
    text(msg_box, "Transition to Pastor Mike immediately after Chorus", size=14, style="SemiBold", color="#FAFAF9", width=480)

    # Footer bar on stage canvas
    f_box = frame("Next Item Bar", stage_c, 752, 42, x=24, y=384, fill="#1E1B15", stroke="#2B2622", corner_radius=6, layout="horizontal", padding=[0, 14, 0, 14], main_align="spaceBetween", cross_align="center")
    text(f_box, "Next item: Sermon Notes (12 slides)", size=12, style="Medium", color="#ACA59A")
    text(f_box, "Stage Window · Monitor 2", size=11, style="Regular", color="#81796A", family="JetBrains Mono")

    # Countdown Engine Quick Bar below canvas
    cd_ctrl = frame("Countdown Engine Bar", center, 870, 202, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), stroke_sides={"strokeTopWeight": 1, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0}, layout="vertical", padding=16, gap=10)
    text(cd_ctrl, "COUNTDOWN ENGINE (M10)", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    cd_row = frame("CD Controls", cd_ctrl, 838, 46, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/default"), corner_radius=6, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
    text(cd_row, "Duration: 05:00  ·  Remaining: 04:30  ·  End Action: Hold 00:00", size=12, style="Medium", color=var_ref("Theme/text/primary"), family="JetBrains Mono", tnum=True)
    cd_btns = frame("CD Btns", cd_row, 210, 30, layout="horizontal", gap=8)
    pill(cd_btns, "Start (F5)", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), pad_x=10, pad_y=4, height=28)
    pill(cd_btns, "Reset", bg=var_ref("Theme/bg/base"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=10, pad_y=4, height=28)

    cd_presets = frame("CD Presets Row", cd_ctrl, 838, 38, fill=var_ref("Theme/bg/canvas"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="horizontal", padding=[0, 12, 0, 12], main_align="spaceBetween", cross_align="center")
    cd_p_left = frame("Presets", cd_presets, 460, 26, layout="horizontal", gap=8, cross_align="center")
    text(cd_p_left, "Quick Presets:", size=11, style="Medium", color=var_ref("Theme/text/muted"))
    for pr_lbl, pr_act in [("05:00", True), ("10:00", False), ("15:00", False), ("Target 10:30 AM", False)]:
        pill(cd_p_left, pr_lbl, bg=var_ref("Theme/accent/subtle") if pr_act else var_ref("Theme/bg/surface"), fg=var_ref("Theme/accent/default") if pr_act else var_ref("Theme/text/secondary"), border=var_ref("Theme/accent/default") if pr_act else var_ref("Theme/border/default"), size=10, family="JetBrains Mono", pad_x=8, pad_y=3, height=22)
    text(cd_presets, "Elapsed Timer: 01:18 (Running)", size=11, style="Medium", color=var_ref("Theme/success/fg"), family="JetBrains Mono", tnum=True)

    # ── RIGHT: Style Inspector (320 × 864) ───────────────────────────────────
    sinsp = frame(
        "Stage Style Inspector",
        body,
        320,
        864,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeLeftWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeRightWeight": 0},
        layout="vertical",
        padding=14,
        gap=12,
    )
    shdr = frame("S Header", sinsp, 292, 24, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(shdr, "STYLE INSPECTOR", size=11, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pill(shdr, "Current Slide", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), size=10, pad_x=7, pad_y=2, height=20)

    s_geom = frame("S Geom", sinsp, 292, 108, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(s_geom, "LAYOUT BOUNDS", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for rv in [[("X", "0.030"), ("Y", "0.053")], [("W", "0.595"), ("H", "0.556")]]:
        gr = frame("R", s_geom, 272, 28, layout="horizontal", gap=8)
        for lb, vl in rv:
            bx = frame(lb, gr, 132, 28, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
            text(bx, lb, size=11, style="SemiBold", color=var_ref("Theme/text/muted"))
            text(bx, vl, size=11, style="Medium", color=var_ref("Theme/text/primary"), family="JetBrains Mono", tnum=True)

    s_style = frame("S Style", sinsp, 292, 164, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(s_style, "BOX & TEXT STYLE", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for k, v in [
        ("Card Fill", "#14120E"),
        ("Border", "2px · #F59E0B"),
        ("Radius", "8 px"),
        ("Font", "Inter Bold · Auto-Fit"),
    ]:
        sr = frame(k, s_style, 272, 24, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=4, layout="horizontal", padding=[0, 8, 0, 8], main_align="spaceBetween", cross_align="center")
        text(sr, k, size=11, style="Regular", color=var_ref("Theme/text/muted"))
        text(sr, v, size=11, style="Medium", color=var_ref("Theme/text/primary"), family="JetBrains Mono")

    s_opts = frame("S Opts", sinsp, 292, 130, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/border/subtle"), corner_radius=6, layout="vertical", padding=10, gap=8)
    text(s_opts, "STAGE BEHAVIOR", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for k, v in [("Clock Locale", "24h (10:42:15)"), ("Cross-Item Next", "Show Next Item"), ("Target Monitor", "Display 2 (HDMI)")]:
        sr = frame(k, s_opts, 272, 24, layout="horizontal", main_align="spaceBetween", cross_align="center")
        text(sr, k, size=11, style="Regular", color=var_ref("Theme/text/secondary"))
        text(sr, v, size=11, style="SemiBold", color=var_ref("Theme/text/primary"))

    return screen


def build_audience_output_screen(x: int, y: int) -> str:
    screen = frame(
        "Audience Output (1920x1080)",
        None,
        1920,
        1080,
        x=x,
        y=y,
        fills=[{"type": "linearGradient", "stops": ["#0F172A", "#1E1B4B", "#0D0B08"], "from": [0.15, 0], "to": [0.85, 1]}],
        clip=True,
        dev_status="readyForDev",
    )
    # Subtle stage glow vignette
    rect("Ambient Center Glow", screen, 1280, 560, x=320, y=220, fills=[{"type": "radialGradient", "stops": ["#312E8155", "#00000000"]}], corner_radius=400)

    # Top-Right Countdown Pill 04:30 in amber
    cd_pill = frame(
        "Countdown Pill",
        screen,
        244,
        74,
        x=1612,
        y=48,
        fill="#0D0B08CC",
        stroke="#F59E0B",
        stroke_weight=2,
        corner_radius=12,
        layout="horizontal",
        padding=[0, 22, 0, 22],
        gap=12,
        main_align="center",
        cross_align="center",
        effects=[{"type": "dropShadow", "color": "#00000080", "offset": [0, 8], "radius": 20}],
    )
    rect("Live Dot", cd_pill, 10, 10, fill="#F59E0B", corner_radius=99)
    text(cd_pill, "04:30", size=40, style="Bold", color="#F59E0B", family="JetBrains Mono", tnum=True, line_height="100%")

    # Centered Crisp White Lyrics (64px Bold with drop shadow)
    lyric_wrap = frame(
        "Centered Lyrics",
        screen,
        1520,
        360,
        x=200,
        y=340,
        layout="vertical",
        main_align="center",
        cross_align="center",
    )
    text(
        lyric_wrap,
        "Amazing grace, how sweet the sound\nThat saved a wretch like me",
        size=64,
        style="Bold",
        color=var_ref("Theme/display/text"),
        align="center",
        line_height="132%",
        width=1520,
        effects=[{"type": "dropShadow", "color": "#000000CC", "offset": [0, 6], "radius": 24}],
    )

    # Bottom-Left Subtle CCLI Copyright
    text(
        screen,
        "Amazing Grace · Words: John Newton · Public Domain · CCLI #22025",
        size=20,
        style="Medium",
        color=var_ref("Theme/display/text-muted"),
        x=64,
        y=942,
    )

    # Bottom Running-Message Ticker
    ticker = frame(
        "Running Message Ticker",
        screen,
        1920,
        78,
        x=0,
        y=1002,
        fill="#0D0B08E6",
        stroke="#F59E0B",
        stroke_sides={"strokeTopWeight": 2, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 48, 0, 48],
        gap=20,
        cross_align="center",
    )
    pill(ticker, "ANNOUNCEMENT", bg="#F59E0B", fg="#0D0B08", size=14, style="Bold", pad_x=14, pad_y=6, height=34, radius=6)
    text(
        ticker,
        "Welcome to Grace Community Church · Nursery room 104 is open",
        size=28,
        style="SemiBold",
        color="#FFFFFF",
        line_height="110%",
    )
    return screen


def build_stage_display_screen(x: int, y: int) -> str:
    screen = frame(
        "Stage Display",
        None,
        960,
        540,
        x=x,
        y=y,
        fill=var_ref("Theme/display/bg"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=8,
        clip=True,
        dev_status="readyForDev",
    )
    # CURRENT Card (584 × 306)
    cur = frame(
        "CURRENT Card",
        screen,
        584,
        306,
        x=24,
        y=20,
        fill="#14120E",
        stroke="#F59E0B",
        stroke_weight=2,
        corner_radius=10,
        layout="vertical",
        padding=20,
        gap=14,
    )
    cur_h = frame("Cur Header", cur, 544, 24, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(cur_h, "CURRENT · SLIDE 2 OF 8", size=12, style="Bold", color="#F59E0B", letter_spacing="4%")
    pill(cur_h, "VERSE 1", bg=var_ref("Primitives/section/verse"), fg="#FFFFFF", size=10, pad_x=8, pad_y=3, height=22)
    text(
        cur,
        "Amazing grace, how sweet the sound\nThat saved a wretch like me",
        size=30,
        style="Bold",
        color="#FFFFFF",
        width=544,
        line_height="132%",
    )

    # NEXT Card (308 × 306)
    nxt = frame(
        "NEXT Card",
        screen,
        308,
        306,
        x=628,
        y=20,
        fill="#14120E",
        stroke="#2B2622",
        corner_radius=10,
        layout="vertical",
        padding=18,
        main_align="spaceBetween",
    )
    nxt_top = frame("Next Top", nxt, 272, 190, layout="vertical", gap=10)
    nxt_h = frame("Nxt Hdr", nxt_top, 272, 24, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(nxt_h, "NEXT", size=12, style="Bold", color="#ACA59A", letter_spacing="4%")
    pill(nxt_h, "CHORUS", bg=var_ref("Primitives/section/chorus"), fg="#FFFFFF", size=10, pad_x=8, pad_y=3, height=22)
    text(nxt_top, "My chains are gone,\nI've been set free", size=20, style="Medium", color="#D8D5CF", width=272, line_height="135%")

    nxt_item = frame("Next Item Cue", nxt, 272, 44, fill="#1E1B15", stroke="#2B2622", corner_radius=6, layout="horizontal", padding=[0, 10, 0, 10], cross_align="center")
    text(nxt_item, "Next item: Sermon Notes", size=12, style="SemiBold", color="#F59E0B")

    # Middle Row: Clock + Countdown + Elapsed
    clk = frame("Clock Card", screen, 286, 104, x=24, y=344, fill="#14120E", stroke="#2B2622", corner_radius=10, layout="vertical", padding=[14, 18, 14, 18], gap=4)
    text(clk, "CLOCK", size=11, style="Bold", color="#81796A", letter_spacing="4%")
    text(clk, "10:42:15", size=42, style="Bold", color="#FFFFFF", family="JetBrains Mono", tnum=True, line_height="110%")

    cd = frame("Countdown Card", screen, 278, 104, x=330, y=344, fill="#14120E", stroke="#F59E0B", corner_radius=10, layout="vertical", padding=[14, 18, 14, 18], gap=4)
    text(cd, "COUNTDOWN", size=11, style="Bold", color="#F59E0B", letter_spacing="4%")
    text(cd, "04:30", size=42, style="Bold", color="#F59E0B", family="JetBrains Mono", tnum=True, line_height="110%")

    el = frame("Elapsed Card", screen, 308, 104, x=628, y=344, fill="#14120E", stroke="#2B2622", corner_radius=10, layout="vertical", padding=[14, 18, 14, 18], gap=4)
    text(el, "ELAPSED TIMER", size=11, style="Bold", color="#81796A", letter_spacing="4%")
    text(el, "01:18", size=40, style="Bold", color="#50D882", family="JetBrains Mono", tnum=True, line_height="110%")

    # Speaker Cue Banner
    cue = frame(
        "Speaker Cue Banner",
        screen,
        912,
        54,
        x=24,
        y=466,
        fill="#421B06",
        stroke="#F59E0B",
        corner_radius=8,
        layout="horizontal",
        padding=[0, 16, 0, 16],
        gap=12,
        cross_align="center",
    )
    pill(cue, "SPEAKER CUE", bg="#F59E0B", fg="#0D0B08", size=11, style="Bold", pad_x=10, pad_y=4, height=26)
    text(cue, "Pastor Mike — Mic 2 is live · Transition to Sermon Notes after Chorus", size=16, style="SemiBold", color="#FEF3C7")

    return screen


def build_confidence_display_screen(x: int, y: int) -> str:
    screen = frame(
        "Confidence Display",
        None,
        960,
        540,
        x=x,
        y=y,
        fill=var_ref("Theme/display/bg"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=8,
        clip=True,
        layout="vertical",
        padding=30,
        main_align="spaceBetween",
        dev_status="readyForDev",
    )
    top = frame("Confidence Top", screen, 900, 32, layout="horizontal", main_align="spaceBetween", cross_align="center")
    top_l = frame("Top Left", top, 420, 32, layout="horizontal", gap=12, cross_align="center", sizing_h="hug", sizing_v="hug")
    pill(top_l, "CHORUS", bg=var_ref("Primitives/section/chorus"), fg="#FFFFFF", size=13, style="Bold", pad_x=14, pad_y=5, height=30, radius=6)
    text(top_l, "Amazing Grace · Key of G", size=15, style="Medium", color="#ACA59A")

    top_r = frame("Top Right", top, 200, 28, layout="horizontal", gap=14, cross_align="center", sizing_h="hug", sizing_v="hug")
    text(top_r, "Slide 3 / 8", size=14, style="Medium", color="#ACA59A", family="JetBrains Mono")
    text(top_r, "04:30", size=18, style="Bold", color="#F59E0B", family="JetBrains Mono", tnum=True)

    # Huge High-Contrast Current Lyrics
    cur_wrap = frame("Current Lyrics", screen, 900, 250, layout="vertical", main_align="center")
    text(
        cur_wrap,
        "My chains are gone, I've been set free\nMy God, my Savior has ransomed me\nAnd like a flood His mercy reigns\nUnending love, amazing grace",
        size=42,
        style="Bold",
        color="#FFFFFF",
        width=900,
        line_height="128%",
    )

    divider(screen, 900, color="#2B2622")

    # Dimmed Upcoming Next Lines
    nxt_wrap = frame("Upcoming Lines", screen, 900, 126, layout="vertical", gap=6)
    text(nxt_wrap, "NEXT · VERSE 2", size=12, style="Bold", color="#81796A", letter_spacing="4%")
    text(
        nxt_wrap,
        "'Twas grace that taught my heart to fear\nAnd grace my fears relieved",
        size=24,
        style="Medium",
        color="#81796A",
        width=900,
        line_height="132%",
    )
    return screen


def build_settings_modal_screen(x: int, y: int) -> str:
    screen = frame(
        "Settings Modal",
        None,
        900,
        620,
        x=x,
        y=y,
        fill=var_ref("Theme/overlay/scrim"),
        stroke=var_ref("Theme/border/subtle"),
        corner_radius=8,
        clip=True,
        layout="vertical",
        padding=32,
        main_align="center",
        cross_align="center",
        dev_status="readyForDev",
    )
    dialog = frame(
        "Settings Dialog",
        screen,
        820,
        556,
        fill=var_ref("Theme/bg/elevated"),
        stroke=var_ref("Theme/border/default"),
        corner_radius=10,
        clip=True,
        layout="vertical",
        effects=[{"type": "dropShadow", "color": "#000000A6", "offset": [0, 16], "radius": 40}],
    )
    # Header (52px)
    hdr = frame(
        "Modal Header",
        dialog,
        820,
        52,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 20, 0, 20],
        main_align="spaceBetween",
        cross_align="center",
    )
    hdr_l = frame("H Left", hdr, 360, 28, layout="horizontal", gap=10, cross_align="center", sizing_h="hug", sizing_v="hug")
    text(hdr_l, "Settings", size=16, style="Bold", color=var_ref("Theme/text/primary"))
    pill(hdr_l, "Machine + Library", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/muted"), border=var_ref("Theme/border/subtle"), size=10, pad_x=7, pad_y=2, height=20)
    text(hdr, "✕", size=14, style="Medium", color=var_ref("Theme/text/secondary"))

    # Body (444px)
    body = frame("Modal Body", dialog, 820, 444, layout="horizontal")

    # Left Tabs (200 × 444)
    tabs_col = frame(
        "Settings Tabs",
        body,
        200,
        444,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeRightWeight": 1, "strokeTopWeight": 0, "strokeBottomWeight": 0, "strokeLeftWeight": 0},
        layout="vertical",
        padding=10,
        gap=4,
    )
    for tname in ["General", "Display / Output", "Media", "Bible", "Audio", "Remote", "Reliability", "Shortcuts"]:
        active = tname == "Remote"
        trow = frame(
            f"Tab {tname}",
            tabs_col,
            180,
            34,
            fill=var_ref("Theme/accent/subtle") if active else "none",
            stroke=var_ref("Theme/accent/default") if active else None,
            stroke_sides={"strokeLeftWeight": 2, "strokeTopWeight": 0, "strokeRightWeight": 0, "strokeBottomWeight": 0} if active else None,
            corner_radius=6,
            layout="horizontal",
            padding=[0, 12, 0, 12],
            cross_align="center",
        )
        text(trow, tname, size=13, style="SemiBold" if active else "Medium", color=var_ref("Theme/accent/default") if active else var_ref("Theme/text/secondary"))

    # Right Content (620 × 444)
    content = frame("Remote Tab Content", body, 620, 444, fill=var_ref("Theme/bg/surface"), layout="vertical", padding=20, gap=14)
    chdr = frame("Remote Header", content, 580, 36, layout="horizontal", main_align="spaceBetween", cross_align="center")
    ch_l = frame("Title Stack", chdr, 380, 36, layout="vertical", gap=2)
    text(ch_l, "Wireless Phone Remote", size=15, style="Bold", color=var_ref("Theme/text/primary"))
    text(ch_l, "LAN HTTP + WebSocket server (PIN-gated, offline)", size=11, style="Regular", color=var_ref("Theme/text/secondary"))
    tog = frame("Remote Toggle ON", chdr, 42, 22, fill=var_ref("Theme/accent/default"), corner_radius=99, layout="horizontal", padding=3, main_align="max", cross_align="center")
    rect("Knob", tog, 16, 16, fill=var_ref("Theme/text/on-accent"), corner_radius=99)

    divider(content, 580)

    two_col = frame("Remote Split", content, 580, 336, layout="horizontal", gap=16)

    # Left: URL, PIN, Security (354 × hug)
    r_left = frame("Remote Details", two_col, 354, 336, layout="vertical", gap=12, sizing_v="hug")

    url_card = frame("LAN URL Card", r_left, 354, 78, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=8, layout="vertical", padding=12, gap=6, sizing_v="hug")
    text(url_card, "LAN REMOTE URL", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    url_row = frame("URL Row", url_card, 330, 30, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(url_row, "http://192.168.1.42:7777", size=13, style="SemiBold", color=var_ref("Theme/accent/default"), family="JetBrains Mono")
    pill(url_row, "Copy", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=10, pad_y=4, height=26)

    pin_card = frame("PIN Card", r_left, 354, 96, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=8, layout="vertical", padding=12, gap=6, sizing_v="hug")
    text(pin_card, "6-DIGIT ACCESS PIN", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    pin_row = frame("PIN Row", pin_card, 330, 42, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(pin_row, "482910", size=26, style="Bold", color=var_ref("Theme/text/primary"), family="JetBrains Mono", tnum=True, letter_spacing="10%")
    pill(pin_row, "Regenerate PIN", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=10, pad_y=6, height=32, radius=6)

    sec_card = frame("Security Card", r_left, 354, 130, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/subtle"), corner_radius=8, layout="vertical", padding=12, gap=6, sizing_v="hug")
    text(sec_card, "NETWORK & RATE LIMIT", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    for k, v in [("Server Port", "7777"), ("Rate Limit Lockout", "5 tries / 60s"), ("Connected Remotes", "1 phone (iPhone 15)")]:
        sr = frame(k, sec_card, 330, 22, layout="horizontal", main_align="spaceBetween", cross_align="center")
        text(sr, k, size=11, style="Regular", color=var_ref("Theme/text/secondary"))
        text(sr, v, size=11, style="SemiBold", color=var_ref("Theme/text/primary"), family="JetBrains Mono")

    # Right: Stylized QR Matrix Card (210 × hug)
    qr_card = frame("QR Matrix Card", two_col, 210, 268, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=8, layout="vertical", padding=14, gap=10, cross_align="center", sizing_v="hug")
    text(qr_card, "SCAN TO CONNECT", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")

    qr_white = frame("QR Canvas", qr_card, 156, 156, fill="#FFFFFF", corner_radius=8)
    # 11x11 stylized QR matrix (module = 10px, offset = 23px -> 110px + 2*23 = 156px)
    matrix = [
        "11101010111",
        "10100110101",
        "11101100111",
        "00001010000",
        "10110101101",
        "01101110010",
        "11010011011",
        "00001010100",
        "11101101101",
        "10100010010",
        "11101011101",
    ]
    mod = 12
    off = 12
    for r_i, row_str in enumerate(matrix):
        for c_i, ch in enumerate(row_str):
            if ch == "1":
                rect("QR Mod", qr_white, mod, mod, x=off + c_i * mod, y=off + r_i * mod, fill="#0D0B08", corner_radius=1)

    text(qr_card, "192.168.1.42:7777", size=11, style="SemiBold", color=var_ref("Theme/text/primary"), family="JetBrains Mono")
    text(qr_card, "PIN required on first join", size=10, style="Regular", color=var_ref("Theme/text/muted"))

    # Footer (60px)
    ftr = frame(
        "Modal Footer",
        dialog,
        820,
        60,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeTopWeight": 1, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[0, 20, 0, 20],
        main_align="spaceBetween",
        cross_align="center",
    )
    text(ftr, "Saved to settings.machine.json", size=11, style="Regular", color=var_ref("Theme/text/muted"), family="JetBrains Mono")
    fbtns = frame("Footer Buttons", ftr, 200, 34, layout="horizontal", gap=10, sizing_h="hug", sizing_v="hug")
    pill(fbtns, "Close", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), pad_x=14, pad_y=6, height=34, radius=6, size=12)
    pill(fbtns, "Save Settings", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), pad_x=16, pad_y=6, height=34, radius=6, size=12)

    return screen


def build_wireless_phone_remote_screen(x: int, y: int) -> str:
    screen = frame(
        "Wireless Phone Remote",
        None,
        390,
        844,
        x=x,
        y=y,
        fill=var_ref("Theme/bg/canvas"),
        stroke=var_ref("Theme/border/strong"),
        stroke_weight=2,
        corner_radius=28,
        clip=True,
        layout="vertical",
        dev_status="readyForDev",
    )
    # Mobile Header (58px)
    hdr = frame(
        "Remote TopBar",
        screen,
        390,
        58,
        fill=var_ref("Theme/bg/titlebar"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeBottomWeight": 1, "strokeTopWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="horizontal",
        padding=[12, 16, 8, 16],
        main_align="spaceBetween",
        cross_align="center",
    )
    h_l = frame("Title", hdr, 200, 26, layout="horizontal", gap=8, cross_align="center", sizing_h="hug", sizing_v="hug")
    text(h_l, "Grace Remote", size=15, style="Bold", color=var_ref("Theme/text/primary"))
    pill(h_l, "LIVE", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), dot_color=var_ref("Theme/text/on-accent"), size=10, pad_x=7, pad_y=2, height=20)
    pill(hdr, "Out 1", bg=var_ref("Theme/success/bg"), fg=var_ref("Theme/success/fg"), dot_color=var_ref("Theme/success/fg"), size=10, pad_x=7, pad_y=2, height=20)

    # Controls Container (padding 14, gap 10)
    ctl = frame("Remote Controls", screen, 390, 444, layout="vertical", padding=14, gap=10)

    # Current Slide Card (132px)
    cur_c = frame("Current Slide Card", ctl, 362, 132, fill=var_ref("Theme/bg/surface"), stroke=var_ref("Theme/accent/default"), corner_radius=10, layout="vertical", padding=10, gap=6)
    ch = frame("Cur Top", cur_c, 342, 18, layout="horizontal", main_align="spaceBetween", cross_align="center")
    text(ch, "CURRENT · VERSE 1", size=11, style="Bold", color=var_ref("Theme/accent/default"))
    text(ch, "2 / 8", size=11, style="Medium", color=var_ref("Theme/text/muted"), family="JetBrains Mono")
    build_output_canvas(cur_c, 342, 84, "Amazing grace, how sweet the sound\nThat saved a wretch like me", lyric_size=14, highlight_live=True, corner_radius=6)

    # Next Slide Card (66px)
    nxt_c = frame("Next Slide Card", ctl, 362, 66, fill=var_ref("Theme/bg/base"), stroke=var_ref("Theme/border/default"), corner_radius=10, layout="vertical", padding=[8, 12, 8, 12], gap=4)
    nh = frame("Nxt Top", nxt_c, 338, 16, layout="horizontal", gap=6, cross_align="center")
    rect("Rose Dot", nh, 6, 6, fill=var_ref("Primitives/section/chorus"), corner_radius=99)
    text(nh, "NEXT · CHORUS (3 / 8)", size=10, style="Bold", color=var_ref("Theme/text/secondary"))
    text(nxt_c, "My chains are gone, I've been set free", size=13, style="Medium", color=var_ref("Theme/text/secondary"), width=338)

    # Huge Thumb-Friendly Prev / Next Buttons (70px)
    t_row = frame("Transport Buttons", ctl, 362, 70, layout="horizontal", gap=10)
    pill(t_row, "‹ Prev", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=176, height=70, radius=12, size=18, style="Bold")
    pill(t_row, "Next ›", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), width=176, height=70, radius=12, size=18, style="Bold")

    # Show State 2x2 Grid (104px)
    ss_lbl = text(ctl, "SHOW STATE", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    ss_r1 = frame("Show State R1", ctl, 362, 44, layout="horizontal", gap=8)
    pill(ss_r1, "Program", bg=var_ref("Theme/accent/subtle"), fg=var_ref("Theme/accent/default"), border=var_ref("Theme/accent/default"), width=177, height=44, radius=8, size=13)
    pill(ss_r1, "Black", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=177, height=44, radius=8, size=13)
    ss_r2 = frame("Show State R2", ctl, 362, 44, layout="horizontal", gap=8)
    pill(ss_r2, "Clear", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=177, height=44, radius=8, size=13)
    pill(ss_r2, "Logo", bg=var_ref("Theme/bg/surface"), fg=var_ref("Theme/text/primary"), border=var_ref("Theme/border/default"), width=177, height=44, radius=8, size=13)

    # Service Playlist List (342px)
    plist = frame(
        "Service Playlist",
        screen,
        390,
        342,
        fill=var_ref("Theme/bg/base"),
        stroke=var_ref("Theme/border/subtle"),
        stroke_sides={"strokeTopWeight": 1, "strokeBottomWeight": 0, "strokeLeftWeight": 0, "strokeRightWeight": 0},
        layout="vertical",
        padding=[12, 14, 14, 14],
        gap=8,
    )
    text(plist, "SERVICE PLAN · SUNDAY AM", size=10, style="Bold", color=var_ref("Theme/text/muted"), letter_spacing="4%")
    rows = [
        ("01", "Pre-Service Countdown", "04:30", False),
        ("02", "Amazing Grace", "LIVE", True),
        ("03", "John 3:16–18 (KJV)", "Scripture", False),
        ("04", "Great Are You Lord", "Song", False),
        ("05", "Sermon: Grace & Truth", "Deck", False),
    ]
    for num, lbl, tag, live in rows:
        prow = frame(
            f"Playlist {lbl}",
            plist,
            362,
            46,
            fill=var_ref("Theme/accent/subtle") if live else var_ref("Theme/bg/surface"),
            stroke=var_ref("Theme/accent/default") if live else var_ref("Theme/border/subtle"),
            corner_radius=8,
            layout="horizontal",
            padding=[0, 12, 0, 12],
            main_align="spaceBetween",
            cross_align="center",
        )
        pl = frame("L", prow, 240, 24, layout="horizontal", gap=8, cross_align="center")
        text(pl, num, size=11, style="Medium", color=var_ref("Theme/text/muted"), family="JetBrains Mono", tnum=True)
        text(pl, lbl, size=13, style="SemiBold" if live else "Medium", color=var_ref("Theme/text/primary"))
        if live:
            pill(prow, "LIVE", bg=var_ref("Theme/accent/default"), fg=var_ref("Theme/text/on-accent"), size=10, pad_x=8, pad_y=2, height=20)
        else:
            text(prow, tag, size=11, style="Regular", color=var_ref("Theme/text/muted"))

    return screen


def main() -> None:
    add("page.select", {"index": 3})

    # Row 1 (y: 80)
    build_control_show_screen("Control — Show Mode (Dark)", 80, 80, is_light=False, view_mode="Grid", active_bin_tab="Bible")
    build_control_show_screen("Control — Show Mode (Light)", 1640, 80, is_light=True, view_mode="Grid", active_bin_tab="Bible")
    build_control_show_screen("Control — Show Mode (List View)", 3200, 80, is_light=False, view_mode="List", active_bin_tab="Media")
    build_rich_slide_editor_screen(4760, 80)

    # Row 2 (y: 1120)
    build_stage_layout_mode_screen(80, 1120)
    build_audience_output_screen(1640, 1120)
    build_control_show_screen("Control — Show Mode (Timers Bin)", 3680, 1120, is_light=False, view_mode="Grid", active_bin_tab="Timers")

    # Row 3 (y: 2340)
    build_stage_display_screen(80, 2340)
    build_confidence_display_screen(1140, 2340)
    build_settings_modal_screen(2200, 2340)
    build_wireless_phone_remote_screen(3220, 2340)

    # Sibling caption labels (created after frames so --node "<Frame Name>" always resolves to the frame first)
    add_screen_caption(1, "1 · Control — Show Mode (Dark) · 1440×900", 80, 80)
    add_screen_caption(2, "2 · Control — Show Mode (Light) · 1440×900", 1640, 80)
    add_screen_caption(3, "3 · Control — Show Mode (List View + Media Bin) · 1440×900", 3200, 80)
    add_screen_caption(4, "4 · Control — Rich Slide Editor (M23) · 1440×900", 4760, 80)
    add_screen_caption(5, "5 · Control — Stage Layout Mode · 1440×900", 80, 1120)
    add_screen_caption(6, "6 · Audience Output (1920×1080)", 1640, 1120)
    add_screen_caption(7, "7 · Stage Display · 960×540", 80, 2340)
    add_screen_caption(8, "8 · Confidence Display · 960×540", 1140, 2340)
    add_screen_caption(9, "9 · Settings Modal (Remote Tab) · 900×620", 2200, 2340)
    add_screen_caption(10, "10 · Wireless Phone Remote · 390×844", 3220, 2340)
    add_screen_caption(11, "11 · Control — Show Mode (Timers Bin) · 1440×900", 3680, 1120)

    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("design/scripts/04-screens.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(cmds, indent=2), encoding="utf-8")
    print(f"Wrote {len(cmds)} commands -> {out_path.resolve()}")


if __name__ == "__main__":
    main()
