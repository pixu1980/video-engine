# Styles (runtime themes)

| theme | look | when to use it |
|---|---|---|
| `institutional` (default for exams) | ivory paper, institutional blue + gold, serif titles | law lessons, authoritative and sober tone |
| `blackboard` | green blackboard, chalk, hand-drawn stroke | informal review, "explaining at the board" |
| `cut-paper` | cut paper, solid offset shadows, warm colors | friendly explainers, historical topics |
| `sketchbook` | dotted notebook, "vibrating" hand lines | notes, light concept maps |
| `risograph` | risograph print: fluo pink + blue, grain, misregistration | social shorts with strong personality |
| `cross-hatch` | engraving/hatching, serif, dark red | history of institutions, Constitution |
| `dark-tech` | dark, grid, cyan/magenta, glow | IT, digital public administration, code |

Each theme is a JSON file in `engine/themes/<name>.json`, listed in `engine/themes/index.json` and validated by
`schemas/theme.schema.json`. The runtime fetches them at boot, so a page needs an http origin (`render.mjs --serve`).

Preview all themes at once: open `engine/themes/preview.html` from any local http server. It draws one sample
frame per theme, each with its own runtime instance.

Spot changes: `themeOverrides: { accent: '#0B6E4F', fontTitle: 'Cambria, serif' }`.

## Building a style from a reference (image or video)
1. Look at the reference (Read on the image; for a video: `contact_sheet.py ref.mp4 --n 16`).
2. Extract: palette (background, ink, 1–2 accents, ok/error colors), typography (serif/sans/hand, weight),
   texture (paper, grain, grid, none), container shape (radius, border, kind of shadow),
   motion language (pop/elastic entrances vs slow fades; cut rhythm).
3. Add the theme as `engine/themes/my-style.json`, or inline in `scenes.js`:
```js
JSV.themes.myStyle = Object.assign({}, JSV.themes.institutional, {
  bg: '#..', bg2: '#..', ink: '#..', accent: '#..', accent2: '#..', texture: 'grain', shadow: 'paper', rough: false, radius: 4,
});
JSV.defineVideo({ theme: 'myStyle', ... });
```
   texture: `paper | fibers | grain | chalk | dots | grid | hatch | none` · shadow: `soft | paper | misreg | glow | hatch | none` · `rough: true` = hand-drawn edges.
4. Render 3 frames (`--still`) and compare them side by side with the reference before going on.
5. Copy the *composition and the aesthetic*, never logos, characters or copyrighted texts of the reference.

## Fonts
The render uses the fonts installed on Windows (Segoe UI, Georgia, Segoe Print, Arial Black, Consolas, Trebuchet MS).
For a custom font: put the .woff2/.ttf in `<project>/assets/` and add this at the top of `scenes.js`:
```js
const f = new FontFace('Titillium', 'url(assets/TitilliumWeb-Bold.ttf)'); document.fonts.add(f); f.load();
```
then `themeOverrides: { fontTitle: 'Titillium, sans-serif' }` (the runtime waits for `document.fonts.ready`).
