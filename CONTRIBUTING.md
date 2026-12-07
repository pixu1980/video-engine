# Contributing

Thanks for the interest. This repository renders videos from JavaScript scenes and ships an Electron
shell around them. Small, focused changes land fastest.

## Setup

1. Node 22 and pnpm 12.25.1.
2. Python 3.11 in `.venv` for the raster and audio tools.
3. `pnpm install` for the Node dependencies, Playwright included.
4. FFmpeg on the `PATH`: the render steps shell out to it.

The manifest carries no `engines` field on purpose: the guardrail forbids it and the versions live in
`.github/workflows/ci.yml`. Read the workflow when a version question comes up.

## Commands

These come from `package.json` and from `tests/run.mjs`. `SKILL.md` documents the workflow, not the command
line, so it is not the source for this section.

| Command | What it does |
| --- | --- |
| `pnpm test` | `node tests/run.mjs`: every Node suite and pytest, one exit code |
| `pnpm test:node` | the same runner, Node half only |
| `pnpm test:py` | the same runner, pytest half only |
| `pnpm lint` | `eslint .` and `ruff check scripts tools tests` |
| `pnpm app` | `electron .`, the desktop shell |

Run `pnpm test` before you open a pull request. The runner fingerprints the tree before and after the
run. An edit made while it runs makes the number invalid, and the runner says so instead of reporting green.
Do not run two suites at once: they compete for the same Electron broker and the same output directories.

## Commits

Conventional Commits, with a mandatory scope: `type(scope): subject`, for example
`fix(shell): never send to a destroyed window`. The `commit-msg` hook rejects anything else.

Sign off every commit. It certifies that you wrote the change or have the right to submit it:

```bash
git commit -s -m "docs(oss): add the contribution path"
```

The trailer is `Signed-off-by: Your Name <you@example.com>`. CI fails a pull request that carries an
unsigned commit.

One commit per change. Keep a commit to the paths its message names. A release note that mixes a refactor
and a fix cannot be reviewed, and cannot be reverted on its own.

## Tests

Every behavior you add needs a gate a person can re-run. The files live in `tests/node`, `tests/python`
and `schemas/test`, and the runner discovers them by path. Two rules that come from experience:

1. A test must not open a visible window. App tests use `show: false` and `skipTaskbar`; renders use
   `headless: true`.
2. A schema or contract change needs a fixture that would fail if the schema regressed.

A failing test with no assertion on the failure mode is not a gate. Assert the refusal, not only the happy path.

## Review

A maintainer reads pull requests in the order they arrive. Expect a first answer within a week. Expect
questions on three points:

- Audit: what already existed, and what the change adds.
- Gate: which command proves it, and its number.
- Blast radius: which callers move, and which tests cover them.

Keep a pull request to one concern. A diff a reader can hold in their head gets merged faster than a
perfect one they have to page through.

## Decisions

A structural change starts as a decision, not as a diff. Write the ADR next to the code, in
[docs/adr](docs/adr/ADR.md), and link it from the pull request. The rules are in [GOVERNANCE.md](GOVERNANCE.md):
who decides, how a decision is superseded, and why an ADR that contradicts an old one is a new file.

## Conduct

Participation is covered by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report a problem to the address named
in its Enforcement section. Prefer a private channel: the email in that section reaches the maintainer, and
GitHub's private report form on the repository Security tab does too. Do not open a public issue for a
conduct report.
