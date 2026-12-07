/**
 * Entry-point guard (fix found on 2026-12-07).
 *
 * Every tool in this repository runs its body only when it is the program the user started:
 * `if (isMain(import.meta.url))`. The comparison used to be
 * `path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)`, which is false whenever the two sides
 * spell the same file differently — on macOS `/var/...` through the shell and `/private/var/...` through the
 * loader. The body then never ran, the tool exited 0 with no output, and it looked like it had worked.
 *
 * These tests start a real tool through a temporary path, which is the shape that broke.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('isMain is true for a module started through a temporary path', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-entry-'));
  const script = path.join(dir, 'probe.mjs');

  fs.writeFileSync(script, [
    "import { isMain } from '" + path.join(ROOT, 'app', 'entry.mjs') + "';",
    'console.log(isMain(import.meta.url) ? "main" : "imported");',
    '',
  ].join('\n'));

  try {
    // The path as mkdtemp spells it. On macOS the loader may resolve it through /private, which is exactly
    // the disagreement the guard has to survive.
    const run = spawnSync(process.execPath, [script], { encoding: 'utf8' });

    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout.trim(), 'main', 'a script started this way is the entry point');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a tool started through a temporary path still runs its body', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-entry-'));

  // The same layout the repository has, so the tool's relative import of the guard resolves.
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.mkdirSync(path.join(dir, 'app'));
  fs.copyFileSync(path.join(ROOT, 'app', 'entry.mjs'), path.join(dir, 'app', 'entry.mjs'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"scratch","version":"0.1.0"}\n');

  const tool = path.join(dir, 'tools', 'changelog.mjs');

  fs.copyFileSync(path.join(ROOT, 'tools', 'changelog.mjs'), tool);

  try {
    // No arguments: the body answers with usage and exit 2. Before the fix the body never ran and the tool
    // exited 0 in silence, which a caller reads as success.
    const run = spawnSync(process.execPath, [tool], { encoding: 'utf8' });

    assert.equal(run.status, 2, 'the body runs and refuses an empty call: ' + run.stdout + run.stderr);
    assert.match(run.stderr, /usage: node tools\/changelog\.mjs/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('every tool still runs when its path arrives through a symlink', () => {
  // The shape that broke the first refactor: the guard compared `path.resolve(argv[1])` with
  // `fileURLToPath(import.meta.url)`, which disagree whenever the path is spelled through a link. Each tool is
  // started through a symlinked directory here, so a wrong import depth or a reintroduced comparison shows up
  // in this run instead of in the owner's terminal.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-entry-'));
  const link = path.join(dir, 'repo');

  fs.symlinkSync(ROOT, link);

  const tools = ['tools/script-import.mjs', 'tools/brief-compile.mjs', 'tools/voices.mjs', 'tools/fetch-source.mjs',
    'tools/script-compile.mjs', 'scripts/qa-report.mjs', 'scripts/jobrun.mjs'];
  const silent = [];

  try {
    for (const tool of tools) {
      const run = spawnSync(process.execPath, [path.join(link, tool)], { cwd: dir, encoding: 'utf8' });

      // Every one of these answers something when called with no arguments: usage, a refusal, or a list.
      // A silent zero-exit is the failure mode this test exists for.
      const moduleError = /ERR_MODULE_NOT_FOUND|Cannot find module/.test(run.stderr);

      if (moduleError) {
        silent.push(tool + ' -> module graph broken: ' + run.stderr.split('\n')[0]);
      } else if (!run.stdout.trim() && !run.stderr.trim()) {
        silent.push(tool + ' -> exit ' + run.status + ', no output');
      }
    }

    assert.deepEqual(silent, [], 'a tool that cannot resolve its imports, or prints nothing and exits 0, never ran its body');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('no tool keeps the old comparison', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(rel);
      } else if (entry.name.endsWith('.mjs') && !rel.startsWith('tests/')) {
        const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');

        if (/path\.resolve\(process\.argv\[1\]\)\s*===\s*fileURLToPath/.test(text)) {
          offenders.push(rel);
        }
      }
    }
  };

  walk('tools');
  walk('scripts');
  walk('schemas');

  assert.deepEqual(offenders, [], 'use isMain(import.meta.url) from app/entry.mjs');
});
