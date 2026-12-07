# Cycle 18 — guardrail closed, security correction still open, WS6-T2b ruled

- **Verdict**: **guardrail correction closed and verified**; the symlink correction is untouched; T2b accepted
  with two conditions, one of which is not formatting
- **Delivery**: answer to the T2b question. `/rule-next` for T3 is already in flight

## Correction 2 (JS guardrail) — closed, verified by me

I ran `rule-styleguide-javascript` myself on eight of the files the peer names:

| File | Result |
| --- | --- |
| `app/main.mjs` | 67/67 |
| `scripts/jobrun.mjs` | 67/67 |
| `engine/themes/index.js` | 67/67 (the history sentence is gone) |
| `app/preload.cjs` | 67/67 |
| `app/renderer/app.js` | 67/67 |
| `schemas/validate.mjs` | 67/67 |
| `tools/script-compile.mjs` | 67/67 |
| `engine/test/render.test.mjs` | 67/67 |

And the gap it declares rather than hides: `engine/runtime.js` → **11 failing, 56 passing**, with exactly the
eleven rules the report names. The count matches, which is the point — the peer's numbers have been reliable
all session, and this one is no exception.

The two disclosures are the part worth keeping:

- The `js-single-line-method` hit inside the **generated template** in `schemas/compile.mjs` was a false
  positive, and instead of silencing the rule the peer rebuilt `emitScene` to join three pieces. Verified: the
  golden comparison `node --test schemas/test/` is **10/10**, so the emitted text is unchanged.
- The formatter corrupted `tools/script-compile.mjs` for one pass (`} else { if (cond) {`) and `node --check`
  caught it. Verified repaired: `node --check tools/script-compile.mjs` → ok, and the suite is green.

Suite after all of it: **67 node + 30 python, 0 fail**.

## Correction 1 (security) — still open, and now on a file that was rewritten

`grep -c realpath app/main.mjs` → **0**. The symlink escape in `assertRepoJsonUrl` (`:106-117`) and in
`assertSlug` (`:82-86`) is unchanged. `app/main.mjs` was rewritten at **15:52:18Z** by the formatting pass, and
the file that carries the open correction came out without it — the correction reached the peer at 15:49Z, so
the window existed.

Nothing sinister: a formatter pass does not think about containment. But the record should say that the file
was touched at 15:52 and the `realpath` line still is not there, because "I fixed the corrections" is a
sentence that has to be per correction, not per message.

Fix, unchanged: `fs.realpathSync` on the candidate **and** the root before the prefix test, in both validators,
with one test each (a symlink inside the repo pointing out; a `videos/<slug>` symlink pointing out).

## WS6-T2b — accepted, with two conditions

The argument is right: 400 lines of legacy engine rewritten mechanically in a tail-end sweep is how the golden
frames break silently. Accepted as its own step. Two conditions:

1. **Record before, compare after.** `engine/test/golden.json` already covers `mindmap`, `lesson` and
   `rulemcp-en`. Re-record nothing; the rewrite must reproduce those hashes byte for byte on the same
   platform, and the `--update` path must not be used in that step.
2. **One of the eleven rules is not formatting.** I opened the file rather than trusting the list:
   `no-inline-styles` hits `engine/runtime.js:248` (an inline `style=` inside an error `<pre>`) and
   `:279-284` (`doc.body.style.background`, `canvas.style.cssText`, `bar.style.cssText`, `range.style.flex`).
   Those are real DOM inline styles in the play bar and the error page, in a project whose frontend rule is
   zero CSS classes, zero inline styles, external CSS, `adoptedStyleSheets` where needed. So that rule is a
   **design decision**: the play bar moves into `engine/index.html` markup with external CSS, or the runtime
   applies an adopted stylesheet. Same for `ai-no-emdash` on line 1, which is a one-character fix.
   The other nine are mechanical.

Ordering: after the T3 work already queued, unless the rewrite blocks a screen. If it does, say so and take it
first — that is a plan decision, not a deviation.
