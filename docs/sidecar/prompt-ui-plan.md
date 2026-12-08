# Prompt for the worker session: implement the UI monitor plan

Paste the block below into the worker chat (Video Engine, `01a2460d`) to run the UI plan batch after batch.
It encodes the state at 2026-12-08T03:10Z, the batch protocol, and the four traps the audit measured.
The sidecar reviews each batch: gate numbers, commit, tick, plan-sync.

---

You implement `docs/plans/_ui-monitor.md`. The owner's goal: the Electron app shell must carry the look of
the legacy monitor page, and must manage everything the product now does. Evidence is `docs/audits/ui.md`,
findings are `docs/reviews/ui.md` (U1 to U9), and the dev plan is the plan file above. Read all three before
touching code.

## State at handoff

- **Landed**: `53c3a1a` created `app/renderer/styles/_tokens.css` with the 12 monitor tokens, imported by
  `app.css`. `tests/node/tokens.test.mjs` has 3 cases and passes.
- **Unticked but done in the dev plan**: `WS1-T1` (the token file) and `WS1-T3` (the contrast gate, which you
  named `tokens.test.mjs` instead of `tokens-contrast.test.mjs`). Tick both with the commit hash and the real
  file name, in the same commit that starts the next task.
- **Open next**: `WS1-T2` (`app.css` is still 227 lines, one file, layers `base, components`), then `WS2`, `WS3`,
  `WS4`, `WS5`, `WS6`.
- **Open outside the plan**: CI `not ok 69` (`tests/node/electron-ipc.test.mjs`), the renderer job that dies in
  half a second. The message now prints every collected event, so the next red run names the cause.

## Two documents, two tick systems

- `docs/plans/_ui-monitor.md` — the dev plan. Tick a **task** (`WSn-Tm`) when its work and its gate are in a
  commit. The tick carries the short hash.
- `docs/plans/ui.md` — the finding checklist, grouped by severity. A finding closes when its work lands; tick it
  in the same commit that closes the task, and cite both the hash and the file that proves it.

Never renumber. If the plan's split is wrong, change the plan file in the commit that proves why.

## Batch protocol, every time

1. Read the plan and the audit row for the task you take. Do not re-derive what the audit measured.
2. Take **one workstream** per batch. If the budget runs out, commit what is green and say where you stopped.
3. Write the gate **first**. A task without a gate that fails when its subject breaks is not done.
4. Run `pnpm lint` and `node tests/run.mjs` once, on a still tree, under `node tools/busy.mjs run --`. Quote the
   summary line in the commit body.
5. Commit `feat(ui): …` or `fix(ui): …` with `git commit -s`, `git add` only the paths the task owns.
6. Tick the task and the finding with the hash. Keep `node --test tests/node/plan-sync.test.mjs` green.
7. Report back: hash, the gate line, and the next task. No claims without the command.

## Non-negotiables for every UI commit

- Zero CSS classes. Zero inline styles. Semantic elements plus `data-part` selectors only.
- External CSS only. `@layer base, components, utilities` in the entry file. 50 to 100 lines per file.
- Tokens for every value. A hardcoded color where a token exists is debt.
- Flex for layout. `display: grid` only for named areas, subgrid, explicit placement or auto-fit tracks.
- WCAG 2.2 AA: 4.5:1 for body text, 3:1 for large text and for the focus ring.
- One `h1` per screen. Landmarks: `header`, `nav`, `main`. Every `table` has `caption` and `scope`.
  Every `img` has `alt`. No autoplay.

## The four traps the audit measured

1. **Two `data-part` pairs drift**, which leaves two components with no styles: `shared.js:58` emits
   `screen-facts` while the CSS selects `facts`; `projects.js:16` emits `project-list` while the CSS selects
   `projects`. Fix both, delete `[data-part="card-unused"]`, and add `tests/node/data-part-contract.test.mjs`
   that fails in **both** directions. Prove it by renaming one emitted part in a scratch worktree.
2. **The active screen marker is `disabled`** (`app.js:64-72`). That removes the current item from the tab order
   and reads as unavailable. Replace it with `aria-current="page"`, add `aria-controls`, put a live region on
   `data-part="screen-name"`, add a skip link, and add `:focus-visible` (`outline: 2px solid var(--acc)`,
   `outline-offset: 2px`).
3. **Do not port the monitor palette blindly.** Its `--dim #6b767c` is 4.21:1 and fails. The app keeps
   `#8b95a7` at 6.48:1. `--faint` is `#7a8595`, 5.23:1 on bg and 4.94:1 on panel. Keep those values.
4. **The renderer cannot call the dashboard server.** `app/renderer/index.html:6` sets `connect-src 'none'`.
   Monitor state arrives over IPC from a new `app/monitor-state.mjs`, which reuses `app/projects.mjs` and applies
   the same 12-session and 80-event limits with their `truncated` flags. One provider, no second HTTP client.

## Order and the two walls

`WS1` (tokens, then the split and the utilities layer) → `WS2` (selector contract) → `WS3` (nav and shell
accessibility) → `WS4` (the monitor screen) → `WS5` (sources license and basis, `sessionText` three-state, purge
dry run gating the real run, export, disclosure state) → `WS6` (markup, contrast, keyboard, one full run).

- **No `WS4` before `WS1` and `WS2`.** The monitor screen is the biggest surface; it must stand on tokens and a
  selector contract, not beside them.
- **`WS6` needs the app gate green on Linux.** That is the CI item above. Fix that first if it is still red,
  because every `WS6` gate runs through the app gate.
- `CONFLICT` edges to serialize: `WS1` before `WS2` and `WS3` (same `app.css`), `WS3` before `WS4` (same
  `app.js` and `index.html`).

## Reporting to the sidecar

After each batch, one message: the commit hash, the gate summary line, the ticked task and finding, the next
task, and anything you measured that contradicts the plan. The sidecar re-runs the gate, reads the commit, and
checks the ticks; a claim without a command is a claim it will reject.
