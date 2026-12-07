# Sidecar status

Index of verification cycles. One row per idle window of the other chat. Verdicts are `PASS`,
`FAIL` or `PARTIAL`; the report holds the evidence.

| Cycle | Scope | Verdict | Blocking | Report |
| --- | --- | --- | --- | --- |
| 1 | WS1 + WS2 + WS3 (2026-12-06T03:39Z) | FAIL | 3 | [report](reports/2026-12-06T0339Z-ws1-ws3.md) |
| 2 | Correction block N1-N6 (2026-12-06T04:10Z) | PASS, 2 residuals | 0 | [report](reports/2026-12-06T0410Z-n-fixes.md) |
| 3 | WS4-T1..T3 (2026-12-06T13:40Z) | FAIL, 3 findings | 1 (ADR 007) | [report](reports/2026-12-06T1340Z-ws4a.md) |
| 4 | Peer batch report + FIX-1/FIX-2 (2026-12-06T14:30Z) | PASS, 3 precision notes | 0 | [report](reports/2026-12-06T1430Z-ws4b.md) |
| 5 | FIX-1/FIX-2 re-verification (2026-12-06T14:35Z) | PASS, 1 protocol note | 0 | [report](reports/2026-12-06T1435Z-fix-verified.md) |
| 6 | WS4-T4 voice catalogue (2026-12-06T14:45Z) | PASS, 2 notes | 0 | [report](reports/2026-12-06T1436Z-ws4t4.md) |
| 34 | Write path + crash fixed; T4 verified (2026-12-06T1837Z) | crash and write closed; T5 unverified; one suite run aborted (12 cancelled) | 0 | [report](reports/2026-12-06T1837Z-t4-t5.md) |
| 35 | T4 + T5 verified; one suite-only flake (2026-12-06T1842Z) | WS6 complete and verified | 0 | [report](reports/2026-12-06T1842Z-t5-verified.md) |
| 36 | No test may show a window (2026-12-06T1844Z) | quiet suite 98/98, 0 Electron spawned; 4 window files opt-in | 0 | [report](reports/2026-12-06T1844Z-no-window.md) |
| 37 | Hygiene verified, one claim stale (2026-12-06T1846Z) | quiet suite 98/98 windowless; the app never sweeps — `_probes.mjs` does | 0 | this entry |
| 38 | WS7-T4 verified; WS8-T1 correctly ticked as owned (2026-12-06T1847Z) | fetch-source 7/7; golden subjects match the plan's two + rulemcp-en | 0 | this entry |
| 39 | WS8-T1/T2 verified; WS8-T3 already green, unticked (2026-12-06T1849Z) | qa-report 6/6; pytest 9.2.0 with test:py | 0 | this entry |
| 40 | `_shell.mjs` explains the 93 s hangs (2026-12-06T1847Z) | execFileSync waited for the pipe, not the answer; fixed with spawn+kill | 0 | this entry |
| 41 | qa-report polarity verified; peer suite red on sources (2026-12-06T1849Z) | skip-not-pass confirmed; screens.test 119/120, ENOENT sources | 0 | this entry |
| 42 | Full suite green with app gates: 122/122 (2026-12-06T1851Z) | no window, no hang; pytest 39 vs unittest 30 to unify | 0 | this entry |
| 43 | Python flake fixed at the cause (2026-12-06T1853Z) | PYTHONPYCACHEPREFIX private cache; WS8-T3 ticked; 3 tasks open | 0 | this entry |
| 44 | WS8-T4 verified; hidden window confirmed in a real run (2026-12-06T1854Z) | review 4/4 quiet, screens 6/6 with zero Electron windows | 0 | this entry |
| 45 | One python entry point; one red that was mine (2026-12-06T1905Z) | 127 tests, 126 pass: `every Python script compiles` hit a half-written `tools/*.py` (mtimes inside the run window) | 0 | this entry |
| 46 | WS8-T5 verified: lint green, pins exact, CI written (2026-12-06T1913Z) | ruff 0.14.6 + eslint 9.39.1 exact; `pnpm lint` passed; python 3.15 local vs 3.11 CI | 0 | this entry |
| 47 | Plan complete, verified on a quiet tree (2026-12-06T1925Z) | 127 node + 39 pytest, 0 fail; plan 0 open | 0 | [report](reports/2026-12-06T1925Z-plan-complete.md) |
| 48 | WS9-T1 verified on a still tree (2026-12-06T2044Z) | 134 node + 39 pytest, 0 fail; plan 0 open; `: Map(` bug removed | 0 | [report](reports/2026-12-06T2044Z-ws9.md) |
| 49 | `rule_tool_next` does not write the plan (2026-12-06T2048Z) | corroborated: tool now names architect WS1-T1, 63 open, while that plan's WS1 is done; file = the only tick | 0 | this entry |
| 50 | Correction: `rule_tool_next` DOES write, to the wrong line (2026-12-06T2054Z) | it ticked WS1-T2 while WS1-T1 was asked; rule: no `complete: true`, hand ticks, re-read the file after any tool call | 0 | this entry |
| 51 | `__proto__` bypass closed; second residual downgraded by me (2026-12-06T2057Z) | `Object.hasOwn` at validate.mjs:191 closes it (`spec: unknown key __proto__`); fetch-source has literal keys, so no prototype vector | 0 | this entry |
| 52 | S1 gate by the sidecar: 146 node + 39 pytest, still tree (2026-12-06T2101Z) | lookup fix verified, schema-walk test present, theme maxLength 60 | 0 | this entry |
| 53 | S1 closed with its limits named (2026-12-06T2104Z) | residuals R1 browser fetch, R2 dashboard readJSON, R3 startup schema reads; walk misses non-enumerable keys (JSON.parse cannot produce one) | 0 | this entry |
| 55 | S2 verified live; ADR 004 headers unimplemented (2026-12-06T2110Z) | 401/200/log proven with curl; CSP+XCTO+RP+XFO absent on both servers | 1 (medium) | [report](reports/2026-12-06T2110Z-s2.md) |
| 56 | Owner decision recorded: token only, no Host allowlist (2026-12-06T2124Z) | 401 stands; my 403/Host requirement withdrawn; ADR 004 headers still open | 0 | this entry |
| 57 | Broker per suite: two socket findings (2026-12-06T2147Z) | no chmod on the socket; predictable /tmp path; lock refused my run while the peer's was in flight | 0 | this entry |
| 58 | Loop closed; broker fixes verified (2026-12-06T2202Z) | socket 0600 + mkdtemp + drop verified; plan-sync 4/4; S4 named; my grep was timing, not git grep | 0 | [report](reports/2026-12-06T2202Z-loop-and-record.md) |
| 59 | S5 audit measured (2026-12-06T2208Z) | stack echoed at dashboard:697-699; headers already on the 500; fix shape + 4 assertions | 0 | [report](reports/2026-12-06T2208Z-s5-audit.md) |
| 60 | My S4 verdict was WRONG: it was build, not audit (2026-12-06T2212Z) | `git show HEAD:scripts/new_project.py` has no guard (:57 `Path(root) / a.slug`); 72+/28- in this batch | 0 | this entry |
| 61 | S5 verified closed: 500 body fixed, stack logged with pathname not req.url (2026-12-06T2214Z) | 5 open; plan-sync table 5 | 0 | this entry |
| 62 | Full gate taken by the sidecar after S5: 157 node + 45 pytest, still tree (2026-12-06T2214Z) | S5 tick fully earned; impl carries the id at :700-705; my earlier read caught an intermediate version | 0 | this entry |
| 63 | Owner ordered: oss O1-O3 → security S6 → trio audit (2026-12-06T2356Z) | sequence recorded; pre-emptions: `pkg-no-engines` forbids O3.1's `engines` field, Covenant text must stay intact | 0 | this entry |

## Owner decisions

All resolved on 2026-12-06, see [decisions.md](decisions.md).

| # | Decision | Delivered |
| --- | --- | --- |
| B1 | Implement `engine/themes/index.js` with real schema validation | backlog, before WS6 |
| B2 | Injectable loader via preload, ADR 003 unchanged | backlog, before WS6 |
| B3 | Every coordination step, commits included, travels through the outbox | now |
| N1-N6 | One correction block with the next `/rule-next` | done, cycle 2 |
| B1-3 | Override the FAIL: `/rule-next` travels behind a binding correction block | cycle 3 |
| F1-3 | WS4 tools get tests now, not at the WS4-T7 gate | cycle 3 |
| F2-3 | The 11:29-12:28 writes came from the peer in an unrecorded turn | anomaly, kept |

## Residuals

| # | Item | Where |
| --- | --- | --- |
| R1 | `./themes` exports the name list, not theme data | `engine/package.json:13`, fold into B1/B2 |
| R2 | rulemcp-it exclusion is right, its stated reason is not | `engine/test/render.test.mjs:31-33` |

## Delivery

Primary channel is **intercom** to `Video Engine` (`MANDATE.md` §4). `outbox.md` is the fallback
channel plus the delivery ledger: every send records time, command, report and the peer's
`lastRecordId`. `watermark.json` holds the last verified record so the same batch is never verified
twice, and `idle-state.json.work.unverified` is computed from it.

| Item | State |
| --- | --- |
| Binding block: FIX-1 validator (ADR 007), FIX-2 tests | sent 13:45, verified closed in cycle 4 |
| `/rule-next` | delivered, WS4-T4 started 14:26 (no session record: extension command) |
| `watermark.json` | `5a2e3d95`, verdict PASS, cycle 6 |
| Next batch | WS4-T5, `/rule-next` delivered over intercom 14:45Z |

| Handoff | [`HANDOFF.md`](HANDOFF.md) — state, how to resume, the five rules that survived |

## Machinery defects fixed

| Defect | Cause | Fix |
| --- | --- | --- |
| A delivery was swallowed (cycle 2) | `outbox.md` carried two fenced blocks; the poller saw the placeholder | one block only, `OUTBOX WARN`, contract test |
| The watcher watched **its own** session (11:58-14:22) | `--detach` dropped `PI_SESSION_FILE`, so "newest file" resolved to the sidecar's own session | `intercom.peerSessionId` is authoritative, `SIDECAR_SELF_SESSION` is passed to the daemon, `resolveTarget` is unit-tested |
| Two daemons raced on `idle-state.json` | no lock | `watch.pid` lock with stale-owner takeover |
| Nothing woke the peer | pull-only channel | intercom delivery, `wake.command` optional |

| Handoff | [`HANDOFF.md`](HANDOFF.md) — state, how to resume, the five rules that survived |

## Machinery

| File | Purpose |
| --- | --- |
| `MANDATE.md` | the mandate decided on 2026-12-06 |
| `config.json` | idle threshold, polling, policy |
| `watch.mjs` | idle watcher daemon, writes `idle-state.json` and `watcher.log`; exports `readOutbox` and takes `SIDECAR_*` env overrides |
| `test-watcher.mjs` | tests for the outbox contract and the watcher transitions (`node --test docs/sidecar/test-watcher.mjs`) |
| `fixtures/` | fixture outboxes and session files used by those tests |
| `outbox.md` | delivery channel for `/rule-next` |
| `prompt-other-chat.md` | one-shot prompt that makes the other chat poll the outbox |
| `decisions.md` | owner decisions from the interviews |
| `verify-preview.mjs` | independent check of the theme preview page |
| `run-bg.mjs` | detached runner: log in `artifacts/logs/`, pid in `runs/`, `status` and `tail` |
| `tests.mjs` | default test selection that never launches Electron; `--electron` opts in to the four window files |
| `artifacts/` | screenshots and outputs produced by the checks |

## Runtime state

`idle-state.json` holds the live view: target session, last write, quiet seconds, last record type,
`outbox` (armed, blockCount, command) and `delivery` (stalled, stalledSince). Start the watcher with
`node docs/sidecar/watch.mjs --detach`; test it with `node --test docs/sidecar/test-watcher.mjs`.
