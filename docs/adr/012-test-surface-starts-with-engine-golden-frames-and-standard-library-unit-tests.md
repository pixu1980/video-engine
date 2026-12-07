# 012: Test surface starts with engine golden frames and standard-library unit tests

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: tests, toolchain, determinism
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The project had no test directory and no test script. Ninety-nine functions had no automated check. Adding a test framework would add a dependency to a project that pins everything.

## Decision

The node test runner covers engine determinism with golden frame hashes and one render smoke test. Python standard library unittest covers the pipeline contracts in jsv_common. One test script runs both.

## Consequences

Gains: no new dependency, and a frame drift fails the suite. Costs: the golden hash is platform-specific, so other platforms skip it, and coverage reporting is absent.

## What would end this

The suite needs coverage reports, mocking helpers or parallel runners.

## Alternatives Considered

1. Add a test framework such as vitest or pytest
1. Only a manual checklist
1. No tests until the Electron app exists
