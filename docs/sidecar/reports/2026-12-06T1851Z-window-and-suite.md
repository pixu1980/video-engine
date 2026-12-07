# Cycle 42 — the window is gone, and the full suite is green for the first time

- **Tree**: `app/main.mjs` selftest branch verified, `scripts/render.mjs` headless on every channel
- **Run**: `node docs/sidecar/tests.mjs` detached → **122 node tests, 122 pass, 0 fail, 0 cancelled**, python OK
- **No window, no hang, no cascade** — first green run that includes the four app-gate files

## The window fix, verified in code before anything was launched

`app/main.mjs:458-474`: `const selftest = Boolean(process.env.SHELL_SELFTEST)`, `skipTaskbar: selftest`,
`app.dock.hide()` on macOS, and the only `window.show()` sits behind `if (!selftest)`. A self check therefore has
no code path that shows a window. `scripts/render.mjs:94-101` launches Chromium with `headless: true` on every
channel, with the reason written next to it. Four source-level assertions in `electron-scaffold.test.mjs:95-103`
pin both so a later edit cannot re-open a window quietly.

Source sniffing is a weak test, but it is the right one here: the property is "this line stays", not "this
behaviour is pleasant", and it fails loudly the day someone removes it.

## Selection flipped back

`docs/sidecar/tests.mjs` now includes the four window-spawning files by default, because they no longer spawn
anything visible. `--quiet` keeps the 98-file fast pass. The 98-selection existed for exactly one reason, and
that reason is gone.

## Numbers, corrected

`122 node` = 101 in `tests/node/`, 4 in `engine/test/`, 7 in `schemas/test/`, plus the ten tests that landed with
WS8. Python has **two** runners and two counts: `pnpm test` uses `python3 -m unittest discover` (30) while
`test:py` uses `.venv/bin/python -m pytest` (39, verified). One of them should go; pytest collects strictly more,
and a suite with two entry points invites the question "which number is the suite".

## Small note on my own tooling

`pgrep -f "Electron.app/Contents/MacOS/Electron"` matched **my own command line** and reported 1 process when
there were none. A measurement tool that counts itself is the same class of error as a test that asserts its own
fixture: use `pgrep -x Electron` and the number becomes true.

## Open

The `sources` ENOENT from the peer's earlier run passed in this one. The peer is watching whether it recurs; so am
I, and if it does the log will carry the tree mtimes instead of a hypothesis.
