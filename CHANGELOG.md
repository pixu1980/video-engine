# Changelog

All notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries are generated from the commit log by `tools/changelog.mjs`. A line here traces back to a commit, and
nothing is written from memory. `docs`, `chore`, `test` and `ci` commits are left out, and so is any commit
that writes this file: a file cannot list the commit that creates it.

## [Unreleased]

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
