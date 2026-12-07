/* EXAMPLE — 9:16 vertical short (TikTok/Reels/Shorts): 1 question, countdown, answer, explanation, call to action.
 * Safe area: keep the top 12% and the bottom ~22% free (app UI) and ~120px on the right (buttons).
 * On-screen content is Italian quiz text (sample content, not UI).
 */
const { C } = JSV;

JSV.defineVideo({
  width: 1080, height: 1920, fps: 30,
  duration: 22,
  theme: 'institutional',
  scenes: [
    { id: 'hook', start: 0, draw(ctx, S) {
      C.badge(ctx, S, { text: 'QUIZ CONCORSI', x: S.W / 2, y: 300, align: 'center', size: 40 });
      C.text(ctx, S, { text: 'Sai rispondere in **5 secondi**?', x: 90, y: 560, w: 900, size: 96, weight: 800, family: 'fontTitle', align: 'center', at: 0.3 });
      C.icon(ctx, S, { name: 'question', x: S.W / 2, y: 1150, size: 260, at: 1, color: S.theme.accent });
    } },
    { id: 'question', start: 3, draw(ctx, S) {
      C.quiz(ctx, S, { label: 'Diritto amministrativo', y: 240,
        question: 'Entro quanto tempo, in via generale, la PA deve concludere il procedimento se non è previsto un termine diverso?',
        options: ['10 giorni', '30 giorni', '60 giorni', '90 giorni'], correct: 1, countdown: 5,
        explanation: 'In mancanza di un termine diverso, il procedimento si conclude entro **30 giorni**.', ref: 'Art. 2 L. 241/90' });
    } },
    { id: 'cta', start: 18.5, draw(ctx, S) {
      C.text(ctx, S, { text: 'Hai risposto bene?\nScrivilo nei **commenti**', x: 90, y: 620, w: 900, size: 84, weight: 800, family: 'fontTitle', align: 'center' });
      C.badge(ctx, S, { text: 'Segui per un quiz al giorno', x: S.W / 2, y: 1050, align: 'center', size: 44, at: 0.8, fill: S.theme.accent2 });
    } },
  ],
  overlays: [(ctx, S) => C.progress(ctx, S, { top: true, h: 10 }), (ctx, S) => C.captions(ctx, S)],
});
