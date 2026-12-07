// SPDX-License-Identifier: MIT
/**
 * License metadata outside LICENSE (plan step oss WS2-T3, O5).
 *
 * A license that lives only in one file is a license a scanner cannot see. Two facts: the manifest declares the
 * license and the repository it belongs to, and every engine module opens with an SPDX line a tool can read.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPDX = 'SPDX-License-Identifier: MIT';

test('the manifest declares the license and where the project lives', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

  assert.equal(manifest.license, 'MIT');
  assert.match(manifest.repository.url, /pixu1980\/video-engine/);
  assert.match(manifest.bugs.url, /pixu1980\/video-engine/);
});

test('every engine module opens with an SPDX line a scanner can read', () => {
  const files = fs.readdirSync(path.join(ROOT, 'engine')).filter((name) => name.endsWith('.js'));

  assert.ok(files.length >= 8, 'the engine is more than one file: ' + files.length);

  const missing = files.filter((name) => {
    const head = fs.readFileSync(path.join(ROOT, 'engine', name), 'utf8').split('\n', 3).join('\n');

    return !head.includes(SPDX);
  });

  assert.deepEqual(missing, [], 'each of these needs the SPDX line in its first three lines');
});

test('the render entry keeps its shebang on line one and carries the SPDX line below it', () => {
  const head = fs.readFileSync(path.join(ROOT, 'scripts', 'render.mjs'), 'utf8').split('\n', 3);

  assert.equal(head[0], '#!/usr/bin/env node', 'a shebang is only a shebang on the first line');
  assert.equal(head[1], '// ' + SPDX);
});

test('LICENSE and NOTICE name both holders', () => {
  const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
  const notice = fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8');

  assert.match(license, /Copyright \(c\) 2026 fracabu/);
  assert.match(license, /Copyright \(c\) 2026 Emilian Opisu/);
  assert.match(notice, /derivative work of js-video-engine/);
  assert.match(notice, /Copyright \(c\) 2026 Emilian Opisu/);
});
