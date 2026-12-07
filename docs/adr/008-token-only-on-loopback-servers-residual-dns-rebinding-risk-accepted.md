# 008: Token only on loopback servers, residual DNS rebinding risk accepted

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: security, local, dns-rebinding
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

Both local servers accept any Host header. A site that resolves to 127.0.0.1 can read the monitor. A Host allowlist would break links from other local interfaces.

## Decision

Require a per-run token in the URL on both servers. Keep the loopback bind. Record the residual rebinding risk in docs/contracts/trust-boundaries.md.

## Consequences

Gains: a remote page cannot guess the token, so the payload stays unreadable. Costs: a token in the URL can leak through shell history or logs, and rebinding still reaches the port.

## What would end this

A reverse proxy with an allowlist fronts the servers, or the app moves to IPC only.

## Alternatives Considered

1. Host allowlist plus token
1. Host allowlist only
1. Leave both servers open
