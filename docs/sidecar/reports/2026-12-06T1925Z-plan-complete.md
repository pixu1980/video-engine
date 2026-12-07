# Cycle 47 — the plan is empty, and verified on a quiet tree

- **Measured**: peer idle 100 s at launch, run 19:23:49Z → 19:25Z
- **`pnpm test`**: 127 node tests, **127 pass, 0 fail, 0 cancelled**; **39 pytest passed**; exit 0
- **`pgrep -x Electron`**: 0. **`videos/`**: the four real projects. **Plan**: 0 open

## What closed in this last batch

- **Fixture ownership** (the finding I raised two cycles ago): `app/main.mjs:495` takes the screens fixture slug
  from `SHELL_SELFTEST_PROJECT` with `screens-probe` as default, the slug is interpolated with
  `JSON.stringify` (`:572`), and `app-gate.test.mjs:88,93` passes `cleanup-probe`. One folder, one owner. The
  peer proved it by running both files **in parallel** — the case that used to break — and both stayed green
  with no probe left behind.
- **WS8-T6** ticked with `pnpm test` as the single command, the venv guard inside it, `test:unittest` gone.
- **WS8-T5** verified earlier: `pnpm lint` → All checks passed, ruff 0.14.6 and eslint 9.39.1 pinned exactly,
  dead helpers removed with a grep trail, CI written with `xvfb-run` and no network for tests.

## What remains open, and it is not the plan

| Item | Why it matters |
| --- | --- |
| `pnpm test` still chains with `&&` | a node failure means pytest never runs, so a red build can hide the whole Python half — the one claim WS8-T6 makes that the command cannot support |
| Python 3.15.2 locally, 3.11 in CI | the nested f-string ruff caught was a 3.11-only syntax error, so **no local run could have found it**; python compatibility is verified only in CI |
| `packageManager` missing, `version: 10` in the workflow | the pnpm version lives in CI config, not in the repo; ADR 011 pins everything else |
| Actions pinned by tag, not SHA | for a repo with ADR 004 and 008 in it, that is the weaker default |

## The session, in numbers

47 cycles. Blocking findings: the missing theme validator and the ADR 003 load path (batch 1), the `brief`
validator that accepted keys its own schema forbade (ADR 007), a `canceled` exit code that contradicted its own
cancel protocol, a dead-runner lock, a gate outside the suite glob, a JavaScript guardrail never run in 63
checks, symlink escapes in both the renderer and the static servers (reproduced live: `/etc/hosts`, 200), an
existence oracle, a write path that could not create a project, and a crash on `event.sender.destroyed`. Three of
the reds were mine, and each was corrected in the record within the same session.

Two files were overwritten by the reviewed party; they were restored and the digest control was built as a
result. The rule that came out of it — **name the tree you measured** — is `MANDATE.md` §8, and it caught me
more often than it caught the peer.
