#!/usr/bin/env python3
"""Generate design/scripts/01-tokens.json for presenting-app.figcraft."""
import json
from pathlib import Path

cmds = []


def add(command: str, params: dict, as_name: str | None = None):
    step = {"command": command, "params": params}
    if as_name:
        step["as"] = as_name
    cmds.append(step)


def ref(name: str) -> dict:
    return {"$ref": name}


def var_ref(name: str) -> dict:
    return {"$var": name}


# ---------------------------------------------------------------------------
# 1. Pages
# ---------------------------------------------------------------------------
add("page.rename", {"name": "01 Tokens & Typography"})
add("page.setBackground", {"color": "#14120E"})
add("page.add", {"name": "02 Primitives"})
add("page.setBackground", {"color": "#14120E"})
add("page.add", {"name": "03 Workspace Panels"})
add("page.setBackground", {"color": "#14120E"})
add("page.add", {"name": "04 Screens"})
add("page.setBackground", {"color": "#14120E"})
add("page.select", {"index": 0})

# ---------------------------------------------------------------------------
# 2. Collections & Variables
# ---------------------------------------------------------------------------
add("variable.createCollection", {"name": "Primitives", "modes": ["Value"]}, "coll_prim")
add("variable.createCollection", {"name": "Theme", "modes": ["Dark", "Light"]}, "coll_theme")
add("variable.createCollection", {"name": "Scale", "modes": ["Value"]}, "coll_scale")
add("variable.createCollection", {"name": "Typography", "modes": ["Value"]}, "coll_typo")

AMBER = {
    "50": "#FFFBEB", "100": "#FEF3C7", "200": "#FDE68A", "300": "#FCD34D",
    "400": "#FBBF24", "500": "#F59E0B", "600": "#D97706", "700": "#B45309",
    "800": "#92400E", "900": "#78350F", "950": "#451A03",
}
AMBER_DIM = {
    "50": "#FEFBEC", "100": "#FCF2C9", "200": "#F8E38F", "300": "#F5CF54",
    "400": "#F2BB2D", "500": "#EC9C14", "600": "#D1760E", "700": "#AD5410",
    "800": "#8D4113", "900": "#743613", "950": "#421B06",
}
NEUTRAL = {
    "0": "#FFFFFF", "50": "#FAFAF9", "100": "#F5F5F4", "200": "#E8E6E3",
    "300": "#D8D5CF", "400": "#ACA59A", "500": "#81796A", "600": "#5B574A",
    "700": "#474339", "800": "#2B2622", "900": "#1E1B15", "950": "#0D0B08",
}
GREEN = {"100": "#DCFCE7", "400": "#4ADE80", "500": "#22C55E", "600": "#16A34A", "950": "#052E16"}
GREEN_DIM = {"100": "#DDFBE7", "400": "#50D882", "500": "#29BE60", "600": "#1C9D4B", "950": "#072C16"}
RED = {"100": "#FEE2E2", "400": "#F87171", "500": "#EF4444", "600": "#DC2626", "700": "#B91C1C", "950": "#450A0A"}
RED_DIM = {"100": "#FDE3E3", "400": "#F37676", "500": "#E84B4B", "600": "#D52D2D", "700": "#B32222", "950": "#430C0C"}
BLUE = {"100": "#DBEAFE", "400": "#60A5FA", "500": "#3B82F6", "600": "#2563EB", "950": "#172554"}
BLUE_DIM = {"100": "#DCEAFD", "400": "#66A6F4", "500": "#4284EF", "600": "#2D66E3", "950": "#192652"}
SECTIONS = {
    "verse": "#3B82F6",
    "chorus": "#E11D48",
    "bridge": "#A855F7",
    "pre-chorus": "#06B6D4",
    "tag": "#EC4899",
    "intro": "#22C55E",
    "outro": "#64748B",
    "other": "#71717A",
}

prim_refs: dict[str, str] = {}

for fam_name, ramp in [
    ("amber", AMBER), ("amber-dim", AMBER_DIM), ("neutral", NEUTRAL),
    ("green", GREEN), ("green-dim", GREEN_DIM), ("red", RED), ("red-dim", RED_DIM),
    ("blue", BLUE), ("blue-dim", BLUE_DIM), ("section", SECTIONS),
]:
    for stop, hx in ramp.items():
        var_name = f"{fam_name}/{stop}"
        as_id = f"p_{fam_name.replace('-', '_')}_{stop.replace('-', '_')}"
        prim_refs[var_name] = as_id
        add("variable.create", {
            "collection": ref("coll_prim"),
            "name": var_name,
            "type": "color",
            "value": hx,
        }, as_id)

# Semantic Theme variables (Dark default at index 0, Light at index 1)
THEME_COLORS = [
    ("bg/titlebar", ("neutral/950", "neutral/200")),
    ("bg/canvas", ("neutral/950", "neutral/100")),
    ("bg/base", ("neutral/900", "neutral/0")),
    ("bg/surface", ("neutral/800", "neutral/50")),
    ("bg/elevated", ("neutral/700", "neutral/0")),
    ("bg/hover", ("neutral/700", "neutral/100")),
    ("bg/active", ("neutral/600", "neutral/200")),
    ("text/primary", ("neutral/50", "neutral/900")),
    ("text/secondary", ("neutral/300", "neutral/600")),
    ("text/muted", ("neutral/500", "neutral/400")),
    ("text/on-accent", ("neutral/950", "neutral/950")),
    ("border/subtle", ("neutral/800", "neutral/200")),
    ("border/default", ("neutral/700", "neutral/300")),
    ("border/strong", ("neutral/600", "neutral/400")),
    ("accent/default", ("amber-dim/500", "amber/600")),
    ("accent/hover", ("amber-dim/400", "amber/500")),
    ("accent/active", ("amber-dim/600", "amber/700")),
    ("accent/subtle", ("amber-dim/950", "amber/100")),
    ("ring/focus", ("amber-dim/400", "amber/500")),
    ("success/fg", ("green-dim/400", "green/600")),
    ("success/bg", ("green-dim/950", "green/100")),
    ("danger/fg", ("red-dim/400", "red/600")),
    ("danger/bg", ("red-dim/950", "red/100")),
    ("danger/hover", ("red-dim/500", "red/700")),
    ("warning/fg", ("amber-dim/400", "amber/600")),
    ("warning/bg", ("amber-dim/950", "amber/100")),
    ("info/fg", ("blue-dim/400", "blue/600")),
    ("info/bg", ("blue-dim/950", "blue/100")),
    ("display/accent", ("amber-dim/400", "amber-dim/400")),
]

for name, (dark_key, light_key) in THEME_COLORS:
    as_id = "t_" + name.replace("/", "_").replace("-", "_")
    add("variable.create", {
        "collection": ref("coll_theme"),
        "name": name,
        "type": "color",
        "values": {
            "Dark": {"alias": ref(prim_refs[dark_key])},
            "Light": {"alias": ref(prim_refs[light_key])},
        },
    }, as_id)
    add("variable.update", {
        "variable": ref(as_id),
        "codeSyntax": {"WEB": "--" + name.replace("/", "-")},
    })

THEME_LITERALS = [
    ("overlay/scrim", "#00000099", "#00000080"),
    ("display/bg", "#000000", "#000000"),
    ("display/text", "#FFFFFF", "#FFFFFF"),
    ("display/text-muted", "#FFFFFF99", "#FFFFFF99"),
]
for name, dark_hex, light_hex in THEME_LITERALS:
    as_id = "t_" + name.replace("/", "_").replace("-", "_")
    add("variable.create", {
        "collection": ref("coll_theme"),
        "name": name,
        "type": "color",
        "values": {"Dark": dark_hex, "Light": light_hex},
    }, as_id)
    add("variable.update", {
        "variable": ref(as_id),
        "codeSyntax": {"WEB": "--" + name.replace("/", "-")},
    })

# Scale collection
for s in [0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64]:
    vid = f"sc_sp_{s}"
    add("variable.create", {"collection": ref("coll_scale"), "name": f"spacing/{s}", "type": "number", "value": s}, vid)
    add("variable.update", {"variable": ref(vid), "codeSyntax": {"WEB": f"--spacing-{s}"}})

for rname, rval in [("none", 0), ("sm", 4), ("md", 6), ("lg", 10), ("xl", 14), ("full", 9999)]:
    vid = f"sc_rad_{rname}"
    add("variable.create", {"collection": ref("coll_scale"), "name": f"radius/{rname}", "type": "number", "value": rval}, vid)
    add("variable.update", {"variable": ref(vid), "codeSyntax": {"WEB": f"--radius-{rname}"}})

for iname, ival in [("sm", 16), ("md", 20), ("lg", 24)]:
    vid = f"sc_icon_{iname}"
    add("variable.create", {"collection": ref("coll_scale"), "name": f"icon/{iname}", "type": "number", "value": ival}, vid)
    add("variable.update", {"variable": ref(vid), "codeSyntax": {"WEB": f"--icon-{iname}"}})

add("variable.create", {"collection": ref("coll_scale"), "name": "canvas/width", "type": "number", "value": 1920}, "sc_cw")
add("variable.create", {"collection": ref("coll_scale"), "name": "canvas/height", "type": "number", "value": 1080}, "sc_ch")

# Typography collection
FAMILIES = [
    ("family/ui", "Inter"),
    ("family/sans-alt", "Noto Sans"),
    ("family/serif", "Lora"),
    ("family/serif-display", "Playfair Display"),
    ("family/display", "Montserrat"),
    ("family/condensed", "Bebas Neue"),
    ("family/mono", "JetBrains Mono"),
]
for fname, fval in FAMILIES:
    vid = "ty_" + fname.replace("/", "_").replace("-", "_")
    add("variable.create", {"collection": ref("coll_typo"), "name": fname, "type": "string", "value": fval}, vid)
    add("variable.update", {"variable": ref(vid), "codeSyntax": {"WEB": "--" + fname.replace("/", "-")}})

for fs in [11, 12, 13, 14, 16, 18, 24, 32, 48, 64]:
    vid = f"ty_fs_{fs}"
    add("variable.create", {"collection": ref("coll_typo"), "name": f"font/size-{fs}", "type": "number", "value": fs}, vid)
    add("variable.update", {"variable": ref(vid), "codeSyntax": {"WEB": f"--font-size-{fs}"}})


# ---------------------------------------------------------------------------
# 3. Visual Token Boards on Page 0 ("01 Tokens & Typography")
# ---------------------------------------------------------------------------
def add_text(parent: str, text: str, size: int = 13, style: str = "Regular",
             color: str | dict = None, family: str = "Inter", name: str | None = None,
             width: int | None = None):
    if color is None:
        color = var_ref("Theme/text/primary")
    props = {
        "fill": color,
        "fontFamily": family,
        "fontStyle": style,
        "fontSize": size,
        "lineHeight": "140%",
        "textAutoResize": "height" if width else "widthAndHeight",
    }
    params = {"type": "text", "parent": ref(parent), "text": text, "props": props}
    if name:
        params["name"] = name
    if width:
        params["width"] = width
    add("node.create", params)


# Board 1: Color Ramps & Section Colors
add("node.create", {
    "type": "frame", "name": "Board 1 — Color Ramps & Section Registry",
    "x": 80, "y": 80, "width": 1440, "height": 720,
    "props": {
        "fill": var_ref("Theme/bg/base"),
        "stroke": var_ref("Theme/border/subtle"),
        "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 10,
        "layout": "vertical", "padding": 28, "gap": 20,
        "sizingH": "fixed", "sizingV": "hug",
    },
}, "b1")
add_text("b1", "01 · Color Primitives & Section-Type Registry", 24, "Bold")
add_text("b1", "Warm studio neutrals (#81796A seed) + Amber accent (#F59E0B / -8% sat dim in Dark mode) + explicit Section.type colors", 13, "Regular", var_ref("Theme/text/secondary"))

def add_ramp_row(parent: str, row_id: str, title: str, prefix: str, stops: list[tuple[str, str]]):
    add("node.create", {
        "type": "frame", "name": f"Ramp {title}", "parent": ref(parent),
        "width": 1384, "height": 84,
        "props": {"fill": "none", "layout": "vertical", "gap": 8, "sizingH": "fixed", "sizingV": "hug"},
    }, row_id)
    add_text(row_id, title, 13, "SemiBold", var_ref("Theme/text/secondary"))
    grid_id = f"{row_id}_grid"
    add("node.create", {
        "type": "frame", "name": f"{title} Swatches", "parent": ref(row_id),
        "width": 1384, "height": 64,
        "props": {"fill": "none", "layout": "horizontal", "gap": 10, "sizingH": "fixed", "sizingV": "hug"},
    }, grid_id)
    for stop, hx in stops:
        card_id = f"{row_id}_{stop}".replace("-", "_")
        add("node.create", {
            "type": "frame", "name": f"{prefix}/{stop}", "parent": ref(grid_id),
            "width": 104, "height": 68,
            "props": {
                "fill": var_ref("Theme/bg/surface"),
                "stroke": var_ref("Theme/border/subtle"),
                "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 6,
                "layout": "vertical", "padding": 6, "gap": 4,
                "sizingH": "fixed", "sizingV": "hug",
            },
        }, card_id)
        add("node.create", {
            "type": "rectangle", "name": "Swatch", "parent": ref(card_id),
            "width": 92, "height": 32,
            "props": {"fill": var_ref(f"Primitives/{prefix}/{stop}"), "cornerRadius": 4},
        })
        add_text(card_id, f"{stop}", 11, "SemiBold", var_ref("Theme/text/primary"))
        add_text(card_id, hx, 11, "Regular", var_ref("Theme/text/muted"), "JetBrains Mono")


add_ramp_row("b1", "r_amber", "Amber (Light Accent)", "amber", list(AMBER.items()))
add_ramp_row("b1", "r_amber_dim", "Amber-Dim (Dark Accent, -8% Sat)", "amber-dim", list(AMBER_DIM.items()))
add_ramp_row("b1", "r_neutral", "Warm Neutral Surface", "neutral", list(NEUTRAL.items()))
add_ramp_row("b1", "r_sections", "Section-Type Registry (User-Set Type -> Color)", "section", list(SECTIONS.items()))

# Board 2: Semantic Theme Comparison (Dark vs Light)
add("node.create", {
    "type": "frame", "name": "Board 2 — Semantic Theme Modes (Dark vs Light)",
    "x": 80, "y": 860, "width": 1440, "height": 540,
    "props": {
        "fill": var_ref("Theme/bg/base"),
        "stroke": var_ref("Theme/border/subtle"),
        "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 10,
        "layout": "vertical", "padding": 28, "gap": 18,
        "sizingH": "fixed", "sizingV": "hug",
    },
}, "b2")
add_text("b2", "02 · Semantic Theme Tokens (Dark Default vs Light Parity)", 24, "Bold")
add_text("b2", "Control UI switches via Theme mode; display/* canvas tokens remain black in both modes (Preview == Output).", 13, "Regular", var_ref("Theme/text/secondary"))

add("node.create", {
    "type": "frame", "name": "Theme Compare Row", "parent": ref("b2"),
    "width": 1384, "height": 380,
    "props": {"fill": "none", "layout": "horizontal", "gap": 24, "sizingH": "fixed", "sizingV": "hug"},
}, "b2_row")

for mode_key, label_txt in [("Dark", "Dark Theme (Default — Booth Mode)"), ("Light", "Light Theme (Daylight Parity)")]:
    box_id = f"b2_{mode_key.lower()}"
    add("node.create", {
        "type": "frame", "name": f"Theme Preview — {mode_key}", "parent": ref("b2_row"),
        "width": 680, "height": 380,
        "props": {
            "fill": var_ref("Theme/bg/canvas"),
            "stroke": var_ref("Theme/border/default"),
            "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 8,
            "layout": "vertical", "padding": 20, "gap": 14,
            "sizingH": "fixed", "sizingV": "fixed",
        },
    }, box_id)
    if mode_key == "Light":
        add("variable.setMode", {"ids": [ref(box_id)], "collection": "Theme", "mode": "Light"})
    add_text(box_id, label_txt, 16, "SemiBold", var_ref("Theme/text/primary"))

    # Surface card inside mode preview
    surf_id = f"{box_id}_surf"
    add("node.create", {
        "type": "frame", "name": "Surface Sample", "parent": ref(box_id),
        "width": 640, "height": 120,
        "props": {
            "fill": var_ref("Theme/bg/surface"),
            "stroke": var_ref("Theme/border/default"),
            "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 6,
            "layout": "horizontal", "padding": 16, "gap": 16, "crossAlign": "center",
            "sizingH": "fixed", "sizingV": "hug",
        },
    }, surf_id)
    # Accent button sample
    btn_id = f"{box_id}_btn"
    add("node.create", {
        "type": "frame", "name": "Primary Action", "parent": ref(surf_id),
        "width": 140, "height": 34,
        "props": {
            "fill": var_ref("Theme/accent/default"),
            "cornerRadius": 6, "layout": "horizontal", "padding": [8, 14, 8, 14],
            "mainAlign": "center", "crossAlign": "center", "sizingH": "hug", "sizingV": "hug",
        },
    }, btn_id)
    add_text(btn_id, "Present Live", 13, "SemiBold", var_ref("Theme/text/on-accent"))

    # Status pills
    for st_name, fg_tok, bg_tok in [
        ("Connected", "Theme/success/fg", "Theme/success/bg"),
        ("Transcode", "Theme/warning/fg", "Theme/warning/bg"),
        ("Missing", "Theme/danger/fg", "Theme/danger/bg"),
    ]:
        pill_id = f"{box_id}_{st_name.lower()}"
        add("node.create", {
            "type": "frame", "name": st_name, "parent": ref(surf_id),
            "width": 80, "height": 26,
            "props": {
                "fill": var_ref(bg_tok), "cornerRadius": 9999,
                "layout": "horizontal", "padding": [4, 10, 4, 10],
                "mainAlign": "center", "crossAlign": "center", "sizingH": "hug", "sizingV": "hug",
            },
        }, pill_id)
        add_text(pill_id, st_name, 12, "Medium", var_ref(fg_tok))

    # Theme-independent Output Canvas specimen
    disp_id = f"{box_id}_disp"
    add("node.create", {
        "type": "frame", "name": "Display Canvas (Theme-Independent)", "parent": ref(box_id),
        "width": 640, "height": 170,
        "props": {
            "fill": var_ref("Theme/display/bg"),
            "stroke": var_ref("Theme/border/strong"),
            "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 6,
            "layout": "vertical", "padding": 20, "gap": 8,
            "mainAlign": "center", "crossAlign": "center",
            "sizingH": "fixed", "sizingV": "fixed",
        },
    }, disp_id)
    add_text(disp_id, "Amazing grace, how sweet the sound", 24, "Bold", var_ref("Theme/display/text"))
    add_text(disp_id, "display/bg & display/text stay immutable across Dark & Light UI themes", 12, "Regular", var_ref("Theme/display/text-muted"))

# Board 3: Bundled Offline Font Suite & Scale
add("node.create", {
    "type": "frame", "name": "Board 3 — Bundled Offline Font Suite & Studio Scale",
    "x": 1600, "y": 80, "width": 760, "height": 1160,
    "props": {
        "fill": var_ref("Theme/bg/base"),
        "stroke": var_ref("Theme/border/subtle"),
        "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 10,
        "layout": "vertical", "padding": 28, "gap": 18,
        "sizingH": "fixed", "sizingV": "hug",
    },
}, "b3")
add_text("b3", "03 · Bundled Offline Fonts & Scale", 24, "Bold")
add_text("b3", "Shipped in resources/fonts/ so every sanctuary renders identically offline.", 13, "Regular", var_ref("Theme/text/secondary"))

FONT_SAMPLES = [
    ("Inter", "family/ui — Control UI & Default Lyrics", "The quick brown fox · Amazing Grace (12345)", 18, "SemiBold"),
    ("Noto Sans", "family/sans-alt — Broad Script Fallback", "Kasih setia-Mu · Kejadian 1:1 (Indonesian/Global)", 18, "Regular"),
    ("Lora", "family/serif — Scripture & Liturgy", "In the beginning was the Word — John 1:1", 20, "Regular"),
    ("Playfair Display", "family/serif-display — Classic Sermon Titles", "Sunday Morning Worship Service", 22, "Bold"),
    ("Montserrat", "family/display — Modern Worship Headers", "WELCOME HOME · THIS SUNDAY", 20, "Bold"),
    ("Bebas Neue", "family/condensed — Condensed Announcements", "YOUTH NIGHT · FRIDAY 7:00 PM", 24, "Regular"),
    ("JetBrains Mono", "family/mono — Stage Clocks & Chords", "04:30  10:42:15  [G] [D/F#] [Em7] [Cadd9]", 16, "Medium"),
]
for idx, (fam, role, sample, sz, st) in enumerate(FONT_SAMPLES):
    fc = f"b3_f{idx}"
    add("node.create", {
        "type": "frame", "name": f"Font — {fam}", "parent": ref("b3"),
        "width": 704, "height": 90,
        "props": {
            "fill": var_ref("Theme/bg/surface"),
            "stroke": var_ref("Theme/border/subtle"),
            "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 6,
            "layout": "vertical", "padding": 14, "gap": 6,
            "sizingH": "fixed", "sizingV": "hug",
        },
    }, fc)
    add_text(fc, f"{fam}  ·  {role}", 12, "Medium", var_ref("Theme/accent/hover"))
    add_text(fc, sample, sz, st, var_ref("Theme/text/primary"), fam)

# Scale & Spacing tokens card
add("node.create", {
    "type": "frame", "name": "Spacing & Radius Scale", "parent": ref("b3"),
    "width": 704, "height": 220,
    "props": {
        "fill": var_ref("Theme/bg/surface"),
        "stroke": var_ref("Theme/border/subtle"),
        "strokeWeight": 1, "strokeAlign": "inside", "cornerRadius": 6,
        "layout": "vertical", "padding": 16, "gap": 10,
        "sizingH": "fixed", "sizingV": "hug",
    },
}, "b3_sc")
add_text("b3_sc", "Spacing Rhythm (px) & Studio Radii", 14, "SemiBold")
for sp in [4, 8, 12, 16, 24, 32, 48, 64]:
    row = f"b3_sp_{sp}"
    add("node.create", {
        "type": "frame", "name": f"sp-{sp}", "parent": ref("b3_sc"),
        "width": 660, "height": 18,
        "props": {"fill": "none", "layout": "horizontal", "gap": 12, "crossAlign": "center", "sizingH": "fixed", "sizingV": "hug"},
    }, row)
    add_text(row, f"{sp:2d}px", 12, "Medium", var_ref("Theme/text/secondary"), "JetBrains Mono", width=44)
    add("node.create", {
        "type": "rectangle", "name": f"bar-{sp}", "parent": ref(row),
        "width": max(sp * 6, 8), "height": 10,
        "props": {"fill": var_ref("Theme/accent/default"), "cornerRadius": 2},
    })

out_path = Path("design/scripts/01-tokens.json")
out_path.write_text(json.dumps(cmds, indent=2), encoding="utf-8")
print(f"Wrote {len(cmds)} commands to {out_path}")
