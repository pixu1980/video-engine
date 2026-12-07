# 010: Renamed fork keeps the upstream license notice and adds its own copyright

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: oss, license, governance
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The repo is a derivative of fracabu/js-video-engine. The remote is pixu1980/video-engine, the license file names the upstream author, the README clones upstream, and no notice states the derivation.

## Decision

Rename the project for the fork. Add a notice file with origin and license. Keep the license text unchanged and append a second copyright line for the fork holder. README carries one derivation line with the upstream link.

## Consequences

Gains: attribution is correct and readers find the right repository. Costs: two names appear in docs and the rename touches package metadata, README and SKILL.

## What would end this

The project merges back upstream or the rename is reverted.

## Alternatives Considered

1. Keep the upstream name and README as-is
1. Drop upstream attribution
1. Move to a different license
