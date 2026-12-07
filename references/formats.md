# Formats

| format | resolution | fps | duration | notes |
|---|---|---|---|---|
| Lesson | 1920×1080 | 30 | 3–10 min | chapters, progress bar, captions |
| Short / Reel / TikTok | 1080×1920 | 30 (60 for heavy motion) | 20–60 s | hook within the first 2 s |
| Quiz (standalone) | 16:9 or 9:16 | 30 | 15–25 s per question | countdown 5 s (short) / 8–10 s (lesson) |
| Map / diagram | 16:9 | 30 | 30–120 s | progressive build-up, one node per phrase |
| Square (feed) | 1080×1080 | 30 | 15–60 s | large text, 80px margins |

## 16:9 lesson
- Safe margins: 120px on the sides, 90px top/bottom. Captions at y ≈ H−120: put no content below y = 900.
- Text: titles 56–72px, body 38–48px, never below 30px. At most ~35 words on screen per scene.
- Pace: a visual change every 4–8 s (new element, highlight, scene). Static scenes > 12 s get boring:
  add highlights synced to the key words.
- Typical structure: title (4–6 s) → chapter → content → quiz → summary → closing with a call to action.

## 9:16 short
- **Safe area**: keep the first ~230px at the top and the last ~420px at the bottom free (TikTok/Reels UI), 120px on the right.
  Main content in the band y 250–1450. Captions at y ≈ 0.80·H (≈1545px): content must end by y ≈ 1480.
- Huge text: 72–100px for titles, 46–60px for body, max 12–15 words on screen.
- Hook within 2 s (question, number, contradiction). Ideal length 25–45 s.
- Visual change every 1.5–3 s. Closing with a call to action (follow / comment / save).

## Quiz
- Show the question → options one at a time (0.25–0.35 s) → countdown → reveal (green + check, the others dimmed) →
  explanation with the legal reference.
- With a voice: the reveal must coincide with the sentence "the correct answer is…" → `revealAt: '@risposta corretta'`,
  and the countdown must end there (`countdownAt` = revealAt − countdown).
- Quiz series inside a lesson: one scene per question, `label: 'Question 3/10'`.

## Maps and diagrams
- Progressive build-up: every node appears when it is named (`at: '@node name'`).
- Max 7–9 nodes per screen; for bigger diagrams split into two scenes or use `highlight` to guide the eye.
- Coordinates: x,y are the **center** of the node; leave ≥ 80px between boxes.
- Procedures → `C.flow`; hierarchies → `C.pyramid` or a tree `C.map`; chronologies → `C.timeline`.
