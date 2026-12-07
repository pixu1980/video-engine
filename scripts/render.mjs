#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * Render a js-video project.
 *
 *   node render.mjs <project> [options]
 *
 *   --out <file>        output MP4 (default <project>/out/video.mp4)
 *   --scale <s>         resolution factor (0.5 = fast preview). Default 1
 *   --fps <n>           overrides the video fps (e.g. 12 for previews)
 *   --range a:b         render only from a to b seconds
 *   --workers <n>       parallel Chromium pages (default: min(4, cores/2))
 *   --png               lossless PNG frames (slower) instead of JPEG q95
 *   --alpha             transparent layer to overlay on external clips: needs transparent:true in
 *                       scenes.js, PNG frames with alpha -> MOV (png codec). Default
 *                       <project>/out/overlay.mov. Then compose.py
 *   --still <list>      PNG frames only: "scenes" (1 per scene) -> <project>/storyboard/ ;
 *                       "1.5,4,10" (exact times) -> <project>/out/stills/ . Both also write _board.png
 *   --sheet <n|scenes>  contact sheet (mosaic with timestamps) of n evenly spaced frames or 1 per
 *                       scene, drawn by the browser (no video encoding) -> <project>/out/sheet.png
 *   --cols <n>          contact sheet columns (default 4, 6 for vertical)
 *   --meta              print duration, scene times and sfx events (JSON) and exit
 *   --sfx-sheet         effect sync: for every sfx accent the frames at -0.1 / 0 / +0.1 s
 *                       -> <project>/sfx/sync_N.png (uses --scale 0.3; called by scripts/sfx.py)
 *   --serve             start the interactive preview with audio on http://localhost:<port>/?play
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { resolveStaticFile } from '../app/safe-path.mjs';
import { allow, createToken } from '../app/local-token.mjs';
import { setSecurityHeaders } from '../app/security-headers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.resolve(__dirname, '..', 'engine');
const REPO_ROOT = path.resolve(__dirname, '..');

// ---------- arguments ----------
const argv = process.argv.slice(2);

/** Read the flags. A bare flag is true, a flag with a value keeps the value. */
function parseOptions(list) {
  const parsed = {};

  for (let i = 1; i < list.length; i++) {
    const arg = list[i];

    if (!arg.startsWith('--')) {
      continue;
    }

    const key = arg.slice(2);
    const next = list[i + 1];

    if (next === undefined || next.startsWith('--')) {
      parsed[key] = true;

      continue;
    }

    parsed[key] = next;
    i++;
  }

  return parsed;
}

if (!argv.length || argv[0].startsWith('--')) {
  console.error('usage: node render.mjs <project-folder> [options]');
  process.exit(2);
}

const PROJECT = path.resolve(argv[0]);
const opt = parseOptions(argv);

if (!fs.existsSync(path.join(PROJECT, 'scenes.js'))) {
  console.error('missing ' + path.join(PROJECT, 'scenes.js'));
  process.exit(2);
}

// ---------- ffmpeg ----------
/** `which ffmpeg`, or the winget link and packages on Windows. */
function whichFfmpeg() {
  try {
    const out = execFileSync(process.platform === 'win32' ? 'where' : 'which', ['ffmpeg'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split(/\r?\n/)[0]
      .trim();

    return out || null;
  } catch (error) {
    // Not on the PATH: the caller tries the next candidate, and the last one throws.
    return null;
  }
}

/** Every ffmpeg.exe below a folder, as a flat list. */
function findInTree(root) {
  const found = [];
  const stack = [root];

  while (stack.length) {
    const current = stack.pop();

    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);

      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name.toLowerCase() === 'ffmpeg.exe') {
        found.push(full);
      }
    }
  }

  return found;
}

/** The winget installation, which `which` does not see because it is not on the PATH yet. */
function ffmpegFromWinget() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const link = path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');

  if (fs.existsSync(link)) {
    return link;
  }

  const packages = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');

  if (!fs.existsSync(packages)) {
    return null;
  }

  for (const folder of fs.readdirSync(packages).filter((name) => /ffmpeg/i.test(name))) {
    const [first] = findInTree(path.join(packages, folder));

    if (first) {
      return first;
    }
  }

  return null;
}

/** The ffmpeg to use, or a message that says how to get one. */
function findFfmpeg() {
  if (process.env.FFMPEG && fs.existsSync(process.env.FFMPEG)) {
    return process.env.FFMPEG;
  }

  const onPath = whichFfmpeg();

  if (onPath) {
    return onPath;
  }

  const fromWinget = process.platform === 'win32' ? ffmpegFromWinget() : null;

  if (fromWinget) {
    return fromWinget;
  }

  throw new Error('ffmpeg not found: install it (winget install Gyan.FFmpeg) or set the FFMPEG variable');
}

// ---------- static server: the project, the engine, then the schemas ----------
// The engine module graph imports the JSON schemas (engine/themes/index.js), so a page served for
// render.mjs must reach /schemas/*. Only that folder of the repo root is exposed.
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.css': 'text/css',
};

/** Send one file, with a byte range when the client asks for one (audio scrubbing needs it). */
function sendFile(req, res, file) {
  const stat = fs.statSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;

  if (!range) {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);

    return;
  }

  const [from, to] = range.replace('bytes=', '').split('-');
  const start = Number(from);
  const end = to ? Number(to) : stat.size - 1;

  res.writeHead(206, {
    'Content-Type': type,
    'Content-Range': `bytes ${start}-${end}/${stat.size}`,
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file, { start, end }).pipe(res);
}

/** Resolve a request path against the project, the engine, and the schemas. */
function findServed(relative) {
  const roots = [PROJECT, ENGINE];

  if (relative.startsWith('schemas/')) {
    roots.push(REPO_ROOT);
  }

  for (const root of roots) {
    const file = resolveStaticFile(root, relative); // realpath + containment, symlinks refused (S3)

    if (file) {
      return file;
    }
  }

  return null;
}

/** Start the server; a busy port moves to the next one instead of failing. */
function startServer(port = 0, token = createToken()) {
  const srv = http.createServer((req, res) => {
    const parsed = new URL(req.url, 'http://x');

    setSecurityHeaders(res);

    // S2: the port is not a boundary; the token is.
    if (!allow(req, res, parsed, token)) {
      return;
    }

    let requested = decodeURIComponent(parsed.pathname);

    if (requested === '/') {
      requested = '/index.html';
    }

    const file = findServed(path.normalize(requested).replace(/^([/\\])+/, ''));

    if (!file) {
      res.writeHead(404);
      res.end('not found');

      return;
    }

    sendFile(req, res, file);
  });

  return new Promise((resolve, reject) => {
    srv.on('error', (error) => {
      if (error.code === 'EADDRINUSE' && port) {
        srv.listen(++port, '127.0.0.1');

        return;
      }

      reject(error);
    });
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}

// Playwright Chromium; if missing, fall back to the installed Edge/Chrome (JSV_BROWSER=msedge|chrome)
/** Launch headless: a render is a computation, not something to watch. */
async function launchBrowser() {
  const args = ['--disable-gpu-vsync', '--font-render-hinting=none'];
  const order = process.env.JSV_BROWSER ? [process.env.JSV_BROWSER] : [undefined, 'msedge', 'chrome'];
  let last = null;

  for (const channel of order) {
    try {
      return await chromium.launch(channel ? { channel, args, headless: true } : { args, headless: true });
    } catch (error) {
      last = error;
    }
  }

  throw new Error('No browser available (npx playwright install chromium, or install Edge/Chrome): ' + last.message.split('\n')[0]);
}

/** Open the project page and wait for the runtime, collecting the console errors it reports. */
async function openPage(browser, url, scale, token) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];

  page.on('pageerror', (error) => errors.push(String(error.stack || error)));
  page.on('console', (message) => {
    // A 404 for words.json or favicon is normal for a project without a voice.
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) {
      errors.push(message.text());
    }
  });
  // The token travels in the URL the browser opens (S2); the cookie it sets covers every sub-request
  // the page makes afterwards, including the engine modules and scenes.js.
  await page.goto(url + '?scale=' + scale + '&token=' + token);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 });
  const reported = await page.evaluate(() => window.__error);

  if (reported) {
    throw new Error('Error in scenes.js:\n' + reported);
  }

  page._errors = errors;

  return page;
}

/** Render one time into a buffer. */
async function grab(page, t, fmt) {
  const data = await page.evaluate(({ at, format }) => {
    window.__renderAt(at);
    const canvas = document.getElementById('c');

    return format === 'png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.95);
  }, { at: t, format: fmt });

  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
}

/** m:ss.cc, the label under a frame. */
function fmtT(t) {
  const minutes = Math.floor(t / 60);
  const seconds = t - minutes * 60;

  return minutes + ':' + seconds.toFixed(2).padStart(5, '0');
}

/** Paint the mosaic of thumbnails the storyboard and the contact sheet use. */
async function makeSheet(browser, frames, file, cols) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const images = frames.map((frame) => ({ src: 'data:image/png;base64,' + frame.buf.toString('base64'), label: frame.label }));
  const data = await page.evaluate(async (payload) => {
    const loaded = await Promise.all(payload.images.map((image) => new Promise((resolve) => {
      const node = new Image();

      node.onload = () => resolve(node);
      node.src = image.src;
    })));
    const width = loaded[0].width;
    const height = loaded[0].height;
    const label = 34;
    const gap = 8;
    const rows = Math.ceil(loaded.length / payload.cols);
    const canvas = document.createElement('canvas');

    canvas.width = payload.cols * (width + gap) + gap;
    canvas.height = rows * (height + label + gap) + gap;
    const g = canvas.getContext('2d');

    g.fillStyle = '#222';
    g.fillRect(0, 0, canvas.width, canvas.height);

    for (const [index, image] of loaded.entries()) {
      const x = gap + (index % payload.cols) * (width + gap);
      const y = gap + Math.floor(index / payload.cols) * (height + label + gap);

      g.drawImage(image, x, y + label);
      g.fillStyle = '#fff';
      g.font = 'bold 20px Consolas, monospace';
      g.fillText(payload.images[index].label, x + 4, y + 24);
    }

    return canvas.toDataURL('image/png');
  }, { images, cols });

  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  await page.close();
}

/** The encoder arguments for this run. */
function encoderArgs(fps, out, fmt, preset) {
  const codec = opt.alpha
    ? ['-c:v', 'png', '-pix_fmt', 'rgba', '-r', String(fps)] // alpha kept: h264/yuv420p would drop it
    : ['-c:v', 'libx264', '-preset', preset, '-crf', '18', '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-r', String(fps), '-movflags', '+faststart'];

  return ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', fmt === 'png' ? 'png' : 'mjpeg', '-i', '-', ...codec, out];
}

/** Encode a contiguous block of frames into one file. */
async function encodeChunk(browser, url, scale, token, fps, frames, out, fmt, preset, onFrame) {
  const page = await openPage(browser, url, scale, token);
  const proc = spawn(findFfmpeg(), encoderArgs(fps, out, fmt, preset), { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg exit ' + code))));
  });

  for (const frame of frames) {
    let buf;

    try {
      buf = await grab(page, frame / fps, fmt);
    } catch (error) {
      proc.stdin.destroy();
      throw new Error('frame ' + frame + ' (t=' + (frame / fps).toFixed(3) + 's): ' + error.message);
    }

    if (!proc.stdin.write(buf)) {
      await new Promise((resolve) => proc.stdin.once('drain', resolve));
    }

    onFrame();
  }

  proc.stdin.end();
  await done;
  await page.close();
}

// ---------- stills, sheet and sfx sync ----------
/** The times a still or sheet run asks for, with the label under each frame. */
function stillTimes(meta, spec) {
  if (spec === 'scenes') {
    const times = meta.scenes.map((s) => +(s.start + Math.min(Math.max(0.5, (s.end - s.start) * 0.75), s.end - s.start - 0.15)).toFixed(3));

    return { times, labels: meta.scenes.map((s, i) => String(i + 1).padStart(2, '0') + ' ' + s.id) };
  }

  if (opt.sheet && /^\d+$/.test(spec)) {
    const count = Number(spec);
    const times = Array.from({ length: count }, (_, i) => +((meta.duration * (i + 0.5)) / count).toFixed(3));

    return { times, labels: times.map(() => '') };
  }

  const times = spec.split(',').map(Number);

  return { times, labels: times.map(() => '') };
}

/** Write the stills and their mosaic, or the contact sheet. */
async function writeStills(browser, probe, meta, spec) {
  const { times, labels } = stillTimes(meta, spec);
  const sceneAt = (t) => (meta.scenes.find((s) => t >= s.start && t < s.end) || meta.scenes[meta.scenes.length - 1]).id;
  const frames = [];

  for (const [index, t] of times.entries()) {
    frames.push({ t, buf: await grab(probe, t, 'png'), label: fmtT(t) + '  ' + (labels[index] || sceneAt(t)) });
  }

  if (probe._errors.length) {
    console.warn('CONSOLE warnings:\n' + probe._errors.join('\n'));
  }

  if (!opt.still) {
    const sheet = opt.out ? path.resolve(opt.out) : path.join(PROJECT, 'out', 'sheet.png');

    fs.mkdirSync(path.dirname(sheet), { recursive: true });
    await makeSheet(browser, frames, sheet, Number(opt.cols || (meta.height > meta.width ? 6 : 4)));
    console.log('Contact sheet: ' + sheet);

    return;
  }

  const dir = spec === 'scenes' ? path.join(PROJECT, 'storyboard') : path.join(PROJECT, 'out', 'stills');

  fs.mkdirSync(dir, { recursive: true });

  for (const name of fs.readdirSync(dir)) {
    if (/^\d\d_.*\.png$|^_board\.png$/.test(name)) {
      fs.unlinkSync(path.join(dir, name));
    }
  }

  const index = [];

  for (const [position, frame] of frames.entries()) {
    const name = String(position + 1).padStart(2, '0') + '_' + frame.t.toFixed(2).replace('.', 's') + '.png';

    fs.writeFileSync(path.join(dir, name), frame.buf);
    console.log(path.join(dir, name) + '   ' + frame.label);
    index.push({ file: name, t: frame.t, scene: sceneAt(frame.t), label: frame.label });
  }

  // index for the dashboard (dashboard/server.mjs)
  fs.writeFileSync(path.join(dir, '_index.json'), JSON.stringify({ created: new Date().toISOString(), duration: meta.duration, frames: index }, null, 1));
  await makeSheet(browser, frames, path.join(dir, '_board.png'), Number(opt.cols || (meta.height > meta.width ? 4 : 3)));
  console.log('Mosaic: ' + path.join(dir, '_board.png'));
}

/** Frames at -0.1 / 0 / +0.1 s around every sfx accent, as sync sheets. */
async function writeSfxSheets(browser, probe, meta) {
  const events = meta.sfx || [];

  if (!events.length) {
    throw new Error('scenes.js declares no sfx: nothing to check');
  }

  const burst = new Set(['tick', 'tock', 'key', 'click']);
  const accents = events.filter((event, i) => !burst.has(event.type) && !events.some((other, j) => j !== i && other.type === event.type && Math.abs(other.t - event.t) < 0.25));
  const dir = opt.out ? path.resolve(opt.out) : path.join(PROJECT, 'sfx');

  fs.mkdirSync(dir, { recursive: true });

  for (const name of fs.readdirSync(dir)) {
    if (/^sync_\d+\.png$/.test(name)) {
      fs.unlinkSync(path.join(dir, name));
    }
  }

  const perSheet = 8; // events per image (2 per row)

  for (let sheet = 0; sheet * perSheet < accents.length; sheet++) {
    const frames = [];

    for (const event of accents.slice(sheet * perSheet, (sheet + 1) * perSheet)) {
      for (const delta of [-0.1, 0, 0.1]) {
        const t = Math.max(0, Math.min(meta.duration - 0.001, event.t + delta));
        const label = delta === 0
          ? '> ' + fmtT(t) + ' ' + event.type + (event.note ? ' ' + event.note : '')
          : (delta < 0 ? '-0.1' : '+0.1');

        frames.push({ t, buf: await grab(probe, t, 'png'), label: label.slice(0, 34) });
      }
    }

    const file = path.join(dir, 'sync_' + (sheet + 1) + '.png');

    await makeSheet(browser, frames, file, 6);
    console.log(file);
  }

  console.log(`${accents.length} accents out of ${events.length} events (bursts of tick/key and close pops excluded)`);
}

// ---------- video ----------
/** The frame indexes this run covers, after clamping the range to the duration. */
function frameRange(meta, fps) {
  const [from] = opt.range ? String(opt.range).split(':').map(Number) : [0, meta.duration];
  const to = Math.min(opt.range ? String(opt.range).split(':').map(Number)[1] : meta.duration, meta.duration);
  const frames = [];

  for (let i = Math.round(from * fps); i < Math.round(to * fps); i++) {
    frames.push(i);
  }

  return frames;
}

/** Write progress.json atomically; a failed write must not stop a render. */
function progressWriter(project, base) {
  const file = path.join(project, 'out', 'progress.json');

  return (status, extra = {}) => {
    const elapsed = (Date.now() - base.startedAt) / 1000;
    const payload = {
      status,
      out: base.out,
      done: base.done(),
      total: base.total,
      fps: base.fps,
      workers: base.workers,
      width: base.width,
      height: base.height,
      startedAt: new Date(base.startedAt).toISOString(),
      updatedAt: new Date().toISOString(),
      elapsed,
      rate: base.done() / Math.max(elapsed, 0.001),
      eta: base.done() ? (elapsed / base.done()) * (base.total - base.done()) : null,
      ...extra,
    };

    try {
      fs.writeFileSync(file + '.tmp', JSON.stringify(payload));
      fs.renameSync(file + '.tmp', file);
    } catch (error) {
      // The dashboard loses a tick; the render keeps going. Nothing to recover here.
    }
  };
}

/** Encode the video, in parallel chunks when the worker count allows it. */
async function renderVideo(browser, url, meta, scale, token) {
  const fps = Number(opt.fps || meta.fps);
  const frames = frameRange(meta, fps);
  const workers = Math.max(1, Math.min(Number(opt.workers || Math.min(4, Math.max(1, Math.floor(os.cpus().length / 2)))), Math.ceil(frames.length / 60)));
  const out = opt.out ? path.resolve(opt.out) : path.join(PROJECT, 'out', opt.alpha ? 'overlay.mov' : 'video.mp4');
  const fmt = opt.png || opt.alpha ? 'png' : 'jpeg';
  const preset = scale < 1 || fps < 24 ? 'veryfast' : 'medium';

  fs.mkdirSync(path.dirname(out), { recursive: true });
  console.log(`Render ${frames.length} frame @${fps}fps, ${Math.round(meta.width * scale)}x${Math.round(meta.height * scale)}, ${workers} worker -> ${out}`);

  const startedAt = Date.now();
  let done = 0;
  let lastPercent = -1;
  let lastProgress = 0;
  const writeProgress = progressWriter(PROJECT, {
    startedAt,
    out,
    total: frames.length,
    fps,
    workers,
    width: Math.round(meta.width * scale),
    height: Math.round(meta.height * scale),
    done: () => done,
  });

  writeProgress('running');

  /** Count one frame and print a line per 5%. */
  const tick = () => {
    if (Date.now() - lastProgress > 1000) {
      lastProgress = Date.now();
      writeProgress('running');
    }

    done++;
    const percent = Math.floor((done / frames.length) * 100);

    if (percent % 5 === 0 && percent !== lastPercent) {
      lastPercent = percent;
      const elapsed = (Date.now() - startedAt) / 1000;

      console.log(`  ${percent}%  ${done}/${frames.length}  ${(done / elapsed).toFixed(1)} fps  ETA ${Math.round((elapsed / done) * (frames.length - done))}s`);
    }
  };

  try {
    if (workers === 1) {
      await encodeChunk(browser, url, scale, token, fps, frames, out, fmt, preset, tick);
    } else {
      const temp = path.join(path.dirname(out), '.parts');

      fs.mkdirSync(temp, { recursive: true });
      const size = Math.ceil(frames.length / workers);
      const parts = [];

      for (let worker = 0; worker < workers; worker++) {
        const slice = frames.slice(worker * size, (worker + 1) * size);

        if (slice.length) {
          parts.push({ frames: slice, file: path.join(temp, `part_${worker}` + path.extname(out)) });
        }
      }

      await Promise.all(parts.map((part) => encodeChunk(browser, url, scale, token, fps, part.frames, part.file, fmt, preset, tick)));
      writeProgress('concat');
      const list = path.join(temp, 'list.txt');

      fs.writeFileSync(list, parts.map((part) => `file '${part.file.replaceAll(/\\/g, '/')}'`).join('\n'));
      execFileSync(findFfmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', ...(opt.alpha ? [] : ['-movflags', '+faststart']), out]);
      fs.rmSync(temp, { recursive: true, force: true });
    }

    console.log(`Fatto in ${((Date.now() - startedAt) / 1000).toFixed(1)}s -> ${out}`);
    writeProgress('done');
  } catch (error) {
    writeProgress('error', { error: String((error && error.message) || error) });
    throw error;
  }
}

/** What a run does, in the order the flags are read. */
async function main() {
  const token = createToken();
  const srv = await startServer(opt.serve ? Number(opt.port || 5173) : 0, token);
  const url = 'http://127.0.0.1:' + srv.address().port + '/';

  if (opt.serve) {
    console.log('Preview: ' + url + '?token=' + token + '&play   (Ctrl+C to stop)');

    return;
  }

  const browser = await launchBrowser();

  try {
    const scale = Number(opt.scale || 1);
    const probe = await openPage(browser, url, scale, token);
    const meta = await probe.evaluate(() => window.__meta);

    if (opt.meta) {
      console.log(JSON.stringify(meta, null, 2));

      return;
    }

    if (opt['sfx-sheet']) {
      await writeSfxSheets(browser, probe, meta);

      return;
    }

    if (opt.still || opt.sheet) {
      await writeStills(browser, probe, meta, String(opt.still || opt.sheet));

      return;
    }

    await probe.close();

    if (opt.alpha && !meta.transparent) {
      throw new Error('--alpha needs transparent: true in JSV.defineVideo, otherwise the background covers the clips');
    }

    await renderVideo(browser, url, meta, scale, token);
  } finally {
    await browser.close();
    srv.close();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
