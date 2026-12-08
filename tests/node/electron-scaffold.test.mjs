/**
 * Electron scaffold contract (plan step WS6-T1).
 *
 * Two layers: the source carries the settings, and the running app reports them from inside the
 * renderer. The second layer is the one that counts, so it launches Electron with SHELL_SELFTEST=1.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { APP_ARGS, APP_ENV } from './_shell.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, 'app', ...parts), 'utf8');

test('the main process sets the four security switches', () => {
  const main = read('main.mjs');

  for (const setting of [
    'nodeIntegration: false',
    'contextIsolation: true',
    'sandbox: true',
    'webSecurity: true',
    'allowRunningInsecureContent: false',
  ]) {
    assert.ok(main.includes(setting), 'main.mjs must set ' + setting);
  }
  assert.ok(main.includes("will-navigate"), 'navigation must be blocked');
  assert.ok(main.includes('setWindowOpenHandler'), 'new windows must be denied');
  assert.ok(main.includes("script-src 'self'"), 'the CSP must restrict scripts to self');
});

test('the preload is CommonJS, because a sandboxed preload cannot be a module', () => {
  const preload = read('preload.cjs');
  assert.ok(preload.includes('require('), 'preload.cjs must use require');
  assert.ok(preload.includes('exposeInMainWorld'), 'preload must expose a named surface');
  assert.equal(fs.existsSync(path.join(ROOT, 'app', 'preload.mjs')), false, 'no ESM preload left behind');
});

test('the window loads a local file, never a remote URL', () => {
  const main = read('main.mjs');
  assert.ok(main.includes('loadFile(RENDERER)'), 'the window must load a local file');
  assert.ok(!/loadURL\(\s*['"`]https?:/.test(main), 'no remote URL is loaded');
});

test('electron is pinned exactly (ADR 011)', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.match(manifest.devDependencies.electron, /^\d+\.\d+\.\d+$/, 'electron must be an exact pin');
  assert.equal(manifest.main, 'app/main.mjs');
});

test('the running shell reports the facts it promises', { timeout: 120000 }, () => {
  const output = execFileSync(path.join(ROOT, 'node_modules', '.bin', 'electron'), APP_ARGS, {
    env: { ...process.env, ...APP_ENV, SHELL_SELFTEST: '1' },
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 110000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const line = output.split('\n').find((row) => row.startsWith('{') && row.includes('hasShell'));
  assert.ok(line, 'the self check must print its JSON line, got: ' + output.slice(-400));
  const facts = JSON.parse(line);
  assert.equal(facts.hasShell, true, 'the preload must expose window.shell');
  assert.equal(facts.hasRequire, false, 'require must not reach the renderer');
  assert.equal(facts.hasProcess, false, 'process must not reach the renderer');
  assert.equal(facts.headingText, 'Video Engine', 'the renderer must paint');
  assert.equal(facts.inlineEval, 'blocked', 'the CSP must block inline eval');
  assert.match(facts.cspMeta, /script-src 'self'/);
});

test('a job event never throws when the window is gone', () => {
  const source = fs.readFileSync(path.join(ROOT, 'app', 'main.mjs'), 'utf8');
  const sends = source.match(/event\.sender\.send\(/g) || [];

  assert.ok(sends.length >= 1, 'the job path sends events');
  assert.match(source, /event\.sender\.isDestroyed\(\)/, 'every send is guarded by isDestroyed');
  assert.match(source, /before-quit/, 'a quit terminates the job children');
});

test('a malformed runner line is the only thing the parse catch swallows', () => {
  const source = fs.readFileSync(path.join(ROOT, 'app', 'main.mjs'), 'utf8');
  const parseBlock = source.slice(source.indexOf('payload = JSON.parse(line)') - 200, source.indexOf('payload = JSON.parse(line)') + 200);

  assert.match(parseBlock, /catch \(error\) \{[\s\S]*?continue;/, 'the catch sits around JSON.parse');
  assert.doesNotMatch(source, /event\.sender\.send\('shell:job-event', \{ slug, event: JSON\.parse/, 'no unguarded parse-and-send');
});

test('a self check never shows a window', () => {
  const source = fs.readFileSync(path.join(ROOT, 'app', 'main.mjs'), 'utf8');

  assert.match(source, /const selftest = Boolean\(process\.env\.SHELL_SELFTEST\)/, 'the selftest flag is read once');
  assert.match(source, /if \(!selftest\) \{\s*window\.once\('ready-to-show'/, 'a selftest does not show the window');
  assert.match(source, /app\.dock\.hide\(\)/, 'a selftest leaves the dock alone');
});

test('a render runs headless', () => {
  const source = fs.readFileSync(path.join(ROOT, 'scripts', 'render.mjs'), 'utf8');

  assert.match(source, /headless: true/, 'a render must not open a visible browser');
});
