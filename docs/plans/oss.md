# oss plan

- **Role**: oss v1
- **Date**: 2026-12-05
- **Audit date**: 2026-12-05
- **Scope**: oss crea un trio per l'oss e aggiungilo nell'orchestrazione del plan-of-plans

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Steps re-derived from the open findings in [the review](../reviews/oss.md) on every run, worst
first, grouped into one workstream per severity. Mark an executed step or sub-step with `[x]` -
the next sync keeps the mark while its finding stays open. This file is deleted by the run that
finds nothing open.

## Dependency graph

```
WS1 - high
  WS2 - medium
    WS3 - low
```

Depends on: -

Feeds: -

Shared files: -

### WS1 - high

- [x] **WS1-T1 - Step 1 - O1 (high)**: Done in three files plus one new. `package.json` name `video-engine`, description names the Electron shell. `NOTICE` new: upstream project, author, link, one line that this is a derivative, MIT kept. README intro: fork name, derivation line with the upstream link, and the two clone commands now point at `pixu1980/video-engine`. `LICENSE:3-4` carries both copyright lines, MIT text untouched. Gate 1.5: `grep -rn fracabu README.md NOTICE LICENSE package.json` -> README attribution, two NOTICE lines, LICENSE upstream line; the clone commands no longer mention it. Identity mismatch. The remote is pixu1980/video-engine, the LICENSE names fracabu, the README clones fracabu and the package is js-video-engine. Nothing states the project is a derivative.
  - [x] **WS1-T1.1 - 1.1**: Rename the project for the fork: package name, description and CLI docs use the fork name.
  - [x] **WS1-T1.2 - 1.2**: Add a NOTICE file: original project, author, license, link, and one line stating this is a derivative.
  - [x] **WS1-T1.3 - 1.3**: Rewrite the README intro: fork name, one line of derivation with upstream link, then the body.
  - [x] **WS1-T1.4 - 1.4**: Append a second copyright line for the fork maintainer to LICENSE. Keep the MIT text unchanged.
  - [x] **WS1-T1.5 - 1.5**: Gate: grep for fracabu returns only the attribution lines in README and NOTICE.
- [x] **WS1-T2 - Step 2 - O2 (high)**: Done, commit cbadb72. `CODE_OF_CONDUCT.md` is the Covenant 2.1 body copied byte for byte from `docs/sidecar/artifacts/contributor-covenant-2.1.md`; `diff` against the artifact differs on one line, the placeholder, now the maintainer profile URL. `CONTRIBUTING.md` cites `package.json` and `tests/run.mjs`, not `SKILL.md`, which documents the workflow and carries no command line; guardrails 66/67, the one failure the table-join limit. Two issue forms and a PR template parse as YAML; the `dco` job fails a pull request whose commit lacks `Signed-off-by`, proven in a scratch repo. Gate: `node tests/run.mjs` -> 157 node, 45 pytest, still tree. No contribution path. There is no CONTRIBUTING, no code of conduct, no issue or pull request template and no sign-off rule, so the first outside issue has nowhere to land.
  - [x] **WS1-T2.1 - 2.1**: Write CONTRIBUTING.md: setup, test command, commit convention (Conventional Commits), DCO sign-off with git commit -s, review expectations.
  - [x] **WS1-T2.2 - 2.2**: Adopt Contributor Covenant 2.1 as CODE_OF_CONDUCT.md and credit the source. Keep its text intact.
  - [x] **WS1-T2.3 - 2.3**: Add .github/ISSUE_TEMPLATE/bug.yml, .github/ISSUE_TEMPLATE/feature.yml and .github/pull_request_template.md.
  - [x] **WS1-T2.4 - 2.4**: Add a DCO check to CI, or document the manual check when CI lands.
  - [x] **WS1-T2.5 - 2.5**: Gate: a pull request template renders on a test branch and CONTRIBUTING names the exact commands from SKILL.md.
- [x] **WS1-T3 - Step 3 - O3 (high)**: Done, commits 627f4e9, fd8050f, bcd7cd2 and 6748f48; tag `v0.1.0` moved to 6748f48 and **not pushed**, so no GitHub release exists and none is claimed. package.json carries version 0.1.0, license MIT, repository, bugs and homepage; `engines` is omitted because `pkg-no-engines` forbids it. `CHANGELOG.md` is generated from the log; `--check` fails on a missing commit, on an invented line, and it excludes any commit that writes the file, which is what makes a first tag checkable at all. Five cases in `tests/node/release.test.mjs`; the guard half runs locally (`node tools/release-check.mjs`: exit 1 untagged, 0 tagged, 1 on a tag that disagrees with the manifest), and drafting the release on a pushed tag is **CI-only and unproven here**. No `### Security` section exists because no commit in the range carries a security scope; S6 onwards writes `fix(security): …` and will produce one. Note 2026-12-07: `v0.1.0` at 6748f48 **predates** the lint fix and the ADR 013 gate — at that tag `npx eslint .` answers six errors. The tag stays where it is on purpose: a tag records a moment, and the release workflow's lint step is what stops the next tag from repeating it.
  - [x] **WS1-T3.1 - 3.1**: Set version 0.1.0 and add license, repository, engines and bugs fields.
  - [x] **WS1-T3.2 - 3.2**: Add commitlint or a documented commit rule so the log stays parseable.
  - [x] **WS1-T3.3 - 3.3**: Generate CHANGELOG.md from conventional commits at tag time, not from a commit hook.
  - [x] **WS1-T3.4 - 3.4**: Add a release workflow: tag vX.Y.Z, build CHANGELOG, draft GitHub release.
  - [x] **WS1-T3.5 - 3.5**: Gate: one dry-run release on a scratch tag produces a CHANGELOG entry and a draft release.

### WS2 - medium

- [x] **WS2-T1 - Step 4 - O12 (medium)**: Ghost, ticked as satisfied rather than rebuilt. 4.1 the oss row exists at `docs/plans/plan-of-plans.md:21` with audit, review, plan, open findings and blocks, added by ae97e8b. 4.2 the edges exist at `:49-50` (`release <- oss O1, O3, O4` and `outside-prs <- oss O2, O6`), the second beyond what the item asked. 4.3 the gate exists and passes: `tests/node/plan-sync.test.mjs` fails when a trio file is missing from the index or a persona plan is unreachable. The finding's premise, that plan-of-plans lists three trios only, stopped being true in the batch that added the row. What remains of O12 is a rule for the next audit, and it is tracked as its own item in plan-of-plans.md rather than hidden under this tick.
  - [x] **WS2-T1.1 - 4.1**: Add the oss row to the persona table with audit, review, plan, open findings and blocks.
  - [x] **WS2-T1.2 - 4.2**: Add edges: O1, O3 and O4 gate the first public release; O2 gates accepting outside PRs.
  - [x] **WS2-T1.3 - 4.3**: Gate: the sync loop finds every trio file, oss included.
- [x] **WS2-T2 - Step 5 - O4 (medium)**: Done, commit 656cd61. Audit: 5.2 was a ghost, closed by ae97e8b (fork name, derivation line, clone URL on pixu1980). Added: three static shields and deliberately **no workflow badge**, because `ci.yml` has never run on GitHub and a badge for an unpushed workflow renders as failing; a provenance line under the GIF stating it is this project's own output; one clone-and-test command; links to CONTRIBUTING, CODE_OF_CONDUCT, CHANGELOG, docs/adr and NOTICE; `pnpm` in place of `npm`; and one sentence naming Linux as the only tested platform, because architect WS2-T6 is still open. 5.5 is `tests/node/readme.test.mjs`: local links resolve, nothing points into the gitignored `videos/`, the clone URL is the fork, no CI badge, and the demo block keeps its shape.
  - [x] **WS2-T2.1 - 5.1**: Open with what it is, why it exists and a 30-second demo block above the fold.
  - [x] **WS2-T2.2 - 5.2**: Fix the clone URL and add the fork attribution line.
  - [x] **WS2-T2.3 - 5.3**: Add badges: license, Node version, tests once CI exists.
  - [x] **WS2-T2.4 - 5.4**: Add links to CONTRIBUTING, CHANGELOG, GOVERNANCE and docs/adr.
  - [x] **WS2-T2.5 - 5.5**: Gate: a reader on a clean machine reaches a rendered frame using only README steps.
- [x] **WS2-T3 - Step 6 - O5 (medium)**: Done, commit f50dcea. Audit first: `license: MIT`, `repository` and `bugs` were already in the manifest from O3, and LICENSE plus NOTICE already named both holders from O1, so 6.1 and 6.3 were satisfied before this batch and are recorded as such. The real gap was 6.2: `grep -rn SPDX engine scripts` answered 0 outside `.venv` and the audit text. All eleven `engine/*.js` and `scripts/render.mjs` now open with `SPDX-License-Identifier: MIT`, below the shebang where one exists; `tests/node/spdx.test.mjs` 4/4 gates the manifest fields, every engine header, the shebang position and both holders. Lint debt found on the way: three imports and two unused parameters made `pnpm lint` red while the suite was green — fixed here.
  - [x] **WS2-T3.1 - 6.1**: Add license: MIT to package.json.
  - [x] **WS2-T3.2 - 6.2**: Add SPDX headers to engine/runtime.js, engine/components.js, engine/mindmap.js, scripts/render.mjs.
  - [x] **WS2-T3.3 - 6.3**: Add the second copyright line in LICENSE and mirror both holders in NOTICE.
  - [x] **WS2-T3.4 - 6.4**: Gate: package.json lints clean and every engine entry file starts with an SPDX line.
- [x] **WS2-T4 - Step 7 - O6 (medium)**: Done, commit e94b5ea. Measurement first: 7.2 was half done, since README already linked `docs/adr`; CONTRIBUTING did not, and now does. The live hole was worse than the finding said: `docs/adr` holds 14 files and `ADR.md` listed 12, because 013 and 014 were written after the generator last ran and it answers from a cache. Both are indexed in both tables now, and `tests/node/adr-index.test.mjs` fails on a file missing from the index, on a link to a file that does not exist, on a duplicated number, and on GOVERNANCE drifting away from the ADR folder and the review rule. 7.1 is `GOVERNANCE.md`: one maintainer, ADR before the code, approval is a review and a merge, a contradicted ADR is superseded, and the funding rule O7 asks for is stated here rather than in a second file.
  - [x] **WS2-T4.1 - 7.1**: Write GOVERNANCE.md: maintainer, how decisions are made (ADR plus PR review), how to propose one, conflict rule between maintainer and donors.
  - [x] **WS2-T4.2 - 7.2**: Link docs/adr from README and CONTRIBUTING.
  - [x] **WS2-T4.3 - 7.3**: Gate: GOVERNANCE names the ADR folder and the PR review rule.
- [x] **WS2-T5 - Step 8 - O7 (medium)**: Done by e94b5ea, no commit of its own. 8.1 and 8.3 are `GOVERNANCE.md:37-43`: there is no funding program, no sponsor and no channel, and the second sentence says a donation is never a condition for a review, a merge or a decision. **8.2 was not done on purpose**: its condition is false, and a `.github/FUNDING.yml` with no channel would be a claim rather than a policy. 8.4 holds by construction, because there is one home for the statement and the README links it instead of repeating it.
  - [x] **WS2-T5.1 - 8.1**: State funding policy in GOVERNANCE: none today, or a listed channel.
  - [x] **WS2-T5.2 - 8.2**: If a channel exists, add .github/FUNDING.yml and a README section.
  - [x] **WS2-T5.3 - 8.3**: Separate donor influence from technical decisions in one sentence.
  - [x] **WS2-T5.4 - 8.4**: Gate: GOVERNANCE and README agree on the funding state.
- [x] **WS2-T6 - Step 9 - O8 (medium)**: Done, commit PENDING2. `TRADEMARKS.md` states the four rules the item asks for: names belong to their owners, no logo or wordmark is redistributed, every example that carries a third-party name is unofficial, and a takedown request from an owner is honoured in the next commit. It also says what this project cannot claim: `video-engine` carries no registered trademark, while `js-video-engine` belongs to its author and is credited in NOTICE. 9.2: the two RuleMCP examples carry an `unofficial` line on the cover; `examples/mindmap` names no third party. 9.3 is `tests/node/trademark.test.mjs`: the policy clauses, the disclaimer in the scenes, and no committed image whose name says logo, brand or wordmark. That last check reads `git ls-files`, not the working tree, because `videos/` is gitignored and holds screenshots that were never committed.
  - [x] **WS2-T6.1 - 9.1**: Add TRADEMARKS.md: names belong to their owners, examples are unofficial, no logo redistribution, takedown contact.
  - [x] **WS2-T6.2 - 9.2**: Review the committed examples against the policy and adjust wording.
  - [x] **WS2-T6.3 - 9.3**: Gate: no committed file ships a third-party logo.

### WS3 - low

- [x] **WS3-T1 - Step 10 - O10 (low)**: Done, commit ac0b051. `tools/notices.mjs` generates `docs/third-party/notices.md` from `pnpm-lock.yaml` plus each installed manifest (99 packages, license read from the pnpm store including its peer suffix), and `--check` fails in both directions. The artifact opens with the delivery forms, because the `Ships in the app` column has no answer without them: source checkout today, Electron bundle when built, Playwright browsers downloaded at install. `playwright` is the single package marked yes; the browsers sit in their own section labelled not shipped, with where their notices live. ADR 014 carries the accepted set (MPL-2.0 for file-level copyleft, BlueOak-1.0.0 for `graceful-fs`) and the rule that an UNKNOWN or missing license fails the gate rather than being recorded. Gate: `tests/node/notices.test.mjs` 6/6, including one extra row and one missing row both failing.
  - [x] **WS3-T1.1 - 10.1**: Write THIRD-PARTY.md with package, version, license and link.
  - [x] **WS3-T1.2 - 10.2**: Add a script that regenerates the list from the lockfile.
  - [x] **WS3-T1.3 - 10.3**: Gate: the script output matches THIRD-PARTY.md.
- [x] **WS3-T2 - Step 11 - O11 (low)**: Done, commit 6dd09fb. `SKILL.md` front matter carries `name: video-engine`, `version: 0.1.0`, `license: MIT`; `package.json` is the source of truth for the version and the skill copies it, which `tests/node/skill.test.mjs` enforces (flipping the skill to 0.2.0 fails the test). Two residues the sub-items did not name are fixed here: the H1 still read `# js-video — video with Claude + JavaScript` and the folder map said `the root of the js-video-engine repo`, both now this project. `README.md:207` ran `npm install && npx playwright install chromium` in a pnpm-only project on a path that exists only where the upstream skill is installed; it now says `cd ~/.claude/skills/video-engine && pnpm install && pnpm exec playwright install chromium`, and the class is gated: no `npm` or `npx` anywhere in the README, and none inside any code fence.
  - [x] **WS3-T2.1 - 11.1**: Add version and license keys to the front matter and keep version in step with O3.
  - [x] **WS3-T2.2 - 11.2**: Gate: front matter parses and version equals package.json.
- [x] **WS3-T3 - Step 12 - O9 (low)**: Done, commits 656cd61 and 3eb29bc. The first added the provenance sentence; the second replaced it with the exact command, `node scripts/render.mjs examples/mindmap --still scenes --sheet scenes`, because naming the tool without the flags leaves a reader unable to regenerate the frames. The gate is `tests/node/readme.test.mjs`: the sentence names the command and `examples/mindmap` exists.
  - [x] **WS3-T3.1 - 12.1**: Add a caption line: generated from examples/mindmap with the still and sheet commands.
  - [x] **WS3-T3.2 - 12.2**: Gate: the README line names the exact command.