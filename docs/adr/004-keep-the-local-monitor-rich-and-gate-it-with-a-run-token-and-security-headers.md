# 004: Keep the local monitor rich, and gate it with a run token and security headers

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: privacy, dashboard, local
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The dashboard republishes Claude Code session text and project files over loopback. The user wants the full picture, so stripping fields is not acceptable, yet any local process can read the payload today.

## Decision

Keep every field. Gate access with a per-run token in the URL, send CSP, X-Content-Type-Options, Referrer-Policy and X-Frame-Options on each response, add a sessions on/off switch and a text mode, and limit /file/ to artifacts.

## Consequences

Gains: the monitor keeps its value and stops being an open local feed. Costs: a token in the URL must be handled by scripts and bookmarks, and every panel needs the flag states.

## What would end this

The monitor reads no personal data, or it ships behind OS-level access control.

## Alternatives Considered

1. Strip session text to counts only
1. Remove session reading entirely
1. Leave it open and document the risk
