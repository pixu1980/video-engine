# Cycle 33 — the suite is unstable, and I was repeating it too often

- **Owner's rule**: tests in the background, and fewer repetitions. Both are right, and the second one is mine
- **Ran**: one detached job doing 3× `pnpm test`, then one targeted re-run of the single failing file
- **Result**: 112/114, a 26-file cascade, 112/114 — the suite is unstable, and repeating it bought nothing

## What the three runs said

| Run | Result |
| --- | --- |
| 1 | 114 tests, 112 pass, 2 fail: `the preload surface answers…` (**137.9 s**), `every Python script compiles` (343 ms) |
| 2 | 46 pass, 0 fail, but `node --test` marked **26 test files** failing, `electron-ipc.test.mjs` at **93.2 s**: a cascade, not 26 defects |
| 3 | 114 tests, 112 pass, 2 fail: `a job started from the renderer…`, `every Python script compiles` (84 ms) |

Two of the three failures passed when re-run alone (`every Python script compiles` → clean in `tests/node/smoke.test.mjs`). The constants are the two Electron end-to-end tests, and their signature is a **hang measured in tens of seconds**, then a cascade in the runner.

## Diagnosis, stated as a hypothesis because it is one

`peer active` for most of the window: `idle-state` never reached the 100 s threshold during my earlier attempts,
and the `--test-concurrency=1` flag serializes tests but not the *app instances*. Two Electron launches
overlapping — one from a test, one from a manual `pnpm app` — collide over `userData`/single-instance state and
over `videos/`, and the runner's per-file timeout turns one hang into a list of 26 failures.

I did not prove it. Proving it needs a quiet window and a single instrumented run, not more repetition.

## The rule I broke

Three full runs to answer "is it flaky?" is the wrong instrument: it costs the owner three rounds of Electron
windows and returns a number I could not act on. The right instrument is **one run plus one targeted re-run of
the failing file**, both detached, both recorded with their tree. That is now `MANDATE.md` §3.

## Background, precisely

`docs/sidecar/run-bg.mjs` detaches a command, writes the log under `artifacts/logs/`, keeps the pid under
`runs/`, and `status`/`tail` read them. Detaching removes the blocking; it does **not** remove the window: an
Electron launch on macOS shows a window whether or not the caller waits. So the only real fix is to launch
Electron less: one full suite per batch, targeted files otherwise, and no `pnpm app` outside a self check.
