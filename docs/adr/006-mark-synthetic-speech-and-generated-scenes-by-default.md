# 006: Mark synthetic speech and generated scenes by default

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: privacy, ai-act, disclosure
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The engine produces synthetic voices and generated scenes with no disclosure field, no on-screen note and no file metadata.

## Decision

Add a disclosure option to defineVideo, on by default, drawn through the overlays stack. Write a synthetic-media metadata tag in the mux step. A project may set disclosure: false only with an explicit note in the brief.

## Consequences

Gains: default output states that speech is synthetic. Costs: the note occupies screen space and needs a style for every theme.

## What would end this

Regulation or platform policy changes the required form of the notice.

## Alternatives Considered

1. Leave disclosure to the author
1. Metadata only, no on-screen note
1. On-screen note only
