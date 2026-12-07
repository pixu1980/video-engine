# oss audit

- **Role**: oss v1
- **Date**: 2026-12-05
- **Scope**: oss crea un trio per l'oss e aggiungilo nell'orchestrazione del plan-of-plans

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Evidence only: the commands this run executed with their measured values, the files it read,
the sources it consulted. No opinions - those belong in the review.

## Evidence

| What was measured | How | Result |
| ----------------- | --- | ------ |
| E1 identity mismatch | `git remote -v`; `head -3 LICENSE`; `grep -n "git clone" README.md`; `ls NOTICE` | remote `git@github.com:pixu1980/video-engine.git`; LICENSE line 3 `Copyright (c) 2026 fracabu`; README clones `fracabu/js-video-engine`; no NOTICE file |
| E2 no contribution path | `ls -1 LICENSE README.md SKILL.md CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md CHANGELOG.md .github 2>/dev/null` | only LICENSE, README.md, SKILL.md exist; no .github directory |
| E3 no releases | `python3 -c "import json;d=json.load(open('package.json'));print(sorted(d.keys()))"`; `git tag`; `git log --oneline | wc -l`; `ls CHANGELOG.md` | package keys: dependencies, description, name, private, type; no tags; 3 commits; no CHANGELOG |
| E4 README gaps | README headings; `grep -n "git clone" README.md`; `grep -c "badge" README.md` | 13 sections, no badges, no contributing or governance link, clone points upstream |
| E5 license metadata | `grep -rl "SPDX-License-Identifier" --include='*.js' --include='*.mjs' --include='*.py' . --exclude-dir=node_modules --exclude-dir=.venv | wc -l`; `python3 -c "import json;print('license' in json.load(open('package.json')))"` | 0 files with SPDX header; package.json has no license key |
| E6 decisions unreachable | `ls docs/adr`; `grep -rn "docs/adr" README.md SKILL.md` | docs/adr holds 001-008 and ADR.md; no reference from README or SKILL |
| E7 funding undocumented | `ls .github/FUNDING.yml`; `grep -n "sponsor\|funding\|ko-fi" README.md` | no FUNDING.yml; no funding section in README |
| E8 trademarks | `grep -rln "unofficial\|non ufficiale" --include='*.md' --include='*.js' . --exclude-dir=videos --exclude-dir=docs`; `git ls-files | grep -E "\\.(png|jpg|gif)$"` | disclaimers in README and the two RuleMCP example folders; the only committed binary is docs/mind-map.gif |
| E9 GIF provenance | `git ls-files | grep gif`; README embed line | docs/mind-map.gif committed; the README caption gives no generation command |
| E10 dependency licenses | `python3` script over package-lock.json packages | playwright 1.63.0 Apache-2.0; playwright-core 1.63.0 Apache-2.0; no THIRD-PARTY file |
| E11 skill metadata | `sed -n '1,10p' SKILL.md` | front matter keys: name, description. No version, no license |
| E12 orchestration gap | `cat docs/plans/plan-of-plans.md` | persona table holds architect, privacy and security only |

## Graph health (tokensave, 2026-12-05)

| Metric | Command | Value |
| ------ | ------- | ----- |
| Graph size | tokensave_status | 467 nodes, 530 edges, 45 files |
| Cycles | tokensave_circular | 0 |
| Dead functions | tokensave_health | dead_count 1 |

The graph does not model repository metadata, so the OSS surface was measured with shell commands above.

## Files read

- README.md, SKILL.md, LICENSE, package.json, package-lock.json
- docs/adr/ADR.md and the 001-008 files, docs/plans/plan-of-plans.md
- examples/rulemcp-promo-it/brief.md, examples/rulemcp-promo-en/brief.md
- .gitignore, .github (absent)

## Sources consulted

- No external source was consulted. Contributor Covenant 2.1 and Conventional Commits are named as standards to adopt
  with their own text and attribution, not paraphrased here.

## Decisions taken with the user

1. Renamed fork with double copyright: keep the upstream MIT notice, add the fork holder.
2. Contributions: DCO sign-off, no CLA.
3. Releases: semver, tags, CHANGELOG generated from conventional commits.

## Commands run

`git remote`, `git tag`, `git log`, `git ls-files`, `ls`, `grep`, `head`, `sed`, `python3` over package files, plus
`tokensave_*` queries. No file was modified by the audit.

## Out of scope observations

- `.gitignore` line 4 still holds an Italian comment from an earlier translation pass.

## Guardrail status

`rule_tool_check` with `rule-styleguide-markdown` on the documents of this run:

| Document | Result | Notes |
| -------- | ------ | ----- |
| docs/plans/oss.md | 66/67 | `ai-plain-sentence-length` on the generated header and step lines |
| docs/plans/plan-of-plans.md | 66/67 | `ai-plain-sentence-length` on the index tables |
| docs/reviews/oss.md | 66/67 | `ai-plain-sentence-length` on the finding table |
| docs/audits/oss.md | 66/67 | `ai-plain-sentence-length` on the evidence table |

The checker joins table rows into one sentence before it counts words. Any evidence table with a
command column exceeds the 25-word limit. The same limit was measured on the architect run with a probe
document. Tables stay: `rule_tool_impersonation` merges findings by reading them.
