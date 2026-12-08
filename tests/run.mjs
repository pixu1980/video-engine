#!/usr/bin/env node
/**
 * The one test command (plan step WS8-T6).
 *
 * Three things a shell chain cannot do:
 *
 * 1. Both suites always run. A chain stops at the first red step, so half the tree is never measured;
 *    here both run and the exit status is the aggregate.
 * 2. The tree is fingerprinted before and after. A run that overlaps an edit is not a measurement: the
 *    reporter names the file that moved and exits non-zero, so a number from a moving tree cannot be
 *    quoted. This is MANDATE section 3 as code.
 * 3. Probe fixtures a killed run left behind are removed first, from `tests/node/_probes.mjs`.
 *
 * Usage: node tests/run.mjs [--node-only|--py-only]
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PYTHON = path.join(ROOT, '.venv', 'bin', 'python');
const PYTHON_RUFF = path.join(ROOT, '.venv', 'bin', 'ruff');
const SOURCE_DIRS = ['app', 'engine', 'scripts', 'schemas', 'tools', 'tests'];
const SOURCE_FILES = ['package.json', 'requirements-dev.txt', 'pnpm-lock.yaml'];

/** Every file a test run reads. mtime is enough: a content hash would miss an identical rewrite. */
function fingerprint() {
  const seen = new Map();

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '__pycache__' || entry.name === 'out') {
        continue;
      }

      const full = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(full);

        continue;
      }

      if (/\.(mjs|cjs|js|py|json|toml|txt|yml)$/.test(entry.name)) {
        seen.set(path.relative(ROOT, full), fs.statSync(full).mtimeMs);
      }
    }
  };

  for (const dir of SOURCE_DIRS) {
    if (fs.existsSync(path.join(ROOT, dir))) {
      walk(path.join(ROOT, dir));
    }
  }

  for (const file of SOURCE_FILES) {
    const full = path.join(ROOT, file);

    if (fs.existsSync(full)) {
      seen.set(file, fs.statSync(full).mtimeMs);
    }
  }

  return seen;
}

/** Files that appeared or moved between two fingerprints. */
function movedBefore(before, after) {
  const moved = [];

  for (const [file, mtime] of after) {
    if (!before.has(file)) {
      moved.push(file + ' (added)');

      continue;
    }

    if (before.get(file) !== mtime) {
      moved.push(file);
    }
  }

  for (const file of before.keys()) {
    if (!after.has(file)) {
      moved.push(file + ' (removed)');
    }
  }

  return moved.sort();
}

/** Run a command and return its exit status, with output streamed as it arrives. */
function run(command, args, label, extraEnv = {}) {
  process.stdout.write('\n── ' + label + ' ──\n');
  const done = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...extraEnv } });

  if (done.error) {
    process.stdout.write(label + ': ' + done.error.message + '\n');

    return 1;
  }

  return done.status ?? 1;
}

/**
 * One Electron process for the whole suite. It answers scenarios over a unix socket, so fifteen app
 * launches become one; `tests/node/_app.mjs` falls back to spawning when the socket is absent.
 */
function startBroker() {
  // A private directory with a random name: a predictable socket under /tmp can be squatted, and a
  // killed run would leave the next one tripping over the file.
  const socketDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-app-'));
  // Projects live here for the whole run: the broker, the dashboard tests and the Electron tests agree on
  // one root, and the owner's videos/ is never touched (see tests/node/_videos.mjs).
  process.env.VIDEO_ENGINE_VIDEOS = process.env.VIDEO_ENGINE_VIDEOS ?? fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-videos-'));
  // Same flag and the same reason as tests/node/_app.mjs: the broker is an Electron process too.
  const child = spawn(path.join(ROOT, 'node_modules', '.bin', 'electron'), process.env.CI ? ['--no-sandbox', '.'] : ['.'], {
    cwd: ROOT,
    env: { ...process.env, SHELL_SELFTEST: 'serve', JSV_APP_SOCK: path.join(socketDir, 'app.sock') },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ child, socketDir, ready: false }), 60000);

    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('serve ready')) {
        clearTimeout(timer);
        resolve({ child, socketDir, ready: true });
      }
    });
  });
}

const only = process.argv.includes('--node-only') ? 'node' : process.argv.includes('--py-only') ? 'py' : 'both';
const before = fingerprint();
const sweep = run(process.execPath, [path.join(ROOT, 'tests', 'node', '_probes.mjs')], 'probe sweep');
const statuses = { sweep, node: 0, python: 0, lint: 0 };

let broker = null;

if (only !== 'py') {
  broker = await startBroker();
  process.stdout.write(broker.ready ? 'app broker: one Electron for the whole suite\n' : 'app broker: not ready, tests spawn their own\n');
  // Files, not directories: `node --test <dir>` is not accepted by every Node 22 build, and the first CI run said so
  // with Cannot find module '/home/runner/work/video-engine/video-engine/engine/test'. Enumerating the files works
  // on every version and keeps the order explicit.
  const suites = ['tests/node', 'engine/test', 'schemas/test']
    .flatMap((dir) => fs.readdirSync(path.join(ROOT, dir))
      .filter((name) => name.endsWith('.test.mjs'))
      .sort()
      .map((name) => path.join(dir, name)));

  statuses.node = run(process.execPath, ['--test', '--test-concurrency=1', ...suites], 'node suites', broker.ready ? { JSV_APP_SOCK: path.join(broker.socketDir, 'app.sock') } : {});
}

if (only !== 'node') {
  if (!fs.existsSync(PYTHON)) {
    process.stdout.write('\nmissing .venv: python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt\n');
    statuses.python = 2;
  } else {
    statuses.python = run(PYTHON, ['-m', 'pytest', 'tests/python', '-q'], 'pytest');
  }
}

if (broker && broker.child) {
  broker.child.kill('SIGTERM');
  fs.rmSync(broker.socketDir, { recursive: true, force: true });
}

// Lint runs last, inside the same fingerprint window and the same exit code. A suite that passes while
// `eslint .` fails is a tree nobody can merge, and calling that green was a claim this runner could not
// support: the gate now means tests and style.
statuses.lint = run(process.execPath, [path.join(ROOT, 'node_modules', 'eslint', 'bin', 'eslint.js'), '.'], 'lint');

if (fs.existsSync(PYTHON_RUFF)) {
  const ruff = run(PYTHON_RUFF, ['check', 'scripts', 'tools', 'tests'], 'ruff');

  if (ruff !== 0) {
    statuses.lint = ruff;
  }
} else {
  process.stdout.write('\n── ruff ──\nruff is not installed in .venv; the Python style gate did not run\n');
}

const moved = movedBefore(before, fingerprint());
const failed = Object.entries(statuses).filter(([, code]) => code !== 0);

process.stdout.write('\n── summary ──\n');
process.stdout.write('node ' + statuses.node + ' · python ' + statuses.python + ' · lint ' + statuses.lint + '\n');

if (moved.length) {
  process.stdout.write('the tree moved during the run: this result is not a measurement\n');

  for (const file of moved) {
    process.stdout.write('  moved: ' + file + '\n');
  }

  process.exit(1);
}

if (failed.length) {
  process.stdout.write('failed: ' + failed.map(([name]) => name).join(', ') + '\n');
  process.exit(1);
}

process.stdout.write('both suites green, lint clean, on a still tree\n');
