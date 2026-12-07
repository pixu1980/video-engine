// SPDX-License-Identifier: MIT
/* JS-Video runtime - a video is a function of time: renderAt(t) -> one frame.
 * Rules: no Date.now(), no Math.random() and no requestAnimationFrame while drawing.
 * Everything depends on t (seconds). Same t => same frame.
 *
 * The runtime is a factory: createRuntime({ document, canvas }) returns the API object.
 * The install at the bottom keeps classic pages working; engine/index.html owns its instance
 * through window.JSV_OWN_INSTANCE (WS1-T3).
 *
 * Guardrail rewrite (WS6-T2b): the drawing math is unchanged on purpose, and engine/test/golden.json
 * is the arbiter. The play bar and the error panel moved out of inline styles: the markup lives in
 * engine/index.html, the rules in engine/player.css, and this file only wires the events.
 */



/* Disclosure constants (ADR 006, privacy F4): one alpha, a readable size and a title-safe margin.
 * The gate in tests/node/disclosure.test.mjs reads these five the way a reader would, and computes the contrast
 * against every theme background, because a value that is only right on a dark theme is not a value.
 *
 * The gate rests on one assumption, stated here so it can be checked when the number moves: at 0.78 the plate caps
 * at luma 56 even over a pure-white scene element, so white ink keeps about 10.9:1 whatever is drawn behind it. That
 * is why measuring against the theme background is enough. Below roughly 0.7 the reasoning stops holding and the
 * gate has to sample rendered pixels instead of theme JSON. */
const DISCLOSURE_TEXT = 'Voce sintetica · scene generate';
const DISCLOSURE_PLATE = 'rgba(0,0,0,0.78)';
const DISCLOSURE_INK = '#FFFFFF';
const DISCLOSURE_SIZE_RATIO = 0.026;
const DISCLOSURE_MARGIN_RATIO = 0.05;

/**
 * Build the runtime for one document and one canvas.
 *
 * @param {object} env - { document, canvas }; both optional, so the module also loads in Node tests.
 * @returns {object} the runtime API.
 */
function createRuntime(env) {
  'use strict';

  const settings = env || {};
  const doc = settings.document || (typeof document === 'undefined' ? null : document);
  let canvas = settings.canvas || null;
  let ctx = null;
  const R = {};

  // ---------- math and easing ----------
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const prog = (t, start, dur) => {
    if (dur <= 0) {
      return t >= start ? 1 : 0;
    }

    return clamp((t - start) / dur);
  };
  const ease = {
    linear: (p) => p,
    inQuad: (p) => p * p,
    outQuad: (p) => 1 - (1 - p) * (1 - p),
    inOutQuad: (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2),
    outCubic: (p) => 1 - Math.pow(1 - p, 3),
    inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    outQuint: (p) => 1 - Math.pow(1 - p, 5),
    outBack: (p) => {
      const c1 = 1.70158;
      const c3 = c1 + 1;

      return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
    },
    outElastic: (p) => {
      if (p === 0 || p === 1) {
        return p;
      }

      return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (2 * Math.PI) / 3) + 1;
    },
  };

  /** Deterministic RNG (mulberry32). */
  function rng(seed) {
    let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;

    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** FNV-1a hash of a string. */
  function hash(s) {
    let h = 2166136261;

    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }

    return h >>> 0;
  }

  Object.assign(R, { clamp, lerp, prog, ease, rng, hash });

  // ---------- themes ----------
  R.themes = {};
  R.themeNames = [];
  R.defaultTheme = 'institutional';
  /** Optional (name, theme) -> string[] validator, injected by the page (WS6 batch B1). */
  R.themeValidator = null;
  /** Optional data loader (url -> parsed JSON). The browser falls back to fetch; Electron injects one
   *  backed by the preload, so no http origin is needed (B2). */
  R.themeLoader = null;
  /** Load engine/themes/index.json and every theme file. Needs an http origin: file:// cannot fetch. */
  R.loadThemes = async function loadThemes(base = 'themes/') {
    const readJson = R.themeLoader || (async (url) => {
      const response = await fetch(url, { cache: 'no-store' });

      if (!response.ok) {
        throw new Error('themes: ' + url + ' returned ' + response.status);
      }

      return response.json();
    });
    const manifest = await readJson(base + 'index.json');
    const names = Array.isArray(manifest.themes) ? manifest.themes : [];

    if (!names.length) {
      throw new Error('themes: ' + base + 'index.json lists no theme');
    }

    const loaded = await Promise.all(names.map(async (name) => {
      const theme = await readJson(base + name + '.json');

      if (R.themeValidator) {
        const problems = R.themeValidator(name, theme);

        if (problems && problems.length) {
          throw new Error('themes: invalid theme ' + name + '\n  ' + problems.join('\n  '));
        }
      }

      return [name, theme];
    }));

    for (const [name, theme] of loaded) {
      R.themes[name] = theme;
    }

    R.themeNames = names;
    R.defaultTheme = manifest.default && R.themes[manifest.default] ? manifest.default : names[0];

    return R.themes;
  };

  // ---------- words and audio sync ----------
  const COMBINING_MARKS = /[\u0300-\u036f]/g;
  const NON_ALNUM = /[^a-z0-9]+/g;
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replaceAll(COMBINING_MARKS, '').replaceAll(NON_ALNUM, '');

  R.norm = norm;
  R.words = null; // { duration, words:[{w,s,e}], segments:[{text,s,e}] }
  R.data = null; // optional project data.json (external clip editing: scene times, brand)
  const cueCache = new Map();

  /** Global time (s) of the spoken phrase. opts: {n: occurrence, end: true => end of the last word, offset}. */
  R.cue = function cue(phrase, opts = {}) {
    const key = phrase + '|' + JSON.stringify(opts);

    if (cueCache.has(key)) {
      return cueCache.get(key);
    }

    if (!R.words) {
      throw new Error('cue("' + phrase + '"): no words.json loaded');
    }

    const toks = String(phrase).split(/\s+/).map(norm).filter(Boolean);
    const words = R.words.words;
    const occurrence = opts.n || 1;
    let found = 0;

    for (let i = 0; i + toks.length <= words.length; i++) {
      let ok = true;

      for (let j = 0; j < toks.length; j++) {
        if (words[i + j]._n !== toks[j]) {
          ok = false;
          break;
        }
      }

      if (ok && ++found === occurrence) {
        const value = (opts.end ? words[i + toks.length - 1].e : words[i].s) + (opts.offset || 0);

        cueCache.set(key, value);

        return value;
      }
    }

    throw new Error('cue("' + phrase + '") not found (occurrence ' + occurrence + '). Check words.json: the words must match the transcript.');
  };

  R.hasCue = (phrase, opts) => {
    try {
      R.cue(phrase, opts);

      return true;
    } catch (error) {
      return false;
    }
  };

  // ---------- video definition ----------
  let VIDEO = null;
  let SCALE = 1;

  R.images = {};
  R.defineVideo = function defineVideo(v) {
    VIDEO = v;
  };

  /** Turn a number, '@phrase', 'phrase' or {cue} into seconds. */
  function resolveTime(x) {
    if (typeof x === 'number') {
      return x;
    }

    if (typeof x === 'string') {
      return x.startsWith('@') ? R.cue(x.slice(1), {}) : R.cue(x, {});
    }

    if (x && typeof x === 'object' && x.cue) {
      return R.cue(x.cue, x);
    }

    throw new Error('invalid time: ' + JSON.stringify(x));
  }

  R.resolveTime = resolveTime;

  /** Fill defaults, resolve the theme, sort the scenes and give each one an end. */
  function normalizeVideo(v) {
    const out = Object.assign({
      width: 1920,
      height: 1080,
      fps: 30,
      theme: R.defaultTheme,
      transition: 0.35,
      overlays: [],
      // Number formatting is a property of the video, not of the machine that renders it (F9 / 11.1). Undefined
      // means "use the historical Italian default", which is what every committed golden was drawn with.
      locale: undefined,
      // Synthetic speech and generated scenes are disclosed by default (ADR 006, privacy F4). `false` turns it off
      // and is a deliberate choice, which is why it has to be written down rather than left to a default.
      disclosure: true,
      seed: 7,
      transparent: false,
    }, v);

    out.theme = typeof out.theme === 'string'
      ? Object.assign({}, R.themes[out.theme] || R.themes[R.defaultTheme], v.themeOverrides || {})
      : out.theme;

    if (out.duration === 'audio' || out.duration == null) {
      if (!R.words || !R.words.duration) {
        throw new Error('duration:"audio" requires a words.json with duration');
      }

      out.duration = R.words.duration + (v.tail != null ? v.tail : 0.6);
    }

    const scenes = out.scenes.map((s, i) => Object.assign({ i }, s));

    for (const scene of scenes) {
      scene.start = resolveTime(scene.start);

      if (scene.end != null) {
        scene.end = resolveTime(scene.end);
      }
    }

    scenes.sort((a, b) => a.start - b.start);

    for (const [i, scene] of scenes.entries()) {
      if (scene.end == null) {
        scene.end = i + 1 < scenes.length ? scenes[i + 1].start : out.duration;
      }
    }

    out.scenes = scenes;

    return out;
  }

  // ---------- background textures (precomputed, deterministic) ----------
  /** Paint the theme background and its texture into an offscreen canvas once per run. */
  function buildTexture(th, W, H, seed) {
    const c = doc.createElement('canvas');

    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const r = rng(seed);

    g.fillStyle = th.bg;
    g.fillRect(0, 0, W, H);
    const vign = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);

    vign.addColorStop(0, 'rgba(0,0,0,0)');
    vign.addColorStop(1, th.texture === 'grid' ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.07)');
    paintTexture(g, th, W, H, r);
    g.fillStyle = vign;
    g.fillRect(0, 0, W, H);

    return c;
  }

  /** One branch per texture name; `r` is the seeded RNG, so the marks are stable. */
  function paintTexture(g, th, W, H, r) {
    switch (th.texture) {
      case 'paper':
      case 'fibers':
      case 'grain': {
        const n = th.texture === 'grain' ? (W * H) / 60 : (W * H) / 220;

        for (let i = 0; i < n; i++) {
          g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.06)';
          g.fillRect(r() * W, r() * H, 1.4, 1.4);
        }

        if (th.texture === 'fibers') {
          g.strokeStyle = 'rgba(120,90,50,0.06)';
          g.lineWidth = 1;

          for (let i = 0; i < 260; i++) {
            const x = r() * W;
            const y = r() * H;
            const a = r() * 6.28;
            const l = 10 + r() * 40;

            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
            g.stroke();
          }
        }

        break;
      }

      case 'chalk': {
        for (let i = 0; i < 90; i++) {
          g.fillStyle = 'rgba(255,255,255,' + (0.01 + r() * 0.025) + ')';
          g.beginPath();
          g.ellipse(r() * W, r() * H, 80 + r() * 260, 20 + r() * 60, r() * 3, 0, 6.28);
          g.fill();
        }

        for (let i = 0; i < (W * H) / 300; i++) {
          g.fillStyle = 'rgba(255,255,255,0.05)';
          g.fillRect(r() * W, r() * H, 1, 1);
        }

        g.strokeStyle = 'rgba(90,60,30,0.9)';
        g.lineWidth = 18;
        g.strokeRect(9, 9, W - 18, H - 18);
        break;
      }

      case 'indigo-glow': {
        // indigo glow from the top plus a light blue glow at the bottom
        const top = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, Math.max(W, H) * 0.7);

        top.addColorStop(0, 'rgba(99,102,241,0.30)');
        top.addColorStop(1, 'rgba(99,102,241,0)');
        g.fillStyle = top;
        g.fillRect(0, 0, W, H);
        const bottom = g.createRadialGradient(W * 0.9, H, 0, W * 0.9, H, W * 0.8);

        bottom.addColorStop(0, 'rgba(56,189,248,0.12)');
        bottom.addColorStop(1, 'rgba(56,189,248,0)');
        g.fillStyle = bottom;
        g.fillRect(0, 0, W, H);
        break;
      }

      case 'dotgrid': {
        g.fillStyle = 'rgba(10,10,10,0.08)';

        for (let y = 12; y < H; y += 24) {
          for (let x = 12; x < W; x += 24) {
            g.fillRect(x, y, 2, 2);
          }
        }

        break;
      }

      case 'dots': {
        g.fillStyle = 'rgba(0,0,0,0.10)';

        for (let y = 30; y < H; y += 36) {
          for (let x = 30; x < W; x += 36) {
            g.beginPath();
            g.arc(x, y, 1.6, 0, 6.28);
            g.fill();
          }
        }

        break;
      }

      case 'grid': {
        g.strokeStyle = 'rgba(255,255,255,0.045)';
        g.lineWidth = 1;

        for (let x = 0; x < W; x += 60) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, H);
          g.stroke();
        }

        for (let y = 0; y < H; y += 60) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(W, y);
          g.stroke();
        }

        break;
      }

      case 'hatch': {
        g.strokeStyle = 'rgba(0,0,0,0.035)';
        g.lineWidth = 1;

        for (let i = -H; i < W; i += 9) {
          g.beginPath();
          g.moveTo(i + r() * 2, 0);
          g.lineTo(i + H + r() * 2, H);
          g.stroke();
        }

        break;
      }

      default:
        break;
    }
  }

  // ---------- render ----------
  let BG = null;

  /** Draw the frame at time t. Pure in t: no clock, no randomness outside the seeded RNG. */
  R.renderAt = function renderAt(t) {
    const V = VIDEO;
    const W = V.width;
    const H = V.height;

    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // transparent: no background, the video becomes a layer to overlay on external clips (--alpha)
    if (V.transparent) {
      ctx.clearRect(0, 0, W, H);
    }

    if (V.background) {
      V.background(ctx, mkS(t, null));
    } else if (!V.transparent) {
      ctx.drawImage(BG, 0, 0, W, H);
    }

    for (const s of V.scenes) {
      const tr = s.transition != null ? s.transition : V.transition;
      const isLast = s === V.scenes[V.scenes.length - 1];

      if (t < s.start || (t >= s.end && !(isLast && t <= V.duration))) {
        continue;
      }

      const lt = t - s.start;
      let a = 1;

      if (tr > 0) {
        if (s.i !== 0 && s.start > 0) {
          a = Math.min(a, clamp(lt / tr));
        }

        if (!isLast) {
          a = Math.min(a, clamp((s.end - t) / tr));
        }
      }

      ctx.save();
      ctx.globalAlpha = a;
      R._sceneAlpha = a;
      s.draw(ctx, mkS(t, s));
      ctx.restore();
    }

    drawDisclosure(ctx, mkS(t, null));

    for (const o of V.overlays) {
      ctx.save();
      o(ctx, mkS(t, null));
      ctx.restore();
    }
  };

  /**
   * The synthetic-media note (ADR 006, privacy F4).
   *
   * One line, static, drawn last so nothing covers it, and phrased about the material rather than about the people:
   * the speech is synthesized and the scenes are generated. The numbers below are the ones the gate reads: 2.6
   * percent of the short side for the type, five percent for the margin, which is title-safe, so overscan on a
   * television cannot eat it.
   */
  function drawDisclosure(ctx, S) {
    const V = VIDEO;

    if (V.disclosure === false) {
      return;
    }

    const text = typeof V.disclosure === 'string' ? V.disclosure : DISCLOSURE_TEXT;
    const short = Math.min(V.width, V.height);
    const size = Math.max(14, Math.round(short * DISCLOSURE_SIZE_RATIO));
    const margin = Math.round(short * DISCLOSURE_MARGIN_RATIO);
    const pad = Math.round(size * 0.6);

    ctx.save();
    ctx.font = '600 ' + size + 'px ' + (S.theme.fontBody || 'sans-serif');
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';

    const width = ctx.measureText(text).width + pad * 2;
    const height = size + pad * 2;
    const x = V.width - margin - width;
    const y = V.height - margin - height;

    // One alpha, in the colour itself: two alphas multiply, and the product is a value no screen shows
    // (privacy F4: 0.72 times 0.55 is an effective 0.396, which is 3.1:1 on a light theme).
    ctx.fillStyle = DISCLOSURE_PLATE;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = DISCLOSURE_INK;
    ctx.fillText(text, x + width - pad, y + pad + size * 0.82);
    ctx.restore();
  }

  /** The scene state object handed to draw(): times, progress, theme and helpers. */
  function mkS(t, s) {
    const V = VIDEO;
    const start = s ? s.start : 0;
    const lt = t - start;
    const dur = s ? s.end - s.start : V.duration;
    const S = {
      t,
      lt,
      dur,
      p: clamp(lt / dur),
      W: V.width,
      H: V.height,
      vertical: V.height > V.width,
      theme: V.theme,
      fps: V.fps,
      scene: s,
      locale: V.locale,
      words: R.words,
      video: V,
      ease,
      clamp,
      lerp,
      img: R.images,
      rng: rng((s ? s.i * 9973 : 1) + V.seed),
      /** convert a time (local number, or global '@phrase' / {cue}) into seconds local to the scene */
      T(x) {
        return typeof x === 'number' ? x : resolveTime(x) - start;
      },
      /** progress 0..1 from `at` over `d` seconds (local times or cues) */
      pr(at, d = 0.6, e = 'outCubic') {
        return ease[e](prog(lt, S.T(at), d));
      },
      /** a stepped clock for hand-drawn "boiling" lines */
      boil(fps = 8) {
        return Math.floor(t * fps);
      },
    };

    S.C = R.C;

    return S;
  }

  // ---------- boot ----------
  /** Append a classic script and resolve when it has run. */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = doc.createElement('script');

      el.src = src;
      el.onload = resolve;
      el.onerror = () => reject(new Error('cannot load ' + src));
      doc.body.appendChild(el);
    });
  }

  /** Load an image and resolve with the element. */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();

      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('missing image: ' + src));
      im.src = src;
    });
  }

  /** Normalize the defined video, load its fonts and images, size the canvas, build the background.
   *  boot() calls it after scenes.js; a preview page calls it directly (WS3-T4). */
  R.mount = async function mount() {
    if (!VIDEO) {
      throw new Error('define a video before mount(): JSV.defineVideo({...})');
    }

    VIDEO = normalizeVideo(VIDEO);
    const th = VIDEO.theme;

    for (const f of th.fontFaces || []) {
      const ff = new FontFace(f.family, 'url(' + f.src + ')', { weight: f.weight || 'normal', style: f.style || 'normal' });

      doc.fonts.add(ff);
      await ff.load();
    }

    const families = [th.font, th.fontTitle, th.fontMono];
    const loads = [];

    for (const family of families) {
      loads.push(doc.fonts.load('400 40px ' + family), doc.fonts.load('700 40px ' + family));
    }

    await Promise.all(loads.map((p) => p.catch(() => null)));
    await doc.fonts.ready;

    for (const [k, src] of Object.entries(VIDEO.images || {})) {
      R.images[k] = await loadImage(src);
    }

    if (!canvas) {
      canvas = doc.getElementById('c');
    }

    ctx = canvas.getContext('2d');
    BG = buildTexture(th, VIDEO.width, VIDEO.height, VIDEO.seed);
    R.setScale(Number(new URLSearchParams(location.search).get('scale') || 1));

    return VIDEO;
  };

  /** Load words, data, themes, scenes.js and the includes, then paint the first frame. */
  R.boot = async function boot() {
    try {
      await loadOptionalJson('words.json', (json) => {
        R.words = json;

        for (const word of json.words) {
          word._n = norm(word.w);
        }
      });
      await loadOptionalJson('data.json', (json) => {
        R.data = json;
      });

      await R.loadThemes();
      await loadScript('scenes.js?v=' + Math.random().toString(36).slice(2));

      if (!VIDEO) {
        throw new Error('scenes.js must call JSV.defineVideo({...})');
      }

      for (const inc of VIDEO.include || []) {
        await loadScript(inc); // brand components (e.g. brands/<brand>/<file>.js)
      }

      await R.mount();
      window.__meta = {
        width: VIDEO.width,
        height: VIDEO.height,
        fps: VIDEO.fps,
        duration: VIDEO.duration,
        audio: VIDEO.audio || null,
        transparent: Boolean(VIDEO.transparent),
        scenes: VIDEO.scenes.map((s) => ({
          id: s.id || 'scene' + s.i,
          start: +s.start.toFixed(3),
          end: +s.end.toFixed(3),
          note: s.note || '',
        })),
        sfx: sfxEvents(VIDEO),
      };
      window.__ready = true;

      if (new URLSearchParams(location.search).has('play')) {
        R.player();
      }
    } catch (error) {
      window.__error = (error && error.stack) || String(error);
      console.error(window.__error);
      showError(window.__error);
    }
  };

  /** Fetch a JSON file that a project may not have; a missing one is not an error. */
  async function loadOptionalJson(name, apply) {
    try {
      const response = await fetch(name, { cache: 'no-store' });

      if (response.ok) {
        apply(await response.json());
      }
    } catch (error) {
      /* the file is optional: no audio, no project data */
    }
  }

  /** Show a boot failure as text, never as markup: the message is model output (ADR 007). */
  function showError(message) {
    const panel = doc.createElement('pre');

    panel.dataset.part = 'error';
    panel.textContent = message;
    doc.body.replaceChildren(panel);
  }

  /* Sound effects declared in defineVideo({ sfx }) for scripts/sfx.py (Real SFX, recorded sounds).
   * sfx = [{ t, type, g?, len?, n? }] or a function returning the list: the function is called
   * after the includes, so it can use the brand events (e.g. () => [...CC.SFX_INTRO, ...]). */
  function sfxEvents(v) {
    if (!v.sfx) {
      return null;
    }

    const list = typeof v.sfx === 'function' ? v.sfx() : v.sfx;

    if (!Array.isArray(list)) {
      throw new Error('sfx must be a list [{t, type, ...}] or a function returning it');
    }

    const out = list.map((e, i) => {
      if (e.t == null || !e.type) {
        throw new Error('sfx[' + i + ']: t (seconds or "@phrase") and type are required (whoosh, hit, thump, pop, click, tick, chime, success, drop, riser, key...)');
      }

      const t = resolveTime(e.t) + (e.dt || 0); // dt: offset after the cue, e.g. { t: '@sommerso', dt: 0.1 }

      if (!isFinite(t) || t < 0 || t > v.duration) {
        throw new Error('sfx[' + i + '] (' + e.type + '): t=' + t + ' outside the video (0-' + v.duration + ' s)');
      }

      const o = { t: +t.toFixed(3), type: e.type };

      for (const k of ['g', 'len', 'n']) {
        if (e[k] != null) {
          o[k] = e[k];
        }
      }

      if (e.note) {
        o.note = e.note;
      }

      return o;
    });

    return out.sort((a, b) => a.t - b.t);
  }

  /** Resize the backing canvas; SCALE keeps the drawing coordinates from the video definition. */
  R.setScale = function setScale(s) {
    SCALE = s;
    canvas.width = Math.round(VIDEO.width * s);
    canvas.height = Math.round(VIDEO.height * s);
    ctx.imageSmoothingQuality = 'high';
  };

  window.__renderAt = (t) => {
    R.renderAt(t);

    return true;
  };

  window.__setScale = (s) => R.setScale(s);

  // ---------- interactive preview (normal browser only, ?play) ----------
  /** Wire the play bar. The markup comes from engine/index.html; a page without it gets the nodes
   *  built here plus an adopted stylesheet, because inline styles are not allowed (WS6-T2B). */
  R.player = function player() {
    const V = VIDEO;
    const parts = ensurePlayerMarkup();
    const range = parts.seek;
    const lab = parts.time;
    let audio = null;

    if (V.audio) {
      audio = new Audio(V.audio);
    }

    let playing = false;
    let t0 = 0;
    let base = 0;
    const now = () => performance.now() / 1000;
    const cur = () => (playing ? (audio ? audio.currentTime : base + now() - t0) : base);

    function seek(t) {
      base = t;
      t0 = now();

      if (audio) {
        audio.currentTime = t;
      }
    }

    function toggle() {
      playing = !playing;

      if (playing) {
        t0 = now();

        if (audio) {
          audio.play();
        }

        return;
      }

      base = cur();

      if (audio) {
        audio.pause();
      }
    }

    canvas.dataset.part = 'stage';
    doc.body.dataset.mode = 'play';
    canvas.onclick = toggle;
    range.oninput = () => seek(+range.value);
    addEventListener('keydown', (event) => {
      if (event.code === 'Space') {
        toggle();
      }

      if (event.code === 'ArrowRight') {
        seek(cur() + 2);
      }

      if (event.code === 'ArrowLeft') {
        seek(Math.max(0, cur() - 2));
      }
    });

    function loop() {
      let t = cur();

      if (t >= V.duration) {
        t = V.duration;

        if (playing) {
          toggle();
        }

        base = t;
      }

      R.renderAt(t);
      range.value = t;
      const sc = V.scenes.find((s) => t >= s.start && t < s.end);
      const where = sc ? '[' + (sc.id || sc.i) + ']' : '';

      lab.textContent = t.toFixed(2) + 's / ' + V.duration.toFixed(1) + 's  ' + where + '  (click = play/pause, arrows = +/-2s)';
      requestAnimationFrame(loop);
    }

    loop();
  };

  /** Return the play bar nodes, taking them from the page or building them when it has none. */
  function ensurePlayerMarkup() {
    let bar = doc.querySelector('[data-part="player"]');

    if (bar) {
      bar.hidden = false;
      bar.querySelector('[data-part="seek"]').max = String(VIDEO.duration);

      return { bar, time: bar.querySelector('[data-part="time"]'), seek: bar.querySelector('[data-part="seek"]') };
    }

    linkPlayerCss();
    bar = doc.createElement('div');
    bar.dataset.part = 'player';
    const time = doc.createElement('span');
    const seek = Object.assign(doc.createElement('input'), { type: 'range', min: 0, max: VIDEO.duration, step: 0.01, value: 0 });

    time.dataset.part = 'time';
    seek.dataset.part = 'seek';
    bar.append(time, seek);
    doc.body.appendChild(bar);

    return { bar, time, seek };
  }

  /** Link player.css for a page that does not carry the markup; a page that does never reaches this.
   *  One stylesheet, one source: no copy of the rules lives in this file. */
  function linkPlayerCss() {
    if (doc.querySelector('link[href="player.css"]')) {
      return;
    }

    const link = doc.createElement('link');

    link.rel = 'stylesheet';
    link.href = 'player.css';
    doc.head.appendChild(link);
  }

  return R;
}

/* Classic-script install. A page that wants to own the instance sets window.JSV_OWN_INSTANCE
 * before loading this file, then calls createRuntime itself (see engine/index.html, WS1-T3). */
if (typeof window !== 'undefined') {
  window.createRuntime = createRuntime;

  if (!window.JSV && !window.JSV_OWN_INSTANCE) {
    window.JSV = createRuntime({ document: window.document });
  }
}
