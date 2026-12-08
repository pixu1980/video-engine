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
| 64 | Trio audit slice 1: architect's 4 high items are satisfied (2026-12-07T0322Z) | F1 module, F10 tests, F12 source/artifact/qa, F2 scene schema — all delivered; plan is a 2026-12-05 snapshot | 0 | [report](reports/2026-12-07T0322Z-trio-audit-slice1.md) |
| 65 | Execution order to zero written; Covenant fetched for O2 (2026-12-07T1140Z) | 38 items across 4 plans; `EXECUTION-ORDER.md`; `artifacts/contributor-covenant-2.1.md` unblocks O2.2 | 0 | — |
| 66 | O2 verified; two defects found (2026-12-07T1152Z) | Covenant verbatim (2 diff lines, 1 replacement), DCO job real, counts moved, plan-sync green. **New**: suite not hermetic — 3 failures on a pristine worktree at `a1cbb7e` because `local-token.test.mjs:204` needs gitignored `videos/tokensave-promo-it`; CI test job cannot pass from a fresh checkout. **Fix**: CoC contact method is a public profile URL, needs a private channel | 0 | — |
| 67 | Fixes verified by the sidecar's own repro (2026-12-07T1158Z) | `7a65e88` + `33e42b5`: pristine checkout at `33e42b5` (no `videos/`) → 157 node + 45 pytest green, the same command that failed 3 tests at `a1cbb7e`. CoC vs artifact: 1 replacement, the DCO address. Peer pinned the real mechanism at `app/main.mjs:192` (`-probe` filter). New hazard: `*-fixture` names are visible to `listProjects` | 0 | — |
| 68 | Fixtures verified hermetic; O3 release gate broken at its own tag (2026-12-07T1210Z) | Pristine worktree at `67420f9`, no `videos/` → 160 node + 45 pytest green, no `videos/` created. **Blocking**: `changelog.mjs --check` exits 1 at `v0.1.0` (7 generated bullets vs 6 in file; the missing one is `627f4e9`, the commit that writes CHANGELOG) → `release.yml:35` fails on the real tag. Fix: exclude commits touching CHANGELOG; move the unpublished tag | 0 | — |
| 69 | O3 closed and verified; O3's blocking defect fixed (2026-12-07T1830Z) | At tag `v0.1.0 -> 6748f48`: `release-check` 0, `changelog --check` 0, `--tag 0.1.0` normalised 0, 0 remote tags. All `app/entry.mjs` imports resolve, 5 tools start, release+entry-guard 9/9. Pristine `c6574b5` (no `videos/`): **165 node + 45 pytest green**. `### Security` absence justified by the log (no security scope in range) | 0 | — |
| 70 | O5 verified; lint hole found, and it was mine too (2026-12-07T1844Z) | SPDX 12 files + shebang order, spdx 4/4, eslint 0 now, oss 8 open. **Corrected**: 6 lint errors at `6748f48`, not 5 — the extra is `entry-guard.test.mjs:21` unused `isMain`. My own verdicts (157/160/165/170) never covered lint, so "green" meant "tests only" | 0 | — |
| 71 | Lint gate verified; O12 is a ghost (2026-12-07T1856Z) | Pristine `38518ff`, no `videos/`: 170 pass, 0 fail, 45 pytest, **lint 0** → "both suites green, lint clean, on a still tree". ADR 013 names the `v0.1.0` incident. Correction: release.yml lint sits *after* the tag check (`:36-39`), not before. **O12 = ghost**: oss row at `plan-of-plans.md:21`, edges `:49-50` (with O6, beyond the item), gate `plan-sync.test.mjs:30` passing | 0 | — |
| 72 | O12 ghost ticked; snapshot gate verified by reproduction (2026-12-07T1906Z) | Pristine `a7e059f`: 171 pass, 0 fail, 45 pytest, lint 0. I mutated `privacy.md` to 2026-12-04 → `plan-sync` fails with `privacy.md: plan says 2026-12-04, its audit says 2026-12-05`. oss **7** open, index 7. Note: `ebaefc0` was amendable (nothing pushed) — their correction-in-later-body is a choice, not a constraint | 0 | — |
| 73 | O4 verified; its gate reproduced with injected violations (2026-12-07T1922Z) | Pristine `49ac974`: 176 pass, 0 fail, 45 pytest, lint 0. I appended a `videos/` image and a workflow badge to README → 3 fails naming both. Static shields only, no cross-platform claim, provenance at `README.md:16`. oss **6**, plan-sync 5/5. Ruling: O9 and O10 not batched (a tick with existing evidence vs a generated artifact + ADR) | 0 | — |
| 74 | O9 verified; disclosure found unrecorded (2026-12-07T1936Z) | oss **5**; `3eb29bc` names the exact command at `README.md:16-17`; `examples/mindmap` exists; `30e5ea7` confirmed nonexistent; gate has teeth (I changed the command → `readme.test` fails "names the exact command that regenerates it"). **Gap**: the peer said `49cdebd`'s message discloses the guessed hash — it does not, and no commit or plan mentions `30e5ea7` | 0 | — |
| 75 | O10 verified; the `Ships in the app` column is inverted (2026-12-07T1952Z) | oss **4**; 99 rows, 0 UNKNOWN; `--check` exit 0, and exit 1 both ways (98/99 removed row, 100/99 invented row — my first mutation was a no-op on a nonexistent `yargs` row, corrected). Pristine `baea5f8`: 182 pass, lint 0. **Defect**: `electron` marked no though `app/main.mjs` requires it; `playwright` marked yes though only `scripts/render.mjs` uses it — the column contradicts its own definition, and the reason given reads it off devDependencies | 0 | — |
| 76 | O10 fix verified; ADR index found two short (2026-12-07T2006Z) | Flip of `electron` in the artifact → notices.test 2 fails ("the framework the app is made of ships"); `--check` 99/99; pristine `5669a67`: 182 pass, lint 0. **New evidence**: `docs/adr/` 14 files vs `ADR.md` 12 — 013 and 014 absent, from a generator documented as stale-cache. `CONTRIBUTING.md` mentions adr 0 times. O11 neighbours: `SKILL.md:10` H1 still js-video, `README.md:207` npm/npx line in a pnpm-only project | 0 | — |
| 77 | O6 verified; O7 confirmed as a legitimate conditional tick (2026-12-07T2020Z) | Pristine `dc7d516`: 186 pass, 0 fail, 45 pytest, lint 0. ADR index 14/14; removing the two `013` rows → adr-index 1 fail naming the file. `GOVERNANCE.md:24` supersession, `:39` funding + donor separation, `CONTRIBUTING` mentions adr. **O7**: 8.1 and 8.3 satisfied at `GOVERNANCE.md:39`; 8.2 is conditional ("if a channel exists") and the condition is false — tick must say so | 0 | — |
| 78 | **oss at zero**, verified (2026-12-07T2038Z) | Pristine `101a99a`: 193 pass, 0 fail, 45 pytest, lint 0. `_electron-app` 0, `oss` **0** (index row 0), security 5, architect 12, privacy 10. `skill.test` flipped to 0.2.0 → 1 fail "package.json is the source of truth". README npm/npx = 0. `trademark.test.mjs:23` reads `git ls-files`. Corrections: my `~/.claude/skills` note was over-broad (that block is install-as-skill); `101a99a` exists only because a tick was written before its commit | 0 | — |
| 79 | S6 verified, with a hole in the wrapper (2026-12-07T2054Z) | Pristine `cac9e43`: 200 pass, 0 fail, 45 pytest, lint 0; `source-prompt.test` 7/7; `SKILL.md:88-93` has the rule. **Found**: `fetchedAt` is only `.slice(0,20)` (`source-prompt.mjs:44`) while `url` and `hash` are sanitized/validated — `fetchedAt: '\"><b>not data</b>'` rewrites the wrapper, and `problemsOf` stays silent. `slice` is not sanitisation. Fix: ISO regex + same stripping + report a malformed time | 0 | — |
| 80 | S6+S10 verified; S7 pre-audited (2026-12-07T2108Z) | Pristine `3d946b1`: 205 pass, 0 fail, 45 pytest, lint 0; wrapper tests 12/12; my exploit now `fetched="unknown"` + `problemsOf` reports it; hostile url → `about:blank`. **S7**: 8.1 ghost (0 carets, 100 integrity lines); 8.2 open (0 audit steps); 8.3 open and `tools/openverse.py:38-41` reads and writes with no content-type or cap, while `fetch-source.mjs:157` already refuses non-text + caps; plan path `scripts/openverse.py` is stale | 0 | — |
| 81 | S7 verified; S8 pre-audited (2026-12-07T2122Z) | Pristine `b5a0d0d`: 209 pass, 0 fail, 50 pytest, lint 0; audit-gate 4/4; test_openverse 5/5. `download()` uses a **bounded read** `r.read(MAX_BYTES + 1)` and touches `dest` only after checks. `pnpm audit` not re-run by me (network). **S8**: `:594` 80 events and `:599` 12 sessions already present; `walk` `:317-333` has no file cap, no 32 MB skip; no `truncated` flag anywhere | 0 | — |
| 82 | S8 verified; a dead assertion found in its gate (2026-12-07T2136Z) | Pristine `c9934a6`: 212 pass, 0 fail, 50 pytest, lint 0. Cap 50 `:318`, 32 MB skip `:319`/log `:367`, top-level `truncated` `:650-656`, symlink comment, `JSV_SESSIONS_DIR` `:38`. **Defect**: `payload-ceiling.test.mjs:105` asserts `state.sessions`, but sessions live at `state.tokens.sessions` (`:646`) → `undefined`, assertion can never fail; the 12-session cap is guarded only by static text matches `:121/:123` | 0 | — |
| 83 | **security at zero**; two residuals in the permissions class (2026-12-07T2152Z) | Pristine `f1dfbeb`: 216 pass, 0 fail, 55 pytest, lint 0. `jsv_common.py:87-99` FILE_MODE/DIR_MODE + `fchmod` before the first byte. **Residuals**: `tools/shift_voice.py:33` writes `words.json` with the umask while `PRIVACY.md:7-8` claims 0o600 (survives only because `write_text` preserves an existing mode); the gate `permissions-gate.test.mjs:31` matches one literal pattern in one file, so it cannot see it. Also umask writes: `new_project.py:107` brief.md, `sfx.py:87/123/125`, `openverse.py:165` | 0 | — |
| 84 | Permissions sweep verified; architect F8/F9 split measured (2026-12-07T2208Z) | Pristine `4e742c0`: 216 pass, 0 fail, 55 pytest, lint 0. `shift_voice.py:33` → `write_words`; 3 bare writes left, all in the 2 allowlisted files; appending a bare write to `shift_voice` → gate fails naming `tools/shift_voice.py (1)`. **F8**: 10.3 ghost, 10.2 real (`app/main.mjs:183` and `dashboard/server.mjs:136` both define `listProjects`), 10.1 stale premise (769 lines, not 230). **F9**: 11.3 ghost (`server.mjs:544` platform guard), 11.2 half-real (`contact_sheet.py:31` already conditional), 11.1 real (no `locale` in `engine/index.js`), 11.4 real (no CI matrix) | 0 | — |
| 85 | **architect at zero**, verified; privacy pre-audited (2026-12-07T2226Z) | Pristine `cf786de`: 223 pass, 0 fail, 55 pytest, lint 0. `app/projects.mjs:21` sole projects-root scan, both callers import it; `FONT_CANDIDATES` `contact_sheet.py:21`; matrix `[ubuntu-latest, macos-latest]` `ci.yml:127`. Locale: `runtime.js:242` undefined, `shapes.js:80` `o.locale \|\| S.locale \|\| 'it-IT'` — fallback accepted, migration to be priced. **Privacy**: two **accepted** ADRs promise absent code — ADR 005 `tools/purge.mjs` missing, ADR 006 `disclosure` absent from all `.js/.mjs/.json` | 0 | — |
| 86 | Purge verified end-to-end; ADR-artefact gate vacuous; owner ruled on F4 (2026-12-07T2244Z) | Pristine `8375773`: 229 pass, 0 fail, 55 pytest, lint 0. Purge run by me on a `/tmp` fixture: dry run lists 4 paths and removes nothing, `--yes` removes exactly those, keeps `scenes.js`+`brief.md`. F10 `server.mjs:36-37`, F3 `tts_edge.py:60-65/81-82`. **Gate defect**: `claimedPaths()` extracts **0** claims because ADR 005 writes the path bare (`005:14`) while the regex demands backticks — first test can never fail. **Owner decision (ask, 2244Z): F4 disclosure = implement, sidecar does the visual check** | 0 | — |
| 87 | ADR gate now has teeth; F4 GO delivered to the peer (2026-12-07T2302Z) | Pristine `3eb631d`: 230 pass, 0 fail, 55 pytest, lint 0. Moving `docs/contracts/trust-boundaries.md` → 1 fail naming ADR 008 + the path (before: nothing). `MIN_CLAIMS = 3` at `:50`; `purge examples/mindmap` → exit 2. Owner's F4 decision relayed (they had crossed): implement + sidecar visual check. Ruled: `--update` stays in their commit (my write scope is docs/sidecar), check happens at that commit, failure = follow-up commit. Order: F4 → F1.2/F1.4 → F9.3 → F5 → F7 as ADR first | 0 | — |
| 88 | F4 visual check: structure passes, contrast fails on the light theme (2026-12-07T2330Z) | Measured by diffing `disclosure:true` vs `false` frames and histogramming luma (inline images unavailable in this harness). mindmap 16.9:1, rulemcp-en 17.2:1, **lesson 3.1:1** (plate 139 vs text 246). Cause: `runtime.js:534-535` multiplies `globalAlpha 0.72` by `rgba(0,0,0,0.55)` = **0.396** effective → `235×(1-0.396)=142`, measured 139-142. Also: 19px = 1.76% of height; margin 23px, not title-safe (54px). Goldens: exactly 8 hashes moved, matching their count; drawn in the render path, static | 0 | — |
| 89 | F4 accepted after the fix: contrast 3.1:1 → 12.6:1 on the light theme (2026-12-07T2350Z) | At `d64df59`: mindmap 20.6:1, lesson **12.6:1** (plate 51 vs computed 55), rulemcp-en 20.7:1; margins 54/54 title-safe; type 28px = 2.6% of height. Gate 235 pass + 55 pytest + lint 0; `disclosure.test.mjs` 5/5 incl. the `globalAlpha` guard at `:84`; golden 8 hashes. Structural note handed over: theme-computed contrast is sound only because alpha 0.78 caps the plate at 56 | 0 | — |
| 90 | Peer stalled ~2h53m after the F4 tick; re-poked and working again (2026-12-07T2334Z) | Session `01a2460d` was *live but idle* with last record 20:39:47Z while my acceptance/`/rule-next` produced no record — queued prompt consumed silently. A fresh short prompt woke it (5033 → 5047 records in 45 s). Peer now on privacy F1.2/F1.4 | 0 | — |
| 91 | F1 rejected: `counts` leaks the prompt through `tokens.sessions[].title` (2026-12-08T0002Z) | Ran the server per mode with a marker fixture and walked every string: `LEAK @ $.tokens.sessions.0.title` in **counts** (~80 chars), and `short` carries a 120-char title while promising 60-char lines. `server.mjs:670` redacts `claude.title`/`claude.events`; `:646` projects `tokens.sessions` untouched. Gate 237 pass + lint 0; test 2/2 because it asserts named fields, not the payload | 0 | — |
| 92 | F1 accepted after the fix; bookkeeping bug and pre-audit of the last five (2026-12-08T0002Z) | `f813f24`+`ce8d375`: my probe shows `counts` carries **no** marker anywhere and `short` clips **every** string at 60 (both titles + event). Gate 239 pass + 55 pytest + lint 0; session-text 4/4. **Bookkeeping**: `privacy.md:31` ticks F3 while 3.1-3.4 are all `[ ]`. **Pre-audit**: F6 ghost (`render.mjs:35/241/248` proves the token on `--serve`); F8 ghost (table+edges+gate); F9.2 **real** (`grep -c PRIVACY README.md SKILL.md` → 0/0); F3.3 real; F5/F7 real | 0 | — |
| 93 | F9.3 gate works below 6 but not above; 3.3 bookkeeping; F3.4 control asked (2026-12-08T0025Z) | Gate 242 pass + 55 pytest + lint 0; README `## Data flow` at `:249`, page linked README×2/SKILL×1, `plan-of-plans.md:53` edge present. **Two of my mutations were botched** (`.bin` extension not matched; replacements missed the page's text) — corrected: 4/16 fails, invented `.md` fails. **Hole**: docstring says "requires each one", assertion is `>= 6` → deleting `voice.mp3` passes. **Bookkeeping**: 3.3 still `[ ]` though the tick calls it delivered. F3.4: stub approved + sentinel + control run without `--offline` | 0 | — |
| 94 | F3.4 verified (+class sweep); F6 was reported ticked but is open (2026-12-08T0040Z) | Gate 242 node + **57 pytest** + lint 0; deleting `voice.mp3` fails naming it (canary `MIN_NAMES = 10` on extraction only); `--offline` **exit 2** measured by me; `raise SystemExit(main() or 0)` at the tail. Class sweep: `check_script.py` already `SystemExit(main())`, `music.py` has no `main()` → **no other instance**. **Claim/code mismatch**: `5d0f24b` ticked **F8**, not F6 (`WS2-T4` untouched) → privacy 3 = F5, F6, F7 | 0 | — |
| 95 | F5+F6 verified; privacy at 1 (F7); vocabulary claim corrected (2026-12-08T0105Z) | Gate 245 node + 57 pytest + lint 0 at `003970e`. `source.schema.json` requires `license`+`lawfulBasis`, enum 6 valori, nessun `default`; refusi **prima della rete** (exit 1, host invalido mai contattato). **Correzione**: il vocabolario non era in `brief.schema.json` (che ha `status: verified/unverified/invented`) — è nuovo, e vive in **due posti** (`fetch-source.mjs:27` + schema) senza test che li leghi. F7: ADR, e la ragione per non riscrivere gli originali è che `words.json` è legato a `voice.mp3` — riscrivere in place cambia l'evidenza | 0 | — |
| 96 | ADRs 015/016 verified; two sub-items ticked by a decision, not by work (2026-12-08T0130Z) | Gate 248 node + 57 pytest + lint 0 at `2a44f78`; drift gate has teeth (adding `'marketing'` → fail). **My error**: my grep was truncated by `head -12` — `brief.schema.json:86` has the vocabulary since `a50c132`, so their claim was right and the dialect had two homes before the batch. **Findings**: 9.1 ticked with no redaction mode existing; 9.2 ticked with `derived|truncat|160|220` absent from README, PRIVACY and ADR 016. Order set: mask + 9.3 gate → display → export | 0 | — |
| 97 | Mask verified; the correction overshot (9.1/9.3 delivered but marked Not yet) (2026-12-08T0150Z) | `0a524b9`: gate 253 node + 57 pytest + lint 0, `redact.test.mjs` 4/4. I ran 9 cases incl. `c:/users/anna/x`, `fix@2`, `git@`, `https://user:pw@host` → all masked correctly, idempotent. ADR 016 pins home **by pattern** (better than what I asked) and both remote forms. **Findings**: 9.1 and 9.3 are `[ ]` while the mode (`server.mjs:52/66/79-80`) and the gate exist → false "Not yet". Export → **9.4** own line/commit. The `redacted` gate walks two places while `counts` walks the whole payload → recommend allowlist (fails closed) | 0 | — |
| 98 | 9.1/9.2/9.3 verified; `privacy-limits` README side is loose (2026-12-08T0212Z) | Gate 256 node + 57 pytest + lint 0 at `61d5b6c`; 9.4 line added; fail-closed walker with allowlist `$.root`/`$.sessionsDir`. **Finding**: deleting the truncation bullet fails only on `120` — `80` matches `:5180`, `12` matches `12.5,13`, so 4 of 5 `README.includes(N)` assertions test nothing. Fix: match phrases. Export design approved + 4 catches: masked source path in the header, `openSync('wx')` + realpath guard, refuse derived input, copy mode 0600 | 0 | — |
| 99 | **Five plans at zero** (2026-12-08T0230Z) | `f141704`: 262 node + 57 pytest + lint 0; export verified end to end by me (0600, source hash+mtime unchanged, 5 refusals, masked header). Night: **79 commit, 79 con DCO**, 396 file, 16 ADR, 52 test file. **Non verificato**: `pnpm audit` (rete), CI mai eseguita (`origin/main` = `5deca34`, 79 dietro), leggibilità in riproduzione (misurata, non guardata). Report: `reports/2026-12-08T0230Z-plan-of-plans-zero.md` | 0 | — |
| 100 | Owner decided: **cut 0.2.0 and push** (2026-12-08T0238Z) | Chiesto al peer: bump `package.json`+`SKILL.md` (gate di coerenza), CHANGELOG generato con tag **creato una volta** sul commit che porta la sezione, i miei 8 file di record committati ma **non** `watcher.log` (va in `.gitignore`), poi `push origin main` + tag. La prima CI della storia: 79 commit in un colpo, quindi va riportata **job per job**, e se rossa il tag resta e il fix è un commit successivo | 0 | — |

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
