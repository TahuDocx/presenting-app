#!/usr/bin/env python3
"""Generate FigCraft script for slice 02a-primitives-atoms on Page '02 Primitives'."""
import json
import sys
from pathlib import Path


def build_script() -> list[dict]:
    cmds: list[dict] = []
    uid_counter = 0

    def next_id(prefix: str = "n") -> str:
        nonlocal uid_counter
        uid_counter += 1
        return f"{prefix}_{uid_counter}"

    def add(command: str, params: dict, as_name: str | None = None) -> str | None:
        step: dict = {"command": command, "params": params}
        if as_name:
            step["as"] = as_name
        cmds.append(step)
        return as_name

    def ref(name: str) -> dict:
        return {"$ref": name}

    def var(name: str) -> dict:
        return {"$var": name}

    def create_node(
        node_type: str,
        name: str,
        parent: str | None = None,
        props: dict | None = None,
        as_prefix: str = "n",
        **extra,
    ) -> str:
        aid = next_id(as_prefix)
        params: dict = {"type": node_type, "name": name}
        if parent is not None:
            params["parent"] = ref(parent)
        params.update(extra)
        if props:
            params["props"] = props
        add("node.create", params, aid)
        return aid

    def add_text(
        parent: str | None,
        text: str,
        fill: dict | str,
        font_size: int = 13,
        font_style: str = "Regular",
        font_family: str = "Inter",
        name: str = "Label",
        width: int | None = None,
        auto_resize: str = "widthAndHeight",
        align: str = "left",
        line_height: str = "135%",
        x: int | None = None,
        y: int | None = None,
        opacity: float | None = None,
    ) -> str:
        props: dict = {
            "fill": fill,
            "fontFamily": font_family,
            "fontStyle": font_style,
            "fontSize": font_size,
            "lineHeight": line_height,
            "textAlign": align,
            "textAutoResize": auto_resize,
        }
        if opacity is not None:
            props["opacity"] = opacity
        extra: dict = {"text": text}
        if width is not None:
            extra["width"] = width
        if x is not None:
            extra["x"] = x
        if y is not None:
            extra["y"] = y
        return create_node("text", name, parent=parent, props=props, as_prefix="txt", **extra)

    def add_icon_box(
        parent: str,
        size: int,
        paths: list[tuple[str, float, float, float, float, bool]],
        stroke: dict | str,
        stroke_weight: float = 1.8,
        name: str = "Icon",
        opacity: float | None = None,
    ) -> str:
        """Create a fixed size×size icon frame with crisp non-stretched vector paths.
        Each tuple in paths is (svg_path_origin_0_0, vx, vy, vw, vh, closed) in a 24×24 viewBox.
        """
        scale = size / 24.0
        box_props: dict = {"fill": "none", "sizingH": "fixed", "sizingV": "fixed"}
        if opacity is not None:
            box_props["opacity"] = opacity
        box = create_node(
            "frame",
            name,
            parent=parent,
            width=size,
            height=size,
            props=box_props,
            as_prefix="ico",
        )
        for idx, (svg_d, vx, vy, vw, vh, is_closed) in enumerate(paths):
            vec_extra: dict = {
                "x": round(vx * scale, 2),
                "y": round(vy * scale, 2),
                "path": svg_d,
                "closed": is_closed,
            }
            if vw > 0.05:
                vec_extra["width"] = round(vw * scale, 2)
            if vh > 0.05:
                vec_extra["height"] = round(vh * scale, 2)
            create_node(
                "vector",
                f"Path{idx + 1}",
                parent=box,
                props={
                    "fill": "none",
                    "stroke": stroke,
                    "strokeWeight": stroke_weight,
                    "strokeCap": "round",
                    "strokeJoin": "round",
                },
                as_prefix="vec",
                **vec_extra,
            )
        return box

    def add_spinner_graphic(
        parent: str,
        size: int,
        track_fill: dict | str,
        arc_fill: dict | str,
        track_opacity: float = 0.25,
    ) -> str:
        box = create_node(
            "frame",
            "SpinnerGraphic",
            parent=parent,
            width=size,
            height=size,
            props={"fill": "none", "sizingH": "fixed", "sizingV": "fixed"},
            as_prefix="spn",
        )
        create_node(
            "ellipse",
            "Track",
            parent=box,
            x=0,
            y=0,
            width=size,
            height=size,
            props={
                "fill": track_fill,
                "opacity": track_opacity,
                "arcStart": 0,
                "arcSweep": 360,
                "arcInner": 0.72,
            },
            as_prefix="trk",
        )
        create_node(
            "ellipse",
            "Arc",
            parent=box,
            x=0,
            y=0,
            width=size,
            height=size,
            props={
                "fill": arc_fill,
                "arcStart": -90,
                "arcSweep": 105,
                "arcInner": 0.72,
            },
            as_prefix="arc",
        )
        return box

    def finalize_component_set(
        title: str,
        set_name: str,
        variant_ids: list[str],
        x: int,
        y: int,
        width: int,
    ) -> str:
        # Sibling title text at (x, y - 22), never inside the Component Set
        add_text(
            parent=None,
            text=title,
            fill=var("Theme/text/secondary"),
            font_size=12,
            font_style="SemiBold",
            name=f"Title · {set_name}",
            x=x,
            y=y - 22,
        )
        cset_id = next_id("cset")
        add(
            "component.combineVariants",
            {"ids": [ref(vid) for vid in variant_ids]},
            cset_id,
        )
        add(
            "node.set",
            {
                "ids": [ref(cset_id)],
                "props": {
                    "name": set_name,
                    "x": x,
                    "y": y,
                    "width": width,
                    "layout": "horizontal",
                    "wrap": True,
                    "padding": 14,
                    "gap": 12,
                    "crossGap": 12,
                    "mainAlign": "min",
                    "crossAlign": "center",
                    "sizingH": "fixed",
                    "sizingV": "hug",
                    "fill": var("Theme/bg/base"),
                    "stroke": var("Theme/border/subtle"),
                    "strokeWeight": 1,
                    "strokeAlign": "inside",
                    "cornerRadius": 8,
                },
            },
        )
        return cset_id

    # -----------------------------------------------------------------------
    # Step 0: Select Page "02 Primitives" (index 1)
    # -----------------------------------------------------------------------
    add("page.select", {"index": 1})

    # Header label at (80, 32)
    add_text(
        parent=None,
        text="02A · UI Primitives — Atoms & Form Controls",
        fill=var("Theme/text/primary"),
        font_size=22,
        font_style="Bold",
        name="Header · 02A UI Primitives",
        x=80,
        y=32,
    )

    # -----------------------------------------------------------------------
    # 1. Button (x=80, y=106, w=830)
    # -----------------------------------------------------------------------
    btn_specs = [
        ("Variant=Primary, State=Default", "Present", var("Theme/accent/default"), None, var("Theme/text/on-accent"), 1.0, False),
        ("Variant=Primary, State=Hover", "Present", var("Theme/accent/hover"), None, var("Theme/text/on-accent"), 1.0, False),
        ("Variant=Primary, State=Disabled", "Present", var("Theme/accent/default"), None, var("Theme/text/on-accent"), 0.45, False),
        ("Variant=Primary, State=Loading", "Saving…", var("Theme/accent/default"), None, var("Theme/text/on-accent"), 1.0, True),
        ("Variant=Secondary, State=Default", "Add Song", var("Theme/bg/surface"), var("Theme/border/default"), var("Theme/text/primary"), 1.0, False),
        ("Variant=Secondary, State=Hover", "Add Song", var("Theme/bg/hover"), var("Theme/border/strong"), var("Theme/text/primary"), 1.0, False),
        ("Variant=Ghost, State=Default", "Cancel", "none", None, var("Theme/text/secondary"), 1.0, False),
        ("Variant=Danger, State=Default", "Delete", var("Theme/danger/bg"), var("Theme/danger/fg"), var("Theme/danger/fg"), 1.0, False),
        ("Variant=Danger, State=Hover", "Delete", var("Theme/danger/hover"), None, "#FFFFFF", 1.0, False),
    ]
    btn_ids: list[str] = []
    for vname, label, fill_paint, stroke_paint, txt_paint, op, is_loading in btn_specs:
        props: dict = {
            "fill": fill_paint,
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": [0, 14, 0, 14],
            "gap": 8,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "fixed",
        }
        if stroke_paint is not None:
            props["stroke"] = stroke_paint
            props["strokeWeight"] = 1
            props["strokeAlign"] = "inside"
        if op < 1.0:
            props["opacity"] = op
        cid = create_node("component", vname, height=34, props=props, as_prefix="btn")
        if is_loading:
            add_spinner_graphic(cid, 16, var("Theme/text/on-accent"), var("Theme/text/on-accent"), track_opacity=0.3)
        add_text(cid, label, fill=txt_paint, font_size=13, font_style="SemiBold", name="Label")
        btn_ids.append(cid)
    finalize_component_set("Button", "Button", btn_ids, x=80, y=106, width=900)

    # -----------------------------------------------------------------------
    # 2. IconButton (x=1004, y=106, w=416)
    # -----------------------------------------------------------------------
    CHEVRON_RIGHT = [("M 0 0 L 6 6 L 0 12", 9, 6, 6, 12, False)]
    CHEVRON_LEFT = [("M 6 0 L 0 6 L 6 12", 9, 6, 6, 12, False)]
    PLAY_ICON = [("M 0 0 L 12 7 L 0 14 Z", 7, 5, 12, 14, True)]
    PLUS_ICON = [("M 7 0 L 7 14 M 0 7 L 14 7", 5, 5, 14, 14, False)]

    ib_ids: list[str] = []
    # Ghost sm icon-only
    ib1 = create_node(
        "component",
        "Variant=Ghost, Label=Off, Size=sm",
        width=28,
        height=28,
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
        as_prefix="ib",
    )
    add_icon_box(ib1, 16, PLUS_ICON, var("Theme/text/secondary"), stroke_weight=1.8)
    ib_ids.append(ib1)

    # Ghost md icon-only
    ib2 = create_node(
        "component",
        "Variant=Ghost, Label=Off, Size=md",
        width=34,
        height=34,
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
        as_prefix="ib",
    )
    add_icon_box(ib2, 20, PLAY_ICON, var("Theme/text/secondary"), stroke_weight=1.8)
    ib_ids.append(ib2)

    # Primary md icon-only
    ib3 = create_node(
        "component",
        "Variant=Primary, Label=Off, Size=md",
        width=34,
        height=34,
        props={
            "fill": var("Theme/accent/default"),
            "cornerRadius": 6,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
        as_prefix="ib",
    )
    add_icon_box(ib3, 20, PLAY_ICON, var("Theme/text/on-accent"), stroke_weight=2.0)
    ib_ids.append(ib3)

    # Primary md with "Next ›" label pill
    ib4 = create_node(
        "component",
        "Variant=Primary, Label=On, Size=md",
        height=34,
        props={
            "fill": var("Theme/accent/default"),
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": [0, 10, 0, 12],
            "gap": 4,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "fixed",
        },
        as_prefix="ib",
    )
    add_text(ib4, "Next", fill=var("Theme/text/on-accent"), font_size=13, font_style="SemiBold", name="Label")
    add_icon_box(ib4, 16, CHEVRON_RIGHT, var("Theme/text/on-accent"), stroke_weight=2.0)
    ib_ids.append(ib4)

    # Ghost sm with "Prev"
    ib5 = create_node(
        "component",
        "Variant=Ghost, Label=On, Size=sm",
        height=28,
        props={
            "fill": var("Theme/bg/surface"),
            "stroke": var("Theme/border/subtle"),
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 6,
            "layout": "horizontal",
            "padding": [0, 10, 0, 8],
            "gap": 4,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "fixed",
        },
        as_prefix="ib",
    )
    add_icon_box(ib5, 14, CHEVRON_LEFT, var("Theme/text/secondary"), stroke_weight=1.8)
    add_text(ib5, "Prev", fill=var("Theme/text/secondary"), font_size=12, font_style="Medium", name="Label")
    ib_ids.append(ib5)

    finalize_component_set("IconButton", "IconButton", ib_ids, x=1004, y=106, width=416)

    # -----------------------------------------------------------------------
    # 6. Spinner (x=1444, y=106, w=156)
    # -----------------------------------------------------------------------
    spn_ids: list[str] = []
    for sz_name, sz_px in [("sm", 16), ("md", 20), ("lg", 24)]:
        cid = create_node(
            "component",
            f"Size={sz_name}",
            width=sz_px,
            height=sz_px,
            props={
                "fill": "none",
                "layout": "horizontal",
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "fixed",
                "sizingV": "fixed",
            },
            as_prefix="spnc",
        )
        add_spinner_graphic(cid, sz_px, var("Theme/border/default"), var("Theme/accent/default"), track_opacity=0.8)
        spn_ids.append(cid)
    finalize_component_set("Spinner", "Spinner", spn_ids, x=1444, y=106, width=156)

    # -----------------------------------------------------------------------
    # 7. Divider (x=1624, y=106, w=176)
    # -----------------------------------------------------------------------
    div_ids: list[str] = []
    div_h = create_node(
        "component",
        "Orientation=Horizontal",
        width=120,
        height=13,
        props={
            "fill": "none",
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
        as_prefix="divh",
    )
    create_node(
        "rectangle",
        "Line",
        parent=div_h,
        width=120,
        height=1,
        props={"fill": var("Theme/border/subtle"), "sizingH": "fill", "sizingV": "fixed"},
        as_prefix="dline",
    )
    div_ids.append(div_h)

    div_v = create_node(
        "component",
        "Orientation=Vertical",
        width=13,
        height=34,
        props={
            "fill": "none",
            "layout": "vertical",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        },
        as_prefix="divv",
    )
    create_node(
        "rectangle",
        "Line",
        parent=div_v,
        width=1,
        height=34,
        props={"fill": var("Theme/border/subtle"), "sizingH": "fixed", "sizingV": "fill"},
        as_prefix="dline",
    )
    div_ids.append(div_v)
    finalize_component_set("Divider", "Divider", div_ids, x=1624, y=106, width=176)

    # -----------------------------------------------------------------------
    # 3. Toggle (x=80, y=268, w=364)
    # -----------------------------------------------------------------------
    tog_specs = [
        ("Checked=Off, State=Default", False, var("Theme/bg/surface"), var("Theme/border/strong"), 1.0),
        ("Checked=Off, State=Hover", False, var("Theme/bg/hover"), var("Theme/border/strong"), 1.0),
        ("Checked=Off, State=Disabled", False, var("Theme/bg/surface"), var("Theme/border/default"), 0.45),
        ("Checked=On, State=Default", True, var("Theme/accent/default"), None, 1.0),
        ("Checked=On, State=Hover", True, var("Theme/accent/hover"), None, 1.0),
        ("Checked=On, State=Disabled", True, var("Theme/accent/default"), None, 0.45),
    ]
    tog_ids: list[str] = []
    for vname, on, fill_p, stroke_p, op in tog_specs:
        props = {
            "fill": fill_p,
            "cornerRadius": 9999,
            "layout": "horizontal",
            "padding": [3, 3, 3, 3],
            "mainAlign": "max" if on else "min",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        }
        if stroke_p is not None:
            props["stroke"] = stroke_p
            props["strokeWeight"] = 1
            props["strokeAlign"] = "inside"
        if op < 1.0:
            props["opacity"] = op
        cid = create_node("component", vname, width=44, height=24, props=props, as_prefix="tog")
        create_node(
            "ellipse",
            "Thumb",
            parent=cid,
            width=18,
            height=18,
            props={"fill": "#FFFFFF", "sizingH": "fixed", "sizingV": "fixed"},
            as_prefix="thm",
        )
        tog_ids.append(cid)
    finalize_component_set("Toggle", "Toggle", tog_ids, x=80, y=224, width=364)

    # -----------------------------------------------------------------------
    # 4. Checkbox (x=472, y=264, w=636)
    # -----------------------------------------------------------------------
    CHECK_PATH = [("M 0 5 L 5 10 L 14 0", 5, 7, 14, 10, False)]
    cb_specs = [
        ("State=Unchecked, Disabled=False", "Unchecked", False, "Auto-split"),
        ("State=Checked, Disabled=False", "Checked", False, "Show Chords"),
        ("State=Indeterminate, Disabled=False", "Indeterminate", False, "Select All"),
        ("State=Unchecked, Disabled=True", "Unchecked", True, "Locked"),
        ("State=Checked, Disabled=True", "Checked", True, "Locked On"),
        ("State=Indeterminate, Disabled=True", "Indeterminate", True, "Partial"),
    ]
    cb_ids: list[str] = []
    for vname, state, dis, lbl in cb_specs:
        props = {
            "fill": "none",
            "layout": "horizontal",
            "gap": 8,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        }
        if dis:
            props["opacity"] = 0.45
        cid = create_node("component", vname, props=props, as_prefix="cb")
        box_props: dict = {
            "cornerRadius": 4,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        }
        if state == "Unchecked":
            box_props["fill"] = var("Theme/bg/surface")
            box_props["stroke"] = var("Theme/border/strong")
            box_props["strokeWeight"] = 1.5
            box_props["strokeAlign"] = "inside"
        else:
            box_props["fill"] = var("Theme/accent/default")
        box = create_node("frame", "Box", parent=cid, width=20, height=20, props=box_props, as_prefix="cbx")
        if state == "Checked":
            add_icon_box(box, 14, CHECK_PATH, var("Theme/text/on-accent"), stroke_weight=2.2, name="Check")
        elif state == "Indeterminate":
            create_node(
                "rectangle",
                "Dash",
                parent=box,
                width=10,
                height=2,
                props={"fill": var("Theme/text/on-accent"), "cornerRadius": 1, "sizingH": "fixed", "sizingV": "fixed"},
                as_prefix="dsh",
            )
        add_text(
            cid,
            lbl,
            fill=var("Theme/text/secondary") if dis else var("Theme/text/primary"),
            font_size=13,
            font_style="Regular",
            name="Label",
        )
        cb_ids.append(cid)
    finalize_component_set("Checkbox", "Checkbox", cb_ids, x=472, y=224, width=636)

    # -----------------------------------------------------------------------
    # 5. Radio (x=1136, y=268, w=664)
    # -----------------------------------------------------------------------
    rad_specs = [
        ("Selected=False, Disabled=False", False, False, "Black"),
        ("Selected=True, Disabled=False", True, False, "Logo"),
        ("Selected=False, Disabled=True", False, True, "NDI Out"),
        ("Selected=True, Disabled=True", True, True, "Locked"),
    ]
    rad_ids: list[str] = []
    for vname, sel, dis, lbl in rad_specs:
        props = {
            "fill": "none",
            "layout": "horizontal",
            "gap": 8,
            "mainAlign": "min",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        }
        if dis:
            props["opacity"] = 0.45
        cid = create_node("component", vname, props=props, as_prefix="rad")
        ring_props: dict = {
            "cornerRadius": 9999,
            "layout": "horizontal",
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "fixed",
            "sizingV": "fixed",
        }
        if sel:
            ring_props["fill"] = var("Theme/accent/default")
        else:
            ring_props["fill"] = var("Theme/bg/surface")
            ring_props["stroke"] = var("Theme/border/strong")
            ring_props["strokeWeight"] = 1.5
            ring_props["strokeAlign"] = "inside"
        ring = create_node("frame", "Circle", parent=cid, width=20, height=20, props=ring_props, as_prefix="rrng")
        if sel:
            create_node(
                "ellipse",
                "Dot",
                parent=ring,
                width=8,
                height=8,
                props={"fill": var("Theme/text/on-accent"), "sizingH": "fixed", "sizingV": "fixed"},
                as_prefix="rdot",
            )
        add_text(
            cid,
            lbl,
            fill=var("Theme/text/secondary") if dis else var("Theme/text/primary"),
            font_size=13,
            font_style="Regular",
            name="Label",
        )
        rad_ids.append(cid)
    finalize_component_set("Radio", "Radio", rad_ids, x=1136, y=224, width=664)

    # -----------------------------------------------------------------------
    # 8. Badge (x=80, y=428, w=580)
    # -----------------------------------------------------------------------
    badge_specs = [
        ("Tone=Neutral", "Draft", var("Theme/bg/surface"), var("Theme/border/default"), var("Theme/text/secondary")),
        ("Tone=Accent", "LIVE", var("Theme/accent/subtle"), var("Theme/accent/default"), var("Theme/accent/hover")),
        ("Tone=Success", "Ready", var("Theme/success/bg"), None, var("Theme/success/fg")),
        ("Tone=Warning", "Out-of-Folder", var("Theme/warning/bg"), None, var("Theme/warning/fg")),
        ("Tone=Danger", "Missing", var("Theme/danger/bg"), None, var("Theme/danger/fg")),
        ("Tone=Info", "MP4 H.264", var("Theme/info/bg"), None, var("Theme/info/fg")),
    ]
    badge_ids: list[str] = []
    for vname, lbl, bg_v, brd_v, fg_v in badge_specs:
        props = {
            "fill": bg_v,
            "cornerRadius": 9999,
            "layout": "horizontal",
            "padding": [3, 9, 3, 9],
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        }
        if brd_v is not None:
            props["stroke"] = brd_v
            props["strokeWeight"] = 1
            props["strokeAlign"] = "inside"
        cid = create_node("component", vname, props=props, as_prefix="bdg")
        add_text(cid, lbl, fill=fg_v, font_size=11, font_style="SemiBold", name="Label")
        badge_ids.append(cid)
    finalize_component_set("Badge", "Badge", badge_ids, x=80, y=330, width=580)

    # -----------------------------------------------------------------------
    # 9. Chip (x=688, y=366, w=400)
    # -----------------------------------------------------------------------
    CLOSE_X = [
        ("M 0 0 L 12 12 M 12 0 L 0 12", 6, 6, 12, 12, False),
    ]
    chip_specs = [
        ("State=Default", "Worship", var("Theme/bg/surface"), var("Theme/border/default"), var("Theme/text/secondary"), False),
        ("State=Selected", "Scripture", var("Theme/accent/subtle"), var("Theme/accent/default"), var("Theme/accent/hover"), False),
        ("State=Removable", "Chorus ×2", var("Theme/bg/surface"), var("Theme/border/default"), var("Theme/text/primary"), True),
    ]
    chip_ids: list[str] = []
    for vname, lbl, bg_v, brd_v, fg_v, rem in chip_specs:
        props = {
            "fill": bg_v,
            "stroke": brd_v,
            "strokeWeight": 1,
            "strokeAlign": "inside",
            "cornerRadius": 9999,
            "layout": "horizontal",
            "padding": [4, 8 if rem else 10, 4, 10],
            "gap": 6,
            "mainAlign": "center",
            "crossAlign": "center",
            "sizingH": "hug",
            "sizingV": "hug",
        }
        cid = create_node("component", vname, props=props, as_prefix="chp")
        add_text(cid, lbl, fill=fg_v, font_size=12, font_style="Medium", name="Label")
        if rem:
            add_icon_box(cid, 12, CLOSE_X, var("Theme/text/muted"), stroke_weight=2.0, name="RemoveIcon")
        chip_ids.append(cid)
    finalize_component_set("Chip", "Chip", chip_ids, x=688, y=330, width=400)

    # -----------------------------------------------------------------------
    # 13. NumberInput (x=1116, y=366, w=684)
    # -----------------------------------------------------------------------
    MINUS_ICON = [("M 0 0 L 12 0", 6, 12, 12, 0, False)]
    num_specs = [
        ("State=Default", "6", False, False),
        ("State=MinBound", "1", True, False),
        ("State=Disabled", "4", False, True),
    ]
    num_ids: list[str] = []
    for vname, val, min_bound, dis in num_specs:
        wrap_props: dict = {
            "fill": "none",
            "layout": "vertical",
            "gap": 4,
            "mainAlign": "min",
            "crossAlign": "min",
            "sizingH": "hug",
            "sizingV": "hug",
        }
        if dis:
            wrap_props["opacity"] = 0.45
        cid = create_node("component", vname, props=wrap_props, as_prefix="num")
        add_text(cid, "Max Lines / Slide", fill=var("Theme/text/secondary"), font_size=11, font_style="Medium", name="Label")
        ctrl = create_node(
            "frame",
            "StepperBox",
            parent=cid,
            height=32,
            props={
                "fill": var("Theme/bg/surface") if dis else var("Theme/bg/canvas"),
                "stroke": var("Theme/border/subtle") if dis else var("Theme/border/default"),
                "strokeWeight": 1,
                "strokeAlign": "inside",
                "cornerRadius": 6,
                "clip": True,
                "layout": "horizontal",
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "hug",
                "sizingV": "fixed",
            },
            as_prefix="nbox",
        )
        minus_btn = create_node(
            "frame",
            "Decrement",
            parent=ctrl,
            width=32,
            height=30,
            props={
                "fill": "none",
                "layout": "horizontal",
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "fixed",
                "sizingV": "fixed",
            },
            as_prefix="nmin",
        )
        add_icon_box(
            minus_btn,
            14,
            MINUS_ICON,
            var("Theme/text/muted") if min_bound else var("Theme/text/secondary"),
            stroke_weight=1.8,
            opacity=0.45 if min_bound else 1.0,
        )
        create_node(
            "rectangle",
            "Sep1",
            parent=ctrl,
            width=1,
            height=30,
            props={"fill": var("Theme/border/subtle"), "sizingH": "fixed", "sizingV": "fixed"},
            as_prefix="nsep",
        )
        val_box = create_node(
            "frame",
            "ValueWell",
            parent=ctrl,
            width=42,
            height=30,
            props={
                "fill": "none",
                "layout": "horizontal",
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "fixed",
                "sizingV": "fixed",
            },
            as_prefix="nval",
        )
        add_text(
            val_box,
            val,
            fill=var("Theme/text/secondary") if dis else var("Theme/text/primary"),
            font_size=13,
            font_style="Medium",
            font_family="JetBrains Mono",
            name="Value",
        )
        create_node(
            "rectangle",
            "Sep2",
            parent=ctrl,
            width=1,
            height=30,
            props={"fill": var("Theme/border/subtle"), "sizingH": "fixed", "sizingV": "fixed"},
            as_prefix="nsep",
        )
        plus_btn = create_node(
            "frame",
            "Increment",
            parent=ctrl,
            width=32,
            height=30,
            props={
                "fill": "none",
                "layout": "horizontal",
                "mainAlign": "center",
                "crossAlign": "center",
                "sizingH": "fixed",
                "sizingV": "fixed",
            },
            as_prefix="npls",
        )
        add_icon_box(plus_btn, 14, PLUS_ICON, var("Theme/text/secondary"), stroke_weight=1.8)
        num_ids.append(cid)
    finalize_component_set("NumberInput", "NumberInput", num_ids, x=1116, y=330, width=684)

    # -----------------------------------------------------------------------
    # 10. Card (x=80, y=498, w=636)
    # -----------------------------------------------------------------------
    card_specs = [
        ("Variant=Default", var("Theme/bg/surface"), var("Theme/border/subtle"), 1, None, "Amazing Grace", "John Newton · Key of G"),
        ("Variant=Elevated", var("Theme/bg/elevated"), var("Theme/border/default"), 1, [{"type": "dropShadow", "color": "#00000066", "offset": [0, 4], "radius": 12}], "Sunday Service", "12 items · 09:30 AM"),
        ("Variant=Selected", var("Theme/accent/subtle"), var("Theme/accent/default"), 1.5, None, "How Great Is Our God", "Active Deck · 18 slides"),
    ]
    card_ids: list[str] = []
    for vname, bg_v, brd_v, sw, eff, title_s, sub_s in card_specs:
        props = {
            "fill": bg_v,
            "stroke": brd_v,
            "strokeWeight": sw,
            "strokeAlign": "inside",
            "cornerRadius": 8,
            "layout": "vertical",
            "padding": 12,
            "gap": 4,
            "mainAlign": "min",
            "crossAlign": "min",
            "sizingH": "fixed",
            "sizingV": "hug",
        }
        if eff:
            props["effects"] = eff
        cid = create_node("component", vname, width=192, props=props, as_prefix="crd")
        add_text(cid, title_s, fill=var("Theme/text/primary"), font_size=13, font_style="SemiBold", name="Title")
        add_text(cid, sub_s, fill=var("Theme/text/secondary"), font_size=12, font_style="Regular", name="Subtitle")
        card_ids.append(cid)
    finalize_component_set("Card", "Card", card_ids, x=80, y=462, width=636)

    # -----------------------------------------------------------------------
    # 11. TextInput (x=744, y=498, w=1056)
    # -----------------------------------------------------------------------
    ti_specs = [
        ("State=Default", "Song Title", "Amazing Grace", "Canonical slug stays stable", var("Theme/bg/canvas"), var("Theme/border/default"), 1, var("Theme/text/primary"), var("Theme/text/muted"), False, 1.0),
        ("State=Focus", "Song Title", "Amazing Grace", "Press Enter to save metadata", var("Theme/bg/canvas"), var("Theme/ring/focus"), 2, var("Theme/text/primary"), var("Theme/text/muted"), True, 1.0),
        ("State=Error", "Song Title", "Untitled*", "Song title cannot be empty", var("Theme/bg/canvas"), var("Theme/danger/fg"), 1.5, var("Theme/text/primary"), var("Theme/danger/fg"), False, 1.0),
        ("State=Disabled", "Folder Slug", "amazing-grace", "Read-only identifier on disk", var("Theme/bg/surface"), var("Theme/border/subtle"), 1, var("Theme/text/secondary"), var("Theme/text/secondary"), False, 0.55),
    ]
    ti_ids: list[str] = []
    for vname, lbl, val, helper, bg_v, brd_v, sw, val_fg, hlp_fg, has_caret, op in ti_specs:
        props: dict = {
            "fill": "none",
            "layout": "vertical",
            "gap": 4,
            "mainAlign": "min",
            "crossAlign": "min",
            "sizingH": "fixed",
            "sizingV": "hug",
        }
        if op < 1.0:
            props["opacity"] = op
        cid = create_node("component", vname, width=242, props=props, as_prefix="ti")
        add_text(cid, lbl, fill=var("Theme/text/secondary"), font_size=12, font_style="Medium", name="Label")
        box = create_node(
            "frame",
            "InputBox",
            parent=cid,
            height=32,
            props={
                "fill": bg_v,
                "stroke": brd_v,
                "strokeWeight": sw,
                "strokeAlign": "inside",
                "cornerRadius": 6,
                "layout": "horizontal",
                "padding": [0, 10, 0, 10],
                "gap": 2,
                "mainAlign": "min",
                "crossAlign": "center",
                "sizingH": "fill",
                "sizingV": "fixed",
            },
            as_prefix="tibox",
        )
        add_text(box, val, fill=val_fg, font_size=13, font_style="Regular", name="Value")
        if has_caret:
            create_node(
                "rectangle",
                "Caret",
                parent=box,
                width=1.5,
                height=16,
                props={"fill": var("Theme/ring/focus"), "sizingH": "fixed", "sizingV": "fixed"},
                as_prefix="crt",
            )
        add_text(cid, helper, fill=hlp_fg, font_size=11, font_style="Regular", width=242, auto_resize="height", name="Helper")
        ti_ids.append(cid)
    finalize_component_set("TextInput", "TextInput", ti_ids, x=744, y=462, width=1056)

    # -----------------------------------------------------------------------
    # 12. Textarea (x=80, y=652, w=860)
    # -----------------------------------------------------------------------
    ta_specs = [
        (
            "State=Default",
            "Verse 1 Lyrics",
            "Amazing grace, how sweet the sound\nThat saved a wretch like me",
            "Blank line splits slides · Right-click to edit",
            var("Theme/border/default"),
            1,
            var("Theme/text/muted"),
        ),
        (
            "State=Focus",
            "Chorus Lyrics",
            "My chains are gone, I've been set free\nMy God, my Savior has ransomed me",
            "Auto-shrinks down to 16pt if needed",
            var("Theme/ring/focus"),
            2,
            var("Theme/text/muted"),
        ),
        (
            "State=Error",
            "Bridge Lyrics",
            "Line 1 · Line 2 · Line 3\nLine 4 · Line 5 · Exceeds slide limit",
            "Exceeds max 4 lines per slide",
            var("Theme/danger/fg"),
            1.5,
            var("Theme/danger/fg"),
        ),
    ]
    ta_ids: list[str] = []
    for vname, lbl, body, helper, brd_v, sw, hlp_fg in ta_specs:
        cid = create_node(
            "component",
            vname,
            width=266,
            props={
                "fill": "none",
                "layout": "vertical",
                "gap": 4,
                "mainAlign": "min",
                "crossAlign": "min",
                "sizingH": "fixed",
                "sizingV": "hug",
            },
            as_prefix="ta",
        )
        add_text(cid, lbl, fill=var("Theme/text/secondary"), font_size=12, font_style="Medium", name="Label")
        box = create_node(
            "frame",
            "TextareaBox",
            parent=cid,
            height=72,
            props={
                "fill": var("Theme/bg/canvas"),
                "stroke": brd_v,
                "strokeWeight": sw,
                "strokeAlign": "inside",
                "cornerRadius": 6,
                "layout": "vertical",
                "padding": [8, 10, 8, 10],
                "mainAlign": "min",
                "crossAlign": "min",
                "sizingH": "fill",
                "sizingV": "fixed",
            },
            as_prefix="tabox",
        )
        add_text(
            box,
            body,
            fill=var("Theme/text/primary"),
            font_size=12,
            font_style="Regular",
            width=246,
            auto_resize="height",
            line_height="145%",
            name="Value",
        )
        add_text(cid, helper, fill=hlp_fg, font_size=11, font_style="Regular", width=266, auto_resize="height", name="Helper")
        ta_ids.append(cid)
    finalize_component_set("Textarea", "Textarea", ta_ids, x=80, y=616, width=860)

    return cmds


def main() -> None:
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("design/scripts/02a-primitives-atoms.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmds = build_script()
    out_path.write_text(json.dumps(cmds, indent=2), encoding="utf-8")
    print(f"Wrote {len(cmds)} commands to {out_path}")


if __name__ == "__main__":
    main()
