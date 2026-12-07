/**
 * Test selection that never opens a window on the owner's screen.
 *
 * The owner's rule, 2026-12-06: a test may not steal focus. Detaching a command keeps the caller free but
 * still puts an Electron window in front of everything, so the only safe default is to not launch Electron
 * unless someone explicitly asks for it *and* the app shows its window with `showInactive()`.
 *
 * Since 2026-12-06T18:47Z the app itself keeps the window hidden in a self check (`show: false`, no
 * `window.show()` under SHELL_SELFTEST, dock icon hidden) and `scripts/render.mjs` launches Chromium
 * headless on every channel, so the four window-spawning files no longer open anything. They are part of
 * the default run again; `--quiet` keeps the old 98-file selection for a fast pass.
 *
 *   node docs/sidecar/tests.mjs --list        what would run
 *   node docs/sidecar/tests.mjs               everything (no window is shown)
 *   node docs/sidecar/tests.mjs --quiet       the 14 files that never launch Electron
 *
 * Playwright is not a problem: `scripts/render.mjs` and `tests/node/shim.test.mjs` and
 * `docs/sidecar/verify-preview.mjs` all call `chromium.launch()` headless.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const NODE_TESTS = path.join(ROOT, 'tests', 'node');

/** Files that spawn Electron and therefore show a window. Kept as a list, not a guess. */
const WINDOW_TESTS = new Set(['electron-ipc.test.mjs', 'electron-scaffold.test.mjs', 'screens.test.mjs', 'app-gate.test.mjs']);

const files = fs
  .readdirSync(NODE_TESTS)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort();
const windowed = files.filter((name) => WINDOW_TESTS.has(name));
const quiet = files.filter((name) => !WINDOW_TESTS.has(name));

const argv = process.argv.slice(2);
const withElectron = !argv.includes('--quiet');

if (argv.includes('--list')) {
  console.log(`quiet (${quiet.length}):`);
  for (const name of quiet) console.log(`  ${name}`);
  console.log(`window-spawning (${windowed.length}), ${withElectron ? 'included (window stays hidden)' : 'held back by --quiet'}:`);
  for (const name of windowed) console.log(`  ${name}`);
  process.exit(0);
}

const node = [path.join(NODE_TESTS), 'engine/test', 'schemas/test'];
const selected = withElectron ? node : [path.join(NODE_TESTS), 'engine/test', 'schemas/test'];
const nodeArgs = ['--test', '--test-concurrency=1'];

if (!withElectron) {
  // `node --test` takes directories; to exclude files we must name the quiet ones explicitly.
  nodeArgs.push(...quiet.map((name) => path.join(NODE_TESTS, name)), 'engine/test', 'schemas/test');
} else {
  nodeArgs.push(...selected);
}

console.log(`running ${withElectron ? 'all' : 'quiet'} node tests; window-spawning: ${withElectron ? 'included, hidden by SHELL_SELFTEST' : `held back by --quiet (${windowed.join(', ')})`}`);

const nodeRun = spawnSync(process.execPath, nodeArgs, { cwd: ROOT, stdio: 'inherit' });

if (nodeRun.status !== 0) {
  process.exit(nodeRun.status ?? 1);
}

const python = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'tests/python', '-v'], { cwd: ROOT, stdio: 'inherit' });
process.exit(python.status ?? 1);
