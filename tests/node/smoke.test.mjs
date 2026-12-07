/**
 * Smoke tests: the Python toolchain compiles, and one still frame renders.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PYTHON = process.env.PYTHON || 'python3';

test('every Python script compiles', () => {
  // What this test needs is a tree nobody is editing: compileall reads the sources, and a run that
  // overlaps an edit compiles a half-written file. The private cache is not the fix for that (the
  // earlier comment named the wrong cause). It stays because writing .pyc into the repo is noise, and
  // the mtime check in tests/run.mjs is what reports a run that overlapped an edit.
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-pyc-'));

  try {
    execFileSync(PYTHON, ['-m', 'compileall', '-q', 'scripts', 'tools'], {
      cwd: ROOT,
      stdio: 'pipe',
      env: { ...process.env, PYTHONPYCACHEPREFIX: cache },
    });
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('one still frame renders from the mindmap example', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-smoke-'));

  try {
    fs.copyFileSync(path.join(ROOT, 'examples', 'mindmap', 'scenes.js'), path.join(tmp, 'scenes.js'));
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'render.mjs'), tmp, '--still', '4', '--scale', '0.25'], {
      cwd: ROOT,
      stdio: 'pipe',
    });

    const files = fs.readdirSync(path.join(tmp, 'out', 'stills')).filter((f) => f.endsWith('.png') && f !== '_board.png');
    assert.ok(files.length >= 1, 'expected at least one still PNG');
    const size = fs.statSync(path.join(tmp, 'out', 'stills', files[0])).size;
    assert.ok(size > 1000, 'still PNG looks empty');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the runner runs both suites and reports a tree that moved', () => {
  const source = fs.readFileSync(path.join(ROOT, 'tests', 'run.mjs'), 'utf8');

  // A `&&` chain would hide pytest behind a red node suite; the runner must not have one.
  assert.doesNotMatch(source, /spawnSync\([^)]*\)\s*&&/, 'the runner does not chain the suites with a shell &&');
  assert.match(source, /statuses\.python = run\(PYTHON/, 'pytest always runs');
  assert.match(source, /movedBefore\(before, fingerprint\(\)\)/, 'the tree is fingerprinted before and after');
  assert.match(source, /this result is not a measurement/, 'a moved tree is named, not ignored');
});

test('the Python target version is pinned where the linter and CI read it', () => {
  const ruff = fs.readFileSync(path.join(ROOT, 'ruff.toml'), 'utf8');
  const ci = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');

  assert.match(ruff, /target-version = "py311"/, 'ruff parses with the oldest supported grammar');
  assert.match(ci, /python-version: '3\.11'/, 'CI runs the oldest supported interpreter');
});
