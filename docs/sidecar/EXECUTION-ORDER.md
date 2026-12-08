# Execution order to zero — all five plans

Owner instruction, 2026-12-07: **finish the plan of plans.** 38 items open across four plans
(`_electron-app.md` is at 0). This file is the order and the batching rule; it is not a second plan.

## The rule for every batch

**name → audit → build only the gap → gate → commit → tick with the hash → sidecar verifies.**

The audit step is not optional: of the five trio items checked so far, four were already satisfied by delivered
work (architect F1, F10, F12, F2 — see `reports/2026-12-07T0322Z-trio-audit-slice1.md`). A batch that skips the
audit re-derives work that exists.

## Order

### 1. oss — 11 open (release gates; the most externally visible)

| Item | Why here |
| --- | --- |
| WS1-T2 O2 contribution path | **in progress**: the Covenant text is at `artifacts/contributor-covenant-2.1.md` |
| WS1-T3 O3 release: version, tag, CHANGELOG, workflow | after O2: the release notes need the contribution rules to exist |
| WS2-T3 O5 license metadata | one field in `package.json`, decided by O1's outcome |
| WS2-T1 O12 orchestration gap | the same class as security S11, already proven worth doing |
| WS2-T2 O4 README sells the project | prose, no code risk |
| WS2-T4 O6 ADR reachability | links from README to the 12 accepted ADRs |
| WS2-T5 O7 funding | one file or a documented decision |
| WS2-T6 O8 trademark policy | policy prose over the RuleMCP name |
| WS3-T1 O10 dependency licenses | a table, one pass over the lockfile |
| WS3-T2 O11 skill metadata | touches `SKILL.md`, where the identity residue also lives |
| WS3-T3 O9 demo GIF provenance | one paragraph |

### 2. security — 5 open (the only plan with real holes left)

| Item | Why here |
| --- | --- |
| WS2-T4 S6 fetched text into the agent loop | highest severity of the five: the same class as `__proto__`, one layer up |
| WS2-T5 S7 dependency verification | follow-on from S6 |
| WS3-T1 S10 trust boundary documented | partly written already in `docs/contracts/trust-boundaries.md` |
| WS3-T2 S8 monitor payload ceiling | `/api/state` unbounded |
| WS3-T3 S9 artifact permissions | default umask on voice audio and renders |

### 3. architect — 12 open (audit first; most are ghosts)

Verified satisfied so far: F1 (module), F10 (tests), F12 (source/artifact/analysis), F2 (scene schema).
**Likely satisfied, to confirm before building**: F3 (job API — `scripts/jobrun.mjs` and the job protocol exist),
F4 (themes as JSON), F5 (voice catalogue — `tools/voices.mjs` and `voices.json`), F6 (script/brief schemas),
F7 (`tts_lib.py` extracted), F11 (lint, CI, dead functions — ruff, eslint, `ci.yml`, `onepole_lp`/`saw` removed).
**Probably real**: F8 (dashboard concerns), F9 (Windows font path).

### 4. privacy — 10 open (real decisions, some already half-done)

**Likely satisfied**: F6 (both servers open to any local caller — the per-run token landed as security S2),
F5 (scraped content provenance — source records and `fetch-source` exist).
**Probably real**: F1 (monitor republishes prompt text), F2 (retention and erasure — ADR 005 says a purge command
exists and none does), F3 (outbound transfers), F4 (AI disclosure), F7 (personal data in derived paths),
F9 (privacy documentation), F10 (kill switches), F8 (orchestration gap — same class as O12).

## What the sidecar does at each step

- re-runs the gate the peer quotes, from its own shell, on a quiet tree;
- checks the commit: `git log -1 --format='%h %s%n%b'` — plan line named, `Signed-off-by` present;
- checks the tick carries the hash and that `plan-of-plans.md` moved in the same commit (`plan-sync` 4/4);
- writes one report per batch and seals it.
