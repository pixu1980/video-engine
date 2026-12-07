# Handoff — 2026-12-06, 22:08Z

Where this stands for whoever picks it up next, including a future me with no memory of tonight.

## State on disk

| | |
| --- | --- |
| `docs/plans/_electron-app.md` | **0 open**, 44 ticked. WS1-WS8 plus WS9-T1 (the guardrail fold) are done. |
| `docs/plans/security.md` | **5 open**: S6 (fetched text in the agent loop), S7 (dependency verification), S10 (trust boundary page), S8 (monitor payload ceiling), S9 (artifact permissions). S1, S2, S3, S4, S5 and S11 are closed. |
| Suite | **157 node + 45 pytest**, `both suites green on a still tree` (`tests/run.mjs`, one Electron broker, ~21 s). Last run: `artifacts/logs/s5-gate-2026-12-06T22-11-51-297Z.log`, mtime 22:12:14Z. |
| Sidecar machinery | watcher pid in `watch.pid`; `turn.json`, `idle-state.json`, `report-integrity.json` (41 reports sealed), `artifacts/logs/` |

## How to resume

1. `node docs/sidecar/watch.mjs --detach` if it is not running (lock in `watch.pid`).
2. Read `STATUS.md` for the cycle index and `reports/` for the evidence.
3. Every test run goes through `docs/sidecar/run-bg.mjs <label> -- <command>` (detached, logged) and takes
   `tools/busy.mjs`; `docs/sidecar/tests.mjs` is the windowless selection.
4. The next named item is **S6** (fetched text reaching an agent that runs commands — the same class as
   `__proto__`, one layer up), to be taken only with budget for its gate. If the batch runs out, the gate is the
   reviewer's to run. S5's audit and closure are in `reports/2026-12-06T2208Z-s5-audit.md`.

## The five rules that survived the night

1. **Name the tree you measured** (`MANDATE.md` §8): record id, `TZ=UTC stat`, and for any `grep` claim also
   `pwd` and the exact command. Four reds tonight were reads that predated writes by about a minute.
2. **A tick is a hand-written markdown edit** with its proof paragraph. `rule_tool_next` writes the plan file
   and can write the wrong line: never call it with `complete: true`, and re-read the plan after any tool call.
3. **One Python entry point**, both halves always run, aggregated exit status, and `tests/run.mjs` fingerprints
   the tree so a run over a moving tree says so and exits 1.
4. **One chat at a time**: `turn.json` (derived from the peer's activity, its lock and its declared `intent: …
   hold N min`) plus `tools/busy.mjs` (claimed, `BUSY_OWNER`, stale by pid or age). Take the lock only while you
   hold the turn.
5. **Audit before building**: three of tonight's items were already satisfied when they were written (WS1-T1.1,
   S11's 4.1/4.2, S4). Check the tree against the plan line before spending a cycle.

## What the sidecar's evidence trail is for

Every report in `reports/` names the record id and mtimes it measured, so a claim can be re-run instead of
argued with. `report-integrity.json` seals each one: the watcher logs `REPORT CHANGED` with both hashes, which is
how two overwritten reports were caught and restored tonight.

The one line worth carrying forward: four rules told both sides what to do, and a single lock refusal — the
sidecar's `tests/run.mjs --node-only` refused because the peer's run was in flight — proved the rules were
unnecessary. The mechanism that remembers nothing is the one that worked.
