# Edugraphica — how the site is built

A static site for GitHub Pages with **no build step**: plain HTML, CSS and ES modules.
three.js comes from a CDN through an import map in each 3D page (pinned `three@0.147.0`).
The 3D explorer, the look and the interface come from [youngsails.org](https://youngsails.org)
(same author) and were made model-agnostic here.

## Folder map

```
index.html                 landing page: one card per microsite (from MICROSITES in config.js)
404.html                   "page not found" (root-absolute links; GitHub Pages serves it for any missing path)
CNAME, .nojekyll           GitHub Pages settings

assets/                    SHARED by every page — the single source of truth for look and behaviour
  css/tokens.css           colours, fonts, radii, spacing as CSS variables (light + dark); the only place fonts load
  css/base.css             reset + shared components: .panel .btn .tg .seg .chip .spec .callout .check, site nav, footer
  css/explorer.css         layout of 3D explorer pages
  css/article.css          layout of story / text pages
  css/landing.css          layout of the landing page
  js/core/config.js        SITE (name, owner, licences), LANGS, MICROSITES (+ their pages)
  js/core/i18n.js          language choice, string loading with English fallback, t(), applyDom()
  js/core/sitenav.js       navigation bar (site mark, microsite tabs, language menu) and the footer; loads the visitor
                           counter (GoatCounter, `SITE.goatcounter`) on edugraphica.org only
  js/explorer/             reusable 3D explorer: stage.js, registry.js, ui.js, geometry.js, explorer.js, surface.js, drawn.js,
                           loader.js (waiting picture), devtools.js, posters.js (developer panel)
  js/pages/article.js      story page renderer;  js/pages/landing.js  landing cards
  icons/, fonts/, img/     shared files
i18n/<lang>/common.json    site-wide interface words (buttons, footer, errors)

<microsite>/               one folder per topic, e.g. drazki/
  index.html               main page (for Drazki: the 3D explorer)
  site.css                 the microsite's theme: overrides tokens for this microsite only
  card.jpg                 picture on the landing page
  share.jpg                picture for social networks (1200 × 630), named in the og: tags of the pages' <head>;
                           the landing page has assets/img/share.jpg
  poster/                  pictures of the opening view, shown while the model loads (see "The waiting picture")
  model/                   3D model (parts.js = part list, <name>.js = geometry)
  i18n/<lang>/site.json    microsite name, tagline, landing-card text, tab labels
  i18n/<lang>/<ns>.json    one file per page (ship.json, history.json, story.json …)
  <page>/index.html        sub-pages (drazki/history/, drazki/story/)

documentation/             this folder (public); documentation/private/ is gitignored
tools/serve.py             local preview server (no-cache);  tools/i18n_check.py  translation checker
```

Folder names at the root that are **not** microsites: `assets`, `i18n`, `documentation`, `tools`.

## One look, three levels of styling

Every page loads, in this order:

1. `assets/css/tokens.css` + `assets/css/base.css` — the whole site.
2. One layout file — `explorer.css`, `article.css` or `landing.css`.
3. `<microsite>/site.css` — this microsite and all its sub-pages, nothing else.

To change the look of **everything**, edit the tokens. To change **one microsite** (for example its
accent colour), override tokens in its `site.css`. Pages never restyle shared components and never use
raw colours. The navigation bar and the footer are built by `sitenav.js`, so they are the same everywhere.

### The look

After the Apple Human Interface Guidelines, with our own accent (orange; brick on the thermae). The rules:

- Panels: `--radius` 10 px, `--pad` 20 px inside, all round (tighter only in the bars on phones).
- Phones (`max-width: 820px` or `max-height: 500px`): one slim bar at the top (home, tabs, language), one at the bottom
  (Parts, Info, one or two model controls, the fold button) and one line of footer. The other controls unfold from the
  bottom bar. A control stays in the folded bar with `bar: true` in `model.controls`, or class `bar` in the page's HTML.
- Titles are plain bold text: one font, one colour, sentence case. No capitals, no coloured letters.
- The site mark is `edugraphica`, all lowercase; only the accent colour divides *edu* and *graphica*.
- 3D pages: both columns have the same width (`--panel-w`) and the same height. The header row (site mark + title on
  the left, navigation on the right) is as wide as its column and `--head-h` high on both sides.
- On wide screens each side panel folds into a slim row with its name (chevron in its corner; remembered in `localStorage`, key `eg.fold`).
- Font: the visitor's system font; Bulgarian pages use Sofia Sans for its Bulgarian letterforms.
- The UI tab of the developer panel, where other styles were tried (`devui.js`, `devstyles.js`), is retired: nothing loads it.

## Text and languages

- All visible text is in JSON. English is the source and the fallback; a missing Bulgarian string shows in English.
- `?lang=bg` forces a language; the choice is saved (`localStorage` key `eg.lang`) and carried by every link.
- English pages show the Bulgarian part name in small type under each name, and Bulgarian pages show the English one (`glossFor` in config.js).
- Keys starting with `_` are notes for translators. Plurals: `{"one": "…", "other": "…"}`, chosen with `Intl.PluralRules` from `vars.n`.
- Check translations: `python tools/i18n_check.py -v`.

## The 3D explorer

A page calls

```js
startExplorer({ site: 'drazki', ns: 'ship', createModel, parts: PARTS, groups: GROUPS })
```

`createModel({ registry, M, t, lang })` builds the model and returns (see the header of `assets/js/explorer/explorer.js`):

| Field | Meaning |
|---|---|
| `root` | the THREE.Group of the model; metres; +x forward, +y up (0 = waterline), +z right (starboard) |
| `waterline` | `{x0, x1, hb[]}` footprint at the waterline, so the water is hidden inside the hull |
| `floorY`, `home` | studio floor height; home camera `{pos, target}` |
| `explode` | `false` hides the Explode button (the model takes itself apart its own way, e.g. the thermae's Floors control) |
| `stage` | options for the scene: `scale` (1 = dinghy, 4.5 = Drazki: scenery, fog, waves and shadows grow), camera `view` limits, `shadowMap`, `waterAlpha` (how opaque the sea is next to the model; default 0.56), `palette` (base sky, sea and light), `palettes` (scene colour presets; with two or more the toolbar shows swatches, names in `looks.<key>`), `scenery: false` (no default islands and clouds; the model adds its own backdrop to `stage.scenery` and recolours it with `stage.onPalette`), `ground: { y }` (a model on land, e.g. a building: no sea, a plain unlit far ground at height `y` coloured `palette.ground`; the model adds its own terrain to `stage.scenery`; the toolbar's first scene button then reads `ui.site`), `paper: true` (sky and far ground in their exact colours, no tone mapping, so a horizon equal to the page's `--stage` melts into the page), `studioDisc: false` (plain Studio floor, no disc or rings) or `{ color, r }` (a pool of that colour under the model, fading into the stage colour, no rings). A palette may also carry `drawn` (the drawn look, see below), `farGround: false` (no far ground in that look), `stageColor` (its Studio colour, over the page's `--stage`) and `swatch` (a CSS background for its button) |
| `controls` | toolbar controls the model adds: `range` (slider with a readout), `toggle`, `choice` (one of a few, joined buttons: `options: [[value, labelKey]…]`), `button` |
| `overviewKey()` | optional: which overview card to show, for a model with more than one state (the thermae: `overview` or `overviewToday`); call `ui.refreshOverview()` when it changes |
| `onSelect(id)`, `viewOf(id)` | optional: react to a selected part (the thermae open the floor where it lies); return `{pos, target}` for a part that needs its own camera view |
| `update(time, dt, state)` | animation step |
| `anchor`, `labelHidden`, `onMode`, `bindUI`, `redraw` | optional hooks (label positions, hiding labels, scene changes, UI access, repaint after fonts load) |

### The drawn look

A stage palette with `drawn: true` or `drawn: { …settings }` shows the scene as an ink-and-watercolour
drawing on paper (`assets/js/explorer/drawn.js`), after the reconstruction drawings of J.-C. Golvin. For
speculative subjects such as the thermae: a drawing says "this is how it may have looked", where a
photo-like render claims more than is known. It is a post pass: the scene renders into an off-screen buffer
that three.js treats like the screen (same shaders, so switching the look compiles nothing new), then one
full-screen shader adds ink outlines (from the depth: silhouettes and creases; from the colour, but not the
light: a roof against a wall, not a shadow edge), watercolour washes (soft value bands, uneven density,
pigment at the wash edges, the wash a little off the lines), pencil hatching in the shade and paper grain.
Settings and defaults: `DRAWN` in drawn.js; live from the console:
`edugraphica.stage.drawn.set({ inkA: .6, hatch: 0 })`. The explorer draws every frame with `stage.render()`.

A model can keep ink off what it has faded out: while `DRAWING.value` (drawn.js) is 1 it writes the fade
to alpha (1 = drawn, 0 = gone); each line takes the alpha of the nearest surface it touches. On screen alpha
must stay 1 (the canvas is see-through), so write it only through that uniform — see `fading()` in the
thermae model.

Ready-made sets are in `DRAWN_PRESETS` (drawn.js): `basic` (the model as rendered, edges in black),
`inkWash` (the defaults), `watercolour`, `pencil`. A model can use one in a palette:
`drawn: { ...DRAWN_PRESETS.pencil, paper: '#…' }`.

### Developer panel

`assets/js/core/devpanel.js` is a hideable side panel with tabs of live controls (sliders, colours,
toggles, selects, button rows, readouts, folding groups), declared as plain objects. It has no imports and
brings its own styles, so it can be reused in other projects as is: `createDevPanel({ title, hotkey,
storageKey })` → `panel.addTab({ id, label, controls, export?, import? })`. A tab with `export()` gets
**Copy** (JSON to the clipboard and the console) and **Download** (a .json file); with `import(settings)`
too it gets **Paste** (load JSON pasted in), **Open** (load a .json file) and **Save** (named sets kept in this
browser, in localStorage `<storageKey>.saved.<tab id>`, with Load and Delete). `isDevMode(key)` reads `?dev` from the
address and remembers it; `?dev=0` forgets it. It is a developer tool: its words are English only and are
not in the i18n JSON.

In the explorer, `?dev` loads it with `assets/js/explorer/devtools.js` (visitors never download either).
The backtick key (`` ` ``) or the DEV button shows and hides it.
- **Graphics**: the page's looks; the drawn presets (Basic + black edges, Ink & wash, Watercolour,
  Pencil hatch, Off); every drawn setting, the light (sun, fill, exposure, reflections, relief, sun bearing
  and height, far ground) and the surface noise. Its settings are the current look as a palette entry
  (every drawn setting included), ready to paste into the model's `stage.palettes`; loading one puts it on the
  look with that key.
- **Colour bleed** (`bleed`, `bleedPx` in drawn.js): the wash runs out under the ink into the next wash,
  darker colour into lighter, further in some places than others; the lines do not move.
- **Info**: frame rate, draw calls, triangles, shaders, buffer size, a pixel-ratio switch, the camera
  (its settings are a `home` view and the field of view; loading one moves the camera there).
Changes are live; a reload starts from the page's own looks again. The stage's `tune({ …palette keys })` applies them; it makes the sky
reflections again only when a sky key changes.

Large plain surfaces get procedural **surface noise** from `assets/js/explorer/surface.js`:
`addSurfaceNoise(material, { mottle, color, rough, wave, waveFreq, dent, dentFreq, streak, streakFreq, peel, peelFreq, peelRough })`
adds soft gloss patches, a gentle waviness of the plating and smaller dents (seen only in highlights and
reflections), faint vertical weathering streaks on upright faces, and a fine orange peel that turns into roughness when it is smaller than a pixel. It is computed in the shader from the mesh's
own coordinates (no textures, no UVs). Add `?noise=0` to the address to compare without it;
`window.edugraphica.noise.value` (0…1) changes it live.

Register every mesh with `registry.add(parent, partId, object, options)`. Each part gets its own
material copies, so it can glow when selected and fade when another part is selected. Part ids must
match the keys under `parts` in the model's strings. A material with `userData.cut = '<key>'` is
clipped by the planes the model passes to `registry.setCut({ <key>: planes })` — this is how the
Drazki cutaway works. Keep the number of planes the same when the cut is closed (planes that clip
nothing), so switching it on and off never rebuilds the shaders.

**Exploded view.** Each part moves by its `off` from `parts.js`. `registry.setSpread([x, y, z])` adds a
radial move: every object also moves by that share of its own distance from the model's centre (Drazki:
20 % along the length), so the parts open fore and aft, not only upward. A part with `split: true` has a
copy on each side (two guns, two boats): each direct child of its object moves on its own, and `off[2]`
sends it out to its own side. `spread: 0` keeps a part out of the radial move (hull, decks, details that
ride on their parent).

**Speed.** Most of the load time is compiling shaders, and every shader counts: on a computer that has
not seen the page before, each one costs a few tenths of a second, and one built in the middle of a frame
costs far more. So the explorer compiles, in one batch before the first frame, only the shaders of what is
visible (`precompile` in `explorer.js`); the hidden groups (studio floor, cutaway, people) follow one at a
time in idle moments after the first view is on screen. Keep the number of different shaders low: surface
noise settings are uniforms, so all noisy materials share a shader. Things that change the shader of every
material — adding or removing fog or lights, changing the number of clipping planes — would force a
rebuild; change their values instead (the Studio pushes the fog out of reach rather than removing it).
Drazki hides everything below decks outside the cutaway (parts with `inside: true` and the inside face of
the hull plating). To test a first visit, make every shader new: add a random comment to
`THREE.ShaderChunk.common` before the model starts (the browser keeps compiled shaders between visits).

**The waiting picture.** While the model loads, `loader.js` shows a picture of the opening view that starts
very blurred and gets sharper; then the real view takes its place at the same size. The page needs
`<div id="loading" data-poster="poster/">` and the `loader.js` script tag in front of its own script. Building the model blocks the
page for seconds, so the picture is not blurred live: `poster/` has the sharp picture and three blurred steps
of it, for wide and tall screens (8 .webp files), and only their opacity is animated. The pace follows the last load on
this computer (localStorage `eg.load.<microsite>`; 10 s on a first visit). The token `--loading` in `site.css` is the
colour shown before the picture arrives.
**Make the pictures again when the model, its start look or its `home` view changes:** open the page with `?dev`, reload,
Info → Loading pictures → Download, and put the 8 files in `<microsite>/poster/`.

## Adding a microsite

1. Create `<id>/` with `index.html` (copy `drazki/index.html`; change the imports, `site` and `ns`), `site.css`, `card.jpg`,
   and the pictures in `poster/` once the model is ready.
2. Add `<id>/i18n/en/site.json` (name, tagline, card, nav) and one JSON per page; then the Bulgarian files.
3. Add the microsite to `MICROSITES` in `assets/js/core/config.js` with its pages. The landing page and the tabs update by themselves.
4. Run `python tools/i18n_check.py` and test through `python tools/serve.py`.

## Running locally

```bash
python tools/serve.py 8130
```

Open <http://127.0.0.1:8130/>. Pages use ES modules and load JSON, so they do not work from `file://`.
Debug handle on 3D pages: `window.edugraphica` (stage, registry, model, state, ui).

### Unselected parts, drawn patterns

- By default the unselected parts turn see-through. A building needs the opposite: `registry.setGhost(colour, fn?)`
  keeps them solid and takes their colour away; `fn(on)` lets the model's own extras follow. Materials with
  `userData.keepColor` (water) keep theirs.
- `addSurfacePattern(material, { key, glsl })` (surface.js) draws a model's own pattern on the surface: the thermae's
  brick bands, dressed blocks and roof tiles. Call it after `addSurfaceNoise`; each `key` is one more shader.

### Cut faces

Two methods, used together in the thermae model:

- **Stencil caps** (in `thermae/model/thermae.js`, "CUT FACES") for closed solids — walls, floors, slabs:
  for each cutting plane the solids are drawn once more, invisibly, counting the faces behind the plane
  (back +1, front −1); where the count is not zero a lit face is drawn on the plane itself. The cut shows
  the wall's full thickness, sits exactly on the plane, and nothing flickers. The solids are `FrontSide`.
- **`addCutCap(material, colour)`** (surface.js) for open shells such as vaults: their inside (back faces)
  takes the cut colour, still lit. The material must be `DoubleSide`. It shares the surface-noise shader
  hook, so the part registry keeps it on its material copies.

Overlapping solids are fine for the stencil count; a solid that is not closed would leave stray caps.
