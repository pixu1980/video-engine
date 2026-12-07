// SPDX-License-Identifier: MIT
/**
 * Dependency verification in CI (plan step security WS2-T5, S7).
 *
 * Two ecosystems, two tools, one rule: a high severity advisory fails the build. The gate reads the workflow and
 * the downloader so the claim "CI audits" cannot survive the step being deleted, and so the openverse download
 * boundaries cannot be softened without a test noticing.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CI = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
const OPENVERSE = fs.readFileSync(path.join(ROOT, 'tools', 'openverse.py'), 'utf8');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

test('the Node audit runs in CI and fails on a high advisory', () => {
  assert.match(CI, /^ {2}audit:$/m, 'a job named audit');
  assert.match(CI, /pnpm audit --audit-level=high/);
});

test('the Python audit runs in CI with a pinned tool', () => {
  assert.match(CI, /pip-audit==\d+\.\d+\.\d+/, 'the tool is pinned like every other dependency');
  assert.match(CI, /pip-audit -r requirements-dev\.txt --strict/);
});

test('the direct dependencies are exact pins and the lockfile is committed', () => {
  for (const [group, entries] of Object.entries({ dependencies: MANIFEST.dependencies, devDependencies: MANIFEST.devDependencies })) {
    for (const [name, spec] of Object.entries(entries)) {
      assert.match(spec, /^\d+\.\d+\.\d+$/, group + '.' + name + ' must be an exact pin, not ' + spec);
    }
  }

  assert.ok(fs.existsSync(path.join(ROOT, 'pnpm-lock.yaml')), 'the lockfile is the pin, so it travels with the code');
  assert.match(fs.readFileSync(path.join(ROOT, 'pnpm-lock.yaml'), 'utf8'), /integrity: sha512-/);
});

test('the openverse downloader refuses a wrong type and a body over the cap before writing', () => {
  assert.match(OPENVERSE, /MEDIA_TYPES = \{/);
  assert.match(OPENVERSE, /MAX_BYTES = 10 \* 1024 \* 1024/, 'the cap is ten megabytes, as the item asks');
  assert.match(OPENVERSE, /refused content type/, 'a page mistaken for a sound is the common case');
  assert.match(OPENVERSE, /refused size/);
  assert.match(OPENVERSE, /dest\.write_bytes\(body\)/, 'the destination is touched once, after the checks');
  assert.doesNotMatch(OPENVERSE, /dest\.write_bytes\(r\.read\(\)\)/, 'the unbounded read is gone');
});
