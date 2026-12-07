# Method (from the video "Claude Now Does Video (FOR FREE) Thanks To JavaScript" — Chase AI)

## The principle
Claude does not "generate" video: it writes **what** the video is, that is a function `t -> frame`.
60 (or 30) frames per second rendered by a headless browser, joined by FFmpeg. The audio is a timeline too.
Since every frame is reproducible, Claude can **look** at its own frames and fix the function.

## Level 1 — Prompt
- The limit is usually not the effort/model: with a clear prompt even a low effort produces good results.
- A good brief contains: **duration**, **kind** (animated explainer, quiz, show reel, product demo),
  **format** (16:9 / 9:16 / 1:1), "**in JavaScript**", **audio** (voice/music/synth), **style**.
- **Storyboard before the code**: key frames of the main moments, approved by the user.
  The worst case is a 20+ minute render thrown away → cycles of hours. The storyboard costs seconds.

## Level 2 — Tools and verification loop
- Playwright = headless browser Claude uses to see the frames; FFmpeg = joining + audio.
- Two audio strategies:
  1. **audio first** (recommended for lessons): recorded/TTS voice → transcript with timestamps → the graphics follow the voice;
  2. graphics first → audio later (music, effects).
- Mandatory closing step: *"before saying you are done, extract a contact sheet, look at it, fix, re-render, repeat"*.

Example of a "level 2" prompt (when working without the skill):
> Create a 45 s animated explainer in 16:9 about <topic>, in JavaScript. Here is the voice `voice.mp3`: sync the graphics
> to the narration. First show me a 6-frame storyboard. Render to MP4 with Playwright and FFmpeg. Before
> calling it done, extract a contact sheet with ffmpeg, look at it, fix the problems, re-render and repeat.

## Level 3 — References
- **Reference image**: "insert this image" or "copy this aesthetic" (palette, stroke, typography,
  texture, density). Translate it into a theme: `themeOverrides` + texture + layout choices (see styles.md).
- **Reference video**: copy the **composition** (cut rhythm, hierarchy, movement, transitions) with your own content.
  To analyse a reference video: extract a contact sheet with `contact_sheet.py <ref.mp4> --n 24` and describe
  the pattern (average shot length, kind of entrances, text position) before writing code.
- Where to look for inspiration: collections of "motion graphics" videos made with Claude, creator profiles on X/Twitter, Dribbble.

## Level 4 — Skill
Codify the process: requirements gathering → story/script → storyboard → code → verification → delivery,
with predefined styles + custom styles from a reference, and an automatic dependency check.
This skill is that codification, plus the **profiles** for each use case.
