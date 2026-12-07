# Electron app on top of js-video-engine

- **Role**: architect v2
- **Date**: 2026-12-05
- **Findings**: [docs/reviews/architect.md](../reviews/architect.md), evidence in [docs/audits/architect.md](../audits/architect.md)
- **Decisions** (recorded 2026-12-05):
  1. Scene model: declarative JSON plus compiler to `scenes.js`.
  2. Pipeline: Python stages stay CLI, the app spawns them.
  3. Milestone: data entry, end-to-end render and content analysis all ship.

Goal: make the scene render surface fully data-driven, then build an Electron app with a plain
vanilla web UI. The UI does data entry, collects source material for scraping, starts jobs and
reviews generated content.

Reference docs: [SKILL.md](../../SKILL.md), [references/components.md](../../references/components.md),
[references/styles.md](../../references/styles.md), [engine/runtime.js](../../engine/runtime.js).

### WS1 - Engine becomes a module

File set: `engine/package.json`, `engine/runtime.js`, `engine/index.html`, `engine/test/`

- [x] WS1-T1 Add `engine/package.json` (type module) and named exports: `createEngine`, `renderAt`, `themes`, `components`. Ref: F1.
- [x] WS1-T2 Replace `window.JSV` at [engine/runtime.js](../../engine/runtime.js) line 7 with a factory taking `{ document, canvas }`.
- [x] WS1-T3 Keep the browser shim: `engine/index.html` sets `window.__renderAt` through the factory. `scripts/render.mjs` unchanged.
  - [x] WS1-T3.1 Confirm the shim still exposes `__meta`, `__ready`, `__error`.
- [x] WS1-T4 Create `engine/test/render.test.mjs`: render 3 timestamps of `examples/mindmap`, compare SHA-256 of the PNGs.
- [x] WS1-T5 Gate: `node --test engine/test/` passes and `node scripts/render.mjs examples/mindmap --still 4,12` writes the same frames.

### WS2 - Declarative scene schema and compiler

Touches: `schemas/scene.schema.json`, `schemas/components.json`, `schemas/compile.mjs`, `schemas/test/`

- [x] WS2-T1 Write `schemas/scene.schema.json` (JSON Schema 2020-12) for `defineVideo`, `scenes`, `themeOverrides` and every component option in [references/components.md](../../references/components.md). Ref: F2.
- [x] WS2-T2 Extract the component option tables into `schemas/components.json`, so the editor palette and the compiler share one source.
- [x] WS2-T3 Write `schemas/compile.mjs`: `compile(spec) -> { code, warnings }`, deterministic `scenes.js` text.
- [x] WS2-T4 Prepare fixtures: `examples/mindmap` as spec, three invalid specs, one golden output.
- [x] WS2-T5 Gate: `node --test schemas/test/` passes; a rejection names the failing JSON pointer.

### WS3 - Visual templates as data

Writes: `engine/themes/*.json`, `engine/themes/index.js`, `engine/{text,shapes,diagrams,quiz,overlays}.js`, `engine/components/manifest.json`

- [x] WS3-T1 Move the 7 theme objects from [engine/runtime.js](../../engine/runtime.js) lines 39-81 to `engine/themes/<name>.json`; validate with `schemas/theme.schema.json`. Ref: F4.
- [x] WS3-T2 Split [engine/components.js](../../engine/components.js) into `text.js`, `shapes.js`, `diagrams.js`, `quiz.js`, `overlays.js`, re-exported by one barrel.
- [x] WS3-T3 Write `engine/components/manifest.json`: name, options, group, example. The UI reads it for the scene editor.
- [x] WS3-T4 Introduce a theme preview page that renders one sample frame per theme from JSON.
- [x] WS3-T5 Gate: storyboard hashes of `examples/mindmap` and `engine/examples/lesson-16x9.scenes.js` match before and after the split.

### WS4 - Script, brief and voice model

Files in scope: `schemas/script.schema.json`, `schemas/brief.schema.json`, `tools/script-compile.mjs`, `tools/script-import.mjs`, `tools/voices.mjs`, `scripts/tts_lib.py`

- [x] WS4-T1 Write `schemas/script.schema.json`: blocks with kind (speech, pause), text, voice, rate, pitch, cues. Ref: F5, F6.
- [x] WS4-T2 Write `tools/script-compile.mjs` (JSON to `script.txt` with `[pause N]`, `[en]`, `[voice:x]`) and `tools/script-import.mjs` (best-effort reverse).
- [x] WS4-T3 Write `schemas/brief.schema.json` with `sources[]`, `claims[]`, `verification[]`; render `brief.md` from it.
- [x] WS4-T4 Create `tools/voices.mjs`: cache `edge-tts` voices to `voices.json` (locale, gender, styles).
- [x] WS4-T5 Extract `scripts/tts_lib.py` from [scripts/tts_edge.py](../../scripts/tts_edge.py); keep the CLI thin; update [tools/check_script.py](../../tools/check_script.py) to import the lib. Ref: F7.
- [x] WS4-T6 Extend `tts_edge.py` with `--settings settings.json` for per-block voice and rate.
- [x] WS4-T7 Gate: round-trip on `examples/rulemcp-promo-en/script.txt` is byte-stable; a two-voice script renders.

### WS5 - Job service and artifact manifest

Job files: `docs/contracts/job-protocol.md`, `scripts/jobrun.mjs`, `tests/node/jobrun.test.mjs`

- [x] WS5-T1 Write `docs/contracts/job-protocol.md`: job object, states queued/running/done/error/canceled, JSONL events, artifact list. Ref: F3.
- [x] WS5-T2 Write `scripts/jobrun.mjs`: spawn stage, stream events, write `out/job.json`, SIGTERM cancel.
- [x] WS5-T3 Wrap `tts_edge.py`, `transcribe.py`, `render.mjs`, `mux.py`; flags unchanged.
- [x] WS5-T4 Write `out/artifacts.json` for every stage: path, size, stage, timestamp. Ref: F12.
- [x] WS5-T5 Gate: `node --test tests/node/jobrun.test.mjs` covers done, error, cancel, and both recovery branches.

### WS6 - Electron shell and vanilla web UI

Scope of work: `app/main.mjs`, `app/preload.mjs`, `app/renderer/index.html`, `app/renderer/*.js`, `app/renderer/*.css`

- [x] WS6-T1 Scaffold Electron with `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, CSP `script-src 'self'`. Source: Electron security guide, items 2-4 and 7.
- [x] WS6-T2 Preload exposes a narrow API: `projects.list/read`, `jobs.start/stop/on`, `artifacts.list`. Validate every argument in main. Guide item 17.
- [x] WS6-T3 Screens in order: project list, brief form (from `brief.schema.json`), script editor (block model), sources (WS7-T3), render panel (job events), review panel. Six screens: the Sources screen joined when WS7 landed. Screens live in `app/renderer/screens/` and are driven by `tests/node/screens.test.mjs` (4 cases, self check `SHELL_SELFTEST=screens`). The engine page is not mounted yet: B2 delivers theme data over IPC (`shell.themes()`), the mount lands with WS7.
- [x] WS6-T2b `engine/runtime.js` rewritten for the JS guardrails (67/67), golden baseline unchanged on darwin/arm64 (10 frames, no `--update`), play bar moved to `engine/index.html` + `engine/player.css`, error panel as `textContent`, preview page re-verified with `docs/sidecar/verify-preview.mjs` (7 themes, no console errors). Tests: `engine/test/render.test.mjs`, `tests/node/player-markup.test.mjs`.
- [x] WS6-T4 UI stays class-free: semantic HTML, external CSS, `data-part` selectors, adopted stylesheets where needed. Three findings closed: the inline `<style>` moved to `engine/player.css`, the seek range got a `<label for="seek">`, and the inline scripts moved to `engine/own-instance.js` and `engine/boot.js`, so the page boots under `script-src 'self'` and `style-src 'self'` (findings 1 and 2 of the 17:26Z review). Gate: `tests/node/player-markup.test.mjs` 6/6, `rule-styleguide-html` 67/67.
- [x] WS6-T5 Gate: the app opens on macOS; a project loads; a `--still` job runs from the UI and prints its events. Implemented as `SHELL_SELFTEST=gate` plus `tests/node/app-gate.test.mjs`; the runner now promises `out/stills` when `--still` is passed (`scripts/jobrun.mjs`, `docs/contracts/job-protocol.md` rule 4).

### WS7 - Data entry, sources and scraping input

Deliverables: `schemas/source.schema.json`, `tools/fetch-source.mjs`, `app/renderer/sources.js`

- [x] WS7-T1 Write `schemas/source.schema.json`: url, title, fetchedAt, excerpt, hash, claims. Ref: F12.
- [x] WS7-T2 Write `tools/fetch-source.mjs`: one URL to one JSON record with excerpt and hash. No crawler, one fetch per input.
- [x] WS7-T3 Source screen: paste URL, review excerpt, mark claims, attach to brief. Verification step per [references/qa-checklist.md](../../references/qa-checklist.md).
- [x] WS7-T4 Gate: `tests/node/fetch-source.test.mjs` uses a local fixture server and asserts the record shape. The path follows the suite: `pnpm test` runs `tests/node/`, so a gate outside that glob would never run.

### WS8 - Analysis, QA and regression net

Test files: `scripts/qa-report.mjs`, `tests/`, `app/renderer/review.js`

- [x] WS8-T1 Create a golden-frames test over `examples/mindmap` and `engine/examples/lesson-16x9.scenes.js`. Ref: F10. Already owned by `engine/test/render.test.mjs` (WS1-T4, WS3-T5): three subjects with a SHA-256 baseline, `rulemcp-en` added for the voice path. The step needed the owner named in the file, not a second gate. Proof: `node --test engine/test/` 4/4 three times on a quiet tree.
- [x] WS8-T2 Introduce pytest suites for `jsv_common`, `check_cues`, `check_script`.
- [x] WS8-T3 Write `scripts/qa-report.mjs`: run the checklist of [references/qa-checklist.md](../../references/qa-checklist.md) as data (frame exists, cue in scene, caption length) and write `out/qa.json`.
- [x] WS8-T4 Review screen: storyboard sheet, contact sheet, QA failures with timestamps and a link to the exact frame.
- [x] WS8-T5 Remove the dead function; add ruff, eslint and one CI workflow. Ref: F11. Removed `onepole_lp` and `saw` from `tools/music.py` (`grep -n` before: :37 and :47; after: 0 definitions). Ruff `0.14.6` in `requirements-dev.txt` with `ruff.toml`; eslint `9.39.1` in devDependencies with `eslint.config.mjs`; `pnpm lint` runs both. `.github/workflows/ci.yml` runs lint and `pnpm test` under `xvfb-run` (Electron has no headless mode) plus one still render.
- [x] WS8-T6 Gate: one test command runs node and pytest suites green in CI. The command is `pnpm test`: `node --test --test-concurrency=1 tests/node/ engine/test/ schemas/test/` then `.venv/bin/python -m pytest tests/python -q`, with a guard that fails when the venv is missing. `test:unittest` was deleted, so there is one Python count. `.github/workflows/ci.yml` calls `pnpm lint` and `pnpm test` under `xvfb-run`.

## Dependency graph

Depends on: WS2 <- WS1
Depends on: WS3 <- WS1, WS2
Depends on: WS4 <- WS2
Depends on: WS5 <- WS1
Depends on: WS6 <- WS3, WS4, WS5
Depends on: WS7 <- WS6
Depends on: WS8 <- WS6, WS7

Feeds: WS1 -> WS2, WS3, WS5
Feeds: WS2 -> WS3, WS4
Feeds: WS5 -> WS6
Feeds: WS6 -> WS7, WS8

Shared files: engine/runtime.js (WS1, WS3); schemas/ (WS2, WS4, WS7); app/renderer/ (WS6, WS7, WS8)

CONFLICT edges (serialize): WS1 and WS3 both edit engine/runtime.js; WS2, WS4 and WS7 all add files under schemas/.

```text
WS1 engine module
  |
  +--> WS2 scene schema + compiler
  |      |
  |      +--> WS3 themes/components as data
  |      +--> WS4 script/brief/voice model
  |
  +--> WS5 job service + artifacts

WS3 + WS4 + WS5
  |
  +--> WS6 Electron shell + vanilla UI
         |
         +--> WS7 sources and scraping input
         |
         +--> WS8 analysis, QA, regression net
```

### WS9 - Declared debt: the folded legacy pair

- [x] WS9-T1 Guardrail fold: `scripts/render.mjs` 10 failures and `dashboard/server.mjs` 8, mechanical except one. Behaviour must not move: `tests/node/static-guard.test.mjs` 2/2, a real `--still` render, and the dashboard answering `/`, `/api/state` and `/file/<slug>/<path>`.
  Both files now 67/67. The `ai-no-suppressed-errors` item was two `catch {}` in render.mjs (the ffmpeg probe and the progress write); both kept their behaviour, named the error and said why it is not fatal. Gate: `node tests/run.mjs` -> 134 node, 39 pytest, "both suites green on a still tree", run under the lock with the token reading `run in progress`.

## Risks and open points

- Edge TTS needs the network and has no SLA. The UI must show a clear failure state and offer a recorded-voice path.
- `scenes.js` stays JavaScript: a generated file is not a security boundary. Never load generated scenes from remote input with Node access.
- faster-whisper is optional and heavy. Transcription stays a separate job with its own progress events.
- Determinism of `S.rng()` and `S.boil()` must survive the module refactor; the golden-frames test is the guard.
