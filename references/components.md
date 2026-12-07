# API - runtime and components

## Structure of `scenes.js`
```js
const { C } = JSV;
JSV.defineVideo({
  width: 1920, height: 1080, fps: 30,     // short: 1080x1920
  duration: 'audio',                       // or seconds; 'audio' = words.json duration + tail (0.6)
  tail: 0.8,
  theme: 'institutional',                  // see styles.md ; themeOverrides: { accent: '#..' }
  audio: 'audio/voice.mp3',                // only for the --serve ?play preview
  images: { logo: 'assets/logo.png' },
  transition: 0.35,                        // cross-fade between scenes (s); per scene: transition: 0
  scenes: [
    { id: 'intro', start: 0, draw(ctx, S) { ... } },
    { id: 'rule', start: '@articolo novantasette', end: 40, note: '...', draw(ctx, S) { ... } },
  ],                                       // end optional = start of the next scene
  overlays: [(ctx, S) => C.captions(ctx, S), (ctx, S) => C.progress(ctx, S)],
  background: (ctx, S) => {...},           // optional: replaces the theme background
});
```

## The `S` object passed to `draw`
| field | meaning |
|---|---|
| `S.t` / `S.lt` | global / scene-local time (s) |
| `S.dur`, `S.p` | scene duration, progress 0..1 |
| `S.W`, `S.H`, `S.vertical` | logical dimensions |
| `S.theme` | colors/fonts: `bg bg2 ink muted accent accent2 ok bad card cardInk marker font fontTitle fontMono` |
| `S.T(x)` | converts a local number or `'@phrase'` into local seconds |
| `S.pr(at, d=0.6, easing='outCubic')` | animation progress 0..1 |
| `S.rng()` | deterministic random (seed per scene) |
| `S.boil(fps)` | integer that changes `fps` times/s (hand-drawn effect) |
| `S.words` | content of words.json |
| `S.img.key` | preloaded image |
| `JSV.cue('phrase', {n, end, offset})` | global time of a spoken phrase |
| `JSV.ease.*` | linear inQuad outQuad inOutQuad outCubic inOutCubic outQuint outBack outElastic |

`at` in the components accepts a number (seconds local to the scene) **or** `'@phrase'`.

## Components (`C.name(ctx, S, opts)`)
| component | main options | teaching use |
|---|---|---|
| `title` | kicker, title, subtitle, at, y, size | lesson opening |
| `chapter` | num, title, subtitle, at | chapter change |
| `text` | text, x, y, w, size, weight, family('font'/'fontTitle'), align, color, mode('words'/'fade'/'type'/'none'), at, dur, lh | any text; returns `{h}` |
| `layout` | like text, without drawing | measure heights before laying out |
| `bullets` | items[str or {text,at,marker,color,dim}], x,y,w, size, step, marker('num'/'dot'/'check'/'cross') | lists, requirements |
| `norm` | ref, text, title, x,y,w, at, size | **legal quotation** |
| `callout` | text, label, kind('info'/'warning'/'ok'), icon, x,y,w, at | exam trap, note |
| `map` | nodes[{id,label,x,y,kind('root'/'node'/'leaf'/'ok'/'bad'),w,at,highlight}], edges[{from,to,label,at,curve,dash}], step | concept maps (x,y = node center) |
| `flow` | steps[{label,sub,at,num}], x,y,w, dir('h'/'v'), step, highlightLast | procedures, phases |
| `pyramid` | levels[{label,sub,at,color,highlight}], x(center), y, w, h | hierarchy of sources |
| `timeline` | events[{date,label,at}], x,y,w (or h when vertical), dir | legal history, deadlines |
| `quiz` | question, options[], optionsAt[] (cue per option), correct, label, countdown(s), countdownAt, revealAt, explanation, ref, y - with `revealAt` and no `countdown` the countdown fills the pause between the last option and the reveal | multiple-choice quiz; returns `{revealAt}` |
| `badge` | text, x,y, align, fill, color, size, at | labels, references |
| `icon` | name(check cross warning doc scale building person clock book bulb question gavel calendar), x,y(center), size, color, at | |
| `arrow` | x1,y1,x2,y2, at, d, curve, color, width, dash | connections |
| `underline` / `marker` | x,y,w,(h), at, d, color | emphasis on already drawn text |
| `counter` | from,to, x,y, at, d, prefix, suffix, size | numbers (days, percentages) |
| `image` | key, x,y,w,h, fit('contain'/'cover'), at | logos, photos, screenshots |
| `panel` | x,y,w,h, fill, stroke, shadow, radius | container in the theme style |
| `lowerThird` | title, sub, at, dur/until | speaker name, source |
| `captions` | y, size, maxChars, bg, activeColor | karaoke captions (from words.json) |
| `progress` | top, h, chapters[times or '@phrase'] | progress bar |
| `brand` | text, top | channel brand |

Helpers: `C.alpha(ctx, a, fn)`, `C.pop(ctx, cx, cy, scale, fn)`, `C.rrect`, `C.hexA(hex, a)`, `C.mix(h1, h2, p)`, `C.font(theme, size, weight, family)`, `C.roughLine/roughRect`.

## Useful patterns
```js
// Element that appears when it is said and disappears afterwards
const a = S.pr('@buon andamento', 0.5) * (1 - S.pr('@imparzialità', 0.4));
C.alpha(ctx, a, () => C.icon(ctx, S, { name: 'check', x: 1600, y: 500, p: 1 }));

// Vertical layout with measured heights
let y = 200;
y += C.text(ctx, S, { text: 'Title', x: 120, y, size: 64 }).h + 40;
y += C.norm(ctx, S, { ref: 'Art. 3 L. 241/90', text: '...', x: 120, y, w: 1680, at: 1 }).h + 40;

// Custom component (at the bottom of scenes.js)
C.myThing = (ctx, S, o) => { const p = S.pr(o.at, 0.6); /* draw with ctx */ };
```

## Animated mind map + camera (`engine/mindmap.js`)
Load it with `include: ['mindmap.js']`. Horizontal tree (root on the left, curved branches, one color per branch,
a ">" button that turns as the children open); branches widen as they open, the camera zooms and pans.
```js
const MAP = { at: 0.4, tree: { label: 'L. 241/1990', ref: 'procedimento', open: '@sette capitoli', children: [
  { id: 'participation', label: 'Partecipazione', ref: 'artt. 7-13', open: '@comunicazione di avvio', children: [...] } ] },
  camera: [ { at: 0, fit: 'root', zoom: 1.7 }, { at: '@sette capitoli', fit: 'all', d: 1.8 }, { at: '@partecipazione', fit: 'participation' } ],
  focus:  [ { at: '@partecipazione', id: 'participation' }, { at: '@riepilogo', id: null } ],
  view: { x: 90, y: 70, w: 1740, h: 880 } };   // screen area to use (e.g. keep the avatar corner free)
JSV.defineVideo({ include: ['mindmap.js'], sfx: () => C.mindmapSfx(MAP, 0), scenes: [{ start: 0, draw(ctx, S) { C.mindmap(ctx, S, MAP); } }] });
```
- A node's `open` = when its children appear (a cue on the phrase); without `open` they open by themselves 0.6 s after the parent; `open: false` = never.
- `fit`: `'all'`, `'root'`, an id (node + children; `deep: true` = the whole branch) or a list of ids. The framing is computed
  on the layout at the end of the movement (`fitAt` to force it). `maxZoom` (default 1.7) avoids blurry close-ups.
- The overview with every branch open makes the text small: use it as a passing shot (2-3 s); the reading happens in the zooms
  on the branches. For a close-up on a leaf frame the parent too (`fit: ['parent', 'leaf']`).
- `C.camera(ctx, S, {keys: [{at, x, y, zoom, d}]}, () => {...})` = the same camera for any other drawing.
- `C.mindmapSfx(MAP, sceneStart)` = sound events (pop on nodes, whoosh on movements) computed from the same times, for `sfx.py`.
- Full example, without voice: `examples/mindmap/`.

## Validating a scene outside `compile.mjs`

`schemas/scene.schema.json` points at `schemas/components.json` for shared definitions. A `validate`
call without that document throws instead of reporting an error:

```js
import fs from 'node:fs';
import { validate } from '../schemas/validate.mjs';

const scene = JSON.parse(fs.readFileSync('schemas/scene.schema.json', 'utf8'));
const components = JSON.parse(fs.readFileSync('schemas/components.json', 'utf8'));

validate(spec, scene, { 'components.json': components });
```

The third argument is the document map, and `$ref` resolves through it. Without it the failure is
`unresolved $ref components.json#/$defs/time`, which reads like a broken schema rather than a missing
argument.
