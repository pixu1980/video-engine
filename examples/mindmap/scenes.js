/* EXAMPLE — animated mind map with camera (engine/mindmap.js), no voice: hand-written times.
 * With a transcribed voice (words.json) the open/camera/focus numbers become cues: open: '@la voce'.
 *   node scripts/render.mjs examples/mindmap --still scenes   -> storyboard
 *   node scripts/render.mjs examples/mindmap                   -> out/video.mp4
 * On-screen labels are sample content of an Italian lesson.
 */
const { C } = JSV;

const MAP = {
  at: 0.4,
  x: 160, y: 540,
  tree: {
    label: 'js-video-engine', ref: 'un video = una funzione del tempo', open: 2.0,
    children: [
      { id: 'voice', label: 'Voce', ref: 'la linea del tempo', open: 5.6, children: [
        { label: 'Edge TTS', ref: 'tts_edge.py' },
        { label: 'Voce registrata + **Whisper**', ref: 'transcribe.py' },
        { label: 'words.json', ref: 'tempo di ogni parola' },
      ] },
      { id: 'scenes', label: 'Scene', ref: 'scenes.js', open: 10.6, children: [
        { label: '**draw(ctx, S)** su Canvas 2D' },
        { label: 'Cue sulle frasi', ref: "at: '@frase'" },
        { label: 'Componenti e temi', ref: 'components.js' },
      ] },
      { id: 'review', label: 'Verifica', ref: 'prima del render', open: 15.6, children: [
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
    { at: 5.0, fit: 'voice', d: 1.4 },
    { at: 10.0, fit: 'scenes', d: 1.4 },
    { at: 15.0, fit: 'review', d: 1.4 },
    { at: 20.0, fit: 'render', d: 1.4 },
    { at: 25.0, fit: 'all', d: 2.0, fitAt: 27 },
  ],
  focus: [
    { at: 5.0, id: 'voice' },
    { at: 10.0, id: 'scenes' },
    { at: 15.0, id: 'review' },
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
  sfx: () => C.mindmapSfx(MAP, 0),
  scenes: [
    { id: 'mindmap', start: 0, note: 'the map expands, zoom on the branches', draw(ctx, S) {
      C.mindmap(ctx, S, MAP);
      C.badge(ctx, S, { text: 'COME NASCE UN VIDEO', x: 60, y: 44, at: 0.2, size: 26 });
    } },
  ],
});
