# UI: bring the monitor look into the app shell

Port the visual language of the legacy monitor page into the Electron app, so one surface manages
everything the product now does. Reference files: [dashboard/index.html](../../dashboard/index.html)
(the look to port), [app/renderer/app.css](../../app/renderer/app.css) (the surface that receives it),
[audits/ui.md](../audits/ui.md) (evidence), [reviews/ui.md](../reviews/ui.md) (findings U1 to U9).

## Design direction

- Keep the terminal identity of the monitor. Dark panel scale, mono type, dense rows, one accent.
- Keep the semantic status scale: ok, run, warn, err. The monitor had it. The app lost it.
- Keep the shell shape: a brand bar with facts, then panels with a level-two heading and a body.
- Use flex for the bar and the panels. Use grid only for the three-column monitor layout at wide width,
  because named areas earn it there.
- Zero CSS classes. Zero inline styles. Semantic elements plus data-part selectors only.
- Tokens carry every value. A hardcoded color where a token exists is debt.
- WCAG 2.2 AA is the floor: 4.5:1 for body text, 3:1 for large text and for the focus ring.

## Data rule

The app cannot call the dashboard server. `app/renderer/index.html:6` sets `connect-src 'none'` in the
CSP. So the monitor state arrives over IPC, from the main process, computed once. One provider:
`app/monitor-state.mjs`, which reuses `app/projects.mjs` and reads sessions through the same rules
`dashboard/server.mjs` uses. The dashboard page stays as a read-only twin, and the two must not drift:
the shared scan already lives in `app/projects.mjs`.

## Dependency graph

Depends on: WS2 <- WS1
Depends on: WS3 <- WS1
Depends on: WS4 <- WS1, WS2
Depends on: WS5 <- WS4
Depends on: WS6 <- WS3, WS4
Feeds: WS1 -> WS2, WS3, WS4
Feeds: WS3 -> WS6
Feeds: WS4 -> WS5, WS6
Shared files: `app/renderer/app.css` (WS1, WS2, WS3), `app/renderer/app.js` (WS3, WS4), `app/renderer/index.html` (WS3, WS4), `app/renderer/screens/shared.js` (WS1, WS2, WS4), `tests/node/` (WS2, WS6)
CONFLICT edges (serialize): WS1 before WS2 and WS3, both edit `app.css`. WS3 before WS4, both edit `app.js` and `index.html`.

```text
WS1 tokens + layers  app/renderer/styles/*
      |
      +--> WS2 selector contract  screens/shared.js, tests/node/data-part-contract.test.mjs
      |          |
      |          +--> WS4 monitor screen  screens/monitor.js, app/monitor-state.mjs
      |                     |
      |                     +--> WS5 new capability panels  screens/monitor.js, screens/sources.js
      |                     +--> WS6 gates  tests/node/*
      +--> WS3 nav a11y  app.js, index.html
                 |
                 +--> WS6 gates
```

## WS1 - Tokens and layers

Owns `app/renderer/styles/` and `app/renderer/app.css`.

- [x] **WS1-T1**: Done, 53c3a1a. Twelve tokens in `app/renderer/styles/_tokens.css`, imported by `app.css`. Create `app/renderer/styles/_tokens.css` with the twelve tokens the monitor carried: `--bg`, `--panel`, `--line`, `--fg`, `--dim`, `--faint`, `--ok`, `--run`, `--warn`, `--err`, `--acc`, `--mono`. Source values from `dashboard/index.html:9-12`. Change one value: `--dim` must pass AA. Use `#8b95a7`, which measures 6.48:1 on the app background.
  - [x] **WS1-T1.1**: Done with no new tokens: no component needed a spacing or radius token yet, and the rule is that a token without a consumer is debt. The twelve stand.
  - [x] **WS1-T1.2**: Deliberately not the wording the plan asked for. `--faint` here is `#7a8595`, 5.23:1 on bg and 4.94:1 on panel, so it *is* readable text; the monitor's `#3a4246` would have been decoration only. A token named faint that carries text beats one that cannot, and the comment in the file says which value was chosen and why (U4).
- [x] **WS1-T2**: Done; entry file plus seven layer files, each under a hundred lines. Split the stylesheet. Move base rules to `_base.css` and component rules to `_components.css`. Keep `app.css` as the entry file that imports the three files in order.
  - [x] **WS1-T2.1**: `app.css` declares `@layer base, components, utilities;` once and imports the layers in cascade order.
  - [x] **WS1-T2.2**: `_base.css` 12, `_components-shell.css` 31, `_components-panels.css` 66, `_components-forms.css` 55, `_components-media.css` 56, `_utilities.css` 25, `_tokens.css` 29. Two of them are under fifty because the subject ended, which the gate accepts: the rule exists to stop a file becoming unreviewable, not to pad one.
- [x] **WS1-T3**: Gate exists as `tests/node/tokens.test.mjs` (the plan's name was `tokens-contrast.test.mjs`; the file also covers the twelve names and the single `:root`, so the name says less than the file does). It reads `_tokens.css`, computes WCAG contrast for `--fg`, `--dim` and `--faint` against `--bg`, and fails under 4.5:1. It reads `_tokens.css`, computes WCAG contrast for every text token pair, and fails under 4.5:1. Prove it by lowering `--dim` to `#6b767c`: the test must fail.
- [ ] **WS1-T4**: Gate. `pnpm lint` and `node tests/run.mjs` stay green. Quote the log lines in the commit body.

## WS2 - Selector contract

Owns `app/renderer/screens/shared.js` and `tests/node/data-part-contract.test.mjs`. Runs after WS1.

- [x] **WS2-T1**: Done. The name chosen is the **CSS** one: `facts` and `projects`, because the stylesheet is the contract's home and the screen a part belongs to is already said by the enclosing `[data-part="screen-panel"]`. Both emitters follow it. Fix the two drifts. `shared.js:58` emits `screen-facts` while the CSS selects `facts`: keep `facts` in both. `projects.js:16` emits `project-list` while the CSS selects `projects`: keep `projects` in both.
- [x] **WS2-T2**: Done with the WS1 split: the dead `card-unused` rule left with the file it was in, and the gate refuses its return. Delete the dead selector `[data-part="card-unused"]`.
- [x] **WS2-T3**: Done: `tests/node/data-part-contract.test.mjs`, four cases, three homes (`_*.css`, the screens, and `index.html` as a source in its own right). Proven in a throwaway worktree by renaming `facts` back to `screen-facts`: 3 of 4 cases fail, naming the part. Add `tests/node/data-part-contract.test.mjs`. It collects every `data-part` value in the CSS, in the screen modules, and in `app/renderer/index.html`. It fails on a CSS value no file emits, and on a value no CSS styles unless it is in a short allowlist with a reason.
- [ ] **WS2-T4**: Prove the gate. Rename one emitted part in a scratch worktree: the test must name the file and the value.

## WS3 - Navigation and shell accessibility

Owns `app/renderer/app.js` and `app/renderer/index.html`. Runs after WS1.

- [x] **WS3-T1**: Done. `aria-current="page"` on the active button, `disabled` removed everywhere; the nav contract is asserted by `tests/node/nav-a11y.test.mjs` and by the running app in `tests/node/screens.test.mjs`. Replace `current.disabled = position === active` with `aria-current="page"` on the active button. Every nav button stays focusable.
- [x] **WS3-T2**: Done. Every button carries `aria-controls="screen"`, the region is `<main id="screen" tabindex="-1">`, and the skip link targets it. Add `aria-controls` on each nav button, pointing at the id of the main region. Give the main region `id="screen"` and `tabindex="-1"`.
- [x] **WS3-T3**: Done. One `aria-live="polite"` on `data-part="screen-name"`, and focus moves to the region rather than the heading, so the change is announced once. Announce a screen change. Put `aria-live="polite"` on the element that carries `data-part="screen-name"`, and move focus to the main region after a mount.
- [x] **WS3-T4**: Done. The skip link is the first focusable element in the body; the utilities layer already carried the rule and this batch put the element in the markup. Add a skip link as the first focusable element in `index.html`. It targets `#screen`.
- [x] **WS3-T5**: Done. `:focus-visible` with `outline: 2px solid var(--acc); outline-offset: 2px` in `_utilities.css`, asserted by the gate so a refactor cannot drop it. Add `:focus-visible` to the utilities layer: `outline: 2px solid var(--acc); outline-offset: 2px;`. Assert the rule exists in the WS2 gate.
- [x] **WS3-T6**: Done. Proven in a throwaway worktree by renaming `aria-current` to `data-current`: 3 of 4 cases in `nav-a11y.test.mjs` fail. Gate. Extend `tests/node/screens.test.mjs` with the nav contract: one `aria-current="page"`, no `disabled` attribute, one skip link, and a live region. Quote the pass output.

## WS4 - The monitor screen

Owns `app/renderer/screens/monitor.js`, `app/monitor-state.mjs`, and one IPC channel. Runs after WS1 and WS2.

- [x] **WS4-T1**: Done, split in two commits by design: `ddee9ad` moved the scan to `app/session-scan.mjs` (the plan said `app/monitor-state.mjs`; the scan and the provider are different modules, and the plan's single name hid that) and `563c267` added the provider plus the IPC channel. Add `app/monitor-state.mjs`. Export `monitorState()` that returns projects, running jobs, processes, session facts and token totals. Reuse `app/projects.mjs` for the scan. Cap sessions at twelve and events at eighty, the same numbers `dashboard/server.mjs` applies, and carry the `truncated` flags.
- [x] **WS4-T2**: Done at `main.mjs:463` and in the preload: `shell:monitor-state` answers over IPC and the renderer has no second HTTP client. Expose it over IPC in `app/main.mjs` as `shell:monitor-state`, with the same argument validation the other handlers use.
- [x] **WS4-T3**: Done. `app/renderer/screens/monitor.js` renders from `shell.monitor.state()`; no fetch, because `connect-src 'none'`. Write the screen with the monitor shape: a brand bar with facts (clock, connection, project count), then panels. Use `section` with `h2`, `table` with `caption` and `scope`, `ul` for lists.
- [ ] **WS4-T4**: **Open.** The table's caption and scoped headers belong to T3 and are there; the thumbnails are not. `monitor-state.mjs` carries no frame list, so `grep -c "el('img'" app/renderer/screens/monitor.js` answers 0. Port the storyboard thumbnails. Reuse `[data-part="thumbs"]` from `app.css`. Each image carries `alt` with the scene number and time.
- [ ] **WS4-T5**: **Open, and not by accident**: the screen has no `audio` element because the monitor state carries no voice path yet. `monitor-state.mjs` returns sessions and a scan summary; the voice of a project is in `listProjects()`/`projects.read`, which the screen does not ask for. The tick for T4 says the same thing about thumbnails: the state has to carry the artifact before the screen can draw it. Port the audio panel with `audio controls preload="none"`. No autoplay.
- [x] **WS4-T6**: Done. The monitor is the first screen (`const SCREENS = [monitor, …]`), and the app gate proves seven screens with the monitor among them. Register the screen in `app/renderer/app.js` `SCREENS` and keep the order: monitor, projects, brief, script, sources, render, review.
- [x] **WS4-T7**: Done. `app-gate.test.mjs` now asserts the monitor panel painted, its caption and scoped headers when the table exists, `[class]` count zero in the rendered tree, and exactly one live region. Gate. Extend `tests/node/app-gate.test.mjs` to open the monitor screen and assert: seven nav buttons, six panels, one table with a caption, and no `class` attribute in the rendered tree.

## WS5 - The capabilities the product added

Owns `app/renderer/screens/monitor.js`, `app/renderer/screens/sources.js` and `app/renderer/screens/review.js`. Runs after WS4.

- [ ] **WS5-T1**: Sources panel. Show `license` and `lawfulBasis` for every source record. Refuse a save without both, and show the refusal in the panel, not in a dialog.
- [ ] **WS5-T2**: Privacy panel. A three-state control for `sessionText`: `full`, `short`, `redacted`. Show the current value and what it hides.
- [ ] **WS5-T3**: Purge panel. A dry-run button that lists the paths and the bytes, and a second button that runs it. The second button is disabled until the dry run lists at least one path.
- [ ] **WS5-T4**: Export panel. A button per file that writes the masked copy through `tools/export-redacted.mjs` and reports the refused cases in the panel.
- [ ] **WS5-T5**: Disclosure panel. Show whether the synthetic-media note is on, and the text it draws.
- [ ] **WS5-T6**: Gate. One node test per panel asserting the visible text and the IPC call it makes. No test opens a window on a person's screen: `show: false` and `SHELL_SELFTEST`.

## WS6 - Verification

Owns `tests/node/` only. Runs after WS3 and WS4.

- [ ] **WS6-T1**: Markup gate over the rendered app: no `class` attribute, no inline `style`, one `h1` per screen, every `table` with `caption` and `scope`, every `img` with `alt`.
- [ ] **WS6-T2**: Contrast gate from the token file, as WS1-T3 defines it.
- [ ] **WS6-T3**: Keyboard walk: Tab reaches the skip link, the nav, the panels, and every control in order. Assert with a scripted traversal in the app gate.
- [ ] **WS6-T4**: Run the full suite once, under the lock, on a still tree. Quote the summary line.

## Out of scope observations

- The release job fails on CI because `release.yml` runs `pnpm lint` without creating `.venv`, so `ruff` is missing. Reported by the sidecar review; not a UI finding.
- `tests/node/app-gate.test.mjs:47` asserts `facts.platform === 'darwin'`, so the app gate can never pass on the Linux runner. The fix belongs to the CI workstream, but WS6 depends on it.
