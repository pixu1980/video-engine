/* ESEMPIO — mappa mentale animata con telecamera (engine/mindmap.js), senza voce: tempi scritti a mano.
 * Con una voce trascritta (words.json) i numeri di open, camera e focus diventano cue: open: '@la voce'.
 *   node scripts/render.mjs examples/mappa-mentale --still scenes   -> storyboard
 *   node scripts/render.mjs examples/mappa-mentale                  -> out/video.mp4
 */
const { C } = JSV;

const MAPPA = {
  at: 0.4,
  x: 160, y: 540,
  tree: {
    label: 'js-video-engine', ref: 'un video = una funzione del tempo', open: 2.0,
    children: [
      { id: 'voce', label: 'Voce', ref: 'la linea del tempo', open: 5.6, children: [
        { label: 'Edge TTS', ref: 'tts_edge.py' },
        { label: 'Voce registrata + **Whisper**', ref: 'transcribe.py' },
        { label: 'words.json', ref: 'tempo di ogni parola' },
      ] },
      { id: 'scene', label: 'Scene', ref: 'scenes.js', open: 10.6, children: [
        { label: '**draw(ctx, S)** su Canvas 2D' },
        { label: 'Cue sulle frasi', ref: "at: '@frase'" },
        { label: 'Componenti e temi', ref: 'components.js' },
      ] },
      { id: 'verifica', label: 'Verifica', ref: 'prima del render', open: 15.6, children: [
        { label: 'Storyboard', ref: '--still scenes' },
        { label: 'Contact sheet', ref: '--sheet 24' },
        { label: 'Anteprima con audio', ref: '--serve' },
      ] },
      { id: 'render', label: 'Render', ref: 'render.mjs', open: 20.6, children: [
        { label: 'Chromium headless', ref: 'Playwright' },
        { id: 'ffmpeg', label: 'Fotogrammi in **FFmpeg**', ref: 'H.264' },
        { label: 'Voce, musica, sottotitoli', ref: 'mux.py' },
      ] },
    ],
  },
  camera: [
    { at: 0, fit: 'root', zoom: 1.7 },
    { at: 2.1, fit: 'all', d: 1.8 },
    { at: 5.0, fit: 'voce', d: 1.4 },
    { at: 10.0, fit: 'scene', d: 1.4 },
    { at: 15.0, fit: 'verifica', d: 1.4 },
    { at: 20.0, fit: 'render', d: 1.4 },
    { at: 25.0, fit: 'all', d: 2.0, fitAt: 27 },
  ],
  focus: [
    { at: 5.0, id: 'voce' },
    { at: 10.0, id: 'scene' },
    { at: 15.0, id: 'verifica' },
    { at: 20.0, id: 'render' },
    { at: 25.0, id: null },
  ],
};

JSV.defineVideo({
  width: 1920, height: 1080, fps: 30,
  duration: 30,
  theme: 'dark-tech',
  transition: 0,
  include: ['mindmap.js'],
  sfx: () => C.mindmapSfx(MAPPA, 0),
  scenes: [
    { id: 'mappa', start: 0, note: 'mappa che si espande, zoom sui rami', draw(ctx, S) {
      C.mindmap(ctx, S, MAPPA);
      C.badge(ctx, S, { text: 'COME NASCE UN VIDEO', x: 60, y: 44, at: 0.2, size: 26 });
    } },
  ],
});
