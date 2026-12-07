# 011: Pin every dependency exactly and keep one package manager lockfile

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: dependencies, toolchain, reproducibility
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

rule-mcp init found two ranged specifiers. The global project rule prefers pnpm, while the repository carried an npm lockfile, so init added a second one. A range lets a sub-dependency arrive without a decision.

## Decision

Every dependency uses an exact x.y.z pin. The project config sets save-exact so the pin survives the next add. One lockfile stays, the pnpm one. The npm lockfile is removed.

## Consequences

Gains: a dependency change is always a visible edit, and installs are reproducible. Costs: an upgrade needs one command per package, and the npm lockfile is gone for contributors who use npm.

## What would end this

A workspace with many packages needs a single shared resolution graph.

## Alternatives Considered

1. Keep caret ranges and rely on the lockfile
1. Keep both lockfiles
1. Switch back to npm as the single manager
