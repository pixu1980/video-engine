# ui audit

- **Role**: ui v2
- **Date**: 2026-12-08
- **Scope**: Audit, review and plan as specialist persona: ui occupiamoci della UI di questo prodotto e crea un piano di sviluppo che poi potrà essere implementato dall'altra chat, l'obiettivo è mutuare la grafica che c'era prima in quella route /monitor per gestire tutto quello che abbiamo implementato finora

Status: `complete`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Evidence only: the commands this run executed with their measured values, the files it read,
the sources it consulted. No opinions - those belong in the review.

## Evidence

| What was measured | How | Result |
| ----------------- | --- | ------ |
| Stylesheet size | `wc -l app/renderer/app.css` | 232 lines in one file |
| Layers declared | `head -1 app/renderer/app.css` | `@layer base, components;` - no utilities layer |
| App tokens | `grep -oE '\--[a-z-]+:' app/renderer/app.css` | 5 tokens: --bg --panel --line --fg --dim |
| Monitor tokens | `grep -oE '\--[a-z-]+:' dashboard/index.html` | 12 tokens: adds --faint --ok --run --warn --err --acc --mono |
| Shared tokens | `comm -12` of the two lists | 5 of 5 app tokens exist in the monitor |
| App dim contrast | WCAG luminance, `#8b95a7` on `#0b0c0e` | 6.48:1 - passes AA |
| Monitor dim contrast | WCAG luminance, `#6b767c` on `#0a0c0d` and on panel `#0f1214` | 4.21:1 and 4.04:1 - fails AA for body text |
| Monitor faint contrast | WCAG luminance, `#3a4246` on `#0a0c0d` | 1.91:1 - decoration only |
| Monitor status colors | WCAG luminance on `#0a0c0d` | ok 10.99:1, run 9.78:1, warn 11.11:1, err 6.56:1 |
| CSS data-part selectors | `grep -oE '\[data-part="[a-z-]+"\]' app/renderer/app.css` | 22 distinct values |
| JS data-part emitters | `grep -rhoE "part: '[a-z-]+'" app/renderer` | 17 values, two of them do not match the CSS: `screen-facts`, `project-list` |
| Orphan CSS selectors | `comm -23` of CSS values minus emitters | facts, projects, card-unused - no emitter for any of them |
| Monitor rule violations | `grep -o 'class="' dashboard/index.html` | 92 class attributes |
| Monitor inline styles | `grep -o 'style="' dashboard/index.html` | 5 |
| Monitor element mix | `grep -o '<div'`, `grep -o '<section'` | 58 div, 8 section |
| Monitor tables | count of `<table>`, `<caption>`, `scope=` | 2 tables, 0 caption, 0 scope |
| Active screen marker | `sed -n 64,72p app/renderer/app.js` | `current.disabled = position === active` |
| ARIA current | `grep -c 'aria-current' app/renderer/app.js` | 0 |
| Focus indicator | `grep -c 'focus-visible' app/renderer/app.css` | 0 |
| Live region | `grep -c 'aria-live' app/renderer/index.html` | 0 |
| Routes served | `grep -nE "pathname ===" dashboard/server.mjs` | `/` and `/api/state` only - no `/monitor` |
| Monitor path in the page | `sed -n 6p`, `sed -n 88p` dashboard/index.html | title `video-gen · monitor`, brand `/monitor` |
| Monitor sections | `sed -n 96,106p dashboard/index.html` | projects, now, processes, claude activity, tokens |
| App screens | `sed -n 20p app/renderer/app.js` | projects, brief, script, sources, render, review |
| CSP of the app | `sed -n 6p app/renderer/index.html` | `connect-src 'none'` - the renderer cannot call the dashboard server |

## Files read

- `dashboard/index.html` (252 lines), `dashboard/server.mjs:765-818`.
- `app/renderer/index.html` (20), `app/renderer/app.css` (232), `app/renderer/app.js` (81).
- `app/renderer/screens/shared.js`, `projects.js`, `sources.js`, `review.js`.
- `tests/node/app-gate.test.mjs`, `screens.test.mjs`, `player-markup.test.mjs`.

## Web sources consulted

None this run. The thresholds are WCAG 2.2 AA from `rule-styleguide-a11y`: 4.5:1 for body text,
3:1 for large text and for the focus ring.
