# Handoff 01 - engine, shell, security and identity

Branch: `main`. Range: `5deca34..HEAD`, nine commits, 2026-12-07.
Suite at handoff: `node tests/run.mjs` -> 157 node, 45 pytest, verdict "both suites green on a still tree" (log `o1-gate-2026-12-07T03-06-17-157Z.log`, run by the sidecar under the lock).

## What landed tonight

Nine commits, one per concern, each signed off:

| commit | scope | plan lines |
| --- | --- | --- |
| `ae97e8b` | oss identity: NOTICE, LICENSE, README, package.json | WS1-T1 (O1) |
| `1ed239e` | engine as a module, themes, Electron shell, token and headers | WS1, WS3, WS6-T1/T2/T2b |
| `a50c132` | scene, brief, script and source schemas with the hardening pass | WS2, WS4, WS7-T1 |
| `5157791` | jobrun, fetch-source, voices, guardrail fold | WS5, WS7-T2, WS9 |
| `8a70550` | dashboard: artifacts only, 500 with an id | S2, S5 |
| `6d81757` | one runner for both suites, one Electron broker, plan-sync | WS8, ADR 012 |
| `249bdd6` | ADRs, contracts, plan index and the audit trios | docs |
| `8c9c99a` | promo projects and English asset names | examples |
| `5c8b9c6` | SKILL.md, profiles, references, voices catalogue | skill |

Working tree clean at handoff.

## Plan state

- `docs/plans/_electron-app.md`: 0 open, 44 done.
- `docs/plans/security.md`: 5 open - S6 (fetched text in the agent loop), S7, S10, S8, S9.
- `docs/plans/oss.md`: 11 open - O2 (contribution path) and O3 (release) not started; O1 done.
- `docs/plans/plan-of-plans.md`: index counts match their plans, `tests/node/plan-sync.test.mjs` 4/4.

## Rules earned tonight, worth keeping

1. A tick without a gate is an assertion. Every tick carries the gate command and its number.
2. Every tick carries a commit hash. `[x] ... — commit a1b2c3d` is a citation; without the hash it is a claim.
3. One Electron process for the whole suite (`tests/node/_app.mjs` over a private socket). Fifteen launches became one.
4. `tests/run.mjs` refuses a moving tree: a run that overlaps an edit is not a measurement.
5. The turn token (`docs/sidecar/turn.json`) orders phases; `tools/busy.mjs` orders runs. Silence is not idleness.
6. An audit needs the committed state, not the running tree: `git show HEAD:<file>`. Locally it refused; upstream it never did.
7. A read is a snapshot. Four times tonight a peer read a file a minute before it was written. `stat` plus a re-read settles it.

## Open technical debt

- S6, S7, S10, S8, S9 in `docs/plans/security.md`, in that order, S6 first.
- O2 and O3 in `docs/plans/oss.md`: `CONTRIBUTING.md` with commands copied word for word from `SKILL.md`, the Covenant 2.1 text verbatim, issue and PR templates, a DCO check in CI, then `version`/`license`/`repository`/`bugs` (never `engines`: the manifest guardrail forbids it), `CHANGELOG.md`, `tools/changelog.mjs` and a release workflow whose GitHub half is CI-only.
- `README.md` 65/67 and `NOTICE` 66/67 on `ai-english-only-prose` and `ai-plain-sentence-length`: adopted prose, cited not rewritten.

## Next session, first step

Take S6 (WS2-T4) with `intent: security S6, hold 25 min`, read the token, take the lock, audit the sub-items against `git show HEAD:`, implement only the gap, run `node tests/run.mjs` under the lock, commit, then tick with the hash.

### Resume Prompt

```text
Read docs/handoff/01-engine-shell-security-identity.md and resume from its "Next session, first step".

Repo: /Users/emilianopisu/Projects/pixu1980/apps/video-engine, branch main, working tree clean at commit 5c8b9c6.

State to trust, not re-derive:
- suite: node tests/run.mjs -> 157 node, 45 pytest, "both suites green on a still tree" (broker serves app scenarios; no window appears).
- plans: _electron-app.md 0 open; security.md 5 open (S6, S7, S10, S8, S9); oss.md 11 open (O2, O3 unstarted).
- guardrails: rule_tool_check on every touched file, 67/67 expected; markdown 66/67 acceptable on adopted prose, with the number quoted.

Protocol:
1. intent over intercom (video-engine-sidecar), then read docs/sidecar/turn.json, then BUSY_OWNER=worker node tools/busy.mjs run -- <command>.
2. work, gate green, commit with -s, then tick the plan line with the hash in the text.
3. plan-of-plans.md count moves in the same edit as the tick; tests/node/plan-sync.test.mjs enforces it.

Step one: S6, WS2-T4, fetched text entering the agent loop. Audit the sub-items against git show HEAD: first, implement only the gap, then the gate and the commit.
```
