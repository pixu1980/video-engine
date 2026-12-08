# Architecture Decision Records

Every decision this project has taken, newest first. The numbered files in
this directory are the source of truth; this index is generated from them by
`rule_tool_process_adr`, so editing it by hand is work the next call throws away.

## Index

| #                                                                                           | Title                                                                          | Date       | Status   | Tags                                     |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------- | -------- | ---------------------------------------- |
| [016](016-redact-at-display-time-and-never-rewrite-stored-evidence.md) | Redact at display time, and never rewrite stored evidence | 2026-12-07 | accepted | privacy, evidence, monitor |
| [015](015-one-lawful-basis-vocabulary-for-briefs-and-sources.md) | One lawful-basis vocabulary for briefs and sources | 2026-12-07 | accepted | privacy, licensing, schema |
| [014](014-accept-a-permissive-license-set-and-refuse-unknown-notices.md) | Accept a permissive license set and refuse an unknown notice | 2026-12-07 | accepted | licensing, dependencies, release |
| [013](013-the-gate-means-tests-and-style-not-tests-alone.md) | The gate means tests and style, not tests alone | 2026-12-07 | accepted | tests, toolchain, ci, release |
| [012](012-test-surface-starts-with-engine-golden-frames-and-standard-library-unit-tests.md) | Test surface starts with engine golden frames and standard-library unit tests  | 2026-12-05 | accepted | tests, toolchain, determinism            |
| [011](011-pin-every-dependency-exactly-and-keep-one-package-manager-lockfile.md)            | Pin every dependency exactly and keep one package manager lockfile             | 2026-12-05 | accepted | dependencies, toolchain, reproducibility |
| [010](010-renamed-fork-keeps-the-upstream-license-notice-and-adds-its-own-copyright.md)     | Renamed fork keeps the upstream license notice and adds its own copyright      | 2026-12-05 | accepted | oss, license, governance                 |
| [009](009-dco-sign-off-and-generated-changelog-from-conventional-commits.md)                | DCO sign-off and generated CHANGELOG from conventional commits                 | 2026-12-05 | accepted | oss, release, contributing               |
| [008](008-token-only-on-loopback-servers-residual-dns-rebinding-risk-accepted.md)           | Token only on loopback servers, residual DNS rebinding risk accepted           | 2026-12-05 | accepted | security, local, dns-rebinding           |
| [007](007-treat-model-output-as-data-json-contract-never-code.md)                           | Treat model output as data: JSON contract, never code                          | 2026-12-05 | accepted | security, ai, schema                     |
| [006](006-mark-synthetic-speech-and-generated-scenes-by-default.md)                         | Mark synthetic speech and generated scenes by default                          | 2026-12-05 | accepted | privacy, ai-act, disclosure              |
| [005](005-manual-purge-command-replaces-silent-retention.md)                                | Manual purge command replaces silent retention                                 | 2026-12-05 | accepted | privacy, retention, erasure              |
| [004](004-keep-the-local-monitor-rich-and-gate-it-with-a-run-token-and-security-headers.md) | Keep the local monitor rich, and gate it with a run token and security headers | 2026-12-05 | accepted | privacy, dashboard, local                |
| [003](003-load-the-electron-ui-from-local-files-with-context-isolation.md)                  | Load the Electron UI from local files with context isolation                   | 2026-12-05 | accepted | security, electron, architecture         |
| [002](002-keep-python-stages-as-clis-behind-a-job-runner.md)                                | Keep Python stages as CLIs behind a job runner                                 | 2026-12-05 | accepted | architecture, pipeline, electron         |
| [001](001-describe-scenes-as-declarative-json-compiled-to-scenes-js.md)                     | Describe scenes as declarative JSON compiled to scenes.js                      | 2026-12-05 | accepted | architecture, schema, render             |

## What each decision says

The opening sentence of each decision and of what it cost, lifted from the
file. Where a line stops short the rest is in the ADR.

| ADR                                                                                         | Decision                                                                                                                                                                         | Consequence                                                                               |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [016](016-redact-at-display-time-and-never-rewrite-stored-evidence.md) | Mask three shapes at display time and export a copy; never rewrite a stored record. | Gains: turning the mode on destroys nothing, and a transcript still matches its audio. |
| [015](015-one-lawful-basis-vocabulary-for-briefs-and-sources.md) | One six-value vocabulary for `lawfulBasis`, with no default and no derivation from a URL. | Gains: two schemas and one refusal list cannot drift apart unnoticed. |
| [014](014-accept-a-permissive-license-set-and-refuse-unknown-notices.md) | Accept a permissive set, and fail the gate on an UNKNOWN or missing license instead of recording it. | Gains: a copyleft addition turns the suite red, and the notices a distribution needs are committed. |
| [013](013-the-gate-means-tests-and-style-not-tests-alone.md) | Make `tests/run.mjs` run lint as a third section, in the same exit code and the same fingerprint. | Gains: no tick can quote a verdict the tree does not support. |
| [012](012-test-surface-starts-with-engine-golden-frames-and-standard-library-unit-tests.md) | The node test runner covers engine determinism with golden frame hashes and one render smoke test.                                                                               | Gains: no new dependency, and a frame drift fails the suite.                              |
| [011](011-pin-every-dependency-exactly-and-keep-one-package-manager-lockfile.md)            | Every dependency uses an exact x.y.z pin.                                                                                                                                        | Gains: a dependency change is always a visible edit, and installs are reproducible.       |
| [010](010-renamed-fork-keeps-the-upstream-license-notice-and-adds-its-own-copyright.md)     | Rename the project for the fork.                                                                                                                                                 | Gains: attribution is correct and readers find the right repository.                      |
| [009](009-dco-sign-off-and-generated-changelog-from-conventional-commits.md)                | Require a DCO sign-off with no CLA. Adopt semver with tags, and generate CHANGELOG.md from the commits at tag time.                                                              | Gains: a contributor knows the rule, and the changelog stays true to the history.         |
| [008](008-token-only-on-loopback-servers-residual-dns-rebinding-risk-accepted.md)           | Require a per-run token in the URL on both servers.                                                                                                                              | Gains: a remote page cannot guess the token, so the payload stays unreadable.             |
| [007](007-treat-model-output-as-data-json-contract-never-code.md)                           | The JSON is the only contract.                                                                                                                                                   | Gains: a model cannot execute code in the renderer and failures are loud at compile time. |
| [006](006-mark-synthetic-speech-and-generated-scenes-by-default.md)                         | Add a disclosure option to defineVideo, on by default, drawn through the overlays stack.                                                                                         | Gains: default output states that speech is synthetic.                                    |
| [005](005-manual-purge-command-replaces-silent-retention.md)                                | Add tools/purge.mjs with a dry run by default and an explicit --yes.                                                                                                             | Gains: erasure is one command and it is auditable.                                        |
| [004](004-keep-the-local-monitor-rich-and-gate-it-with-a-run-token-and-security-headers.md) | Keep every field.                                                                                                                                                                | Gains: the monitor keeps its value and stops being an open local feed.                    |
| [003](003-load-the-electron-ui-from-local-files-with-context-isolation.md)                  | Set sandbox and contextIsolation on, keep nodeIntegration off, serve the UI from local files with a script-src self policy, and validate every IPC argument in the main process. | Gains: untrusted content cannot reach Node directly.                                      |
| [002](002-keep-python-stages-as-clis-behind-a-job-runner.md)                                | Leave the stages in Python and add scripts/jobrun.mjs as a job runner.                                                                                                           | Gains: the working pipeline is untouched and the app gets a stable contract.              |
| [001](001-describe-scenes-as-declarative-json-compiled-to-scenes-js.md)                     | Add a JSON scene spec validated by JSON Schema, plus a compiler that emits scenes.js.                                                                                            | Gains: the app can validate and round-trip scenes, and tests can cover the spec.          |

## By theme

Tags carried by 3 or more decisions. A decision appears under every
theme it carries, and the early ADRs that predate the tag field are listed last.

### architecture

- [003](003-load-the-electron-ui-from-local-files-with-context-isolation.md) Load the Electron UI from local files with context isolation
- [002](002-keep-python-stages-as-clis-behind-a-job-runner.md) Keep Python stages as CLIs behind a job runner
- [001](001-describe-scenes-as-declarative-json-compiled-to-scenes-js.md) Describe scenes as declarative JSON compiled to scenes.js

### privacy

- [006](006-mark-synthetic-speech-and-generated-scenes-by-default.md) Mark synthetic speech and generated scenes by default
- [005](005-manual-purge-command-replaces-silent-retention.md) Manual purge command replaces silent retention
- [004](004-keep-the-local-monitor-rich-and-gate-it-with-a-run-token-and-security-headers.md) Keep the local monitor rich, and gate it with a run token and security headers

### security

- [008](008-token-only-on-loopback-servers-residual-dns-rebinding-risk-accepted.md) Token only on loopback servers, residual DNS rebinding risk accepted
- [007](007-treat-model-output-as-data-json-contract-never-code.md) Treat model output as data: JSON contract, never code
- [003](003-load-the-electron-ui-from-local-files-with-context-isolation.md) Load the Electron UI from local files with context isolation

## Operating rules

- Write an ADR with rule_tool_process_adr when the project ADR policy allows it (default: at handoff; mid-task only under full).
- Never rewrite an accepted decision. Supersede it with a new one that says why.
- Never edit this file. Edit the ADR and let the next call regenerate it.
