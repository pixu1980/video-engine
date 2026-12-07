# 014: Accept a permissive license set and refuse an unknown notice

- **Date**: 2026-12-07
- **Status**: accepted
- **Tags**: licensing, dependencies, release
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The project had no list of the packages it depends on and no rule about which licenses are acceptable. A
contributor who runs `pnpm add something` decides a licensing question without knowing that a decision
exists, and the first person to notice is whoever packages the app.

What ships also had no answer. The lockfile splits dependencies from devDependencies, and that split is about
building, not about distribution: `playwright` is a runtime dependency because the renderer drives a browser,
`electron` is a dev dependency because the framework arrives when the bundle is built, and the browsers
themselves never enter the lockfile at all.

## Decision

`tools/notices.mjs` generates `docs/third-party/notices.md` from `pnpm-lock.yaml` and each installed
`package.json`. The file is committed, because a notice is part of what is distributed and not a printout of a
CI job. `node tools/notices.mjs --check` recomputes it and fails in both directions: a locked package with no
row, and a row no lockfile entry backs.

The accepted set is MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, CC0-1.0, Unlicense, Python-2.0,
MPL-2.0 and BlueOak-1.0.0. MPL-2.0 is file-level copyleft, so depending on it does not open this project's
source. BlueOak-1.0.0 is permissive and not OSI-approved; the permissive fact is what decides, and it is named
here so a reader does not have to guess.

A license that is missing or `UNKNOWN` fails the gate. The fallback is to refuse the addition, or to pin an
alternative, and to record the reason in this file. Recording an unknown license as if it were known is the one
outcome this ADR forbids.

The table carries a `Ships in the app` column, and its answer follows from the delivery forms stated at the top
of the generated file: a source checkout today, an Electron bundle when one is built, and the Playwright
browsers downloaded at install. The column answers one question, does this package end up in the program a
person runs, and the manifest fields would answer it backwards on both rows that matter: `electron` is a
devDependency and is the framework the app is made of, `playwright` is a runtime dependency and belongs to the
render tool.

Whoever packages the app re-reads the column, and that is the only moment it can change: a new runtime
dependency is a row the packager must confirm, not a row the generator can decide. The browser binaries are listed in their own section, labelled as not shipped,
because they are the largest third-party surface here and omitting them would be a quiet omission.

## Consequences

- `pnpm add` of a copyleft package turns `pnpm test` red, which is the earliest place the question can be asked.
- The notices file moves whenever the lockfile moves; the gate says which rows are stale.
- Where the notices live at runtime is written down: this file plus `node_modules` for a checkout, and
  `Electron.app/Contents/Resources/LICENSES.chromium.html` inside the framework for a bundle, with an
  `extraResources` entry needed so this file travels with the app.
- The list says nothing about the licenses of the Playwright browsers beyond where their own notices live; those
  travel inside each download and are not restated here.
