# QA checklist (contact sheet / frames)

Look at `out/sheet.png` or the PNGs with Read. For every defect note time + scene, fix `scenes.js`, re-render only
the frames involved (`--still t1,t2`) before the full contact sheet.

## Layout
- [ ] No text cut at the edges or outside its box; no overlapping elements.
- [ ] Safe margins respected (16:9: 120px side; 9:16: band y 230–1480 for content, captions at ~1545).
- [ ] Captions do not cover important content (keep the caption band free).
- [ ] Clear hierarchy: one focal point per frame.
- [ ] Readable text: size ≥ 30px (16:9) / ≥ 44px (9:16), enough contrast on the background/texture.

## Timing and sync
- [ ] Every element appears when it is **named** (check with `--still` at cue−0.2 s and cue+0.5 s).
- [ ] No "empty" scene (background only) for more than 0.5 s, unless intended. The first frame is not empty
      (it becomes the preview thumbnail in many players).
- [ ] Quiz: the reveal coincides with the answer sentence; the countdown ends there.
- [ ] The last scene stays visible until the end of the audio (`--meta`: last `end` ≥ audio duration).
- [ ] Pace: no static scene > 12 s (lesson) / > 3 s (short).

## Content (exam profile)
- [ ] Legal references on screen identical to the ones spoken/provided; consistent format ("Art. 3, c. 1, L. 241/1990").
- [ ] No invented number, date or article; doubts are listed in `brief.md` → "To verify".
- [ ] Italian spelling and accents correct (é/è, perché, più, già).
- [ ] Captions: technical terms transcribed correctly (fix `words.json` when Whisper got it wrong).

## Technical (final file)
- [ ] `ffprobe out/final.mp4`: resolution, fps, duration ≈ audio, aac audio track, mov_text subtitles.
- [ ] No console warning in the render.mjs output.
