# Changelog

All notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries are generated from the commit log by `tools/changelog.mjs`. A line here traces back to a commit, and
nothing is written from memory. `docs`, `chore`, `test` and `ci` commits are left out, and so is any commit
that writes this file: a file cannot list the commit that creates it.

## [Unreleased]

## [0.3.0] - 2026-12-08

### Added

- give the shell the monitor's twelve tokens (ui)
- split the stylesheet into layers and gate the split (ui)
- mark the current screen without taking it out of the tab order (ui)
- compute monitor state over ipc from the shared scan (app)
- show the monitor screen in the app shell (ui)
- finish the monitor screen and the panels the product added (ui)

### Changed

- one session scan for the dashboard and the app (app)

### Fixed

- find ruff where it actually is (ci)
- install ffmpeg with the package manager the operating system has (ci)
- pass the test files, not the directories (tests)
- let Electron start without a root-owned sandbox on CI (tests)
- build the venv the release gate lints with, and make a failed job say why (ci)
- stop asserting the developer's laptop, and decide the sandbox once (tests)
- say why a job died before it wrote a line (jobs)
- align the two drifting parts and gate the contract both ways (ui)
- land the monitor first, and keep its two unfinished tasks open (ui)
- await the fixture before the parity cleanup runs (test)
- give a control a boundary that clears 3:1 (ui)
- delete the disabled state nothing produces (ui)
- give the test job the ffmpeg the render stage needs (ci)
- cache the browser download and stop the test job at 22 wasted minutes (ci)

## [0.2.0] - 2026-12-08

### Added

- put the license in the files a scanner reads (license)
- generate the third-party notices and gate them (license)
- let the video carry its locale, and the sheet probe its font (engine)
- ship the purge command the decision promised (privacy)
- disclose synthetic speech and generated scenes by default (privacy)
- let a person choose how much session text the monitor carries (privacy)
- a source states its license and its lawful basis (privacy)
- mask the three shapes, at display time (privacy)
- export a masked copy and never touch the original (privacy)

### Changed

- answer which folder is a project in one place (app)

### Fixed

- answer the ships column with the app, not the manifest fields (license)
- put the metadata in the front matter and the commands on pnpm (skill)
- bound the state payload and say when it is bounded (dashboard)
- make the ADR artifact gate extract claims, and fail when it extracts none (test)
- give the disclosure one alpha and a measured contrast (privacy)
- redact every derived title, and walk the payload to prove it (privacy)
- prove --offline by the import that never happens (privacy)

### Security

- wrap fetched text as data before an agent reads it (security)
- stop a source field from rewriting its own wrapper (security)
- audit the dependencies and bound the downloader (security)
- keep voice artifacts to the local user (security)
- close the write sites the permissions gate could not see (security)

## [0.1.0] - 2026-12-07

### Added

- add NOTICE and the fork identity (oss)
- ship the runtime, themes and Electron shell as modules (engine)
- add the scene, brief, script and source contracts (schemas)
- add the job runner, the fetchers and the guardrail fold (tools)

### Fixed

- serve artifacts only and answer errors with an id (dashboard)
- name the fork in the skill front matter (skill)
- exclude the commit that writes the changelog (release)
- compare real paths in the entry-point guard (tools)
