# Brief — rulemcp-promo
Date: 2026-11-24
Profile: explainer-generic · Format: 16:9 promo · Language: Italian, Isabella voice -8%, pnpm read through a preprocessor that spells it "pi enne pi emme" (local module not included)

## Goal
UNOFFICIAL explainer promo of RuleMCP (github.com/pixu1980/rule-mcp): how it works, installation, personal skills,
invitation to leave a star and contribute. Closing credit: "a project by Emiliano Pisu (pixu1980) · MIT license".

## Sources (repo read on 2026-11-24)
README (82 skills, route/serve/validate, no LLM), docs/01-getting-started.md (git clone, cd rule-mcp, pnpm setup, wizard),
docs/07-custom-skills.md (my-rules / myco-no-todo example, trimmed), docs/22-install-targets.md (claude, codex, cursor, copilot, gemini),
CONTRIBUTING.md (small fixes = direct PR, good first issue label), LICENSE (MIT, REUSE format), TRADEMARK.md
(the name can be mentioned; permission is needed for anything implying approval -> "unofficial").
Invented examples: the three snippets in scene 2 and "a41f9c".

## Files
scenes.js shared between IT and EN (language from data.json). Music: tools/music.py (sections = scene starts).
Delivery: out/final_sfx.mp4 (voice + music + SFX + subtitles). SFX critique: PASS 8.5.
- 24/11 evening: 7 s cover in cinematic intro style (run over the grid, gates = guardrails, RuleMCP title + README slogan); voice shifted by 7 s with tools/shift_voice.py (audio/voice_cover.mp3, words.json has 'shift': 7 — do not shift again); music with the kick on the cover (args 1.8 7.1, mux --music-vol 0.375).
- SFX critique: EN PASS 8.9; IT FIX 7.0 only on 'balance' (small effects 13 dB under the rest, 'ok to show'), after 6 rounds.

Note: the on-screen texts and the spoken script are Italian (the video targets an Italian audience); this brief is
documentation and is written in English.
