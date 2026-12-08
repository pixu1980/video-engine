// SPDX-License-Identifier: MIT
/**
 * The lawful-basis vocabulary has three homes and they must agree (privacy item F5).
 *
 * It lives in `brief.schema.json` (since the schema batch), in `source.schema.json` and in the fetcher's refusal
 * list. Two homes with no test is a dialect waiting to split: a seventh value added in one place is rejected at
 * write time by another, with a message that says nothing about which is right.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

test('the brief schema describes the same vocabulary the source schema requires', () => {
  const brief = read('schemas/brief.schema.json').$defs.source.properties.lawfulBasis.enum;
  const source = read('schemas/source.schema.json').properties.lawfulBasis.enum;

  assert.deepEqual(source, brief, 'the two schemas must not drift apart');
});

test('the fetcher refuses with the same list the schema enforces', () => {
  const fetcher = fs.readFileSync(path.join(ROOT, 'tools', 'fetch-source.mjs'), 'utf8');
  const listed = /const LAWFUL_BASES = \[([^\]]+)\]/.exec(fetcher)?.[1].match(/'([^']+)'/g)?.map((value) => value.slice(1, -1)) ?? [];
  const source = read('schemas/source.schema.json').properties.lawfulBasis.enum;

  assert.deepEqual(listed, source, 'the refusal message must name the values the schema accepts');
});

test('the vocabulary is recorded where a decision lives, not only in two arrays', () => {
  const adr = fs.readdirSync(path.join(ROOT, 'docs', 'adr')).filter((name) => /^015-/.test(name));

  assert.equal(adr.length, 1, 'one ADR for the vocabulary');
  const text = fs.readFileSync(path.join(ROOT, 'docs', 'adr', adr[0]), 'utf8');

  for (const value of read('schemas/source.schema.json').properties.lawfulBasis.enum) {
    assert.ok(text.includes(value), 'the ADR names ' + value);
  }
});
