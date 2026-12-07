# security audit

- **Role**: security v2
- **Date**: 2026-12-05
- **Scope**: security crea un trio per la security e aggiungilo nell'orchestrazione del plan-of-plans

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Evidence only: the commands this run executed with their measured values, the files it read,
the sources it consulted. No opinions - those belong in the review.

## Evidence

| What was measured | How | Result |
| ----------------- | --- | ------ |
| E1 model output is untrusted input | `sed -n '/function normalizeVideo/,/return out;/p' engine/runtime.js`; `find . -name "*schema*" -not -path "./.venv/*"` | normalizeVideo copies unknown keys with Object.assign and validates 14 lines; schema files: 0; no size caps anywhere in the JSON path |
| E2 Host header accepted | live probe: `PORT=5199 node dashboard/server.mjs`, then `curl -H "Host: evil.example" http://127.0.0.1:5199/api/state`; same on `node scripts/render.mjs <proj> --serve --port 5198` | both returned 200; `grep -rinE "req.headers.host|origin|referer"` on both servers returns no match; no CORS header in the response |
| E3 symlink escape | `ln -sfn /etc/hosts videos/_probe/link.txt` then `curl http://127.0.0.1:5199/file/_probe/link.txt`; `ln -sfn /etc/hosts /tmp/probe_proj/leak.txt` then `curl http://127.0.0.1:5198/leak.txt` | 200 on both servers; `../` traversal returned 403 (`/file/_probe/..%2F..%2Fpackage.json`); containment checks at render.mjs:71 and server.mjs:225 use string prefix plus `fs.statSync(f).isFile()`, which follows links. Fixed in WS1-T3: both servers now answer 404 through `resolveStaticFile`; proof `tests/node/static-guard.test.mjs`. |
| E4 CLI path traversal | `.venv/bin/python scripts/new_project.py ../escaped --root /tmp/np2 --format lesson` | printed `Project created: /tmp/np2/../escaped` and created `/tmp/escaped` outside the root; `scripts/new_project.py:57` joins the raw slug |
| E5 error leak and reflect | `grep -n "e.stack\|__error\|innerHTML" dashboard/server.mjs engine/runtime.js dashboard/index.html` | server.mjs:229 returns a full stack to the caller; runtime.js:244 writes `window.__error` into innerHTML; dashboard/index.html uses esc() on data fields but innerHTML for frames |
| E6 prompt injection path | read of SKILL.md phases 2 to 6 and of examples briefs | the agent is told to run scripts and write scenes.js; source material is free text; no rule marks fetched text as data; no hash field |
| E7 dependency and download checks | `cat package.json`; `ls package-lock.json`; `ls .github/workflows`; read of tools/openverse.py download path | playwright `^1.50.0`; lockfile with 2 resolved entries; no workflows; openverse writes the response body with no content-type or size check |
| E8 payload ceiling | `curl -s http://127.0.0.1:5199/api/state | wc -c`; read of the events cap in server.mjs | 3661 bytes today; per-file event cap 400; no cap on session file count or response size; files up to 50 walked |
| E9 artifact permissions | `grep -n "write_text\|writeFileSync" scripts/jsv_common.py scripts/tts_edge.py scripts/new_project.py` | plain write calls, no chmod; umask decides permissions |
| E10 trust boundary undocumented | `ls SECURITY.md docs/contracts 2>/dev/null` | neither exists; the only trust notes are in ADR 001 to 006 |
| E11 orchestration gap | `cat docs/plans/plan-of-plans.md` | persona table holds architect and privacy only; no security row and no security edges |

## Probes run (local, then stopped)

| Probe | Command | Result |
| ----- | ------- | ------ |
| Monitor Host spoof | `curl -H "Host: evil.example" .../api/state` | 200 |
| Monitor payload size | `curl -s .../api/state | wc -c` | 3661 |
| Monitor symlink | `curl .../file/_probe/link.txt` | 200, contents of /etc/hosts |
| Monitor traversal | `curl .../file/_probe/..%2F..%2Fpackage.json` | 403 |
| Serve Host spoof | `curl -H "Host: evil.example" http://127.0.0.1:5198/` | 200 |
| Serve symlink | `curl http://127.0.0.1:5198/leak.txt` | 200 |
| Engine assets exposure | `curl .../runtime.js`, `.../components.js` | 200, 200 (expected: the preview loads them) |
| Slug traversal | `new_project.py ../escaped --root /tmp/np2` | created `/tmp/escaped` |
| Unsafe patterns | `tokensave_unsafe_patterns(exclude_tests=true)` | 0 matches (no unwrap/expect/panic class in JS or Python here) |
| Shell injection surface | `grep -rn "shell=True" scripts tools` | no match; every subprocess call passes an argument list |

Both probe servers were stopped after the test. Probe files were removed.

Reading these results today: every value above is the value as measured, and a `403` row is a
measurement from that run, not the contract. The contract lives in `docs/plans/security.md` WS1-T3 and
the gate is `tests/node/static-guard.test.mjs`. E3 carries the one line that links the finding to the
fix.

## Graph health (tokensave, 2026-12-05)

| Metric | Command | Value |
| ------ | ------- | ----- |
| Graph size | tokensave_status | 467 nodes, 530 edges, 45 files |
| Cycles | tokensave_circular | 0 (run in the architect audit; unchanged) |
| Dangerous pattern scan | tokensave_unsafe_patterns | 0 matches |

## Files read

- engine/runtime.js, engine/components.js, engine/index.html
- scripts/render.mjs, scripts/new_project.py, scripts/jsv_common.py, scripts/tts_edge.py
- dashboard/server.mjs, dashboard/index.html
- tools/openverse.py, tools/check_script.py
- package.json, package-lock.json, .gitignore, SKILL.md, docs/plans/plan-of-plans.md, docs/adr/*.md

## Sources consulted

- No external source was consulted. Findings rest on local probes and file reads quoted above. A dependency CVE
  review is deferred to the CI step of S7.

## Decisions taken with the user

1. Scenes are written by a local model but parameterized by JSON. The JSON is the contract, and it is untrusted input.
2. Host allowlist rejected: token only, residual DNS rebinding risk documented.
3. Slug handling: sanitize first. If sanitizing fails, reject with a clear error.

## Commands run

`curl` probes against two local servers, `ln -s`, `grep`, `sed`, `find`, `ls`, `cat`, `python scripts/new_project.py`, plus
`tokensave_*` queries. No repo file was modified by the audit. Probe folders were removed.

## Out of scope observations

- `.gitignore` line 4 still holds an Italian comment from an earlier translation pass.

## Guardrail status

`rule_tool_check` with `rule-styleguide-markdown` on the documents of this run:

| Document | Result | Notes |
| -------- | ------ | ----- |
| docs/plans/security.md | 66/67 | `ai-plain-sentence-length` on the generated header and two step lines |
| docs/plans/plan-of-plans.md | 66/67 | `ai-plain-sentence-length` on the index tables |
| docs/reviews/security.md | 66/67 | `ai-plain-sentence-length` on the finding table |
| docs/audits/security.md | 66/67 | `ai-plain-sentence-length` on the evidence table |

The checker joins table rows into one sentence before it counts words. Any evidence table with a
command column exceeds the 25-word limit. The same limit was measured on the architect run with a probe
document. Tables stay: `rule_tool_impersonation` merges findings by reading them.
