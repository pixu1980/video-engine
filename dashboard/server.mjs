// video-gen monitor - local server with no dependencies.
// Start:  node dashboard/server.mjs   ->  http://127.0.0.1:5180
// Reads: videos/<project>/ (js-video pipeline stages, render out/progress.json)
//        ~/.claude/projects/<sessions-folder>/*.jsonl (Claude Code tokens and activity)
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { resolveStaticFile } from '../app/safe-path.mjs';
import { allow, createToken } from '../app/local-token.mjs';
import { setSecurityHeaders } from '../app/security-headers.mjs';
import { listProjectDirs } from '../app/projects.mjs';
import { redact } from '../app/redact.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
// Where projects live. A test run points this at a private directory, so a killed suite
// cannot leave a fixture on the owner's first screen.
const VIDEOS = process.env.VIDEO_ENGINE_VIDEOS ?? path.join(ROOT, 'videos');
const PORT = Number(process.env.PORT || 5180);
/** Per-run token for this server (S2). Printed once, in the URL below. */
const TOKEN = createToken();

/** Optional dashboard settings: {"sessionsDir": "...", "prices": {"<model>": {...}}}. */
function readConfig() {
  let fromFile = {};

  try {
    fromFile = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
  } catch (error) {
    fromFile = {};
  }

  // A test sets a key without writing config.json, the same way VIDEO_ENGINE_VIDEOS and JSV_SESSIONS_DIR stand in
  // for the real roots. It merges over the file, so a key the file sets is still the file's.
  try {
    return { ...fromFile, ...JSON.parse(process.env.JSV_CONFIG_OVERRIDE || '{}') };
  } catch (error) {
    return fromFile;
  }
}

const CFG = readConfig();
/** Session reading has an off switch, and an explicit one: `--no-sessions` or `"sessions": false` in the config. */
const SESSIONS_OFF = process.argv.includes('--no-sessions') || CFG.sessions === false;
/** How much session text a reply may carry: `full` (the default), `short` (a clipped line) or `counts` (no text).
 *  Config key `sessionText`, because "the monitor shows my prompts" is a decision a person makes, not a default
 *  they discover (privacy F1.2). */
const SESSION_TEXT = ['full', 'short', 'redacted', 'counts'].includes(CFG.sessionText) ? CFG.sessionText : 'full';

/** A title derived from a prompt is prompt text. One redactor for every derived string, so a new field cannot
 *  inherit the words by being added somewhere this function is not called (privacy F1.2, found by walking the
 *  payload: `tokens.sessions[].title` carried the first prompt while `claude.title` was empty). */
function redactTitle(text) {
  if (SESSION_TEXT === 'counts') {
    return '';
  }

  const value = String(text ?? '');
  const clipped = SESSION_TEXT === 'short' ? value.slice(0, 60) : value.slice(0, 120);

  // `redacted` masks the three shapes ADR 016 names and keeps the words: it is a view, so nothing stored changes.
  return SESSION_TEXT === 'redacted' ? redact(clipped) : clipped;
}

/** Reduce one event to what `sessionText` allows. `counts` keeps the shape and drops the words. */
function redactEvent(event) {
  if (SESSION_TEXT === 'full' || typeof event.text !== 'string') {
    return event;
  }

  if (SESSION_TEXT === 'counts') {
    return { ...event, text: '' };
  }

  if (SESSION_TEXT === 'redacted') {
    return { ...event, text: redact(event.text.slice(0, 220)) };
  }

  return { ...event, text: event.text.slice(0, 60) };
}
// Claude Code sessions folder for this project (C:\projects\js-video-engine ->
// C--projects-js-video-engine); otherwise "sessionsDir" in config.json
// A test points this at a fixture directory, the same way VIDEO_ENGINE_VIDEOS points at project fixtures.
const SESS_DIR = process.env.JSV_SESSIONS_DIR || CFG.sessionsDir || path.join(os.homedir(), '.claude', 'projects', ROOT.replaceAll(/[:\\/]/g, '-'));

/** fs.statSync, or null when the path is absent. */
const stat = (target) => {
  try {
    return fs.statSync(target);
  } catch (error) {
    return null;
  }
};

/** Parsed JSON, or null when the file is absent or unreadable. */
const readJSON = (target) => {
  try {
    return JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (error) {
    return null;
  }
};

/** m:ss from seconds. */
function fmtDur(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.round(seconds % 60)).padStart(2, '0');
}

// ───────────── video projects ─────────────
/** One entry of the project list: stages done, current stage, storyboard and progress. */
function project(slug) {
  const at = (...parts) => path.join(VIDEOS, slug, ...parts);
  const files = {
    brief: stat(at('brief.md')),
    script: stat(at('script.txt')),
    voice: stat(at('audio', 'voice.mp3')),
    words: stat(at('words.json')),
    scenes: stat(at('scenes.js')),
    board: stat(at('storyboard', '_board.png')),
    video: stat(at('out', 'video.mp4')),
    final: stat(at('out', 'final.mp4')),
  };
  const mtime = (entry) => (entry ? entry.mtimeMs : 0);
  const brief = files.brief ? fs.readFileSync(at('brief.md'), 'utf8') : '';
  const title = (brief.match(/^## Title[^\n]*\n+([^\n]+)/m) || [])[1] || null;
  const words = files.words ? readJSON(at('words.json')) : null;
  const duration = words ? words.duration || (words.words && words.words.length ? words.words[words.words.length - 1].e : 0) : null;
  const scriptWords = files.script ? fs.readFileSync(at('script.txt'), 'utf8').split(/\s+/).filter(Boolean).length : null;
  const index = readJSON(at('storyboard', '_index.json'));
  const boardFiles = files.board ? fs.readdirSync(at('storyboard')).filter((name) => /^\d\d_.*\.png$/.test(name)).sort() : [];
  const storyboard = boardFiles.map((file) => {
    const entry = index && index.frames.find((frame) => frame.file === file);
    const t = entry ? entry.t : Number((file.match(/_(\d+)s(\d+)/) || []).slice(1).join('.'));

    return { file, t, scene: entry ? entry.scene : null };
  });
  const progress = readJSON(at('out', 'progress.json'));

  // A render that stopped writing for 30 s is stalled, not running.
  if (progress && progress.status === 'running' && Date.now() - Date.parse(progress.updatedAt) > 30000) {
    progress.status = 'stalled';
  }

  const steps = [
    {
      id: 'brief',
      label: 'brief',
      // filled = at least one row in the scene table
      done: Boolean(files.brief) && /^\|\s*\d+\s*\|/m.test(brief),
      info: title || (files.brief ? 'filled' : ''),
    },
    { id: 'script', label: 'script', done: Boolean(files.script) || Boolean(files.words), info: scriptWords ? scriptWords + ' words - ~' + Math.round(scriptWords / 130) + ' min' : '' },
    { id: 'audio', label: 'audio', done: Boolean(files.words) && Boolean(files.voice), info: duration ? fmtDur(duration) : '' },
    {
      id: 'storyboard',
      label: 'storyboard',
      done: Boolean(files.board) && mtime(files.board) >= mtime(files.scenes),
      stale: Boolean(files.board) && mtime(files.board) < mtime(files.scenes),
      info: boardFiles.length ? boardFiles.length + ' scenes' : '',
    },
    {
      id: 'render',
      label: 'render',
      done: Boolean(files.video) && mtime(files.video) >= mtime(files.scenes) && (!progress || progress.status === 'done'),
      running: Boolean(progress) && ['running', 'concat'].includes(progress.status),
      info: '',
    },
    { id: 'deliver', label: 'delivery', done: Boolean(files.final) && mtime(files.final) >= mtime(files.video), info: files.final ? (files.final.size / 1048576).toFixed(0) + ' MB' : '' },
  ];

  if (progress) {
    steps[4].info = progress.status + (progress.total ? ' - ' + Math.floor((progress.done / progress.total) * 100) + '%' : '');
  }

  const current = steps[5].done ? -1 : steps.findIndex((step) => !step.done);
  const updated = Math.max(...Object.values(files).map(mtime));

  return { slug, title, duration, steps, current, progress, storyboard, updated, hasVoice: Boolean(files.voice) };
}

/** Every project under videos/, most recently touched first. */
function listProjects() {
  // One scan, in app/projects.mjs: the app and the monitor used to answer "which folder is a project" twice.
  return listProjectDirs(VIDEOS)
    .map(project)
    .sort((left, right) => right.updated - left.updated);
}

// ───────────── Claude Code sessions (incremental .jsonl reads) ─────────────
/** file -> { offset, rest, msgs, events, tools, first, last, model, title } */
const cache = new Map();

/** A fresh session record. */
function emptySession(id) {
  return {
    id,
    files: 0,
    subagents: 0,
    first: null,
    last: null,
    model: null,
    title: null,
    tot: zero(),
    turns: 0,
    ctx: 0,
    events: [],
    byModel: {},
  };
}

/** A zeroed token counter. */
function zero() {
  return { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
}

/** Add one usage record into a counter. */
function add(target, usage) {
  target.input += usage.input_tokens || 0;
  target.output += usage.output_tokens || 0;
  target.cacheWrite += usage.cache_creation_input_tokens || 0;
  target.cacheRead += usage.cache_read_input_tokens || 0;
}

/** Add one counter into another, key by key. */
function add2(target, usage) {
  for (const key of Object.keys(target)) {
    target[key] += usage[key];
  }
}

/** The tool call as one readable line, with long paths reduced to their base name. */
function toolSummary(block) {
  const input = block.input || {};
  const detail = input.description || input.file_path || input.pattern || input.query || input.skill || input.url || input.prompt || (input.command ? String(input.command).split('\n')[0] : '') || '';

  return String(detail).replace(/^C:\\Users\\[^\\]+\\/i, '~\\').slice(0, 160);
}

/** Read a .jsonl session file, continuing where the last read stopped. */
function scanFile(file) {
  const size = stat(file);

  if (!size) {
    return null;
  }

  let state = cache.get(file);

  if (!state || size.size < state.offset) {
    state = { offset: 0, rest: '', msgs: new Map(), events: [], tools: new Map(), first: null, last: null, model: null, title: null };
  }

  if (size.size > state.offset) {
    const fd = fs.openSync(file, 'r');
    const buffer = Buffer.alloc(size.size - state.offset);

    fs.readSync(fd, buffer, 0, buffer.length, state.offset);
    fs.closeSync(fd);
    state.offset = size.size;
    const lines = (state.rest + buffer.toString('utf8')).split('\n');

    state.rest = lines.pop();

    for (const line of lines) {
      scanLine(state, line);
    }
  }

  cache.set(file, state);

  return state;
}

/** One line of a session file into the state. */
function scanLine(state, line) {
  if (!line.trim()) {
    return;
  }

  let entry = null;

  try {
    entry = JSON.parse(line);
  } catch (error) {
    return; // a half-written line is the normal case for the last line
  }

  const ts = entry.timestamp ? Date.parse(entry.timestamp) : null;

  if (ts) {
    state.first = state.first || ts;
    state.last = ts;
  }

  if (entry.type === 'assistant' && entry.message) {
    scanAssistant(state, entry, ts);
  } else if (entry.type === 'user' && entry.message && !entry.isSidechain) {
    scanUser(state, entry, ts);
  }

  if (state.events.length > 400) {
    state.events.splice(0, state.events.length - 300);
  }
}

/** An assistant turn: usage per message, tool calls, said text, and the idle marker. */
function scanAssistant(state, entry, ts) {
  const message = entry.message;

  if (message.usage && message.id) {
    state.msgs.set(message.id, { ts, model: message.model, u: message.usage });
    state.model = message.model || state.model;
  }

  for (const block of message.content || []) {
    if (block.type === 'tool_use') {
      const event = { ts, kind: 'tool', id: block.id, name: block.name, text: toolSummary(block), side: Boolean(entry.isSidechain), end: null, err: false };

      state.events.push(event);
      state.tools.set(block.id, event);
    } else if (block.type === 'text' && block.text.trim()) {
      state.events.push({ ts, kind: 'say', text: block.text.trim().slice(0, 220), side: Boolean(entry.isSidechain) });
    }
  }

  if (message.stop_reason === 'end_turn' && !entry.isSidechain) {
    state.events.push({ ts, kind: 'idle', text: 'turn finished' });
  }
}

/** A user turn: the prompt as the session title, and the tool results that close a call. */
function scanUser(state, entry, ts) {
  const content = entry.message.content;
  const text = typeof content === 'string' ? content : (Array.isArray(content) ? content.filter((block) => block.type === 'text').map((block) => block.text).join(' ') : '');

  if (text && !/^<(local-command|command-|system-reminder)/.test(text.trim())) {
    state.events.push({ ts, kind: 'user', text: text.trim().slice(0, 220) });
    state.title = state.title || text.trim().slice(0, 80);
  }

  if (!Array.isArray(content)) {
    return;
  }

  for (const block of content) {
    if (block.type === 'tool_result') {
      const event = state.tools.get(block.tool_use_id);

      if (event) {
        event.end = ts;
        event.err = Boolean(block.is_error);
        state.tools.delete(block.tool_use_id);
      }
    }
  }
}

/** How much of the history one response may look at (security item S8 / WS3-T2). */
const MAX_SCANNED_FILES = 50;
const MAX_FILE_BYTES = 32 * 1024 * 1024;
const MAX_EVENTS = 80;
const MAX_SESSIONS = 12;

/** Every .jsonl below a folder, newest first, up to `MAX_SCANNED_FILES`.
 *
 * The cap is a payload ceiling, not a correctness boundary: a reply that says `truncated: true` is a reply a
 * reader can distrust, and one that silently stops at fifty files is worse than no cap at all.
 *
 * The walk does not descend into symlinked directories, and that is deliberate: `readdirSync(withFileTypes)`
 * reports a link as a link, so a loop cannot be followed. Anything that swaps `withFileTypes` for `fs.statSync`
 * here reopens the hang, so it is written down rather than assumed.
 */
function walk(dir, out = []) {
  if (out.length >= MAX_SCANNED_FILES || !stat(dir)) {
    return out;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (out.length >= MAX_SCANNED_FILES) {
      break;
    }

    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.name.endsWith('.jsonl')) {
      out.push(full);
    }
  }

  return out;
}

/** What the last scan did, so the reply can say whether it saw everything. */
const scanStats = { scanned: 0, capped: false, skipped: 0 };

/** The files this response may read: the cap above, minus anything too large to parse in one reply. */
function sessionFiles() {
  const found = walk(SESS_DIR);
  const usable = [];

  for (const file of found) {
    const info = stat(file);

    if (info && info.size > MAX_FILE_BYTES) {
      scanStats.skipped += 1;
      console.error('[skip] session file over 32 MB: ' + path.relative(ROOT, file));
      continue;
    }

    usable.push({ file, mtime: info ? info.mtimeMs : 0 });
  }

  const ordered = usable.sort((left, right) => right.mtime - left.mtime).map((entry) => entry.file);

  scanStats.scanned = ordered.length;
  scanStats.capped = found.length >= MAX_SCANNED_FILES;

  return ordered;
}

/** A session per Claude Code session id, with its tokens, model and last events. */
function sessions() {
  const bySession = new Map();

  for (const file of sessionFiles()) {
    const state = scanFile(file);

    if (!state) {
      continue;
    }

    const relative = path.relative(SESS_DIR, file);
    const id = relative.split(path.sep)[0].replace(/\.jsonl$/, '');
    const isSub = relative.includes(path.sep);
    const session = bySession.get(id) || emptySession(id);

    session.files++;

    if (isSub) {
      session.subagents++;
    }

    for (const record of state.msgs.values()) {
      add(session.tot, record.u);
      session.turns++;
      const model = record.model || '?';

      session.byModel[model] = session.byModel[model] || zero();
      add(session.byModel[model], record.u);
    }

    if (!isSub) {
      const lastUsage = [...state.msgs.values()].pop();

      if (lastUsage) {
        session.ctx = (lastUsage.u.input_tokens || 0) + (lastUsage.u.cache_read_input_tokens || 0) + (lastUsage.u.cache_creation_input_tokens || 0);
      }

      session.title = state.title;
      session.model = state.model;
      session.events = state.events;
    }

    session.first = Math.min(...[session.first, state.first].filter(Boolean)) || null;
    session.last = Math.max(session.last || 0, state.last || 0) || null;
    bySession.set(id, session);
  }

  const list = [...bySession.values()].sort((left, right) => (right.last || 0) - (left.last || 0));

  for (const session of list) {
    session.cost = cost(session.byModel);
  }

  return list;
}

// optional prices in dashboard/config.json:
// { "prices": { "<model>": { "input": $/MTok, "output": ..., "cacheWrite": ..., "cacheRead": ... } } }
/** Cost in dollars, or null when no price is configured for any model used. */
function cost(byModel) {
  const prices = CFG.prices || {};
  let sum = 0;
  let known = false;

  for (const [model, tokens] of Object.entries(byModel)) {
    const price = prices[model];

    if (!price) {
      continue;
    }

    known = true;
    sum += (tokens.input * price.input + tokens.output * price.output + tokens.cacheWrite * price.cacheWrite + tokens.cacheRead * price.cacheRead) / 1e6;
  }

  return known ? sum : null;
}

// ───────────── render estimate from previous renders ─────────────
/** Frames per second measured on the last full-size render, or null. */
function renderRate(projects) {
  const done = projects.map((entry) => entry.progress).filter((progress) => progress && progress.status === 'done' && progress.elapsed > 5 && progress.width >= 1280);

  if (!done.length) {
    return { rate: null, source: null };
  }

  const last = done.sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))[0];

  return { rate: last.total / last.elapsed, source: last.out };
}

// ───────────── system processes tied to the pipeline ─────────────
let procCache = { at: 0, list: [] };
let procBusy = false;
const cpuPrev = new Map();
const PS = 'Get-CimInstance Win32_Process -Filter "Name=\'node.exe\' or Name=\'ffmpeg.exe\' or Name=\'python.exe\' or Name=\'chrome-headless-shell.exe\' or Name=\'chrome.exe\'" | Select-Object ProcessId,ParentProcessId,Name,CommandLine,@{n=\'Created\';e={$_.CreationDate.ToString(\'o\')}},WorkingSetSize,KernelModeTime,UserModeTime | ConvertTo-Json -Compress';

/** Command line without long paths: `"C:\...\node.exe" C:\...\render.mjs . --still` -> `node.exe render.mjs . --still`. */
function shortCmd(cmd) {
  return cmd
    .replaceAll(/"([^"]*)"/g, (match, quoted) => quoted.split(/[\\/]/).pop())
    .split(/\s+/)
    .map((token) => (/^[A-Z]:\\/i.test(token) ? token.split(/[\\/]/).pop() : token))
    .join(' ')
    .slice(0, 200);
}

/** What a process is, or null when it is not part of the pipeline. */
function classify(name, cmd) {
  const lower = name.toLowerCase();

  if (lower === 'node.exe') {
    if (/render\.mjs/.test(cmd)) {
      return { k: 'render', l: /--still|--sheet/.test(cmd) ? 'render - frames' : /--serve/.test(cmd) ? 'preview (serve)' : 'render - video' };
    }

    if (/dashboard[\\/]server\.mjs/.test(cmd)) {
      return { k: 'self', l: 'monitor (this server)' };
    }

    if (/claude/i.test(cmd)) {
      return { k: 'claude', l: 'Claude Code' };
    }

    return null;
  }

  if (lower === 'python.exe') {
    if (/tts_edge/.test(cmd)) {
      return { k: 'tts', l: 'TTS - edge' };
    }

    if (/transcribe/.test(cmd)) {
      return { k: 'whisper', l: 'transcription - whisper' };
    }

    if (/mux\.py/.test(cmd)) {
      return { k: 'mux', l: 'mux - audio+video' };
    }

    if (/contact_sheet|check_deps|new_project/.test(cmd)) {
      return { k: 'py', l: 'js-video script' };
    }

    return null;
  }

  if (lower === 'ffmpeg.exe') {
    return { k: 'ffmpeg', l: 'ffmpeg - encoder' };
  }

  if (/ms-playwright|headless/i.test(cmd)) {
    return /--type=/.test(cmd) ? null : { k: 'chromium', l: 'chromium headless' };
  }

  return null;
}

/** Refresh the process table; Windows only, and never two reads at once. */
function refreshProcs() {
  if (procBusy || process.platform !== 'win32') {
    return;
  }

  procBusy = true;
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PS], { maxBuffer: 1 << 24, windowsHide: true }, (error, out) => {
    procBusy = false;

    if (error) {
      return;
    }

    let rows = null;

    try {
      rows = JSON.parse(out || '[]');
    } catch (parseError) {
      return;
    }

    if (!Array.isArray(rows)) {
      rows = [rows];
    }

    const now = Date.now();
    const cores = os.cpus().length;
    const list = [];

    for (const row of rows) {
      const cmd = row.CommandLine || '';
      const kind = classify(row.Name, cmd);

      if (!kind) {
        continue;
      }

      const cpuMs = ((row.KernelModeTime || 0) + (row.UserModeTime || 0)) / 1e4;
      const prev = cpuPrev.get(row.ProcessId);
      const cpu = prev ? Math.max(0, ((cpuMs - prev.cpuMs) / (now - prev.at)) * 100 / cores) : null;

      cpuPrev.set(row.ProcessId, { cpuMs, at: now });
      list.push({ pid: row.ProcessId, ppid: row.ParentProcessId, name: row.Name, kind: kind.k, label: kind.l, started: row.Created ? Date.parse(row.Created) : null, mem: row.WorkingSetSize || 0, cpu, cmd: shortCmd(cmd) });
    }

    procCache = { at: now, list };
  });
}

setInterval(refreshProcs, 3000);
refreshProcs();

/** Everything the page shows, in one object. */
function state() {
  const all = sessions();
  const current = all[0];
  const dayStart = new Date();

  dayStart.setHours(0, 0, 0, 0);
  const today = zero();
  let todayCost = null;

  for (const session of all) {
    if ((session.last || 0) >= dayStart.getTime()) {
      add2(today, session.tot);

      if (session.cost != null) {
        todayCost = (todayCost || 0) + session.cost;
      }
    }
  }

  const lastEvent = current && current.events[current.events.length - 1];
  const busy = Boolean(current && lastEvent && lastEvent.kind !== 'idle' && Date.now() - (current.last || 0) < 600000);
  const lastUser = current && [...current.events].reverse().find((event) => event.kind === 'user');
  const running = current ? current.events.filter((event) => event.kind === 'tool' && !event.end && Date.now() - event.ts < 3600000) : [];
  const projects = listProjects();
  const rate = renderRate(projects);

  for (const entry of projects) {
    if (entry.duration) {
      const frames = Math.round((entry.duration + 1.2) * 30);

      entry.estRender = rate.rate ? frames / rate.rate : null;
      entry.frames = frames;
    }
  }

  return {
    now: Date.now(),
    root: ROOT,
    sessionsDir: SESS_DIR,
    pricesConfigured: Boolean(CFG.prices),
    projects,
    renderRate: rate,
    procs: procCache.list,
    procsAt: procCache.at,
    // With the switch off the block is absent, not empty: an empty panel reads as "no sessions", a missing key
    // reads as "this build does not read sessions" (privacy item F10).
    claude: SESSIONS_OFF
      ? null
      : current
      ? { id: current.id, title: redactTitle(current.title), model: current.model, busy, busySince: busy && lastUser ? lastUser.ts : null, last: current.last, ctx: current.ctx, running: running.map(redactEvent), events: current.events.slice(-MAX_EVENTS).map(redactEvent), eventsTruncated: current.events.length > MAX_EVENTS }
      : null,
    tokens: {
      today,
      todayCost,
      sessions: all.slice(0, MAX_SESSIONS).map(({ events, byModel, ...rest }) => ({ ...rest, title: redactTitle(rest.title) })),
    },
    // A payload with a ceiling and no flag is the worse of the two: a reader cannot tell a complete answer from a
    // clipped one. These booleans are the answer to that, at the top level where a reader looks first.
    truncated: {
      files: scanStats.capped || scanStats.skipped > 0,
      filesScanned: scanStats.scanned,
      filesSkipped: scanStats.skipped,
      sessions: all.length > MAX_SESSIONS,
      events: Boolean(current && current.events.length > MAX_EVENTS),
    },
  };
}

// ───────────── HTTP ─────────────
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
};

/** Send one file, with a byte range when the client asks for one (audio and video scrubbing). */
function sendFile(req, res, file) {
  const info = stat(file);

  if (!info || !info.isFile()) {
    res.writeHead(404);

    return res.end('404');
  }

  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);

  if (!range) {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });

    return fs.createReadStream(file).pipe(res);
  }

  const start = range[1] ? Number(range[1]) : 0;
  const end = range[2] ? Number(range[2]) : info.size - 1;

  res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });

  return fs.createReadStream(file, { start, end }).pipe(res);
}

/** One request: the page, the state, or a file inside a project. */
/** What /file/ may serve: the artifacts a person looks at, never a source file (ADR 004). */
const ARTIFACT = /^(?:.*\.(?:png|jpe?g|webp|gif|svg|mp4|mov|webm|mp3|wav|m4a|ogg|srt|vtt))$/i;

function route(req, res) {
  const url = new URL(req.url, 'http://x');

  setSecurityHeaders(res);

  // S2: a per-run token. Anything that can resolve 127.0.0.1 can reach this port, so the port alone is
  // not a boundary. The token is printed once, in the URL below.
  if (!allow(req, res, url, TOKEN)) {
    return undefined;
  }

  try {
    if (url.pathname === '/') {
      return sendFile(req, res, path.join(HERE, 'index.html'));
    }

    if (url.pathname === '/api/state') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });

      return res.end(JSON.stringify(state()));
    }

    const match = url.pathname.match(/^\/file\/([^/]+)\/(.+)$/);

    if (match) {
      // only files inside videos/<project>/, resolved for real (S3: symlinks refused)
      const base = path.join(VIDEOS, decodeURIComponent(match[1]));
      const relative = decodeURIComponent(match[2]);

      // ADR 004: artifacts only. `scenes.js`, `brief.md` and `words.json` are not page content.
      if (!ARTIFACT.test(relative)) {
        res.writeHead(404);

        return res.end('404');
      }

      const file = resolveStaticFile(base, relative);

      if (!file) {
        res.writeHead(404);

        return res.end('404');
      }

      return sendFile(req, res, file);
    }

    res.writeHead(404);

    return res.end('404');
  } catch (error) {
    // An id, not a stack: the caller learns that something failed and how to find it, the operator
    // learns the rest from the console. Echoing `req.url` would undo the care the refusal path took
    // one line earlier, because the token travels in the query string (S5).
    const id = randomBytes(4).toString('hex');

    console.error('[error] ' + id + ' ' + String(error.stack || error));
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });

    return res.end('500: internal error, id ' + id);
  }
}

http
  .createServer(route)
  .listen(PORT, '127.0.0.1', () => console.log('video-gen monitor -> http://127.0.0.1:' + PORT + '/?token=' + TOKEN + '\nsessions: ' + SESS_DIR));
