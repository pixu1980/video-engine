// SPDX-License-Identifier: MIT
/**
 * Decision reachability (plan step oss WS2-T4, O6).
 *
 * A decision nobody can find is a decision nobody follows. The folder is the source of truth and the index is
 * the way in, so the index must name every file. This is the same drift `plan-sync` catches for plan files: two
 * ADRs written on the same night were missing from the index, because the generator that writes it answers from
 * a cache.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ADR_DIR = path.join(ROOT, 'docs', 'adr');
const INDEX = fs.readFileSync(path.join(ADR_DIR, 'ADR.md'), 'utf8');
const FILES = fs.readdirSync(ADR_DIR).filter((name) => /^\d{3}-.+\.md$/.test(name));

test('every ADR file appears in the index', () => {
  const missing = FILES.filter((name) => !INDEX.includes('(' + name + ')'));

  assert.deepEqual(missing, [], 'an ADR missing from ADR.md is a decision nobody can reach');
});

test('the index names no ADR that does not exist', () => {
  const linked = [...INDEX.matchAll(/\]\((\d{3}-[^)]+\.md)\)/g)].map((match) => match[1]);
  const invented = linked.filter((name) => !FILES.includes(name));

  assert.deepEqual(invented, [], 'a broken link in the index is the same failure in the other direction');
});

test('the ADR numbers are unique and start at 001', () => {
  const numbers = FILES.map((name) => Number(name.slice(0, 3))).sort((left, right) => left - right);

  assert.equal(numbers[0], 1, 'numbering starts at 001');
  assert.equal(new Set(numbers).size, numbers.length, 'two decisions cannot share a number');
});

test('GOVERNANCE names the ADR folder and the review rule, and the docs link to it', () => {
  const governance = fs.readFileSync(path.join(ROOT, 'GOVERNANCE.md'), 'utf8');

  assert.match(governance, /docs\/adr/);
  assert.match(governance, /maintainer reviews the pull request/);
  assert.match(governance, /There is no funding program/, 'O7 shares this file: the funding rule is stated, not implied');
  assert.match(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), /\(GOVERNANCE\.md\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'CONTRIBUTING.md'), 'utf8'), /docs\/adr/);
});
