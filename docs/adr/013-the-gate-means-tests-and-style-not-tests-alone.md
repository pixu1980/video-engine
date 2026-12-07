# 013: The gate means tests and style, not tests alone

- **Date**: 2026-12-07
- **Status**: accepted
- **Tags**: tests, toolchain, ci, release
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

Every verdict tonight came from `node tests/run.mjs`, which ran the Node suites and pytest. On
`v0.1.0` that command answered "both suites green on a still tree" while `npx eslint .` answered six
errors: three unused imports left by a refactor and two dead parameters. The suite was right about what
it measured; the sentence around it was wrong, because "green" was read as "mergeable".

`.github/workflows/ci.yml` made the same claim in a comment: one command, the same one a person runs, so
a red build means a red local suite. Line 78 then ran `Lint` as a separate step, which means the comment
described an invariant the file contradicted.

## Decision

`tests/run.mjs` runs a third section, `── lint ──`: `eslint .`, then `ruff check scripts tools tests`.
The exit code is the same exit code, the still-tree fingerprint covers the same window, and the summary
line reads `node … · python … · lint …`. A run that passes lint is the only run whose verdict a tick may
quote, and the closing line says so: "both suites green, lint clean, on a still tree".

CI keeps its own `Lint` step for fast feedback: a style error should fail in seconds, not after the
Electron suites. `release.yml` gains a lint step before it drafts anything, so a tag cut from an
unmergeable tree cannot produce release notes.

## Consequences

- A red lint blocks a release and a tick, which is the intent.
- The gate is slower by a few seconds; the fingerprint makes the result honest either way.
- Ruff is optional in the same way the interpreter is: if `.venv` has no `ruff`, the runner says the
  Python style gate did not run, and the verdict is not a full one.
- `v0.1.0` predates this decision and stays where it is: a tag records a moment, and a style error does
  not justify a fourth re-tag. The release step is what stops the next tag from repeating it.
