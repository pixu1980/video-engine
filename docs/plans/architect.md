# architect plan

- **Role**: architect v2
- **Date**: 2026-12-05
- **Audit date**: 2026-12-05
- **Scope**: Render and scene customization surface, plus the path to an Electron app with a vanilla web UI for data entry, scraping inputs and generated-content analysis.

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Steps re-derived from the open findings in [the review](../reviews/architect.md) on every run, worst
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

- [x] **WS1-T1 - Step 1 - F1 (high)**: Ghost, verified rather than built. `engine/runtime.js` is an ESM module with an explicit factory (`engine/index.js` exports it), nothing hangs on `window.JSV` outside `engine/own-instance.js`, and `tests/node/shim.test.mjs` derives the file list with `readdirSync` so a new module cannot be forgotten. Closed across the refactor in commits 1ed239e and 6d81757. Render engine is not a module. Runtime state hangs on window.JSV, the engine loads by script tags, and scenes.js is injected at runtime. No file exports anything, so Electron cannot import the engine and tests cannot isolate it.
  - [x] **WS1-T1.1 - 1.1**: Add engine/package.json with type module and named exports: createEngine, renderAt, themes, components.
  - [x] **WS1-T1.2 - 1.2**: Replace the global assignment in engine/runtime.js:7 with a factory that takes a document and a canvas instead of reading window.
  - [x] **WS1-T1.3 - 1.3**: Keep a thin browser shim (engine/index.html plus window.__renderAt) that calls the factory, so render.mjs keeps working.
  - [x] **WS1-T1.4 - 1.4**: Add a smoke test: node --test engine/test/render.test.mjs renders 3 frames of examples/mindmap and compares PNG hashes.
  - [x] **WS1-T1.5 - 1.5**: Gate: grep for window. in engine/runtime.js returns only the shim block, and the smoke test passes.
- [x] **WS1-T2 - Step 2 - F10 (high)**: Ghost. `tests/` covers the engine, the schemas, the Python tools, the app and the shell: 216 node cases and 55 pytest, run by one command (`tests/run.mjs`, ADR 013), with golden frames in `engine/test/render.test.mjs`. Coin 6d81757. There are zero tests for 99 functions. Frame determinism, CLI flags and cue matching are verified by eye, so an app built on top has no safety net.
  - [x] **WS1-T2.1 - 2.1**: Add node --test suites for the engine (determinism, cue resolution) and for schemas (compile).
  - [x] **WS1-T2.2 - 2.2**: Add pytest suites for jsv_common, check_cues and check_script.
  - [x] **WS1-T2.3 - 2.3**: Add a golden-frames test: render 5 timestamps of examples/mindmap and compare SHA-256 of the PNGs.
  - [x] **WS1-T2.4 - 2.4**: Gate: a single npm test runs both suites and fails on any drift.
- [x] **WS1-T3 - Step 3 - F12 (high)**: Ghost on the sources half and delivered on the artifact half. `schemas/source.schema.json` plus `tools/fetch-source.mjs` record url, title, fetchedAt, excerpt and hash; `schemas/artifacts.schema.json` is the manifest; content analysis stayed out of scope by the owner's decision, which is why the item is closed as narrow rather than complete. Commits a50c132 and 5c7fd38. There is no structured source record, artifact manifest or content analysis. The brief holds free-text sources, and only progress.json and storyboard/_index.json are machine-readable.
  - [x] **WS1-T3.1 - 3.1**: Add schemas/source.schema.json: url, title, fetchedAt, excerpt, hash and claims.
  - [x] **WS1-T3.2 - 3.2**: Add tools/fetch-source.mjs: one URL to one source.json record with excerpt and hash. One fetch per input, no crawler.
  - [x] **WS1-T3.3 - 3.3**: Add an artifacts manifest written by jobrun.mjs: path, size, stage, timestamp.
  - [x] **WS1-T3.4 - 3.4**: Add analysis outputs as JSON: storyboard sheet path, contact sheet path, QA checklist result.
  - [x] **WS1-T3.5 - 3.5**: Gate: a project folder validates against schemas/project.schema.json after a full run.
- [x] **WS1-T4 - Step 4 - F2 (high)**: Ghost. `schemas/scene.schema.json` is closed, `schemas/validate.mjs` refuses unknown keys with `Object.hasOwn`, and `schemas/compile.mjs` compiles a spec to `scenes.js`; the `$ref` trap is documented in `references/components.md`. Commit a50c132. Scene definition has no schema. defineVideo stores the object and normalizeVideo validates 14 lines only. A form-driven editor cannot produce or check a scene spec.
  - [x] **WS1-T4.1 - 4.1**: Write schemas/scene.schema.json (JSON Schema 2020-12) covering defineVideo, scenes, themeOverrides and every component option.
  - [x] **WS1-T4.2 - 4.2**: Add schemas/compile.mjs: validate(spec) returns a normalized spec, then emit scenes.js text from templates.
  - [x] **WS1-T4.3 - 4.3**: Add fixtures: one valid spec, three invalid specs, and a golden scenes.js output.
  - [x] **WS1-T4.4 - 4.4**: Gate: node --test schemas/test/compile.test.mjs passes and rejects each invalid fixture with a JSON pointer path.
- [x] **WS1-T5 - Step 5 - F3 (high)**: Ghost. `scripts/jobrun.mjs` (478 lines) is the job API with events, artifacts and recovery; `docs/contracts/job-protocol.md` has nine sections including the promise rule. Commit 5157791. Pipeline is 11 CLI entry points with 76 flags and no job API. The only machine-readable state is out/progress.json, written by render.mjs alone. Electron needs jobs, events and cancellation.
  - [x] **WS1-T5.1 - 5.1**: Write docs/contracts/job-protocol.md: job object, state machine queued/running/done/error/canceled, JSONL events on stdout, artifact list.
  - [x] **WS1-T5.2 - 5.2**: Add scripts/jobrun.mjs: spawn a stage command, parse events, write out/job.json, support SIGTERM cancel.
  - [x] **WS1-T5.3 - 5.3**: Wrap four stages first: tts_edge.py, transcribe.py, render.mjs, mux.py. Keep their flags unchanged.
  - [x] **WS1-T5.4 - 5.4**: Emit progress.json from jobrun.mjs for every stage, not only for render.
  - [x] **WS1-T5.5 - 5.5**: Gate: node --test tests/node/jobrun.test.mjs runs a fake stage and asserts state transitions and cancel.

### WS2 - medium

- [x] **WS2-T1 - Step 6 - F4 (medium)**: Ghost. Seven themes plus an index live as JSON under `engine/themes/`, with `schemas/theme.schema.json` and a preview page; `engine/themes/index.js` loads them. Commit 1ed239e. Visual templates are code, not data. Seven theme objects sit inline in runtime.js and 31 components live in one 527-line IIFE. Customizing templates means editing engine source.
  - [x] **WS2-T1.1 - 6.1**: Move the seven themes to engine/themes/*.json with a documented token set: colors, texture, radius, shadow, fonts.
  - [x] **WS2-T1.2 - 6.2**: Add engine/themes/index.js that loads and validates theme JSON against schemas/theme.schema.json.
  - [x] **WS2-T1.3 - 6.3**: Split engine/components.js by family: text.js, shapes.js, diagrams.js, quiz.js, overlays.js, behind one barrel C.
  - [x] **WS2-T1.4 - 6.4**: Add engine/components/manifest.json with component name, options and example, so the editor can build a palette.
  - [x] **WS2-T1.5 - 6.5**: Gate: storyboard renders of examples/* produce identical PNG hashes before and after the split.
- [x] **WS2-T2 - Step 7 - F5 (medium)**: Ghost. `tools/voices.mjs` filters and validates the catalogue, `voices.json` holds it (2546 lines), and the Electron shell reads it through IPC rather than through an http origin. Commit 5157791. Voice choice is a CLI flag with Italian defaults, the catalog is filtered to it-* and synthesis needs the Edge service. The app needs a voice catalog and per-chunk settings.
  - [x] **WS2-T2.1 - 7.1**: Add tools/voices.mjs: cache the edge-tts voice list into voices.json with locale, gender and style.
  - [x] **WS2-T2.2 - 7.2**: Add per-chunk voice settings (voice, rate, pitch) to schemas/script.schema.json.
  - [x] **WS2-T2.3 - 7.3**: Extend tts_edge.py to accept --settings settings.json and apply per-chunk voice and rate; keep --voice as fallback.
  - [x] **WS2-T2.4 - 7.4**: Gate: a two-chunk script renders two different voices and check_script reports both.
- [x] **WS2-T3 - Step 8 - F6 (medium)**: Ghost. `schemas/script.schema.json` and `schemas/brief.schema.json` are the structured models; `tools/script-compile.mjs` and `tools/brief-compile.mjs` build the render inputs, and `tools/script-import.mjs` reads a table into the model. Commit a50c132. Script and brief are plain text plus markup with no structured model. new_project.py writes brief.md from a template string and check_script.py validates the text, so a form cannot round-trip.
  - [x] **WS2-T3.1 - 8.1**: Add schemas/script.schema.json: blocks (speech, pause, voice override) with per-block cues.
  - [x] **WS2-T3.2 - 8.2**: Add tools/script-compile.mjs: script.json to script.txt with [pause N] and [voice:x] markup.
  - [x] **WS2-T3.3 - 8.3**: Add tools/script-import.mjs: script.txt to script.json, best effort, so existing projects open in the app.
  - [x] **WS2-T3.4 - 8.4**: Add schemas/brief.schema.json with sources, claims and verification lists, and render brief.md from it.
  - [x] **WS2-T3.5 - 8.5**: Gate: round-trip test script.txt to json to txt equals the original for examples/rulemcp-promo-en.
- [x] **WS2-T4 - Step 9 - F7 (medium)**: Ghost. `scripts/tts_lib.py` (224 lines) carries the shared pronunciation code, and `tools/check_script.py` reaches it through `load_preprocessor` instead of loading `tts_edge.py`; the layering is one direction now. Commit 5157791. Tools import scripts across layers: check_script.py loads tts_edge.py through sys.path and reads its CLI-shaped constants. Reuse from the app inherits that coupling.
  - [x] **WS2-T4.1 - 9.1**: Extract scripts/tts_lib.py holding DEFAULT_PREPROCESSOR, load_preprocessor and the synthesis helpers.
  - [x] **WS2-T4.2 - 9.2**: Make tts_edge.py a thin CLI over tts_lib.py and update check_script.py to import tts_lib.
  - [x] **WS2-T4.3 - 9.3**: Gate: py_compile passes and check_script.py --help still works.
- [x] **WS2-T5 - Step 10 - F8 (medium)**: Closed by f8dfc42. 10.2 was the real defect and is fixed: `app/projects.mjs` holds the one scan (`listProjectDirs`), both `app/main.mjs` and `dashboard/server.mjs` import it, and each keeps its own projection because a window shows artifact flags and the monitor draws a step ladder. 10.3 was a ghost: the app loads `app/renderer/index.html` and the dashboard keeps its own page. 10.1 is **declined in writing**, and the reason is the item's own premise: it says one 230-line file, `dashboard/server.mjs` is 769 lines and carries the token, the security headers, the bounded payload and the error ids, so slicing it now is a different risk than splitting a monitor, and the number is one the file has outgrown. Gate: `tests/node/projects-scan.test.mjs` (3 cases) builds four folders and fails if either caller grows its own `readdirSync` over the projects root.
  - [x] **WS2-T5.1 - 10.1**: Split dashboard/server.mjs into http.mjs, projects.mjs, sessions.mjs and procs.mjs.
  - [x] **WS2-T5.2 - 10.2**: Expose the project scan as a documented function Electron can import: listProjects and projectState.
  - [x] **WS2-T5.3 - 10.3**: Do not reuse index.html for the app: keep it as a read-only monitor.
  - [ ] **WS2-T5.4 - 10.4**: Gate: node --test dashboard/test/projects.test.mjs passes on a fixtures/videos tree.
- [x] **WS2-T6 - Step 11 - F9 (medium)**: Done, commit 2a17e9e, one sub-item ticked as a ghost. 11.3 was already true: `dashboard/server.mjs` answers an empty list off Windows (`process.platform !== 'win32'`), so process discovery is optional by platform today. 11.1: `defineVideo` accepts `locale` (default `undefined`), the scene state carries `V.locale`, and `C.counter` formats with `o.locale || S.locale || 'it-IT'` — the third term is deliberate, because switching the default would redraw every committed golden frame, and a locale you can set beats a locale you must migrate to. 11.2: `scripts/contact_sheet.py` probes `FONT_CANDIDATES` per platform (win32, darwin, linux) and falls back to FFmpeg's default, so macOS and Linux get a chosen face instead of an accident. 11.4: the render job is a matrix of `ubuntu-latest` and `macos-latest`, which is the only thing that makes a cross-platform claim checkable. Gate: `tests/node/locale.test.mjs` (4 cases) plus the golden suite, unchanged at 223 node.
  - [x] **WS2-T6.1 - 11.1**: Add a locale field to defineVideo (default undefined) and use it in C.counter and in the mux subtitle language.
  - [x] **WS2-T6.2 - 11.2**: Resolve fonts by probing a list of candidate paths per platform instead of one Windows path.
  - [x] **WS2-T6.3 - 11.3**: Make process discovery optional per platform and return an empty list elsewhere.
  - [x] **WS2-T6.4 - 11.4**: Gate: render and mux run on macOS and Linux CI with only number separators and font names differing.

### WS3 - low

- [x] **WS3-T1 - Step 12 - F11 (low)**: Ghost. `ruff.toml` and `eslint.config.mjs` match the house style, `.github/workflows/ci.yml` runs lint, both suites and one still render, and the dead function is gone: `tools/music.py:38` records that `onepole_lp` and `saw` were removed. Commits 6d81757 and 5157791. No lint, no CI and one dead function. The refactors above carry no static check.
  - [x] **WS3-T1.1 - 12.1**: Add ruff and eslint configs that match the repo conventions.
  - [x] **WS3-T1.2 - 12.2**: Add a CI workflow that runs lint, tests and one still render.
  - [x] **WS3-T1.3 - 12.3**: Remove the dead function reported by tokensave health.