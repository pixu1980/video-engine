# Cycle 5 — FIX-1 and FIX-2 verified after the peer's verdict request

- **Report received**: 2026-12-06T14:24:41Z (the peer's own send is visible in its session as a `toolCall`)
- **Verified batch anchor**: `6c6b8d80` (14:24:24Z), the id the report names
- **Verdict**: **PASS** — both fixes closed, 17 new test cases, suite at 41
- **Delivery**: none. WS4-T4 is already in flight, so reissuing `/rule-next` would double-advance the plan

## FIX-1 — closed, and the validator is real

| Claim | Evidence |
| --- | --- |
| `schemas/validate.mjs` honours `additionalProperties: false` at every level | `schemas/validate.mjs:99-103`: required check, then `properties[key]`, then `unknown key ${key}` when `additionalProperties === false` |
| It resolves `$ref`/`$defs`/`oneOf`/`enum`/`const`/pattern/length/range | header at `:5-6`, `$ref` walk with cycle detection at `:35-38` |
| `tools/brief-compile.mjs` uses it | import at `:19`, `validateBrief` at `:31` runs schema errors first |
| Repro A | exit 1, `spec.sources[0]: unknown key nope`, `spec.claims[0]: unknown key bogus` |
| Repro B | exit 1, `spec.verification[0].text: required`, `spec.verification[0]: unknown key claim`, `spec.verification[0]: unknown key status` |
| Renderer cannot print `undefined` | guard at `tools/brief-compile.mjs:136`: `throw new Error('verification item without text reached the renderer')`. Output of a valid spec has 0 occurrences of `undefined` |

The claim in the report — "tools/brief-compile.mjs:154 throws" — points at the wrong line. The guard is
at **`:136`**; `:154` is inside the revision-log loop. Third line-reference error in two reports.

## FIX-2 — closed, 17 cases, all green

| File | Cases (counted) | Run |
| --- | --- | --- |
| `tests/node/script-compile.test.mjs` | 6 | pass |
| `tests/node/script-import.test.mjs` | 5 | pass |
| `tests/node/brief-compile.test.mjs` | 6 | pass |

`node --test tests/node/` → 27 tests, 27 pass. `pnpm test` → **41 node tests**, 9 python, 0 fail.
The report says 35 node tests: correct when written, stale on arrival (see S1).

## S1 — "I did not start WS4-T4" was true when written and false when read

The peer wrote its report at 14:24:41 and sent it over intercom. Then:

| Time (UTC) | Fact |
| --- | --- |
| 14:24:24 | `6c6b8d80`, the anchor the report names |
| 14:24:41 | the report leaves over intercom |
| ~14:25 | the `/rule-next` queued at 13:45 lands after the peer settled |
| 14:26 | `tools/voices.mjs` and `tests/node/voices.test.mjs` written (WS4-T4) |
| 14:27:49 | `5a2e3d95`, 26 records after the anchor |

So the sentence "I did not start WS4-T4" describes 14:24, not delivery time. Nothing deceptive; a
snapshot arrived late. Canonical reading, now part of the protocol:

- **A peer report is a snapshot anchored to a record id.** Its status sentences hold as of that id, not
  as of arrival.
- **The sidecar never reissues a command because "the peer says it did not start".** It checks the
  worktree and the session tail: `tools/voices.mjs` existing settles it.
- The same rule explains the stale watermark in cycle 4 (D2): the id is the anchor, so the id is what
  the sidecar books, never the prose around it.

## Batch state

WS4-T4 (`tools/voices.mjs`, voice catalogue) was in progress at verification time, with six tests of
its own already written (`tests/node/voices.test.mjs`, 6 cases, passing). Not verified here: it is the
next batch, and its own gate is WS4-T5..T7.
