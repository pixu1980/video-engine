# Outbox — fallback channel and delivery ledger

Primary delivery is **intercom**, straight to the live peer (`MANDATE.md` §4). This file has two
jobs and one rule.

**Rules:** it holds at most **one** fenced `text` block (the fallback command). A second block makes a
poller read the placeholder and miss the command — that is exactly how a delivery was swallowed on
2026-12-06. Everything outside the block is ledger or documentation.

## Pending (fallback only)

```text
(empty — nothing pending)
```

## Ledger

| When (UTC) | Command | Report | Peer last record | Channel |
| --- | --- | --- | --- | --- |
| 2026-12-06T04:09:39Z | `/rule-next` + N1-N6 | `reports/2026-12-06T0410Z-n-fixes.md` | — (consumed 04:12:20Z) | outbox block |
| 2026-12-06T04:10:47Z | peer consumed it, applied R2, started WS4 | — | — | — |

Delivery is recorded here after every intercom send, with the peer's `lastRecordId` and the report
that justified it.
