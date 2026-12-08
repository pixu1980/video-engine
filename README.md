# video-engine

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-22-green.svg)](#requirements)
[![CI: Linux](https://img.shields.io/badge/CI-Linux-lightgrey.svg)](#requirements)

**Animated videos written in JavaScript and rendered to MP4.** Free, local, no video editor:
lessons, explainers, quizzes, vertical shorts, mind maps.

A fork of [js-video-engine](https://github.com/fracabu/js-video-engine) by fracabu, kept under the MIT
License. This repository adds the Electron shell, the JSON contracts and the test suite. Attribution is
in [NOTICE](NOTICE).

<p align="center"><img src="docs/mind-map.gif" width="720" alt="An animated mind map with a camera move"></p>

<p align="center"><sub>This GIF is this project's own output, produced from <code>examples/mindmap</code> with
<code>node scripts/render.mjs examples/mindmap --still scenes --sheet scenes</code>, then assembled into a GIF.
Nothing in it is a mockup, and the two commands above are the ones that regenerate the frames.</sub></p>

```bash
git clone https://github.com/pixu1980/video-engine && cd video-engine && pnpm install && pnpm test
```

> A small engine that turns JavaScript scenes into MP4 videos. Each frame is a pure function of time
> drawn on a Canvas by headless Chromium (Playwright) and piped into FFmpeg; a voice track (Edge TTS or a recorded
> voice transcribed with Whisper) drives the timing, so elements appear when the narrator names them.

---

## The idea

**A frame is a function of time.** In `scenes.js` every scene has a `draw(ctx, S)` function that, given
the instant `t`, draws the exact state of that moment on a canvas. No timers, no accumulated state:
same `t`, same frame. Three useful consequences:

- you can **look at any instant** as a PNG without rendering the whole video (storyboard, contact sheet);
- the render **splits across several processes** with no differences between one chunk and another;
- the **voice sets the times**: every element enters when the narrator names it (`at: '@spoken phrase'`).

```
script.txt ─► Edge TTS ─► voice.mp3 + words.json (time of every word)
                 or recorded voice ─► Whisper ─┘
                                   │
scenes.js (Canvas 2D) ◄── cue '@phrase': elements enter when the voice names them
   │
   ▼
Headless Chromium (Playwright): for every t → frame ─► FFmpeg ─► video.mp4
   │
   ▼
mux.py: + voice + music (lowered under speech) + subtitles ─► final.mp4
sfx.py: + sound effects at the instants declared in scenes.js (optional)
```

## Requirements

| What | Why | How |
|---|---|---|
| Node.js 22 | render, tests | `pnpm install` and then `pnpm exec playwright install chromium` |
| FFmpeg | video and audio encoding | on the `PATH` (Windows: `winget install Gyan.FFmpeg`) |
| Python 3.11 | voice, mux, tools | `pip install edge-tts` |
| optional | transcribe a recorded voice | `pip install faster-whisper` |
| optional | storyboard sheets | `pip install pillow` |

Versions above match what CI installs (`node-version: 22`, `python-version: '3.11'`). CI runs on Linux
only, and that is the only platform these tests prove. macOS is where the project is developed; Windows is
untested.

`python scripts/check_deps.py` checks everything and prints the commands for what is missing.

**Python versions.** The local venv on the development machine runs a newer interpreter than CI, so a
construct that only newer Python accepts would pass locally. Two gates close that gap: `ruff.toml`
sets `target-version = "py311"`, so `pnpm lint` parses every script with 3.11 grammar, and the CI
workflow runs the suites on 3.11 itself. Syntax is caught locally, runtime differences are caught in
CI, and that split is deliberate.

The themes use Windows system fonts (Segoe UI, Consolas); on macOS and Linux the browser falls back
to its default fonts, or declare your own in the theme (`fontFaces`).

## Quick start

```bash
git clone https://github.com/pixu1980/video-engine && cd video-engine
pnpm install && pnpm exec playwright install chromium
python scripts/check_deps.py

# 1. a new project, with the example scenes.js of the format
python scripts/new_project.py my-video --root videos --format lesson     # or --format short (9:16)

# 2. the voice: write videos/my-video/script.txt, then
python scripts/tts_edge.py videos/my-video/script.txt videos/my-video --voice it-IT-IsabellaNeural

# 3. look before rendering
node scripts/render.mjs videos/my-video --meta              # scene times and cues found
node scripts/render.mjs videos/my-video --still scenes      # one PNG per scene + storyboard/_board.png
node scripts/render.mjs videos/my-video --serve             # preview with audio: http://127.0.0.1:5173/?play

# 4. render and final edit
node scripts/render.mjs videos/my-video --workers 4         # -> out/video.mp4
python scripts/mux.py videos/my-video                       # -> out/final.mp4 (voice at -16 LUFS + subtitles)
```

To try the engine without a voice: `node scripts/render.mjs examples/mindmap` (30 s, hand-written times).

## A scene in a few lines

```js
const { C } = JSV;

JSV.defineVideo({
  width: 1920, height: 1080, fps: 30,
  duration: 'audio',                  // duration = voice + a short tail
  theme: 'institutional',
  scenes: [
    { id: 'title', start: 0, draw(ctx, S) {
      C.title(ctx, S, { kicker: 'Lesson 3', title: 'The principles of **administrative action**' });
    } },
    { id: 'points', start: '@la legalità', draw(ctx, S) {   // the scene starts when the voice says "la legalità"
      C.bullets(ctx, S, { x: 160, y: 270, w: 1300, items: [
        { text: 'acts **only** in the cases provided by law', at: '@solo nei casi' },
        { text: '==impartiality== towards everyone', at: '@l\'imparzialità' },
      ] });
    } },
  ],
});
```

- `S.lt` is the local time of the scene, `S.pr(at, duration, easing)` the progress of an animation, `S.rng()` deterministic random.
- Rich text in the components: `**accent**`, `==highlighter==`, `\n` for a line break.
- **Engine rule**: inside `scenes.js` no `Math.random()`, `Date.now()`, `setTimeout`, `requestAnimationFrame`.
- A cue must match consecutive words of the transcript (`transcript.txt`); capitals, accents and
  punctuation do not matter, but a word with an apostrophe is a single word: the voice says "l'imparzialità",
  so the cue is `'@l\'imparzialità'`, not `'@imparzialità'`. A cue that is not found stops the render with a clear error
  instead of silently getting the times wrong; `tools/check_cues.py` checks them all beforehand.

Full API: [`references/components.md`](references/components.md).

## What is inside

```
engine/        runtime.js     time, scenes, cues, themes, transitions
               components.js  titles, lists, legal quotes, diagrams, quiz, timer, captions, badges, images...
               mindmap.js     tree mind map with camera (zoom and panning)
               examples/      example scenes.js: 16:9 lesson and 9:16 quiz short
scripts/       render.mjs     render, storyboard, contact sheet, preview, transparent layer
               tts_edge.py    voice with Edge TTS + time of every word
               transcribe.py  recorded voice → words.json with faster-whisper
               mux.py         voice + music + subtitles → final.mp4
               compose.py     transparent layer over a base video
               sfx.py         sound effects at the instants declared in scenes.js
               new_project.py, check_deps.py, contact_sheet.py
tools/         production tools (see below)
dashboard/     local monitor of projects and renders
references/    components, formats, styles, checklist, prompting advice
profiles/      profiles per use case (audience, tone, structure): _TEMPLATE.md, explainer-generic.md
examples/      complete projects (sources only)
SKILL.md       instructions to use the engine as a Claude Code skill
```

### Themes

`institutional` · `blackboard` · `cut-paper` · `sketchbook` · `risograph` · `cross-hatch` · `dark-tech`.
A theme is an object of colors, fonts, textures, radius and shadows: add one in `runtime.js` or pass an
object directly as `theme`. See [`references/styles.md`](references/styles.md).

### The `render.mjs` options

| Option | What it does |
|---|---|
| `--meta` | duration, scene times, cues and sound events as JSON |
| `--still scenes` | one PNG per scene in `storyboard/` plus the `_board.png` mosaic |
| `--still 12.5,13,13.5` | frames at exact times in `out/stills/` |
| `--sheet 24` / `--sheet scenes` | contact sheet with the times, without encoding the video |
| `--serve` | browser preview with the audio (click = play/pause, arrows = ±2 s) |
| `--scale 0.5 --fps 15` | fast low-resolution preview |
| `--range a:b` | only a stretch of the video |
| `--workers 4` | parallel Chromium pages |
| `--alpha` | transparent layer (`transparent: true`) in `out/overlay.mov`, to overlay on a clip with `compose.py` |

### Tools (`tools/`)

| Tool | What it is for |
|---|---|
| `check_script.py` | checks `script.txt` before the voice: Markdown, symbols, abbreviations and acronyms the voice would read wrong, overlong sentences, estimated duration |
| `check_cues.py` | verifies that every cue in `scenes.js` exists in `words.json` and falls inside its scene |
| `script_from_table.py` | extracts the "Voice" column from a table script (`script-table.md`) and writes `script.txt`, with the quiz pauses |
| `shift_voice.py` | starts the voice a few seconds later, for an opening cover with no narration |
| `storyboard_sheets.py` | lays the storyboard out in 2×7 sheets to print or share |
| `insert_clips.py` | inserts external clips (shot or AI-generated) full screen in the narration pauses |
| `compose_avatar.py` | talking avatar in a fixed box, with the transparent js-video layer on top |
| `openverse.py` | searches and downloads free-licensed images and sounds from Openverse, with ready credits |
| `music.py` | code-synthesized background music (numpy) on the scene starts |

### Dashboard

`node dashboard/server.mjs` → `http://127.0.0.1:5180`. It lists the projects in `videos/` with the stage reached
(brief, script, audio, storyboard, render, delivery), the progress of the renders running with an estimate of the
time left, and the active processes. If you use Claude Code it also shows the session tokens (optional prices in
`dashboard/config.json`). No dependencies.

## Using it with Claude Code

The repo is also a [Claude Code](https://claude.com/claude-code) skill: `SKILL.md` describes the method
(brief → voice → scenes → storyboard to approve → verification on contact sheets → render → edit).

```bash
git clone https://github.com/pixu1980/video-engine ~/.claude/skills/video-engine
cd ~/.claude/skills/video-engine && pnpm install && pnpm exec playwright install chromium
```

Then just ask, for example, *"make a 2-minute video explaining X, Edge voice, 16:9"*. Claude writes
`scenes.js`, looks at the frames it renders and fixes them before the final render.

For a use case of your own (audience, tone, scene structure) copy `profiles/_TEMPLATE.md`.

## Examples

| Folder | What it shows |
|---|---|
| `examples/mindmap/` | mind map with camera, no voice (it is the GIF at the top) |
| `engine/examples/lesson-16x9.scenes.js` | lesson with almost every component: chapters, legal quotes, lists, flows, pyramid, map, quiz |
| `engine/examples/short-quiz-9x16.scenes.js` | vertical short: question, countdown, answer, explanation |
| `examples/rulemcp-promo-it`, `-en` | bilingual promo with cover, animated terminal, synthesized music |

The promos in `examples/rulemcp-promo-*` are an **unofficial** explainer of
[RuleMCP](https://github.com/pixu1980/rule-mcp) (a project by [Emiliano Pisu](https://github.com/pixu1980), MIT license): a single `scenes.js` for
both languages, which reads the language from `data.json`. Only the sources are there; audio and video are regenerated:

```bash
python scripts/tts_edge.py examples/rulemcp-promo-en/script.txt examples/rulemcp-promo-en --voice en-US-AndrewNeural --rate=-4% --no-preprocess
python tools/shift_voice.py examples/rulemcp-promo-en 7          # the voice starts after the 7 s cover
python tools/music.py examples/rulemcp-promo-en/audio/music.wav 89.8 12.86 45.24 53.52 70.12 74.06 1.8 7.1
node scripts/render.mjs examples/rulemcp-promo-en --workers 4
python scripts/mux.py examples/rulemcp-promo-en --music examples/rulemcp-promo-en/audio/music.wav --music-vol 0.375
```

The times passed to `music.py` are the scene starts (`render.mjs --meta`): if the voice changes, recompute them.

## Notes

- **Voice**: Edge TTS uses the Microsoft neural voices through the online Edge service, so a connection is needed.
  In the text `[pause 5]` inserts 5 seconds of silence, `[en]...[/en]` has a chunk read by the English voice.
- **Italian pronunciation**: `tts_edge.py` accepts an optional preprocessor (`--preprocessor` or the
  `JSV_TTS_PREPROCESSOR` variable), that is a module with `preprocess_italian(text)` and `_ACCENTI`, for numbers spelled
  out, acronyms and accents. The voice reads the transformed form, the subtitles show the original text.
- **Sound effects** (`scripts/sfx.py`): it relies on Real SFX (Clipwing), a third-party tool to install
  separately (`--real-sfx` or `REAL_SFX_DIR`) with its own sound library. Without it, everything else works.
- **Render times**: with 4 workers a 10-minute video at 30 fps takes about 15-30 minutes on a laptop.

## Data handling details

Two rules are worth stating because they are not obvious from the code:

- **Session folders are derived from the project path.** The monitor reads Claude Code sessions from a folder whose
  name is the project's absolute path with every separator replaced by a dash: `/Users/x/projects/demo` becomes
  `-Users-x-projects-demo`. That is why a session can appear under a name that looks like a path, and why the folder
  is a key rather than a place.
- **Text is truncated before it reaches a reply.** Session events keep 220 characters, a derived title 120, an
  event in `short` mode 60, and a payload carries at most 80 events and 12 sessions. `sessionText` decides how much
  survives: `full`, `short`, `redacted` (the three shapes masked, see ADR 016) or `counts`.

## Data flow

Nothing renders off this machine, and two calls leave it: the script text goes to the Microsoft Edge TTS service
for the voice, and `tools/fetch-source.mjs` fetches a URL you name. Projects, voice, transcripts and renders stay in
the project folder, and the monitor reads `~/.claude` in memory without sending it anywhere. The detail, including
the retention rule and the purge command, is in [PRIVACY.md](PRIVACY.md).

## Contributing and decisions

- [CONTRIBUTING.md](CONTRIBUTING.md): setup, the commands, the commit rule and the review expectations.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): the Contributor Covenant 2.1, with the address to report to.
- [CHANGELOG.md](CHANGELOG.md): what each release changed, generated from the commit log.
- [PRIVACY.md](PRIVACY.md): what leaves the machine, what stays, how to erase it, and how synthetic speech is marked.
- [GOVERNANCE.md](GOVERNANCE.md): who decides, how a decision is proposed and superseded, and the funding rule.
- [docs/contracts/trust-boundaries.md](docs/contracts/trust-boundaries.md): what is trusted, what serves what, and
  the residual risks stated rather than implied.
- [TRADEMARKS.md](TRADEMARKS.md): how other projects' names are used here, and what happens on a takedown request.
- [docs/adr](docs/adr/ADR.md): the decisions, from the declarative scene format to this release gate.
- [NOTICE](NOTICE): the upstream project and what this fork adds.

## License

MIT, see [LICENSE](LICENSE).
