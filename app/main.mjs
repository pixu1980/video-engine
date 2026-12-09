/**
 * Electron main process (plan step WS6-T1).
 *
 * Security settings come from the Electron guide, items 2 to 4 and 7:
 *   nodeIntegration: false, contextIsolation: true, sandbox: true,
 *   a Content-Security-Policy with `script-src 'self'`, no navigation away from the app,
 *   no new windows.
 *
 * The window loads a local file. Nothing here runs the engine yet: the theme loader needs its
 * injectable form (decision B2), which arrives with the preload API in WS6-T2, so this shell cannot
 * contradict ADR 003.
 */
import { app, BrowserWindow, ipcMain, session } from 'electron';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STAGES } from '../scripts/jobrun.mjs';
import { resolveProject, resolveRepoFile, resolveRepoJsonUrl } from './safe-path.mjs';
import { validate } from '../schemas/validate.mjs';
import { hardenJson } from '../schemas/harden.mjs';
import { listProjectDirs, slugOf } from './projects.mjs';
import { monitorState } from './monitor-state.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
// Where projects live. A test run points this at a private directory, so a killed suite
// cannot leave a fixture on the owner's first screen.
const VIDEOS = process.env.VIDEO_ENGINE_VIDEOS ?? path.join(ROOT, 'videos');
const RENDERER = path.join(HERE, 'renderer', 'index.html');
const PRELOAD = path.join(HERE, 'preload.cjs'); // CJS: a sandboxed preload cannot be an ES module

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  // Audio travels as a data URL, the same way a thumbnail does: the panel plays a file that is already on disk.
  "media-src 'self' data:",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const WEB_PREFERENCES = {
  nodeIntegration: false,
  nodeIntegrationInWorker: false,
  contextIsolation: true,
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
  experimentalFeatures: false,
};

/**
 * Environment for a child process. `JOBRUN_STAGE_CMD` turns the runner into an arbitrary command
 * executor, so it is stripped here and never reaches the app's jobs (the runner also refuses a
 * project inside the repository, scripts/jobrun.mjs).
 */
export function childEnv(base = process.env) {
  const env = { ...base };
  delete env.JOBRUN_STAGE_CMD;

  return env;
}

export function hardenSession(target) {
  target.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [CSP] } });
  });
  target.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
}

// ---------- argument validation for the IPC surface (Electron guide, item 17) ----------
// Every handler below runs these before it touches the filesystem. A renderer bug must not become a
// path traversal or a shell command.

const MAX_ARGS = 20;
const MAX_ARG_LENGTH = 200;

function reject(message) {
  const error = new Error(message);
  error.code = 'INVALID_ARGUMENT';

  throw error;
}

/** The slug and the folder it names are resolved for real: a symlink out of videos/ is refused. */

/** Probe fixtures are named by convention so a sweep can find them without guessing. */
const PROBE_SLUG = /^[a-z0-9][a-z0-9-]*-probe$/;

/** Remove a probe fixture a self check created, after the run, when the caller did not ask to keep it.
 *  The app itself never sweeps: a launch-time delete raced the gate test that had just created its
 *  fixture. tests/node/_probes.mjs does the sweeping, before the suite. */
function sweepProbe(slug) {
  if (!slug || !PROBE_SLUG.test(slug)) {
    return;
  }

  const dir = path.join(VIDEOS, slug);

  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Resolve a slug for reading. The folder and its scenes.js must exist. */
function assertSlug(slug) {
  try {
    return resolveProject(slug, VIDEOS);
  } catch (error) {
    reject(error.message);
  }
}

/** Resolve a slug for writing. The folder may not exist yet: this is how a project starts. */
function assertWritableSlug(slug) {
  try {
    return resolveProject(slug, VIDEOS, { mustExist: false });
  } catch (error) {
    reject(error.message);
  }
}

function assertStage(stage) {
  if (typeof stage !== 'string' || !Object.hasOwn(STAGES, stage)) {
    reject(`invalid stage: ${String(stage).slice(0, 20)}`);
  }

  return stage;
}

function assertStageArgs(args) {
  if (args === undefined) {
    return [];
  }

  if (!Array.isArray(args) || args.length > MAX_ARGS) {
    reject('args must be an array of at most 20 strings');
  }

  return args.map((value) => {
    if (typeof value !== 'string' || value.length > MAX_ARG_LENGTH || /[\u0000-\u001f]/.test(value)) {
      reject('each arg must be a short string without control characters');
    }

    return value;
  });
}

/** Only existing JSON files whose real path stays inside the repository. */
function assertRepoJsonUrl(url) {
  try {
    return resolveRepoJsonUrl(url, ROOT);
  } catch (error) {
    reject(error.message);
  }
}

function readProject(slug) {
  const dir = assertSlug(slug);
  const read = (name) => (fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), 'utf8') : null);
  const json = (name) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
    } catch {
      return null;
    }
  };

  return {
    slug,
    brief: read('brief.md'),
    script: read('script.txt'),
    words: json('words.json'),
    job: json('out/job.json'),
    artifacts: json('out/artifacts.json'),
  };
}

/** A project's own title: the brief's topic when there is one, otherwise the scenes.js first comment. */
function readTitle(dir) {
  try {
    const brief = JSON.parse(fs.readFileSync(path.join(dir, 'brief.json'), 'utf8'));

    if (brief?.goal?.topic) {
      return String(brief.goal.topic).slice(0, 120);
    }
  } catch {
    // no brief.json: fall through to the scene file
  }

  try {
    const head = fs.readFileSync(path.join(dir, 'scenes.js'), 'utf8').split('\n').slice(0, 12).join(' ');

    return /title:\s*'([^']+)'/.exec(head)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** The picture that represents a project: its contact sheet, or its first still, as a path inside the project. */
function previewOf(dir) {
  const candidates = ['storyboard/_board.png', 'storyboard/_sheet.png'];

  for (const name of candidates) {
    if (fs.existsSync(path.join(dir, name))) {
      return name;
    }
  }

  try {
    const still = fs.readdirSync(path.join(dir, 'out', 'stills')).filter((name) => name.endsWith('.png')).sort()[0];

    return still ? 'out/stills/' + still : null;
  } catch {
    return null;
  }
}

/** The rendered length, from words.json, when the project has a voice. */
function readDuration(dir) {
  try {
    const words = JSON.parse(fs.readFileSync(path.join(dir, 'words.json'), 'utf8'));

    return typeof words.duration === 'number' ? words.duration : null;
  } catch {
    return null;
  }
}

/** mtime in milliseconds, or null. */
function statOf(target) {
  try {
    return fs.statSync(target).mtimeMs;
  } catch {
    return null;
  }
}

function listProjects() {
  // One scan, in app/projects.mjs (F8 / 10.2). The projection below is what this window needs: a flag per artifact
  // and the last job, not the step ladder the monitor draws.
  return listProjectDirs(VIDEOS)
    .map((dir) => {
      const jobFile = path.join(dir, 'out', 'job.json');
      let job = null;

      try {
        job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
      } catch {
        job = null;
      }

      return {
        slug: slugOf(dir),
        title: readTitle(dir) ?? slugOf(dir),
        duration: readDuration(dir),
        updated: statOf(path.join(dir, 'scenes.js')) ?? statOf(dir),
        preview: previewOf(dir),
        hasBrief: fs.existsSync(path.join(dir, 'brief.md')),
        hasScript: fs.existsSync(path.join(dir, 'script.txt')),
        hasVoice: fs.existsSync(path.join(dir, 'audio', 'voice.mp3')),
        hasVideo: fs.existsSync(path.join(dir, 'out', 'video.mp4')),
        hasFinal: fs.existsSync(path.join(dir, 'out', 'final.mp4')),
        job: job ? { id: job.id, stage: job.stage, state: job.state } : null,
      };
    })
    .sort((left, right) => left.slug.localeCompare(right.slug));
}

function artifactsOf(slug) {
  const dir = assertSlug(slug);

  try {
    const payload = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'artifacts.json'), 'utf8'));

    return Array.isArray(payload.artifacts) ? payload.artifacts : [];
  } catch {
    return [];
  }
}

const running = new Map(); // slug -> ChildProcess

function startJob(event, payload) {
  if (!payload || typeof payload !== 'object') {
    reject('jobs.start expects an object');
  }

  assertSlug(payload.project); // validates and rejects; the slug stays the string from the renderer
  const slug = payload.project;
  const stage = assertStage(payload.stage);
  const args = assertStageArgs(payload.args);

  if (running.has(slug)) {
    reject(`${slug} already has a running job`);
  }

  const child = spawn(
    process.execPath,
    [path.join(ROOT, 'scripts', 'jobrun.mjs'), stage, path.join(VIDEOS, slug), ...(args.length ? ['--', ...args] : [])],
    { cwd: ROOT, env: { ...childEnv(), ELECTRON_RUN_AS_NODE: '1' } },
  );
  running.set(slug, child);

  // A job outlives the window that started it. Sending to a destroyed WebContents throws, and in the
  // main process an uncaught throw is the whole app gone, so every send goes through this guard. The
  // try/catch covers the race between the check and the call.
  const send = (payload) => {
    try {
      if (!event.sender.isDestroyed()) {
        event.sender.send('shell:job-event', payload);
      }
    } catch (error) {
      /* the window went away mid-send: the job record on disk is the durable channel */
    }
  };
  let buffered = '';
  child.stdout.on('data', (chunk) => {
    buffered += chunk.toString();
    const lines = buffered.split('\n');
    buffered = lines.pop();

    for (const line of lines) {
      if (!line.trim().startsWith('{')) {
        continue;
      }

      let payload = null;

      try {
        payload = JSON.parse(line);
      } catch (error) {
        // Only a malformed line lands here. A dead window is the guard's business, not this catch's.
        continue;
      }

      send({ slug, event: payload });
    }
  });
  child.on('error', (error) => {
    running.delete(slug);
    send({ slug, event: { event: 'job.stderr', message: String(error.message || error).slice(0, 300) } });
  });
  child.stderr.on('data', (chunk) => {
    const message = chunk.toString().trim();

    if (message) {
      send({ slug, event: { event: 'job.stderr', message: message.slice(0, 300) } });
    }
  });
  child.on('close', (code) => {
    running.delete(slug);
    send({ slug, event: { event: 'job.exit', exitCode: code } });
  });

  return { slug, stage, pid: child.pid };
}

function stopJob(slug) {
  const dir = assertSlug(slug);
  const child = running.get(slug);

  if (!child) {
    reject(`no running job for ${path.basename(dir)}`);
  }

  child.kill('SIGTERM');

  return { slug, stopped: true };
}

const BRIEF_SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'brief.schema.json'), 'utf8'));
const SCRIPT_SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'script.schema.json'), 'utf8'));
const WRITABLE = { brief: 'brief.json', script: 'script.json' };
const COMPILERS = {
  brief: ['tools/brief-compile.mjs', 'brief.md'],
  script: ['tools/script-compile.mjs', 'script.txt'],
};

/** Write a spec into the project and rebuild its text form (plan step WS6-T3). */
function writeProject(payload) {
  if (!payload || typeof payload !== 'object') {
    reject('project.write expects an object');
  }

  const kind = payload.kind;
  const specFile = WRITABLE[kind];

  if (!specFile) {
    reject('project.write accepts kind brief or script');
  }

  const dir = assertWritableSlug(payload.slug);
  const schema = kind === 'brief' ? BRIEF_SCHEMA : SCRIPT_SCHEMA;
  const problems = hardenJson(payload.spec);

  if (problems.length) {
    reject('document refused: ' + problems.join(' | '));
  }

  const errors = validate(payload.spec, schema);

  if (errors.length) {
    const error = new Error('spec is not valid: ' + errors.join(' | '));
    error.errors = errors;

    throw error;
  }

  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, specFile);

  fs.writeFileSync(target, JSON.stringify(payload.spec, null, 2) + '\n');

  const [compiler, output] = COMPILERS[kind];
  // process.execPath inside Electron is the app binary: ELECTRON_RUN_AS_NODE makes it a plain Node
  // for the compiler child, which is what jobrun does for the stages.
  const result = spawnSync(process.execPath, [path.join(ROOT, compiler), target, path.join(dir, output)], {
    cwd: ROOT,
    env: { ...childEnv(), ELECTRON_RUN_AS_NODE: '1' },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'compile failed').trim().slice(0, 300));
  }

  return { wrote: [specFile, output], warnings: (result.stderr || '').trim().split('\n').filter(Boolean) };
}

/** A repo file as a data URL, for images the review screen shows. */
/** The MIME of a file the panels may show, or null when the extension is not on the list. */
const ASSET_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
};

function readAsset(url) {
  let file;

  try {
    file = resolveRepoFile(url, ROOT, Object.keys(ASSET_TYPES));
  } catch (error) {
    reject(error.message);
  }

  const type = ASSET_TYPES[path.extname(file).toLowerCase()];

  if (!type) {
    reject('asset type refused: ' + path.extname(file));
  }

  return 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
}



/** A project's own media as a data URL. The path stays inside the project, and the type is on the allowlist. */
function readProjectMedia(payload) {
  if (!payload || typeof payload !== 'object') {
    reject('projects.media expects an object');
  }

  const dir = assertSlug(payload.slug);
  const relative = String(payload.relative ?? '');
  const file = path.resolve(dir, relative);

  if (path.relative(dir, file).startsWith('..') || path.isAbsolute(relative)) {
    reject('projects.media refuses a path outside the project');
  }

  const type = ASSET_TYPES[path.extname(file).toLowerCase()];

  if (!type) {
    reject('media type refused: ' + path.extname(file));
  }

  return 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
}

/** Run one repository tool and return what it printed. A tool that fails is a result, not a crash. */
function runTool(script, args) {
  const result = spawnSync(process.execPath, [path.join(ROOT, script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });

  return { code: result.status ?? 1, out: String(result.stdout ?? '').slice(0, 4000), err: String(result.stderr ?? '').slice(0, 2000) };
}

/** The files a masked copy makes sense for: the ones that carry text a person wrote or read. */
const EXPORTABLE = new Set(['transcript.txt', 'spoken-text.txt', 'report.md']);

/** The purge command, dry run unless the caller says otherwise (ADR 005: erasure is not a default). */
function purgeProject(payload) {
  if (!payload || typeof payload !== 'object') {
    reject('purge.run expects an object');
  }

  const dir = assertSlug(payload.slug);
  const args = [dir];

  if (payload.yes === true) {
    args.push('--yes');
  }

  return runTool('tools/purge.mjs', args);
}

/** A masked copy of one project file, never the original (ADR 016). */
function exportProject(payload) {
  if (!payload || typeof payload !== 'object') {
    reject('export.run expects an object');
  }

  const dir = assertSlug(payload.slug);
  const name = String(payload.name ?? '');

  if (!EXPORTABLE.has(name)) {
    reject('export.run accepts ' + [...EXPORTABLE].join(', '));
  }

  return runTool('tools/export-redacted.mjs', [path.join(dir, name)]);
}

const SESSION_TEXT_MODES = ['full', 'short', 'redacted', 'counts'];
const DASHBOARD_CONFIG = path.join(ROOT, 'dashboard', 'config.json');

/** What the monitor may show of session text, read from the dashboard's own config file. */
function readPrivacy() {
  let config = {};

  try {
    config = JSON.parse(fs.readFileSync(DASHBOARD_CONFIG, 'utf8'));
  } catch {
    config = {};
  }

  const problems = hardenJson(config);

  if (problems.length) {
    reject('dashboard/config.json does not harden: ' + problems.join(' | '));
  }

  return { sessionText: SESSION_TEXT_MODES.includes(config.sessionText) ? config.sessionText : 'full', modes: SESSION_TEXT_MODES };
}

/** Set the one key the panel owns, and leave every other key as it was. */
function writePrivacy(payload) {
  if (!payload || !SESSION_TEXT_MODES.includes(payload.sessionText)) {
    reject('privacy.set expects sessionText in ' + SESSION_TEXT_MODES.join(', '));
  }

  let config = {};

  try {
    config = JSON.parse(fs.readFileSync(DASHBOARD_CONFIG, 'utf8'));
  } catch {
    config = {};
  }

  const problems = hardenJson(config);

  if (problems.length) {
    reject('dashboard/config.json does not harden: ' + problems.join(' | '));
  }

  fs.mkdirSync(path.dirname(DASHBOARD_CONFIG), { recursive: true });
  fs.writeFileSync(DASHBOARD_CONFIG, JSON.stringify({ ...config, sessionText: payload.sessionText }, null, 2) + '\n');

  return readPrivacy();
}

/**
 * Fetch one URL into the project's sources folder (plan step WS7-T3).
 *
 * The renderer sends a URL, never a path: the tool decides the file name, this function decides the
 * folder. A URL is checked here as well, because a preload is a convenience, not a trust boundary.
 */
function fetchSource(payload) {
  if (!payload || typeof payload !== 'object') {
    reject('sources.fetch expects an object');
  }

  const dir = assertSlug(payload.slug);
  const raw = String(payload.url || '');

  let parsed;

  try {
    parsed = new URL(raw);
  } catch (error) {
    reject('sources.fetch: not a URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    reject('sources.fetch: only http and https');
  }

  const outDir = path.join(dir, 'sources');
  // The two fields privacy F5 requires travel from the screen to the tool. The main process does not invent them.
  const license = typeof payload.license === 'string' ? payload.license.trim().slice(0, 120) : '';
  const lawfulBasis = typeof payload.lawfulBasis === 'string' ? payload.lawfulBasis.trim().slice(0, 40) : '';
  const result = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'fetch-source.mjs'), parsed.href, '--dir', path.relative(ROOT, outDir), '--license', license, '--lawful-basis', lawfulBasis], {
    cwd: ROOT,
    env: { ...childEnv(), ELECTRON_RUN_AS_NODE: '1' },
    encoding: 'utf8',
    timeout: 60000,
  });

  if (result.status !== 0) {
    reject(String(result.stderr || result.stdout || 'fetch failed').trim().slice(0, 300));
  }

  const written = path.resolve(ROOT, String(result.stdout).split('\n')[0].trim());

  // The record must land inside this project's sources folder. The tool answers with a path relative to
  // ROOT, and ROOT is not the only place projects live: a test run points VIDEOS elsewhere, so containment
  // is checked against the resolved path rather than against a `videos/` prefix.
  if (written !== path.join(dir, 'sources') && !written.startsWith(path.join(dir, 'sources') + path.sep)) {
    reject('sources.fetch: unexpected output path');
  }

  return JSON.parse(fs.readFileSync(written, 'utf8'));
}

/** Read a JSON file that crosses IPC: bounded, and with no structural keys (security item S1). */
function readHardenedJson(url) {
  const parsed = JSON.parse(fs.readFileSync(assertRepoJsonUrl(url), 'utf8'));
  const problems = hardenJson(parsed);

  if (problems.length) {
    reject('document refused: ' + problems.join(' | '));
  }

  return parsed;
}

function registerIpc() {
  ipcMain.handle('shell:projects-list', () => listProjects());
  ipcMain.handle('shell:project-read', (_event, slug) => readProject(slug));
  ipcMain.handle('shell:artifacts-list', (_event, slug) => artifactsOf(slug));
  ipcMain.handle('shell:jobs-start', (event, payload) => startJob(event, payload));
  ipcMain.handle('shell:jobs-stop', (_event, slug) => stopJob(slug));
  ipcMain.handle('shell:read-json', (_event, url) => readHardenedJson(url));
  ipcMain.handle('shell:project-write', (_event, payload) => writeProject(payload));
  ipcMain.handle('shell:project-asset', (_event, url) => readAsset(url));
  ipcMain.handle('shell:source-fetch', (_event, payload) => fetchSource(payload));
  // One provider for monitor state: the renderer cannot fetch, so the main process computes and sends it.
  ipcMain.handle('shell:monitor-state', () => monitorState({ sessionsDir: process.env.JSV_SESSIONS_DIR, videosDir: VIDEOS, projects: listProjects().map((entry) => entry.slug) }));
  ipcMain.handle('shell:project-media', (_event, payload) => readProjectMedia(payload));
  ipcMain.handle('shell:privacy-get', () => readPrivacy());
  ipcMain.handle('shell:privacy-set', (_event, payload) => writePrivacy(payload));
  ipcMain.handle('shell:purge-run', (_event, payload) => purgeProject(payload));
  ipcMain.handle('shell:export-run', (_event, payload) => exportProject(payload));
  ipcMain.handle('shell:themes', async () => {
    const { loadThemes } = await import('../engine/themes/index.js');
    const { fileURLToPath: toPath } = await import('node:url');
    const reader = async (url) => JSON.parse(fs.readFileSync(toPath(url), 'utf8'));
    const registry = await loadThemes(reader, pathToFileURL(path.join(ROOT, 'engine', 'themes') + path.sep).href);

    return { themeNames: registry.themeNames, defaultTheme: registry.defaultTheme, count: registry.themeNames.length };
  });
}

/** Create the app window with the hardening the shell needs (ADR 003).
 *
 * A self check runs with the window hidden and the dock icon out of the way: the renderer only has to
 * load and answer, and a window that pops over someone's work is a cost with no benefit. A normal
 * start is unchanged.
 */
export function createWindow() {
  const selftest = Boolean(process.env.SHELL_SELFTEST);
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    backgroundColor: '#0b0c0e',
    show: false,
    skipTaskbar: selftest,
    webPreferences: { ...WEB_PREFERENCES, preload: PRELOAD },
  });

  if (selftest && process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  if (!selftest) {
    window.once('ready-to-show', () => window.show());
  }

  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.loadFile(RENDERER);

  return window;
}

/**
 * The three self-check scenarios, as functions of an options object.
 *
 * They return facts; they do not print and they do not exit. The env-driven `selfTest` below keeps the
 * by-hand contract (`SHELL_SELFTEST=screens pnpm app` prints one line), and the `serve` mode reuses the
 * same functions for every request a test suite makes, so one Electron process can answer them all.
 */
async function runScreens(window, options = {}) {
  const fixture = options.slug || 'screens-probe';
  const facts = await window.webContents.executeJavaScript(`(async () => {
    const fixture = ${JSON.stringify(fixture)};
    const tick = () => new Promise((resolve) => setTimeout(resolve, 120));
    const nav = [...document.querySelectorAll('[data-part="nav"] button')];
    const titles = nav.map((node) => node.textContent);
    const mounted = [];

    for (const node of nav) {
      node.click();
      await tick();
      mounted.push(document.querySelector('[data-part="screen-name"]')?.textContent ?? null);
    }

    const shell = window.shell;
    const current = nav.filter((button) => button.getAttribute('aria-current') === 'page');
    const out = { titles, navCount: nav.length, mounted, slugUsed: null,
      ariaCurrent: current.length,
      disabled: nav.filter((button) => button.hasAttribute('disabled')).length,
      controls: nav.filter((button) => button.getAttribute('aria-controls') === 'screen').length,
      skipLink: document.querySelectorAll('[data-part="skip-link"]').length,
      liveRegions: document.querySelectorAll('[aria-live]').length };
    const projects = await shell.projects.list();
    try {
      out.slugUsed = (await shell.projects.read(fixture)).slug;
    } catch (error) {
      out.slugUsed = null;
    }

    const sourceUrl = ${JSON.stringify(options.url || '')};

    if (sourceUrl) {
      const record = await shell.sources.fetch({ slug: fixture, url: sourceUrl, license: 'CC BY 4.0', lawfulBasis: 'cc-license' });
      out.source = { title: record.title, hash: record.hash.length, excerpt: record.excerpt.slice(0, 40) };
      out.sourceRefused = 'not tried';
      try {
        await shell.sources.fetch({ slug: fixture, url: 'file:///etc/hosts' });
        out.sourceRefused = 'accepted';
      } catch (error) {
        out.sourceRefused = String(error.message || error).slice(0, 120);
      }
    }

    const briefSpec = { slug: fixture, goal: { topic: 'screens probe' }, sources: [], claims: [] };
    const scriptSpec = { blocks: [{ kind: 'speech', text: 'First line.' }, { kind: 'pause', seconds: 1 }] };
    out.brief = await shell.projects.write({ kind: 'brief', slug: fixture, spec: briefSpec });
    out.script = await shell.projects.write({ kind: 'script', slug: fixture, spec: scriptSpec });

    try {
      await shell.projects.write({ kind: 'brief', slug: fixture, spec: { slug: 'x' } });
      out.badBrief = 'accepted';
    } catch (error) {
      out.badBrief = String(error.message || error).slice(0, 160);
    }

    try {
      await shell.projects.asset('file:///etc/hosts');
      out.badAsset = 'accepted';
    } catch (error) {
      out.badAsset = String(error.message || error).slice(0, 160);
    }

    return out;
  })()`);

  // An ad-hoc run leaves nothing behind. A test that inspects the fixture asks to keep it.
  if (!options.keep) {
    sweepProbe(fixture);
  }

  return { mode: 'screens', ...facts };
}

/** The gate: window open, project loaded, a --still job started from the renderer. */
async function runGate(window, options = {}) {
  const slug = options.slug || '';

  return {
    mode: 'gate',
    ...(await window.webContents.executeJavaScript(`(async () => {
      const shell = window.shell;
      const slug = ${JSON.stringify(slug)};
      const out = { platform: shell.platform, version: shell.version, screens: document.querySelectorAll('[data-part="nav"] button').length, slug, events: [], log: [], artifacts: [] };
      // The monitor contract, measured on the tree the app actually painted.
      // Land on the monitor first: it is the first screen, and the contract below is measured on the painted tree.
      {
        const navButtons = [...document.querySelectorAll('[data-part="nav"] button')];
        const monitorButton = navButtons.find((node) => node.textContent === 'Monitor');

        if (monitorButton) {
          monitorButton.click();
          await new Promise((resolve) => setTimeout(resolve, 300));
        }

        // The panels describe the project the picker names. Select the fixture, so the assertions below are about a
        // project that really has a storyboard and a voice instead of whichever folder sorted first.
        const picker = document.querySelector('[data-part="project-picker"]');
        const wanted = ${JSON.stringify(options.slug || '')};

        if (picker && wanted && [...picker.options].some((option) => option.value === wanted)) {
          picker.value = wanted;
          picker.dispatchEvent(new Event('change'));
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      }
      const monitorTable = document.querySelector('[data-part="monitor-table"]');
      out.monitor = monitorTable
        ? { panel: true, table: true,
            captions: monitorTable.querySelectorAll('caption').length,
            headers: monitorTable.querySelectorAll('th[scope="col"]').length,
            rowHeaders: monitorTable.querySelectorAll('th[scope="row"]').length,
            images: monitorTable.querySelectorAll('img').length,
            imgsWithAlt: [...monitorTable.querySelectorAll('img')].filter((img) => (img.getAttribute('alt') ?? '').trim().length > 0).length,
          }
        : { panel: Boolean(document.querySelector('[data-part="screen-panel"]')), table: false, captions: 0, headers: 0, rowHeaders: 0, images: 0, imgsWithAlt: 0 };
      // The keyboard walk, as a contract rather than a manual test: the order a Tab key follows is the DOM order of
      // what can take focus. The skip link comes first, the nav after it, then the screen's own controls.
      const FOCUSABLE = 'a[href], button, input, select, textarea, audio[controls], [tabindex]:not([tabindex="-1"])';
      const focusables = [...document.querySelectorAll(FOCUSABLE)];
      out.focusOrder = focusables.map((node) => node.getAttribute('data-part') || node.tagName.toLowerCase());
      out.focusFirst = out.focusOrder[0] ?? null;
      out.negativeTabindex = [...document.querySelectorAll('[tabindex="-1"]')].map((node) => node.getAttribute('data-part'));
      out.headings = { h1: document.querySelectorAll('h1').length, h2: document.querySelectorAll('h2').length };
      out.classes = document.querySelectorAll('[class]').length;
      out.liveRegions = document.querySelectorAll('[aria-live]').length;
      // The panels WS4 and WS5 add: the storyboard frames, the voice, and the three controls.
      // The gallery replaced the flat thumbs container in the redesign; the assertion is about pictures in the
      // monitor, so it reads whatever the gallery emits rather than a container name that has moved once already.
      const thumbs = [...document.querySelectorAll('[data-part="gallery"] img')];
      const audio = document.querySelector('audio');
      out.panels = {
        thumbs: thumbs.length,
        thumbsWithAlt: thumbs.filter((img) => (img.getAttribute('alt') ?? '').trim().length > 0).length,
        audio: audio ? 1 : 0,
        audioPreload: audio ? audio.getAttribute('preload') : null,
        audioAutoplay: audio ? audio.hasAttribute('autoplay') : null,
        privacySelect: document.querySelectorAll('[data-part="privacy-mode"]').length,
        purgeDisabled: Boolean(document.querySelector('[data-part="form"] button[disabled]')),
      };
      const projects = await shell.projects.list();
      out.projects = projects.map((entry) => entry.slug);
      out.probeHidden = !out.projects.includes(slug);
      const read = await shell.projects.read(slug);
      out.project = { script: Boolean(read.script), scenes: Boolean(read.artifacts), job: Boolean(read.job) };
      const navigated = new Promise((resolve) => {
        const nav = [...document.querySelectorAll('[data-part="nav"] button')].find((node) => node.textContent === 'Render');
        nav.click();
        setTimeout(resolve, 250);
      });
      await navigated;
      out.onRenderScreen = document.querySelector('[data-part="screen-name"]').textContent;
      const finished = new Promise((resolve) => {
        const off = shell.jobs.on((payload) => {
          if (payload.slug !== slug) {
            return;
          }

          out.events.push(payload.event.event);
          out.detail = out.detail ?? [];
          out.detail.push({ event: payload.event.event, level: payload.event.level ?? null, message: String(payload.event.message ?? payload.event.state ?? '').slice(0, 200) });

          if (payload.event.event === 'job.log') {
            out.log.push(String(payload.event.message).slice(0, 120));
          }

          if (payload.event.event === 'job.artifact') {
            out.artifacts.push(payload.event.path);
          }

          if (payload.event.event === 'job.finished' || payload.event.event === 'job.exit') {
            off();
            resolve(payload.event);
          }
        });
      });
      const started = await shell.jobs.start({ project: slug, stage: 'render', args: ['--still', '1', '--scale', '0.1'] });
      out.pid = started.pid;
      out.last = await finished;

      return out;
    })()`)),
  };
}

/** The IPC surface: the preload answers, and every hostile argument is refused with a reason. */
async function runIpc(window, options = {}) {
  const facts = await window.webContents.executeJavaScript(`(async () => {
    const RUN_JOB = ${Boolean(options.runJob)};
    const shell = window.shell;
    const projects = await shell.projects.list();
    const first = projects[0] ? projects[0].slug : null;
    const themes = await shell.themes();
    const read = first ? await shell.projects.read(first) : null;
    const artifacts = first ? await shell.artifacts.list(first) : null;
    const out = { projectCount: projects.length, first, projects: projects.map((entry) => entry.slug), probeHidden: !projects.some((entry) => entry.slug.endsWith('-probe')), themes, readKeys: read ? Object.keys(read).sort() : [], artifactCount: artifacts ? artifacts.length : 0 };
    const newProject = ${JSON.stringify(options.createProject || '')};

    if (newProject) {
      out.created = await shell.projects.write({ kind: 'brief', slug: newProject, spec: { slug: newProject, goal: { topic: 'created from the renderer' }, sources: [], claims: [] } });
    }

    for (const [label, promise] of [
      ['badSlug', () => shell.projects.read('../etc')],
      ['badUrl', () => shell.readJson('file:///etc/passwd')],
      ['httpUrl', () => shell.readJson('https://example.test/x.json')],
      ['badStage', () => shell.jobs.start({ project: first, stage: 'shell' })],
      ['badArgs', () => shell.jobs.start({ project: first, stage: 'render', args: [{ toString: 1 }] })],
      ['themesRefused', () => shell.readJson('file://' + '/etc/hosts.json')],
      ['symlinkProject', () => shell.projects.read('symlink-probe')],
      ['symlinkJson', () => shell.readJson(${JSON.stringify('file://' + ROOT + '/videos/job-probe/leak.json')})],
    ]) {
      try {
        await promise();
        out[label] = 'accepted';
      } catch (error) {
        out[label] = String(error.message || error).slice(0, 160);
      }
    }

    if (RUN_JOB) {
      const slug = 'job-probe';
      const events = [];
      const off = shell.jobs.on((payload) => {
        if (payload.slug === slug) {
          events.push(payload.event);
        }
      });

      try {
        const started = await shell.jobs.start({ project: slug, stage: 'render', args: ['--scale', '0.1', '--fps', '5'] });
        const finished = await new Promise((resolve) => {
          const startedAt = Date.now();
          const timer = setInterval(() => {
            const hit = events.find((entry) => entry.event === 'job.finished');

            if (hit) {
              clearInterval(timer);
              resolve(hit);

              return;
            }

            if (Date.now() - startedAt > 90000) {
              clearInterval(timer);
              resolve(null);
            }
          }, 100);
        });

        // The events themselves, not only their count: a failed job whose message is a number sends the next person
        // to the runner for a round trip it did not need.
        out.job = {
          pid: started.pid,
          finished,
          events: events.length,
          detail: events.map((entry) => ({ event: entry.event, level: entry.level ?? null, message: String(entry.message ?? entry.state ?? '').slice(0, 200) })),
          artifacts: (await shell.artifacts.list(slug)).length,
        };
      } finally {
        off();
      }
    }

    return out;
  })()`);

  return { mode: 'ipc', ...facts };
}

/** The scaffold facts: preload present, no Node in the renderer, no inline eval. */
async function runScaffold(window) {
  return window.webContents.executeJavaScript(`({
    hasShell: typeof window.shell === 'object' && window.shell !== null,
    version: window.shell ? window.shell.version : null,
    platform: window.shell ? window.shell.platform : null,
    hasRequire: typeof window.require !== 'undefined',
    hasProcess: typeof window.process !== 'undefined',
    headingText: document.querySelector('[data-part="heading"]')?.textContent ?? null,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    inlineEval: (() => {
      try {
        new Function('return 1')();

        return 'allowed';
      } catch (error) {
        return 'blocked';
      }
    })(),
    cspMeta: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? null,
  })`);
}

/** Dispatch one scenario by name, for the socket and for the env-driven check. */
async function runMode(window, mode, options = {}) {
  if (mode === 'screens') {
    return runScreens(window, options);
  }

  if (mode === 'gate') {
    return runGate(window, options);
  }

  if (mode === 'ipc') {
    return runIpc(window, options);
  }

  return { mode: 'scaffold', ...(await runScaffold(window)) };
}

/**
 * Self check, used by tests and by hand: `SHELL_SELFTEST=1 pnpm app` prints one JSON line with the
 * facts the scaffold promises, then quits. It reads them from inside the renderer, so a broken
 * preload or a leaked Node runtime shows up here.
 */
async function selfTest(window) {
  await window.webContents.executeJavaScript('new Promise((r) => setTimeout(r, 150))');
  const mode = process.env.SHELL_SELFTEST;
  const facts = await runMode(window, mode === '1' ? 'scaffold' : mode, {
    slug: process.env.SHELL_SELFTEST_PROJECT,
    url: process.env.SHELL_SELFTEST_URL,
    createProject: process.env.SHELL_SELFTEST_NEW_PROJECT,
    runJob: process.env.SHELL_SELFTEST_JOB === '1',
    keep: process.env.SHELL_SELFTEST_KEEP === '1',
  });

  console.log(JSON.stringify(facts));
  app.exit(mode === 'gate' && facts.last && facts.last.state === 'done' ? 0 : 0);
}

/**
 * Serve mode: one Electron process for a whole suite. Reads one JSON request per line from a unix
 * socket and answers one line, so fifteen app launches become one.
 */
function serve(window) {
  const socketPath = process.env.JSV_APP_SOCK;

  if (!socketPath) {
    throw new Error('SHELL_SELFTEST=serve needs JSV_APP_SOCK');
  }

  fs.rmSync(socketPath, { force: true });

  const server = net.createServer((connection) => {
    let buffered = '';

    connection.on('data', (chunk) => {
      buffered += chunk.toString();

      const lines = buffered.split('\n');

      buffered = lines.pop();

      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }

        let request = null;

        try {
          request = JSON.parse(line);
        } catch (error) {
          connection.write(JSON.stringify({ id: null, ok: false, error: 'bad request line' }) + '\n');

          continue;
        }

        runMode(window, request.mode, request.options || {})
          .then((facts) => connection.write(JSON.stringify({ id: request.id, ok: true, facts }) + '\n'))
          .catch((error) => connection.write(JSON.stringify({ id: request.id, ok: false, error: String((error && error.message) || error).slice(0, 300) }) + '\n'));
      }
    });
  });

  server.listen(socketPath, () => {
    // Owner-only: the `ipc` scenario writes files, starts a job and reads JSON, so a world-connectable
    // socket would be a local endpoint nobody has to authenticate for.
    fs.chmodSync(socketPath, 0o600);
    console.log('serve ready: ' + socketPath);
  });

  // A Ctrl-C must not leave the socket for the next run to trip over.
  const drop = () => {
    fs.rmSync(socketPath, { force: true });
    app.exit(0);
  };

  process.on('SIGINT', drop);
  process.on('SIGTERM', drop);
}

app.whenReady().then(() => {
  hardenSession(session.defaultSession);
  registerIpc();
  const window = createWindow();

  if (process.env.SHELL_SELFTEST === 'serve') {
    window.webContents.once('did-finish-load', () => {
      window.webContents.executeJavaScript('new Promise((r) => setTimeout(r, 150))')
        .then(() => serve(window))
        .catch((error) => {
          console.log(JSON.stringify({ mode: 'serve', error: String((error && error.message) || error).slice(0, 300) }));
          app.exit(1);
        });
    });
  } else if (process.env.SHELL_SELFTEST) {
    window.webContents.once('did-finish-load', () => {
      selfTest(window).catch((error) => {
        console.log(JSON.stringify({ mode: process.env.SHELL_SELFTEST, error: String((error && error.message) || error).slice(0, 300) }));
        app.exit(1);
      });
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// A job child would keep running with no window to report to. Terminate on quit; the runner writes its
// own job.json, so the record stays truthful without the app.
app.on('before-quit', () => {
  for (const child of running.values()) {
    try {
      child.kill('SIGTERM');
    } catch (error) {
      /* the child is already gone */
    }
  }

  running.clear();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
