// SPDX-License-Identifier: MIT
/**
 * A source states its license and its lawful basis (privacy item F5, WS2-T3).
 *
 * Two moments, because one is not enough: the record is validated when it is written, and a brief is validated when
 * it is compiled. A record written before the rule existed would otherwise escape it forever, which is why the
 * second check reads the brief rather than the file on disk.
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
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'source.schema.json'), 'utf8'));

test('the source record requires a license and an enum basis, with no default', () => {
  assert.ok(SCHEMA.required.includes('license'), 'license is required');
  assert.ok(SCHEMA.required.includes('lawfulBasis'), 'lawfulBasis is required');
  assert.ok(Array.isArray(SCHEMA.properties.lawfulBasis.enum), 'an enum, so a value is chosen rather than invented');
  assert.equal(SCHEMA.properties.lawfulBasis.default, undefined, 'no default: a default is a legal claim made for a person');
  assert.equal(SCHEMA.properties.license.default, undefined);
});

test('the fetcher refuses without a license or a basis, before it reads the body', () => {
  const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'fetch-source.mjs'), 'https://example.test/page'], { cwd: ROOT, encoding: 'utf8' });

  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /--license is required/);

  const badBasis = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'fetch-source.mjs'), 'https://example.test/page', '--license', 'CC BY 4.0', '--lawful-basis', 'looks-fine'], { cwd: ROOT, encoding: 'utf8' });

  assert.notEqual(badBasis.status, 0);
  assert.match(badBasis.stderr, /--lawful-basis must be one of/);
});

test('a brief that cites a url without a basis or a license does not compile', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-basis-'));
  const spec = path.join(dir, 'brief.json');

  fs.writeFileSync(spec, JSON.stringify({
    slug: 'demo',
    goal: { topic: 'a topic' },
    sources: [{ id: 'one', title: 'A page', url: 'https://example.test/page' }],
    claims: [],
  }));

  try {
    const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'brief-compile.mjs'), spec, path.join(dir, 'brief.md')], { cwd: ROOT, encoding: 'utf8' });

    assert.notEqual(run.status, 0, 'a third-party source without a basis must not reach a render');
    assert.match(run.stderr + run.stdout, /lawfulBasis/);

    fs.writeFileSync(spec, JSON.stringify({
      slug: 'demo',
      goal: { topic: 'a topic' },
      sources: [{ id: 'one', title: 'A page', url: 'https://example.test/page', license: 'CC BY 4.0', lawfulBasis: 'cc-license' }],
      claims: [],
    }));

    const ok = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'brief-compile.mjs'), spec, path.join(dir, 'brief.md')], { cwd: ROOT, encoding: 'utf8' });

    assert.equal(ok.status, 0, ok.stderr + ok.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
