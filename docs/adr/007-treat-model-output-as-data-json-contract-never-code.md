# 007: Treat model output as data: JSON contract, never code

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: security, ai, schema
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

Scenes will be written by a local model and parameterized by JSON. A single dynamic scenes.js reads that JSON. Model output is untrusted input and can carry unknown keys, oversized strings or instructions.

## Decision

The JSON is the only contract. Validate it against a closed schema, reject prototype keys, cap sizes, and parse it with JSON.parse. No eval, no new Function, no JSON injected into a script tag.

## Consequences

Gains: a model cannot execute code in the renderer and failures are loud at compile time. Costs: every new component needs a schema entry before the model can use it.

## What would end this

The scene format stops being model-generated, or a sandboxed interpreter replaces the compiler.

## Alternatives Considered

1. Let the model write scenes.js directly
1. Hybrid JSON with a raw JavaScript field
1. Validate only at render time
