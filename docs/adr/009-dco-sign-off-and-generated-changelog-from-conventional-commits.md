# 009: DCO sign-off and generated CHANGELOG from conventional commits

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: oss, release, contributing
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

There is no contribution rule, no version, no tag and no changelog. The commit history already reads like Conventional Commits.

## Decision

Require a DCO sign-off with no CLA. Adopt semver with tags, and generate CHANGELOG.md from the commits at tag time. Keep the package private for now.

## Consequences

Gains: a contributor knows the rule, and the changelog stays true to the history. Costs: a release needs a tag step and the log must stay parseable.

## What would end this

The project starts accepting large corporate contributions that need a CLA.

## Alternatives Considered

1. CLA with contribution license
1. No sign-off requirement
1. Hand-written changelog
