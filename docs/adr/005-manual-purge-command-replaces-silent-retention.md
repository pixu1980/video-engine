# 005: Manual purge command replaces silent retention

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: privacy, retention, erasure
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

Project folders keep voice audio, transcripts, renders and name-bearing briefs. Nothing lists or removes them, and no retention period exists.

## Decision

Add tools/purge.mjs with a dry run by default and an explicit --yes. It removes media, transcripts and render outputs only. Text sources stay. Document the rule in README and PRIVACY.md.

## Consequences

Gains: erasure is one command and it is auditable. Costs: the user must run it, so stale data stays until then.

## What would end this

A scheduler owns retention, or projects store no personal data.

## Alternatives Considered

1. Automatic expiry of media after N days
1. No policy, rely on the user
1. Delete the whole project folder
