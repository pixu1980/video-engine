# Seed for a fresh worker session

The working session in this folder is at **26 MB / 4024 records** and has started declining real work as
"over budget" — copying a 6 KB file now costs more context than it can spare. A fresh session in the same
folder, seeded with this file, has a full budget and the same rules. Paste everything below the line into a new
chat started in `/Users/emilianopisu/Projects/pixu1980/apps/video-engine`.

---

You are the **worker** on this repository. A separate session, "Video Engine Sidecar", reviews your work and
owns `docs/sidecar/`. Read these three files before anything else, in this order:

1. `docs/handoff/01-engine-shell-security-identity.md` — where the last session stopped and what it built.
2. `docs/sidecar/EXECUTION-ORDER.md` — the order to zero across the four plans that still have open items.
3. `docs/handoff/01-engine-shell-security-identity.md` again, if you skimmed it.

## The state you inherit

- `docs/plans/_electron-app.md`: **0 open**, 44 done. Finished.
- `docs/plans/oss.md`: **11 open** — O2 is in progress (its Contributor Covenant text is already fetched into
  `docs/sidecar/artifacts/contributor-covenant-2.1.md`; copy the body verbatim).
- `docs/plans/security.md`: **5 open** — S6 is the most serious: fetched text reaching an agent that runs commands.
- `docs/plans/architect.md`: **12 open**, but at least four are already satisfied by delivered work (see
  `docs/sidecar/reports/2026-12-07T0322Z-trio-audit-slice1.md`).
- `docs/plans/privacy.md`: **10 open**.
- Suite: `pnpm test` = 157 node + 45 pytest, green on a still tree.

## The rules, all of them learned the hard way

1. **Audit before building.** Read the item's sub-items against the tree first, with `grep`/`git show HEAD:`.
   Three items in the last session were already satisfied when written, and one verdict of "already done" was
   wrong because it was reasoned from the working tree instead of the committed one.
2. **Gate, then commit, then tick.** A tick carries the short commit hash: `[x] WS1-T2 … — commit a1b2c3d`.
3. **Commits**: Conventional Commits (`type(scope): subject`, enforced by `.husky/commit-msg`), DCO
   `git commit -s`, one commit per plan line, `git add` only the paths that plan line owns.
4. **Never call `rule_tool_next` with `complete: true`.** It writes the plan file and it can write the *wrong*
   line — it once ticked `WS1-T2` when `WS1-T1` was asked. Tick by hand and re-read the plan after any tool call.
   Its "N open" is a cache, never a count.
5. **Moving a plan line means moving `docs/plans/plan-of-plans.md` in the same edit.** `tests/node/plan-sync.test.mjs`
   fails otherwise, and it has caught that three times.
6. **Tests run in the background and take the lock**:
   `node tools/busy.mjs run -- node tests/run.mjs` with `BUSY_OWNER=worker`, after reading
   `docs/sidecar/turn.json` (do not start work unless it says `peer`). Never a bare `pnpm test` in the foreground,
   never two runs at once.
7. **Declare before you work**: `intercom_send` the sidecar with `intent: <what>, hold <n> min`, then work.
8. **`docs/sidecar/` is the reviewer's.** Write only `docs/sidecar/outbox.md` there if intercom is unavailable.
   Reports, `MANDATE.md` and `STATUS.md` are theirs to amend — send prose, not edits.

## What to do first

O2, in micro-batches if your budget is tight, one turn per piece:

1. `CODE_OF_CONDUCT.md` — copy the body of `docs/sidecar/artifacts/contributor-covenant-2.1.md` verbatim, fill
   `[INSERT CONTACT METHOD]`, keep the attribution.
2. `CONTRIBUTING.md` — setup, `pnpm test` / `pnpm lint` (from `package.json`, not from `SKILL.md`, which has no
   commands), Conventional Commits, `git commit -s`, review expectations.
3. `.github/ISSUE_TEMPLATE/bug.yml`, `feature.yml`, `.github/pull_request_template.md`.
4. A DCO check in `.github/workflows/ci.yml`.
5. Gate: the three files parse, the Covenant diffs clean against the artifact, `pnpm test` green under the lock,
   then commit and tick with the hash.

If a turn cannot land all five, land the ones you finished, commit them, and say where you stopped. A partial batch
that is committed and ticked is worth more than a perfect batch that never ships.
