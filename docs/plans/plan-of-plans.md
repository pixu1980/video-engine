# Plan of plans

Single entry point for the work in flight.

Two kinds of documents feed it. Product plans live in `docs/plans/_*.md`. Persona trios live in
`docs/audits/<role>.md`, `docs/reviews/<role>.md` and `docs/plans/<role>.md`.

A persona plan is a snapshot taken on its audit date. An item is scheduled only after
`git log --since=<audit date>` shows it is still missing, and each persona plan names that date in its header.
Five items so far were already satisfied when their turn came (architect F1, F2, F10, F12 and oss O12), and every
one of them cost a batch that the rule below would have shortened.

## Standing items

- [ ] **Snapshot rule gate**: `tests/node/plan-sync.test.mjs` refuses a persona plan that carries no audit date, so
  the rule above is enforced by a test rather than by good intentions. Added under oss WS2-T1, which found the gap.

## Product plans

| Plan | File | Status | Open work |
| --- | --- | --- | --- |
| Electron app on js-video-engine: data-driven render, vanilla UI | [`_electron-app.md`](_electron-app.md) | done | 9 workstreams, 44 tasks done, 0 open |

## Persona trios

| Role | Audit | Review | Plan | Open findings | Blocks |
| --- | --- | --- | --- | --- | --- |
| architect | [audit](../audits/architect.md) | [review](../reviews/architect.md) | [plan](architect.md) | 0 | WS1-WS8 of `_electron-app.md` |
| privacy | [audit](../audits/privacy.md) | [review](../reviews/privacy.md) | [plan](privacy.md) | 0 | WS6 and WS7 of `_electron-app.md` |
| security | [audit](../audits/security.md) | [review](../reviews/security.md) | [plan](security.md) | 0 | WS6 and WS7 of `_electron-app.md` |
| oss | [audit](../audits/oss.md) | [review](../reviews/oss.md) | [plan](oss.md) | 0 | first public release and outside PRs |
| ui | [audit](../audits/ui.md) | [review](../reviews/ui.md) | [plan](ui.md) | 0 | `_ui-monitor.md` WS1-WS6: the app shell keeps the monitor look |

## Orchestration

Linear order for AI execution. One workstream owns its file set. Serialize the CONFLICT edges.

1. architect WS1 (engine as a module) and WS2 (scene schema) start the chain. Nothing else touches
   `engine/runtime.js` or `schemas/` until both are done.
2. privacy, security and oss run in parallel and only read code. They gate the UI work and the first public release, not the engine work.
3. privacy F1, F6 and F10 touch `dashboard/server.mjs` and `scripts/render.mjs`. They land before
   architect WS6 (Electron shell), so the UI is built on a server that already has a token and headers.
4. privacy F5 and F2 land before architect WS7 (sources) and before any delivery step.
5. security S1 (JSON contract as untrusted input) and S3 (symlink containment) land before architect WS6 and WS7.
   security S4 and S5 are small and can land with WS1.
6. oss O1 (identity and NOTICE), O3 (version and CHANGELOG) and O4 (README) land before the first public release.
   oss O2 (CONTRIBUTING and DCO) lands before the repo accepts outside pull requests.
7. The AI disclosure of privacy F4 belongs to architect WS3 (templates) and WS8 (analysis), because it
   renders through the overlays stack.

### Edges

Depends on: privacy <- architect F1, F2
Depends on: WS6 <- privacy F1, F5, F6, F10
Depends on: WS7 <- privacy F2, F5
Depends on: WS8 <- privacy F4
Depends on: WS6 <- security S1, S2, S3
Depends on: WS7 <- security S1, S6
Depends on: WS1 <- security S4, S5
Depends on: release <- oss O1, O3, O4
Depends on: outside-prs <- oss O2, O6
Feeds: privacy -> WS6, WS7, WS8
Feeds: security -> WS1, WS6, WS7
Feeds: oss -> release, outside-prs
Feeds: ui -> _ui-monitor.md (WS1-WS6), and the app shell gates in WS6
Feeds: architect -> privacy, WS1-WS8
Shared files: `dashboard/server.mjs` (privacy F1, F6, F10; security S2, S3, S8), `scripts/render.mjs` (security S3, S2), `engine/runtime.js` (architect WS1, privacy F4, security S5), `schemas/` (architect WS2, security S1), `README.md` and `package.json` (architect WS6, oss O1, O3, O4), `docs/plans/plan-of-plans.md` (all trios)

CONFLICT edges (serialize): privacy F1, F6, F10 and security S2, S3, S8 all edit `dashboard/server.mjs` and `scripts/render.mjs`; architect WS3, privacy F4 and security S5 all edit the overlays and error path; oss O1, O3, O4 and architect WS6 all edit `README.md` and `package.json`.

```text
architect WS1  engine module
architect WS2  scene schema
      |
      +--> privacy audit/review/plan (reads only, runs in parallel)
      |         |
      |         +--> F1, F6, F10  server token + headers + kill switch
      |         +--> F2         purge command
      |         +--> F5         source records
      |         +--> F4         AI disclosure
      |
      +--> security audit/review/plan (reads only, runs in parallel)
                |
                +--> S1         JSON contract hardened
                +--> S2, S3     token + realpath containment
                +--> S6         fetched text is data
                +--> S4, S5     path and error hardening
      |
      +--> oss audit/review/plan (reads only, runs in parallel)
                |
                +--> O1         identity, NOTICE, double copyright
                +--> O3, O4     version, CHANGELOG, README
                +--> O2, O6     CONTRIBUTING, DCO, governance
      |
      +--> architect WS3, WS4, WS5
                    |
                    +--> WS6 Electron shell  <-- F1, F5, F6, F10 + S1, S2, S3
                    +--> WS7 sources         <-- F2, F5 + S1, S6
                    +--> WS8 analysis        <-- F4

first public release <-- O1, O3, O4
outside pull requests <-- O2, O6
```

## Decisions

ADR 004 (monitor token and headers), ADR 005 (manual purge), ADR 006 (synthetic content disclosure),
ADR 007 (model output is data, not code), ADR 008 (loopback servers: token only), ADR 009 (renamed fork with double
copyright), ADR 010 (DCO and generated CHANGELOG from conventional commits).
See `docs/adr/`.

## Sync gate

Run this before closing a run. Every trio file must appear in the tables above.

The three checks below are the gate, and `tests/node/plan-sync.test.mjs` runs them in the suite. A trio
that nothing indexes then fails a test, instead of waiting for a reader:

1. every file in `docs/audits/` and `docs/reviews/` appears in this document;
2. every persona plan in `docs/plans/` appears in the table above;
3. the "open findings" cell matches the number of `- [ ] **` lines in the plan it points at.

```bash
# the by-hand version, for a run without the suite
ls docs/audits/*.md docs/reviews/*.md | sed 's|.*/||' | while read -r f; do
  grep -q "$f" docs/plans/plan-of-plans.md || echo "missing from index: $f"
done
```

## Notes

- Persona trio plans stay finding checklists. They are deleted by the run that finds nothing open.
- A product plan leaves this index when every task is done.

| UI: bring the monitor look into the app shell | `_ui-monitor.md` | `planned` | 6 workstreams, 30 tasks |

### WS-D - Single-document tracks

- [ ] [`_ui-monitor.md`](_ui-monitor.md) - 6 workstreams, 30 tasks.
