# Handoff 02 - the UI redesigned, and what is left of it

Branch: `main`, three commits ahead of `origin/main`, working tree clean. Date: 2026-12-08.

Range: `v0.3.0..b10076c` (4 commits, 3 of them mine and unpushed).
Last full gate: `b10076c` -> 301 node, 301 pass, 0 fail; 57 pytest; lint 0; "both suites green, lint clean, on a still tree".

## What landed since the last handoff

| commit | what it did |
| --- | --- |
| `9e29c71` | 0.3.0 tagged here, draft release created by the workflow (first time its CI-only half ran) |
| `97bbaf5` | the sidecar's record of the release |
| `44900ad` | design tokens for two themes, sidebar shell, project cards with real titles and dates |
| `8ecb91c` | project previews, and a click that opens the project in Review |
| `b10076c` | Monitor and Review rebuilt as dashboards, frames open in a dialog |

The owner rejected the first UI port as unusable. The measurement agreed: the screen printed slugs and "no job" while every project has a title, a length, a state and a date.

## State of the six plans

All at zero open boxes: `_electron-app`, `oss`, `security`, `architect`, `privacy`, `_ui-monitor`.
`docs/plans/ui.md` is kept as the record of the ui trio, not deleted.

## CI

- Green on `4391c8a` and `9e29c71`.
- Red on `97bbaf5`, and the cause is not code: `render (macos-latest)` printed *"The job was not acquired by Runner of type hosted"* after 15 minutes. An infrastructure queue, not a defect.
- **The three UI commits are unpushed, so no CI run exists for them.** That is the first thing the next session should fix or verify.

## Open items, in the order I would take them

1. **Push and read CI on `b10076c`.** The app gate now walks a painted Monitor gallery and a seven-screen nav; that has never run on Linux.
2. **Brief, Script and Sources** in the new language: two-column forms, a save state a person can see, sources with license and lawful basis side by side. They still use the old layout inside the new shell.
3. **Render**: the job queue with a readable event log instead of a raw `<pre>`.
4. The English promos have no storyboard on disk, so their cards say "No preview yet". Rendering their stills is a command (`node scripts/render.mjs videos/decanter-promo-en --still scenes`), not a code change. Four projects: `decanter-promo-en`, `dout-promo-en`, `outscribe-promo-en`, `romajs-promo-en`.
5. There is no CI badge, and the rule that forbade one has expired. Changing it is a decision, not an edit: `readme.test.mjs` forbids `actions/workflows/*/badge.svg`, and the inverse cannot be checked from the tree alone.

## Rules earned across the two sessions

1. A tick without a gate is an assertion; a tick with a gate and no commit hash is a claim nobody can check.
2. A plan closes on the number it was closed with. `290` did not close a plan that ended at `294`.
3. Two implementations of one rule drift. One scan, one token set, one lightbox.
4. A gate that extracts nothing passes for the wrong reason. Every extractor needs a minimum-count canary.
5. Assert on the payload, not on the fields you thought of. Three times a named-field assertion missed the leak.
6. The harness must fail at the cause: a test that says `'error' !== 'done'` costs a runner round trip every time.
7. Never `head` a result you are about to make a completeness claim from, and never count with a substring when the assertion has a pattern.
8. A write that preserves bytes but not mtime is still a touch; an original is evidence, a copy is a view.

### Resume Prompt

```text
Read docs/handoff/02-ui-redesign.md and resume from "Open items".

Repo: /Users/emilianopisu/Projects/pixu1980/apps/video-engine, branch main, tree clean at b10076c, three commits ahead of origin/main (unpushed, so unmeasured by CI).

State to trust, do not re-derive:
- suite: node tests/run.mjs -> 301 node, 57 pytest, lint 0, "both suites green, lint clean, on a still tree".
- plans: all six at zero. docs/plans/ui.md is kept as the trio record, not deleted.
- tags: v0.1.0 6748f48, v0.2.0 9abf676, v0.3.0 9e29c71. Do not move any of them.
- CI: last green run is 9e29c71. 97bbaf5 failed on "The job was not acquired by Runner of type hosted" on macos-latest: infrastructure, not code.

Protocol:
1. intent over intercom (video-engine-sidecar), read docs/sidecar/turn.json, then BUSY_OWNER=worker node tools/busy.mjs run -- <command>.
2. work, gate green, commit with -s, then tick with the short hash in the text. One subject per commit.
3. A commit that touches two concerns is two commits.
4. docs/plans/plan-of-plans.md moves in the same edit as any tick; tests/node/plan-sync.test.mjs enforces it.

Step one: push main and read CI on b10076c. Then Brief, Script and Sources in the shell's language: two-column forms, a visible save state, license and lawful basis side by side. Render gets the job queue and a readable event log after that.
```
