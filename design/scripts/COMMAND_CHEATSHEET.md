# FigCraft CLI Command Cheatsheet (Verified from `figcraft-cli 0.18.1`)

## Invocation & Sandbox Rules
- Binary inside workspace: `.\.tools\figcraft-cli.exe`
- **Important sandbox rule**: `run_command` in a sandbox can write to a scratch directory outside the repo (`<scratch_dir>`) cleanly, whereas direct file writes to `design\` from `run_command` may hit sandbox ACLs. Always use `write_file` to save `.py` / `.json` files in `design/scripts/`, and output `.figcraft` / `.png` test artifacts into `<scratch_dir>\<slice>\` when running `figcraft-cli` in the sandbox!
- Run script on base file:
  `.\.tools\figcraft-cli.exe run --in design\presenting-app.figcraft design\scripts\<slice>.json --out <scratch_dir>\<slice>.figcraft`
- Render page PNG:
  `.\.tools\figcraft-cli.exe render <scratch_dir>\<slice>.figcraft --page "<Page Name>" -o <scratch_dir>\<slice>.png --scale 1`
- Export specific frame PNG:
  `.\.tools\figcraft-cli.exe export <scratch_dir>\<slice>.figcraft --page "<Page Name>" --node "<Frame Name>" -o <scratch_dir>\<frame>.png --scale 1`
  *(Note: `--node "<Name>"` matches the first layer with that name, which can hit a text label instead of a frame; prefer MCP `screenshot` by node ID or pass the numeric node ID when layer names repeat.)*

## Script Format & Step References
- Script is a JSON array: `[{"command": "...", "as": "optionalName", "params": {...}}, ...]`
- Reference earlier step's `id`: `{"$ref": "optionalName"}` (or `{"$ref": "optionalName", "field": "ids/0"}`).
- **Strict validation**: Any unknown param key or bad `$ref` aborts and rolls back the entire script.

## Page Navigation
Pages in `design/presenting-app.figcraft` (0-based indices — verify via `page.list` if unsure):
- Index `0`: `"01 Tokens & Typography"`
- Index `1`: `"02 Primitives"`
- Index `2`: `"03 Workspace Panels"`
- Index `3`: `"04 Screens"`

Switch page at the top of your script:
```json
{"command": "page.select", "params": {"index": 1}}
```
*(Note: `page.select` accepts `id` or `index`, NOT `name`!)*
Set page background color:
```json
{"command": "page.setBackground", "params": {"color": "#14120E"}}
```

## Creating Layers
- **Frame / Component / Rectangle / Ellipse / Line / Vector**:
  ```json
  {
    "command": "node.create",
    "as": "card",
    "params": {
      "type": "frame",
      "name": "Card",
      "x": 100,
      "y": 100,
      "width": 320,
      "height": 200,
      "parent": {"$ref": "parentFrame"},
      "props": {
        "fill": {"$var": "Theme/bg/surface"},
        "stroke": {"$var": "Theme/border/default"},
        "strokeWeight": 1,
        "strokeAlign": "inside",
        "cornerRadius": 6,
        "clip": true,
        "layout": "vertical",
        "padding": 12,
        "gap": 8,
        "mainAlign": "min",
        "crossAlign": "min",
        "sizingH": "fixed",
        "sizingV": "hug"
      }
    }
  }
  ```
- **Text Layer** (**CRITICAL**: headless default fill is `#000000` — ALWAYS pass `"fill"` inside `props`!):
  ```json
  {
    "command": "node.create",
    "params": {
      "type": "text",
      "parent": {"$ref": "card"},
      "name": "Label",
      "text": "Amazing Grace",
      "props": {
        "fill": {"$var": "Theme/text/primary"},
        "fontFamily": "Inter",
        "fontStyle": "Medium",
        "fontSize": 13,
        "lineHeight": "140%",
        "textAutoResize": "widthAndHeight"
      }
    }
  }
  ```
  - For fixed-width wrapping text: set `"width": 220` and `"textAutoResize": "height"`.
  - Valid `fontStyle` values: `"Regular"`, `"Medium"`, `"SemiBold"`, `"Bold"`, `"Italic"`.
  - Valid `textAlign`: `"left"`, `"center"`, `"right"`, `"justified"`.

## Variable Binding & Modes
- Bind fill or stroke inline in `props`:
  `"fill": {"$var": "Theme/bg/surface"}`
  `"stroke": {"$var": "Theme/border/default"}`
  `"fill": "none"` or `null` for transparent/no paint.
- Bind any other property via `variable.bind`:
  `{"command": "variable.bind", "params": {"ids": [{"$ref": "node"}], "field": "opacity", "variable": "..."}}`
- Switch a top-level frame to Light mode:
  `{"command": "variable.setMode", "params": {"ids": [{"$ref": "screen"}], "collection": "Theme", "mode": "Light"}}`
- Gradients in `fills` / `fill`:
  `"fills": [{"type": "linearGradient", "stops": ["#1E1B15", "#0D0B08"]}]`
- Drop shadow effects:
  `"effects": [{"type": "dropShadow", "color": "#00000080", "offset": [0, 8], "radius": 24}]`

## Auto-Layout Rules (No Overlapping / No Refusals)
- `layout`: `"horizontal"` | `"vertical"` | `"grid"` | `null`
- `padding`: integer or `[top, right, bottom, left]`
- `mainAlign`: `"min"` | `"center"` | `"max"` | `"spaceBetween"` | `"spaceAround"` | `"spaceEvenly"`
- `crossAlign`: `"min"` | `"center"` | `"max"` | `"baseline"`
- **CRITICAL**: Never set `sizingH: "fill"` on a child if its horizontal parent has `sizingH: "hug"`, and never set `sizingV: "fill"` on a child if its vertical parent has `sizingV: "hug"`. Give the parent an explicit `width`/`height` with `"fixed"` sizing along that axis first!
- Inside auto-layout frames, omit `x`/`y` on children (or only set `"absolute": true` when floating badges/overlays).

## Components & Variants
- Build each variant as a `component` node (via `node.create` with `"type": "component"`, named `"Prop=Value, Prop2=Value2"` — e.g. `"Variant=Primary, State=Default"`).
- Group variant components into a Component Set:
  ```json
  {
    "command": "component.combineVariants",
    "as": "btnSet",
    "params": {"ids": [{"$ref": "v1"}, {"$ref": "v2"}]}
  }
  ```
- Rename the resulting component set & arrange cleanly in a grid/wrap frame or at `(x, y)` on `"02 Primitives"`:
  ```json
  {
    "command": "node.set",
    "params": {
      "ids": [{"$ref": "btnSet"}],
      "props": {"name": "Button", "x": 120, "y": 140}
    }
  }
  ```
- Note: Wrap/label each Component Set inside a titled documentation card OR keep Component Sets as top-level / cleanly named nodes so `codeConnect.import` finds exact names (`"Button"`, `"IconButton"`, `"Toggle"`, `"Checkbox"`, `"Radio"`, `"Spinner"`, `"Divider"`, `"Badge"`, `"Chip"`, `"Card"`, `"TextInput"`, `"Textarea"`, `"NumberInput"`, `"Tabs"`, `"Tooltip"`, `"ContextMenu"`, `"Menubar"`, `"Select"`, `"Slider"`, `"EmptyState"`, `"Modal"`, `"ToastHost"`).

## Developer Handoff Status
- Top-level frames on `"04 Screens"` can carry `"devStatus": "readyForDev"` in `props`.
