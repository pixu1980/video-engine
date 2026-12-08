# Privacy

This project renders video locally. Nothing is uploaded by the renderer, and no server leaves loopback.

## Permissions

Artifacts belong to the local user. Voice audio, transcripts, `words.json` and the captions are written with mode
`0o600`, and the folders that hold them with `0o700`, so another account on the same machine cannot read a
recording of someone's voice (`scripts/jsv_common.py`: `FILE_MODE`, `DIR_MODE`, `private_write`). A new file is created
with the mode, and an existing one is narrowed with `fchmod` before the first byte of new content is written, so the
data never sits in a file another account can read.

The same rule covers the other artifacts a project accumulates: `brief.md` (the user's own words about the video),
`spoken-text.txt`, `report.md`, `script.txt`, the avatar data and the sound-effect notes, all written through the
private helpers in `scripts/jsv_common.py`.

Two exceptions, stated rather than implied:

- Rendered video and its stills are written by FFmpeg and Chromium with the process umask. They are the output a
  person shares on purpose, and this file does not claim a mode for them.
- `tools/openverse.py` writes `credits.json` and appends `CREDITS.txt` with the umask, because attribution is meant
  to be copied into the video and read by whoever watches it.

## What leaves the machine

- The text-to-speech call goes to Edge TTS, and the transcript is what it sends.
- `tools/fetch-source.mjs` fetches a URL you name, and stores the excerpt with its hash.
- `tools/openverse.py` and the media tools download only from the sources you name.
- Nothing else opens a socket. The monitor and the app listen on loopback with a per-run token
  (`docs/contracts/trust-boundaries.md`).

## What is kept, and how to erase it

Everything lives under the project folder: `audio/` (the `voice.mp3`), `out/`, `storyboard/`, `sfx/`, `sources/`, `words.json`, `transcript.txt`, `captions.srt`, `spoken-text.txt`, `report.md`, `brief.md`, `brief.json`, `script.txt`, `scenes.js`, and `credits.json` for a downloaded media set. Deleting the
project folder removes all of it. There is no retention policy, no silent copy, and no telemetry.

## Synthetic speech

Voices are synthetic. The engine draws a disclosure by default (`defineVideo` option `disclosure`), because a
listener should not have to guess whether a voice is a person (ADR 006).
