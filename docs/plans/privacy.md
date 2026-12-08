# privacy plan

- **Role**: privacy v2
- **Date**: 2026-12-05
- **Audit date**: 2026-12-05
- **Scope**: privacy crea un trio per la privacy e aggiungilo nell'orchestrazione del plan-of-plans

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Steps re-derived from the open findings in [the review](../reviews/privacy.md) on every run, worst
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

- [x] **WS1-T1 - Step 1 - F1 (high)**: Closed by cf8b67d and f813f24, with 1.1, 1.3 and 1.5 already delivered by the security batch. 1.2 is `sessionText` with `full`, `short` and `counts`, and it took two commits: cf8b67d emptied `claude.title` and clipped `claude.events`, and the sidecar's walk of the whole payload found `tokens.sessions[].title` still carrying the first prompt while both of those were empty. f813f24 puts every derived string behind one `redactTitle`, and the gate parses the reply into every string with its path: no string may carry the marker under `counts`, and every string that carries it must be at most sixty characters under `short`. 1.4 is one line above the log; 1.1 and 1.3 are the token and the four headers from Security WS1-T2; 1.5 is `tests/node/local-token.test.mjs`. `JSV_CONFIG_OVERRIDE` is named in `trust-boundaries.md` beside the two roots. Gate: `tests/node/session-text.test.mjs`, 4 cases, three servers.
  - [x] **WS1-T1.1 - 1.1**: Add a per-run access token: the server prints a URL with ?k=<token>, rejects requests without it.
  - [x] **WS1-T1.2 - 1.2**: Add config keys in dashboard/config.json: sessions (on/off) and sessionText (full, short, counts).
  - [x] **WS1-T1.3 - 1.3**: Send Content-Security-Policy, X-Content-Type-Options and Referrer-Policy on every response.
  - [x] **WS1-T1.4 - 1.4**: Label the session panel in the UI: data comes from ~/.claude, stays in memory, never leaves the machine.
  - [x] **WS1-T1.5 - 1.5**: Gate: curl without the token gets 401; with the token gets the payload; the headers appear in the response.
- [x] **WS1-T2 - Step 2 - F2 (high)**: Done, commit 7acac57. `tools/purge.mjs` exists with a dry run as the default, `--yes`, `--keep-voice` and `--keep-sources`, and prints what it never touches (scenes.js, brief.md, script.txt, assets/, the source records). The rule is in README and in PRIVACY.md: keep until manual purge, one command. Gate: `tests/node/purge.test.mjs` builds a project with one file of every kind, asserts the dry run lists seven paths and removes nothing, the purge leaves the four that are the project, and the CLI without `--yes` deletes nothing. No retention and no erasure. Project folders keep voice, transcripts, renders and name-bearing briefs forever. Nothing lists or removes them.
  - [x] **WS1-T2.1 - 2.1**: Add tools/purge.mjs: list targets (audio, out, storyboard, sfx, words.json, transcript.txt, captions.srt) with sizes.
  - [x] **WS1-T2.2 - 2.2**: Support --dry-run (default) and --yes; never touch script.txt, brief.md, scenes.js, assets/ or sources/.
  - [x] **WS1-T2.3 - 2.3**: Document the retention rule in README: keep until manual purge, one command, what it removes.
  - [x] **WS1-T2.4 - 2.4**: Gate: purge --dry-run on videos/tokensave-promo-it lists the expected paths and deletes nothing.

### WS2 - medium

- [x] **WS2-T1 - Step 3 - F3 (medium)**: Half done, commit 7acac57: 3.1 is the preflight line `tts_edge.py` prints before the first call that leaves the machine, naming the service and the character count, and 3.2 is `--offline`, which refuses with a pointer to `transcribe.py` and exits 2. 3.3 is PRIVACY.md's "What leaves the machine" section. 3.4 is not closed: the item asks for a gate that runs `--offline` on a script with `[en]` chunks and proves no network call happens, and that needs a fixture script plus a way to prove the absence of a call, which this commit does not carry. Outbound transfers are implicit. Script text goes to the Microsoft Edge TTS service and search terms go to Openverse, with no notice at call time and no offline switch.
  - [x] **WS2-T1.1 - 3.1**: Done in 7acac57: `scripts/tts_edge.py:81-82` prints the character count and the service before the first call that leaves the machine.  Print a one-line preflight notice before the first synthesis and before the first Openverse call.
  - [x] **WS2-T1.2 - 3.2**: Done in 7acac57: `--offline` (`scripts/tts_edge.py:60-65`) refuses with a pointer to `transcribe.py` and exits 2.  Add --offline to tts_edge.py: refuse network use and point to transcribe.py for a recorded voice.
  - [x] **WS2-T1.3 - 3.3**: Done in 08c4846: `README.md:249` is the Data flow section, naming the Edge TTS call, the URL fetch and what stays local, and pointing at `PRIVACY.md`.  Add a Data flow section to README: what leaves, to which service, what stays local.
  - [x] **WS2-T1.4 - 3.4**: Done in this batch: `tests/python/test_offline.py` puts a stub `edge_tts` on `PYTHONPATH` that writes a sentinel and raises on import, runs the tool with `--offline` on a script carrying an `[en]` chunk, and asserts exit 2, the pointer to `transcribe.py`, no sentinel and no audio file. The control runs the same stub **without** `--offline` and asserts it fires, because a stub proves absence only once you have proved it fires when presence is expected. The control also caught two real defects: `main()` was called bare, so `--offline` returned 2 and the process exited 0, and `-I` in the test command would have ignored `PYTHONPATH` and made the stub invisible.  Gate: tts_edge.py --offline on a script with [en] chunks exits with a clear message and no network call.
- [x] **WS2-T2 - Step 4 - F4 (medium)**: Done, commits 0c74058 (structure) and d64df59 (the measured fix). On by default through the overlay pass, off only when a project writes `disclosure: false`, one line about the material (`Voce sintetica · scene generate`) rather than about who made the video, static, drawn after the scenes and before the project's own overlays. **The first attempt shipped a note at 3.1:1 on the light theme and no hash could reveal it**: `globalAlpha` 0.72 multiplied by `rgba(0,0,0,0.55)` is an effective 0.396, which reads as 16.9:1 on a dark theme and as a mid-grey plate at luma 139 on a light one. The sidecar's pixel measurement found it, the fix is one alpha (`rgba(0,0,0,0.78)`, plate at luma 51-56), and the gate now computes WCAG contrast against every theme background and refuses under 4.5:1. Latest measurement: mindmap 20.6:1, lesson 12.6:1, rulemcp-en 20.7:1, margins 54 px, type 28 px at 1080p. `--update` moved 8 of 8 golden frames twice (mindmap 3, lesson 3, rulemcp-en 2); the subject is `engine/examples/lesson-16x9.scenes.js`, not an `examples/lesson` path. **v0.1.0 at 6748f48 does not carry the disclosure**: it landed after the tag, and the next tag will.
  - [x] **WS2-T2.1 - 4.1**: Add a disclosure option to defineVideo: text, position (default bottom), on by default.
  - [x] **WS2-T2.2 - 4.2**: Render the note in the overlays stack; allow disclosure: false with an explicit choice in the brief.
  - [x] **WS2-T2.3 - 4.3**: Write comment metadata in mux.py: a synthetic-media tag and the disclosure text.
  - [x] **WS2-T2.4 - 4.4**: Gate: a still frame at 90 percent of the video shows the note; ffprobe shows the metadata tag.
- [x] **WS2-T3 - Step 5 - F5 (medium)**: Done, commit b7b8139. 5.1 is the two new required fields in `schemas/source.schema.json`: `license` as the page states it, and `lawfulBasis` as an enum with no default in the vocabulary the brief schema already uses. 5.2 was already delivered by `tools/fetch-source.mjs`. 5.3 is the refusal at **two moments**, because the schema only runs at write time: the fetcher refuses before it touches the network, and `tools/brief-compile.mjs` refuses a brief whose source carries a url without both, which is what catches a record written before the rule. 5.4 is `tests/node/lawful-basis.test.mjs`: required fields and enum, the refusal before the network, a brief that fails and one that passes. The sources screen gained the two fields and neither has a default.
  - [x] **WS2-T3.1 - 5.1**: Add schemas/source.schema.json: url, title, fetchedAt, license, excerptHash, lawfulBasis, claims.
  - [x] **WS2-T3.2 - 5.2**: Add tools/fetch-source.mjs: one URL to one record, excerpt and hash, no crawler.
  - [x] **WS2-T3.3 - 5.3**: Block the render when a source record lacks lawfulBasis and the project has scraped sources.
  - [x] **WS2-T3.4 - 5.4**: Gate: a project with one source without lawfulBasis fails the preflight; with it, the render proceeds.
- [x] **WS2-T4 - Step 6 - F6 (medium)**: Ghost, verified rather than built, and one sub-item is stronger than the finding assumed. 6.1 is `app/security-headers.mjs` (ADR 004), called by both servers on every response. 6.2 is **already true**: `scripts/render.mjs:35` imports `allow` and `createToken`, `:241` starts the preview server with a fresh token, and `:248` refuses a request without it — the preview server is not the open one the finding describes. 6.3 is the `/file/` artifacts-only rule, proven in `tests/node/static-guard.test.mjs`, where a source file answers 404 and a frame answers 200. 6.4 is `tests/node/local-token.test.mjs`: 401 without the token, 200 with it, and the four headers on every response including the refusal.
  - [x] **WS2-T4.1 - 6.1**: Share one helper that sets CSP, X-Content-Type-Options, Referrer-Policy and X-Frame-Options on both servers.
  - [x] **WS2-T4.2 - 6.2**: Require the per-run token from F1 on render.mjs --serve, not only on the dashboard.
  - [x] **WS2-T4.3 - 6.3**: Restrict /file/ to the artifact list (out, storyboard) instead of any path under the project.
  - [x] **WS2-T4.4 - 6.4**: Gate: a fetch of /file/<slug>/script.txt returns 403; a storyboard PNG still loads.
- [x] **WS2-T5 - Step 7 - F8 (medium)**: Ghost, the same shape as oss O12. 7.1 is the persona table at `docs/plans/plan-of-plans.md:21` and following; 7.2 is the edges at `:52-55`, which say `WS6 <- privacy F1, F5, F6, F10`, `WS7 <- privacy F2, F5` and `WS8 <- privacy F4` — a stronger statement than the item asked for, and the direction is the right one (privacy blocks WS6, it does not merely feed it); 7.3 is `tests/node/plan-sync.test.mjs`, which fails when a trio file is missing from the index.
  - [x] **WS2-T5.1 - 7.1**: Add a Persona trios table to plan-of-plans.md: role, audit, review, plan, open findings, blocks.
  - [x] **WS2-T5.2 - 7.2**: Add edges: privacy F1, F5 and F6 block WS6 of _electron-app.md; privacy F2 blocks delivery steps.
  - [x] **WS2-T5.3 - 7.3**: Gate: every trio file appears in the index. Check it with the grep loop in plan-of-plans.md.

### WS3 - low

- [x] **WS3-T1 - Step 8 - F10 (low)**: Done, commit 7acac57. `--no-sessions` or `"sessions": false` makes the state payload answer without the `claude` block, which is a switch rather than the accident of pointing `JSV_SESSIONS_DIR` at an empty folder. Kill switches are missing where they matter. Session reading has no off switch, and the dashboard cannot be started in a reduced mode.
  - [x] **WS3-T1.1 - 8.1**: Add --no-sessions to dashboard/server.mjs and a sessions:false config key.
  - [x] **WS3-T1.2 - 8.2**: Return a state payload without the claude block when the switch is off.
  - [x] **WS3-T1.3 - 8.3**: Gate: the flag removes the claude key from /api/state and the UI shows an empty panel.
- [x] **WS3-T2 - Step 9 - F7 (low)**: commit for ADR 016, code not written yet and the ticket says so. 9.1 is `docs/adr/016-redact-at-display-time-and-never-rewrite-stored-evidence.md`: three detectable shapes (an absolute path under a home directory, an email-like token, a host carrying a user name in a git or ssh remote), three fixed masks (`<path>`, `<email>`, `<remote>`), applied at display time through `sessionText`, plus an explicit export that writes a new copy and leaves the original untouched. 9.2 is answered in the same document, and the answer to "what happens to text already stored" is a principle rather than a limitation: an in-place rewrite changes evidence, because `words.json` is bound to `voice.mp3` by its timings and a transcript that no longer matches its audio lies about its provenance. 9.3 is not delivered: the gate fixture with a home path rendering as `<path>` needs the display-time mask, which is the next commit, and this tick names that rather than claiming it.
  - [x] **WS3-T2.1 - 9.1**: Done in 0a524b9: `sessionText: 'redacted'` masks the three shapes at display time (`dashboard/server.mjs:52`, `:66`, `:79-80`), through the pure function in `app/redact.mjs`.  Add a redaction mode that masks absolute paths and email-like tokens in stored text.
  - [x] **WS3-T2.2 - 9.2**: Done in this batch: `README.md` gains a Data handling details section stating the derived folder rule with an example (`-Users-x-projects-demo`) and every truncation limit the server applies (220, 120, 60, 80 events, 12 sessions), and `tests/node/privacy-limits.test.mjs` reads those figures out of `dashboard/server.mjs` and requires them in the page, so the two cannot drift.
  - [x] **WS3-T2.4 - 9.4**: Done in this batch: `tools/export-redacted.mjs` writes a masked copy and leaves the original alone. The header names the source **through the same mask** and carries its sha256, so the copy never prints a path it hides in the body; the output is created with `wx`, so an overwrite is refused atomically; an output resolving to the input is refused, which closes the `--out` route to an in-place rewrite; an already derived input is refused, so copies cannot chain; and the copy is written 0600. `words.json` is refused with the reason, and `--help` says it too, because the absence of a thing a person expects needs a sentence. Gate: `tests/node/export-redacted.test.mjs`, 6 cases, including the original's hash **and mtime** unchanged and the copy's mode read back.
  - [x] **WS3-T2.3 - 9.3**: Done in 0a524b9: `tests/node/redact.test.mjs` (4 cases) is the mask's gate, fixtures included for `/Users`, `/home`, `C:\Users`, `C:/Users` and `c:/users`.  Gate: a fixture session line with a home path renders as <path> under redaction.
- [x] **WS3-T3 - Step 10 - F9 (low)**: Done, commits on this batch. 10.1 was already true and is ticked as a ghost: `PRIVACY.md` states the promise, its two exceptions (renders and the openverse credits) and what leaves the machine. 10.2 is the pair of links the page was missing: `README.md` now has a **Data flow** section naming the two calls that leave the machine and pointing at the page, and both README and SKILL link it — an unlinked page is a page nobody reads. 10.3 is `tests/node/privacy-docs.test.mjs`, derived from the code rather than from the page: it requires the page to name at least six of the fourteen artifacts the pipeline writes, refuses a name nothing writes, and checks the README section and both links.
  - [x] **WS3-T3.1 - 10.1**: Add PRIVACY.md: local-only default, stored files, outbound calls, retention, purge command, disclosure.
  - [x] **WS3-T3.2 - 10.2**: Link it from README and SKILL.md.
  - [x] **WS3-T3.3 - 10.3**: Gate: README links resolve and PRIVACY.md names every file the pipeline writes.