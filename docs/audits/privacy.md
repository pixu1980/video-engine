# privacy audit

- **Role**: privacy v2
- **Date**: 2026-12-05
- **Scope**: privacy crea un trio per la privacy e aggiungilo nell'orchestrazione del plan-of-plans

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Evidence only: the commands this run executed with their measured values, the files it read,
the sources it consulted. No opinions - those belong in the review.

## Evidence

| What was measured | How | Result |
| ----------------- | --- | ------ |
| E1 session content exposure | `grep -n "SESS_DIR" dashboard/server.mjs`; `grep -n "kind: 'user'\\|kind: 'say'\\|toolSummary" dashboard/server.mjs`; `grep -c "Content-Security-Policy\\|X-Content-Type-Options" dashboard/server.mjs` | SESS_DIR built at line 18 from `os.homedir()/.claude/projects/<project>`; events store 220 chars of prompt text and tool summaries at 79-86; `/api/state` at 221; security header count 0 |
| E2 no retention or erase | `grep -rniE "retention\\|purge\\|erase\\|gdpr\\|privacy" --include='*.mjs' --include='*.py' --include='*.md' . --exclude-dir=videos --exclude-dir=docs`; `cat .gitignore` | no match in code; .gitignore excludes `**/audio/`, `**/out/`, `**/words.json`, `**/transcript.txt`, `**/captions.srt`, `videos/`; nothing deletes files |
| E3 outbound calls | `grep -rniE "https?://\\|api.openverse\\|edge_tts" scripts tools --include='*.py'` | `tts_edge.py:73-77` `edge_tts.Communicate` (script text sent to Microsoft Edge service); `tools/openverse.py` calls `api.openverse.org`; no other outbound call in scripts or tools |
| E4 no AI disclosure | `grep -rn "disclosure\\|synthetic\\|aiGenerated\\|ai_generated" --include='*.js' --include='*.mjs' --include='*.py' --include='*.md' . --exclude-dir=videos --exclude-dir=docs`; `grep -n "metadata" scripts/mux.py` | no match; mux.py:71 sets only `language=ita` |
| E5 sources are free text | read of `examples/rulemcp-promo-it/brief.md` and `-en/brief.md`; `find . -name "*.json" -not -path "./node_modules/*" -not -path "./.venv/*"` | briefs carry a prose "Sources (repo read on ...)" section; structured JSON is only `data.json`, `words.json`, `storyboard/_index.json`, `progress.json` |
| E6 local servers | `grep -n "listen(" scripts/render.mjs dashboard/server.mjs`; `grep -n "writeHead(20" -A 1 dashboard/server.mjs scripts/render.mjs` | both bind `127.0.0.1` (render.mjs:83, server.mjs:230); headers set: Content-Type, Content-Length, Content-Range, Accept-Ranges, Cache-Control only |
| E7 data in paths and titles | `grep -n "SESS_DIR = \\|slice(0, 80)\\|slice(0, 220)" dashboard/server.mjs` | line 18 path-derived folder name; line 86 title capped at 80 chars; lines 79-86 texts capped at 220 chars; no redaction |
| E8 orchestration gap | `cat docs/plans/plan-of-plans.md` before this run | one product plan row (`_electron-app.md`) plus the note that persona trios are not listed; no blocking edges |
| E9 no privacy doc | `ls` of repo root; README headings | no PRIVACY.md; README sections: idea, requirements, quick start, scene example, contents, themes, options, tools, dashboard, Claude Code, examples, notes, license |
| E10 session kill switch | `grep -rn "no-sessions\\|sessions: false\\|CFG.sessions" dashboard/server.mjs` | no match; SESS_DIR is computed at import time, no config guard |

## Graph health (tokensave, 2026-12-05)

| Metric | Command | Value |
| ------ | ------- | ----- |
| Graph size | tokensave_status | 467 nodes, 530 edges, 45 files |
| Cycles | tokensave_circular | 0 |
| Persona surface | tokensave_context of session and transcript writers | entry points `write_transcript_txt`, `tts_edge.main`, `sessions` (dashboard/server.mjs:101) |

## Files read

- dashboard/server.mjs, dashboard/index.html
- scripts/tts_edge.py, scripts/mux.py, scripts/transcribe.py, scripts/jsv_common.py, scripts/render.mjs
- tools/openverse.py, tools/shift_voice.py, tools/check_script.py
- README.md, SKILL.md, examples/rulemcp-promo-it/brief.md, examples/rulemcp-promo-en/brief.md
- .gitignore, docs/plans/plan-of-plans.md, docs/plans/_electron-app.md

## Sources consulted

- No external source was consulted in this run. The GDPR and EU AI Act items come from the role contract and from
  the repository's own statements, not from a fetched page. A legal review is out of scope for this run.

## Decisions taken with the user

1. Dashboard keeps the full picture. Add control, not removal: token, headers, flags, labels.
2. Retention: manual purge, documented, with a dry run.
3. AI disclosure: on by default, footer text plus file metadata.

## Commands run

`grep`, `sed`, `find`, `ls`, `cat`, plus `tokensave_*` graph queries. No file was modified by the audit.

## Out of scope observations

- `.gitignore` line 4 still carries an Italian comment left over from an earlier translation pass.

## Guardrail status

`rule_tool_check` with `rule-styleguide-markdown` on the documents of this run:

| Document | Result | Notes |
| -------- | ------ | ----- |
| docs/plans/privacy.md | allPass, 67/67 | checklist generated by rule_tool_impersonation |
| docs/plans/plan-of-plans.md | 66/67 | `ai-plain-sentence-length` on the index tables |
| docs/reviews/privacy.md | 66/67 | `ai-plain-sentence-length` on the finding table |
| docs/audits/privacy.md | 66/67 | `ai-plain-sentence-length` on the evidence table |

The remaining guardrail joins table rows into one sentence before it counts words. Any evidence table
with a command column exceeds the 25-word limit by construction. The same limit was measured on the
architect run, with a probe document. Fenced code is skipped, prose is not. Tables stay as they are
because `rule_tool_impersonation` merges findings by reading the tables.
