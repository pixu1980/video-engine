# 003: Load the Electron UI from local files with context isolation

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: security, electron, architecture
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The app shows scraped, untrusted content and eventually renders generated scenes. The Electron security guide forbids Node integration for remote content.

## Decision

Set sandbox and contextIsolation on, keep nodeIntegration off, serve the UI from local files with a script-src self policy, and validate every IPC argument in the main process.

## Consequences

Gains: untrusted content cannot reach Node directly. Costs: every capability needs an explicit preload method, which adds plumbing to each screen.

## What would end this

The app only ever displays content it generated locally and reviewed.

## Alternatives Considered

1. Load the UI from a local HTTP server with nodeIntegration on
1. Single renderer with direct Node access
