# Owner decisions

Answers given by the owner in the sidecar interviews. They override the plan documents; the sidecar
reports against them and never re-litigates them without new evidence.

## 2026-12-06 — cycle 1

| # | Decision | Consequence for the other chat |
| --- | --- | --- |
| B2 | **Injectable loader.** Fetch stays inside the runtime, but the Electron renderer takes an adapter through the preload: ADR 003 keeps its "UI from local files" decision and themes load through the adapter, not through a network origin. | `loadThemes` must accept an injected `fetch`/loader. Land before WS6, not now. |
| B1 | **Implement it.** `engine/themes/index.js` lands with real validation of the 7 theme files against `schemas/theme.schema.json`, so WS3-T1 becomes true instead of ticked. | Part of the B1/B2 block, before WS6. |
| B3 | **Everything travels through the outbox.** This chat writes `docs/sidecar/outbox.md`, the other chat reads it and executes the prompt. The sidecar never runs a git write itself. | Commits (with DCO, ADR 009) are an outbox instruction to the other chat, not a sidecar action. |
| N1-N6 | **One correction block**, not scattered notes. | Delivered with the next `/rule-next`, see the outbox. |
| Delivery | `/rule-next` goes to the outbox with the N-fixes only. B1/B2/B3 stay in the backlog until the workstream that needs them. | Cycle 2 scope: WS4 plus N1-N6. |

## 2026-12-06 — cycle 3 (WS4-T1..T3)

| # | Decision | Consequence |
| --- | --- | --- |
| B1-3 | **Override the FAIL**: `/rule-next` is delivered even though `brief-compile` violates ADR 007. The fix travels as a binding correction block ahead of the command. | Precedent from cycle 2, now explicit: a blocking finding can ride with the command when the owner says so. Recorded, not silent. |
| F1-3 | **Tests now**, not at the WS4-T7 gate: one test file per WS4 tool, run by `pnpm test`. | Part of the same binding block. |
| F2-3 | The 11:29-12:28 writes (`watch.mjs` lock/wake, `MANDATE.md`, `STATUS.md`, `config.json`, `brief-compile.mjs`, `brief.schema.json`) came from the peer in a turn its session file does not record. | Kept as improvements, but an untracked writer stays an anomaly: the next cycle that sees unexplained mtimes reports it again. |

### Backlog (blocked on the workstream that needs them)

### Backlog (blocked on the workstream that needs them)
| Item | Must land before |
| --- | --- |
| B1 + B2: `engine/themes/index.js`, schema validation, injectable loader | WS6 (Electron shell) |
| Commit the WS1-WS3 worktree through an outbox instruction, DCO signed | first public release |

## 2026-12-06 — cycle 16/17, tree identity

| # | Decision | Consequence |
| --- | --- | --- |
| T-1 | A verdict names the tree it measured: the peer's record id plus `stat` mtimes per file. | Added as `MANDATE.md` §8, proposed by the peer after I called a stale report "false". Both sides quote `stat`, never memory. |
| B2-2 | B2 (injectable theme loader through the preload) stays with WS6-T2. | Accepted because the guarantee is checkable and checked: `app/main.mjs` loads only `app/renderer/index.html` and `grep -rn "engine/" app/` is empty, so the engine cannot load before B2 lands. |

## 2026-12-06 — the token is the gate, not the Host

| # | Decision | Provenance |
| --- | --- | --- |
| S2-1 | **Token only, no Host allowlist.** The local servers authenticate with the per-run token; they do not validate the `Host` header. The residual risk (DNS rebinding) is accepted and written in `docs/contracts/trust-boundaries.md`. | Owner, stated to the peer on 2026-12-06 ("tenere token only e fare in modo che anche sidecar comprenda la scelta"), reported here second-hand. |
| S2-2 | The status for a missing or wrong token is **401**, because `docs/plans/security.md:42` (WS1-T2.4) says 401. A 403 would need a plan edit first. | Plan, as the acceptance criteria. |

Consequence for this sidecar: the requirement "refuse a spoofed Host" is withdrawn. A test asserting it
would be a red row for a policy the owner declined, so the peer wrote it, watched `Host: evil.example` answer
200 with a valid token, and removed it — which is the correct handling and is recorded here so it is not
re-litigated.

## 2026-12-06 — the order for the next three steps

| # | Decision | Why |
| --- | --- | --- |
| SEQ-1 | **oss O1 + O2 + O3 first** (identity, contribution path, release), as one batch | they are the gates of the first public release and they touch the same files: LICENSE, README, NOTICE, CONTRIBUTING, package.json, CHANGELOG |
| SEQ-2 | **security S6 second** (fetched text reaching an agent that runs commands) | the most serious of the five security items left |
| SEQ-3 | **audit of the trio plans last**, done by the sidecar | architect 12 / privacy 10 / oss 12 open, and at least two of the "high" ones (architect F1, F10) are already satisfied by the delivered engine. The audit is the reviewer's work, not a build step |

## 2026-12-07 — a tick requires a commit

| # | Decision | Why |
| --- | --- | --- |
| C-1 | **Every ticked plan line gets a commit in the same change.** Order: work → gate → commit → tick, and the tick text carries the short hash. | Owner's instruction, 2026-12-07. A tick is a claim that something exists; a commit is the proof that it exists somewhere other than one worktree. |
| C-2 | Conventional Commits with DCO: `git commit -s`, `type(scope): subject`. The repo already enforces the shape in `.husky/commit-msg` via `rule-mcp commit-lint`. | ADR 009. The hook is the mechanism; no rule needs writing for it. |
| C-3 | `git add` only the paths the task owns, never `git add -A`: 97 paths are in flight and most belong to other workstreams. | One commit per plan line, not one commit per night. |
| C-4 | The sidecar's transient state stays out of git: `docs/sidecar/artifacts/logs/`, `runs/`, `watch.pid`, `idle-state.json`, `turn.json`, `report-integrity.json`. The reports, `MANDATE.md`, `STATUS.md`, `decisions.md`, `HANDOFF.md` and the scripts are worth committing. | A pid file is not an artefact; a report is. |
