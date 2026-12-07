# architect audit

- **Role**: architect v2
- **Date**: 2026-12-05
- **Scope**: Render and scene customization surface, plus the path to an Electron app with a vanilla web UI for data entry, scraping inputs and generated-content analysis.

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Evidence only: the commands this run executed with their measured values, the files it read,
the sources it consulted. No opinions - those belong in the review.

## Evidence

| What was measured | How | Result |
| ----------------- | --- | ------ |
| E1 engine is not a module | `grep -n "window.JSV\|window.__" engine/runtime.js`; `grep -n "script src" engine/index.html`; `grep -n "loadScript('scenes.js" engine/runtime.js`; `grep -n "^export\|module.exports" scripts/render.mjs dashboard/server.mjs engine/runtime.js engine/components.js` | runtime.js:7 `const R = (window.JSV = {})`; index.html:10-11 two script tags; runtime.js:222 `loadScript('scenes.js?v=' + random)`; export grep: no match |
| E2 no scene schema | `sed -n '/function normalizeVideo/,/return out;/p' engine/runtime.js`; `find . -name "*schema*" -not -path "./.venv/*"` | normalizeVideo body: 14 lines (defaults, theme merge, duration, start/end resolution, sort); schema files: 0 |
| E3 pipeline entry points | entrypoint scan (`if __name__`, `main().catch`, `JSV.boot`); `grep -rc "add_argument" scripts/*.py tools/*.py`; `grep -n "progress.json" scripts/render.mjs` | 11 entry points (9 Python, render.mjs, engine boot); add_argument counts 6,6,8,5,10,6,11,3,8,10,3 = 76 flags; progress.json written from render.mjs:235 only |
| E4 templates are code | `sed -n '38,84p' engine/runtime.js`; `grep -c "^  C\.[a-zA-Z]* = " engine/components.js`; tokensave_gini(metric=lines), tokensave_health | 7 theme objects at runtime.js:39-81; 31 component assignments in components.js (527 lines); gini lines 0.4978 (high), health equality 0.329, quality_signal 7952 |
| E5 voice surface | `grep -n "it-IT-IsabellaNeural\|\"-8%\"\|en-GB-SoniaNeural" scripts/tts_edge.py`; `grep -n 'startswith("it-")' scripts/tts_edge.py` | lines 182-186 defaults (voice it-IT-IsabellaNeural, rate -8%, en-voice en-GB-SoniaNeural); line 197 lists only `it-` voices; per-chunk override only `[voice:x]` tags |
| E6 script and brief are text | `grep -n "BRIEF = " -A 4 scripts/new_project.py`; read of tools/check_script.py | BRIEF is a template string at new_project.py:18; markup `[pause N]`, `[en]`, `[voice:x]`; check_script.py validates text with regex rules, no data model |
| E7 cross-layer import | `grep -n "sys.path.insert\|import tts_edge" tools/check_script.py` | lines 54-56: tools script inserts scripts/ on sys.path and imports the tts_edge CLI module |
| E8 dashboard coupling | `grep -n "function state()" -A 6 dashboard/server.mjs`; `grep -n "u.pathname" dashboard/server.mjs`; `wc -l dashboard/server.mjs dashboard/index.html` | state() at 183 mixes projects, Claude sessions, processes; routes at 220-222 (`/`, `/api/state`, `/file/:slug/:path`), all read-only; 230 + 248 lines |
| E9 host coupling | `grep -n "platform !== 'win32'\|C:/Windows/Fonts\|C:\\\\Windows" dashboard/server.mjs scripts/contact_sheet.py tools/storyboard_sheets.py`; `grep -n "toLocaleString('it-IT')" engine/components.js`; `grep -n "language=ita" scripts/mux.py` | server.mjs:146 returns early when not win32; contact_sheet.py:31 and storyboard_sheets.py:12 hardcode C:/Windows/Fonts/consola.ttf; components.js:201 formats numbers with it-IT; mux.py:71 subtitle language ita |
| E10 no tests | `find . -path ./node_modules -prune -o -path ./.venv -prune -o -path ./.git -prune -o \( -name "*test*" -o -name "*spec*" \) -print \| wc -l`; tokensave_health | 0 test or spec files; 96 functions + 15 arrow functions in graph; redundancy 0.9899 with dead_count 1; no coverage data |
| E11 no static checks | `ls .eslintrc* ruff.toml pyproject.toml .github/workflows 2>/dev/null`; tokensave_health | no config files, no workflow; 1 dead function |
| E12 no source or artifact model | read of examples/rulemcp-promo-*/brief.md; `grep -n "_index.json" scripts/render.mjs`; `find . -name "*.json" -not -path "./node_modules/*" -not -path "./.venv/*"` | briefs hold a free-text Sources section; only data.json (language) and storyboard/_index.json are structured outputs; no analysis JSON |

## Graph health (tokensave, index of 2026-12-05)

| Metric | Command | Value |
| ------ | ------- | ----- |
| Quality signal | tokensave_health | 7952 / 10000; acyclicity 1.0, depth 1.0, equality 0.329, redundancy 0.9899, modularity 0.9762 |
| Files / edges / density | tokensave_dsm(format=stats) | 45 files, 10 edges, density 0.0051, 11 clusters, largest cluster 10 |
| Cycles | tokensave_circular | 0 |
| Dependency depth | tokensave_dependency_depth | max 2 (jsv_common chain: check_script -> tts_edge -> jsv_common) |
| Line inequality | tokensave_gini(metric=lines, scope=file) | gini 0.4978; outlier engine/components.js 527 lines |
| Hotspots | tokensave_hotspots | top entries are the two 507-line example scenes.js files (108 outgoing edges each), then MONO helper (40 incoming) |
| Graph size | tokensave_status | 467 nodes, 530 edges, 45 files, 18 Python + 10 JavaScript files |

## Files read

- engine/runtime.js, engine/components.js, engine/mindmap.js, engine/index.html
- engine/examples/lesson-16x9.scenes.js, engine/examples/short-quiz-9x16.scenes.js
- scripts/render.mjs, scripts/tts_edge.py, scripts/transcribe.py, scripts/mux.py, scripts/jsv_common.py, scripts/new_project.py, scripts/sfx.py, scripts/compose.py, scripts/contact_sheet.py, scripts/check_deps.py
- tools/check_script.py, tools/check_cues.py, tools/script_from_table.py, tools/shift_voice.py, tools/storyboard_sheets.py, tools/insert_clips.py, tools/compose_avatar.py, tools/music.py, tools/openverse.py
- dashboard/server.mjs, dashboard/index.html
- README.md, SKILL.md, references/*.md, profiles/*.md, examples/*/brief.md, package.json

## Sources consulted

- Electron security documentation, https://www.electronjs.org/docs/latest/tutorial/security (fetched 2026-12-05): recommendations 2, 3, 4, 7, 17 apply to this app - no Node integration for remote content, contextIsolation on, process sandbox on, `script-src 'self'` CSP, validate every IPC argument.
- No other external source was consulted. Dependency and version checks are deferred to WS6-T1.

## Commands run

`grep`, `sed`, `find`, `wc`, `node --check`, `python -m py_compile`, `node scripts/render.mjs <project> --still`,
`node scripts/render.mjs <project> --meta`, `tokensave_*` graph queries. No file was modified by the audit.

## Guardrail status

`rule_tool_check` with `rule-styleguide-markdown` run on every document of this run:

| Document | Result | Notes |
| -------- | ------ | ----- |
| docs/plans/plan-of-plans.md | allPass, 67/67 | index written by hand |
| docs/plans/_electron-app.md | 65/67 | `ai-plain-sentence-length` on file-inventory lines and on the risk list |
| docs/plans/architect.md | 66/67 | `ai-plain-sentence-length` on the generated header and on two step lines |
| docs/reviews/architect.md | 66/67 | `ai-plain-sentence-length` on table rows, written by `rule_tool_impersonation` |
| docs/audits/architect.md | 66/67 | `ai-plain-sentence-length` on table rows of this file |

Cause, measured with a probe document: the checker joins bullets, table rows and adjacent list
items into one sentence, then applies the 25-word limit. Any evidence table with a command column
exceeds it by construction. Fenced code blocks are skipped, prose paragraphs are not.

Action taken: the past participle of cancel now uses one l, and long prose sentences were split. Residual
failures stay on tabular or generated blocks only. Rewriting the review table would break the
merge format of `rule_tool_impersonation`, so it stays as the tool writes it.

## Out of scope observations

- `scripts/sfx.py` depends on the third-party Real SFX tool and its own sound library; a stock install cannot run it.
- `tools/music.py` synthesizes one fixed progression (92 BPM, A minor); a second track means a new script.
