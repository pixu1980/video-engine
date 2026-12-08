# ui plan

- **Role**: ui v2
- **Date**: 2026-12-08
- **Audit date**: 2026-12-08
- **Scope**: Audit, review and plan as specialist persona: ui occupiamoci della UI di questo prodotto e crea un piano di sviluppo che poi potrà essere implementato dall'altra chat, l'obiettivo è mutuare la grafica che c'era prima in quella route /monitor per gestire tutto quello che abbiamo implementato finora

Status: `open` - 9 findings, 19 steps.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Steps re-derived from the open findings in [the review](../reviews/ui.md) on every run, worst
first, grouped into one workstream per severity. Mark an executed step or sub-step with `[x]` -
the next sync keeps the mark while its finding stays open. This file is deleted by the run that
finds nothing open.

## Dependency graph

```
WS1 - high
  WS2 - medium
    WS3 - low
```

Depends on: -

Feeds: -

Shared files: -

### WS1 - high

- [x] **WS1-T1 - Step 1 - U1 (high)**: Done, commit 53c3a1a. The twelve tokens live in `app/renderer/styles/_tokens.css`, imported by `app.css`, with one `:root` block; the shell gained `--faint --ok --run --warn --err --acc --mono`. One value is deliberately not ported: the monitor's `--dim #6b767c` is 4.21:1, and the app keeps `#8b95a7` at 6.48:1 — the audit row U4 is why one number differs from the page being imitated. `tests/node/tokens.test.mjs` checks the twelve names, the single `:root`, AA for every colour read as text, and that no component paints from a raw hex. The app does not carry the monitor identity. The app defines 5 tokens. The monitor defines 12, including the semantic scale and the mono font.
  - [x] **WS1-T1.1 - 1.1**: Add the seven missing tokens to `app/renderer/styles/_tokens.css`: --faint --ok --run --warn --err --acc --mono.
  - [x] **WS1-T1.2 - 1.2**: Set the legacy look values for the panel scale, and raise --dim to a value that passes AA (see U4).
  - [x] **WS1-T1.3 - 1.3**: Import the token file from `app/renderer/app.css` and keep one :root block.
- [x] **WS1-T2 - Step 2 - U2 (high)**: Closed by the renames and `tests/node/data-part-contract.test.mjs`. The gate found **eight** parts beyond the two the audit measured: three styled with no emitter (`body`, `summary`, `skip-link`) and five emitted with no rule (`blocks`, `claim-list`, `qa-failures`, `source-meta`, `source-review`). They are listed in the gate as `PENDING`, each naming WS4 or WS3 as its owner, so the debt is measured rather than hidden. Two components are unstyled. The CSS selects data-part values the JS never emits: facts vs screen-facts, projects vs project-list. A dead selector card-unused stays.
  - [ ] **WS1-T2.1 - 2.1**: Align the emitters and the selectors on one name per component; pick the data-part name from rule-styleguide-naming.
  - [ ] **WS1-T2.2 - 2.2**: Delete [data-part="card-unused"].
  - [ ] **WS1-T2.3 - 2.3**: Add a gate `tests/node/data-part-contract.test.mjs`: every data-part in the CSS is emitted by the JS or present in index.html, and the reverse.
- [x] **WS1-T3 - Step 3 - U3 (high)**: Closed: aria-current replaces disabled, every button keeps aria-controls="screen", one live region on the screen name with focus moved to the region, skip link first in the body, and the focus ring in the utilities layer. Gates: tests/node/nav-a11y.test.mjs (4 cases, source contract) and tests/node/screens.test.mjs (the running app reports one aria-current, zero disabled, six controls, one skip link, one live region). The nav marks the active screen with disabled. The current item leaves the tab order, reads as unavailable, and has no aria-current. A screen change announces nothing.
  - [ ] **WS1-T3.1 - 3.1**: Replace disabled with `aria-current="page"` on the active button, and keep the button focusable.
  - [ ] **WS1-T3.2 - 3.2**: Add `aria-live="polite"` on the screen heading, so a screen change is announced.
  - [ ] **WS1-T3.3 - 3.3**: Give each nav button a stable `aria-controls` that names the main region.

### WS2 - medium

- [ ] **WS2-T1 - Step 4 - U4 (medium)**: The legacy dim color fails AA. --dim #6b767c is 4.21:1 on --bg and 4.04:1 on --panel. --faint #3a4246 is 1.91:1 and must never carry text.
  - [ ] **WS2-T1.1 - 4.1**: Keep the app --dim value #8b95a7 or darker-on-lighter equivalent; do not port #6b767c.
  - [ ] **WS2-T1.2 - 4.2**: Write one comment over --faint: decoration only, never text.
  - [ ] **WS2-T1.3 - 4.3**: Add a gate that computes WCAG contrast from the token file for every text token pair.
- [ ] **WS2-T2 - Step 5 - U5 (medium)**: No focus indicator. `:focus-visible` appears 0 times in app.css, so a keyboard user cannot see the caret.
  - [ ] **WS2-T2.1 - 5.1**: Add one `:focus-visible` rule in the utilities layer with 2px outline and 2px offset.
  - [ ] **WS2-T2.2 - 5.2**: Assert the rule exists in the markup gate.
- [ ] **WS2-T3 - Step 6 - U6 (medium)**: One 232-line stylesheet with two layers. The contract asks 50 to 100 lines per file and a utilities layer.
  - [ ] **WS2-T3.1 - 6.1**: Split into `styles/_tokens.css`, `_base.css`, `_components.css`, `_utilities.css` and import them from `app.css`.
  - [ ] **WS2-T3.2 - 6.2**: Declare `@layer base, components, utilities` in the entry file.
- [ ] **WS2-T4 - Step 7 - U7 (medium)**: The legacy page is not a safe copy source. It holds 92 class attributes, 5 inline styles, 58 divs, and 2 tables with no caption and no scope.
  - [ ] **WS2-T4.1 - 7.1**: Translate each legacy block to semantic elements plus data-part, one block per task.
  - [ ] **WS2-T4.2 - 7.2**: Add caption and scope to every ported table.

### WS3 - low

- [ ] **WS3-T1 - Step 8 - U8 (low)**: The /monitor path does not exist. The server answers / only, while the page title and the brand name /monitor.
  - [ ] **WS3-T1.1 - 8.1**: Either serve the same page at /monitor, or drop the path word from the brand.
- [ ] **WS3-T2 - Step 9 - U9 (low)**: The monitor cannot show what the product now does: no sources license and lawful basis, no sessionText mode, no purge, export, or disclosure state.
  - [ ] **WS3-T2.1 - 9.1**: Decide the owner of each new capability: app screen or monitor page.
  - [ ] **WS3-T2.2 - 9.2**: Port the sources license and lawful basis fields, the sessionText mode switch, the purge dry run and the export into the chosen surface.
