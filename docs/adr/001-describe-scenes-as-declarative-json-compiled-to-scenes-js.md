# 001: Describe scenes as declarative JSON compiled to scenes.js

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: architecture, schema, render
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

Scene files are hand-written JavaScript. There is no schema, and form-driven data entry cannot produce or validate them. The Electron app must edit scenes without writing code.

## Decision

Add a JSON scene spec validated by JSON Schema, plus a compiler that emits scenes.js. The engine still runs the compiled JavaScript, so rendering is unchanged.

## Consequences

Gains: the app can validate and round-trip scenes, and tests can cover the spec. Costs: one more artifact to keep in sync with the component options, and a generator to maintain.

## What would end this

Scenes are no longer authored by hand or by an agent, or the compiler stops being the only writer of scenes.js.

## Alternatives Considered

1. Keep hand-written scenes.js only
1. Hybrid JSON with a raw JavaScript escape hatch
1. Runtime interpretation of JSON with no compiler step
