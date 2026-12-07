// SPDX-License-Identifier: MIT
/**
 * The trust boundary document (plan step security WS3-T1, S10).
 *
 * A boundary that is described but not enforced is a wish. The gate checks two things: every entry point the
 * document names exists in the repository, and the document names the wrapper that actually enforces the fetched
 * text rule, so the prose cannot drift from the code that makes it true.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOC = fs.readFileSync(path.join(ROOT, 'docs', 'contracts', 'trust-boundaries.md'), 'utf8');

test('every path the document names exists', () => {
  const named = [...DOC.matchAll(/`((?:app|tools|scripts|schemas|dashboard|engine)\/[^`\s]+\.(?:mjs|cjs|js|py|json))`/g)]
    .map((match) => match[1].replace(/:\d+(-\d+)?$/, '').replace(/:\d+$/, ''));
  const missing = [...new Set(named)].filter((file) => !fs.existsSync(path.join(ROOT, file)));

  assert.deepEqual(missing, [], 'a boundary naming a file that does not exist is a boundary nobody checked');
  assert.ok(named.length >= 5, 'the document names the components it talks about: ' + named.length);
});

test('the fetched text boundary names the wrapper and the rule that enforces it', () => {
  assert.match(DOC, /tools\/source-prompt\.mjs/);
  assert.match(DOC, /<source url sha256 fetched>/, 'the wrapper is the boundary, so it is written out');
  assert.match(DOC, /DENIED_FIELDS/);
  assert.match(DOC, /YYYY-MM-DDTHH:MM:SSZ/, 'the timestamp shape is part of the rule, not a detail');
  assert.match(DOC, /sourceBlock` composes and does not validate/, 'the document says what the function does not do');
});

test('the document is reachable from the two files a reader starts with', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), /trust-boundaries/);
  assert.match(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8'), /trust-boundaries/);
});
