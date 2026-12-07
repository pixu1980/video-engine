/* EXAMPLE — 16:9 lesson for Italian public exams (every main component).
 * Hand-written times (no audio). With a transcribed audio use cues:
 *   start: '@principio di legalità'        -> the scene starts when the phrase is spoken
 *   at: '@articolo 97'                      -> inside a scene: the element appears when it is said
 *   duration: 'audio'                       -> duration = audio + tail
 * The voice sets the pace: every visual element must appear when it is talked about.
 * On-screen content is Italian lesson text (sample content, not UI).
 */
const { C } = JSV;

JSV.defineVideo({
  width: 1920, height: 1080, fps: 30,
  duration: 52,
  theme: 'institutional',          // institutional | blackboard | cut-paper | sketchbook | risograph | cross-hatch | dark-tech
  // audio: 'audio/voice.mp3',      // used by the ?play preview (the final mux takes it from words.json)
  // images: { logo: 'assets/logo.png' },
  scenes: [
    { id: 'title', start: 0, note: 'hook + title', draw(ctx, S) {
      C.title(ctx, S, { kicker: 'Diritto amministrativo · Lezione 3', title: 'I principi dell\'**azione amministrativa**', subtitle: 'Legalità, imparzialità, buon andamento' });
    } },
    { id: 'chapter-1', start: 5, draw(ctx, S) { C.chapter(ctx, S, { num: 1, title: 'Il principio di legalità', subtitle: 'Da dove nasce il potere della PA' }); } },
    { id: 'rule', start: 9, draw(ctx, S) {
      C.text(ctx, S, { text: 'La fonte costituzionale', x: 160, y: 120, size: 64, weight: 700, family: 'fontTitle' });
      C.norm(ctx, S, { ref: 'Art. 97, c. 2, Cost.', x: 160, y: 300, w: 1600, at: 0.6,
        text: 'I pubblici uffici sono organizzati secondo disposizioni di legge, in modo che siano assicurati il buon andamento e l\'imparzialità dell\'amministrazione.' });
      C.underline(ctx, S, { x: 1010, y: 520, w: 420, at: 3.2 });
    } },
    { id: 'points', start: 15, draw(ctx, S) {
      C.text(ctx, S, { text: 'Legalità significa che la PA…', x: 160, y: 110, size: 60, weight: 700, family: 'fontTitle' });
      C.bullets(ctx, S, { x: 160, y: 270, w: 1300, at: 0.6, step: 1.1, items: [
        'agisce **solo** nei casi previsti dalla legge',
        'rispetta i ==limiti== fissati dalla legge',
        'persegue il fine **pubblico** indicato dalla norma',
      ] });
      C.icon(ctx, S, { name: 'scale', x: 1640, y: 470, size: 260, at: 1, color: S.theme.accent });
    } },
    { id: 'pyramid', start: 21, draw(ctx, S) {
      C.text(ctx, S, { text: 'Gerarchia delle fonti', x: 120, y: 100, size: 60, weight: 700, family: 'fontTitle' });
      C.pyramid(ctx, S, { x: 700, y: 230, w: 1000, h: 720, at: 0.4, levels: [
        { label: 'Costituzione', sub: 'e leggi costituzionali' },
        { label: 'Fonti UE', sub: 'regolamenti, direttive' },
        { label: 'Leggi e atti aventi forza di legge', sub: 'D.Lgs., D.L.', highlight: 3.5 },
        { label: 'Regolamenti', sub: 'governativi, ministeriali' },
        { label: 'Consuetudini' },
      ] });
      C.callout(ctx, S, { x: 1280, y: 420, w: 540, at: 4, kind: 'warning', label: 'Trappola d\'esame', text: 'Il regolamento **non può** derogare alla legge.' });
    } },
    { id: 'flow', start: 28, draw(ctx, S) {
      C.text(ctx, S, { text: 'Le fasi del procedimento (L. 241/1990)', x: 120, y: 110, size: 56, weight: 700, family: 'fontTitle' });
      C.flow(ctx, S, { x: 120, y: 380, w: 1680, at: 0.5, step: 0.9, steps: [
        { label: 'Iniziativa', sub: 'd\'ufficio o a istanza' },
        { label: 'Istruttoria', sub: 'responsabile del procedimento' },
        { label: 'Decisoria', sub: 'adozione del provvedimento' },
        { label: 'Integrativa', sub: 'efficacia (eventuale)' },
      ] });
    } },
    { id: 'map', start: 34, draw(ctx, S) {
      C.map(ctx, S, { at: 0.2, step: 0.45, nodes: [
        { id: 'r', label: 'Principi dell\'azione amministrativa', x: 960, y: 200, kind: 'root', w: 620 },
        { id: 'a', label: 'Legalità', x: 400, y: 520 },
        { id: 'b', label: 'Imparzialità', x: 960, y: 520 },
        { id: 'c', label: 'Buon andamento', x: 1520, y: 520 },
        { id: 'c1', label: 'efficacia, efficienza, **economicità**', x: 1520, y: 800, kind: 'leaf', w: 420 },
      ], edges: [{ from: 'r', to: 'a' }, { from: 'r', to: 'b' }, { from: 'r', to: 'c' }, { from: 'c', to: 'c1', label: 'art. 1 L. 241/90' }] });
    } },
    { id: 'quiz', start: 40, transition: 0.3, draw(ctx, S) {
      C.quiz(ctx, S, { label: 'Quiz', question: 'Quale articolo della Costituzione richiama imparzialità e buon andamento della PA?',
        options: ['Art. 3', 'Art. 97', 'Art. 113', 'Art. 117'], correct: 1, countdown: 3, step: 0.25,
        explanation: 'L\'**art. 97 Cost.** impone che i pubblici uffici assicurino buon andamento e imparzialità.' });
    } },
  ],
  overlays: [
    (ctx, S) => C.progress(ctx, S, { chapters: [5, 15, 21, 28, 34, 40] }),
    (ctx, S) => C.brand(ctx, S, { text: 'CONCORSI · LEZIONI' }),
    (ctx, S) => C.captions(ctx, S),     // karaoke captions: only active when words.json exists
  ],
});
