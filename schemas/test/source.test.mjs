/**
 * Source record contract (plan step WS7-T1, finding F12).
 *
 * One fetched source is data: url, title, fetchedAt, excerpt, hash, claims. The schema is closed, so
 * an unknown key is refused. tools/fetch-source.mjs (WS7-T2) writes this shape and nothing else.
 *
 * Run: node --test schemas/test/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../validate.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCHEMAS = path.resolve(DIR, '..');
const FIXTURES = path.join(SCHEMAS, 'fixtures');
const read = (name) => JSON.parse(fs.readFileSync(path.join(SCHEMAS, name), 'utf8'));
const readFixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8'));

const schema = read('source.schema.json');

test('a full record passes', () => {
  assert.deepEqual(validate(readFixture('source.record.json'), schema), []);
});

test('the eight required fields are the contract', () => {
  const minimal = readFixture('source.record.json');

  // Optional extras only: every required key stays, including the two a render cannot proceed without (F5).
  for (const key of ['contentType', 'finalUrl', 'status', 'note']) {
    delete minimal[key];
  }

  assert.deepEqual(validate(minimal, schema), []);

  for (const key of schema.required) {
    const broken = { ...minimal };

    delete broken[key];
    const errors = validate(broken, schema);

    assert.ok(errors.length > 0, key + ' must be required');
  }
});

test('an unknown key is refused, because the schema is closed', () => {
  const errors = validate(readFixture('source.invalid-key.json'), schema);

  assert.ok(errors.some((error) => error.includes('scrapedBy')), JSON.stringify(errors));
});

test('a hash must be a full sha256 in lowercase hex', () => {
  const errors = validate(readFixture('source.invalid-hash.json'), schema);

  assert.ok(errors.some((error) => error.includes('hash')), JSON.stringify(errors));
});

test('a relative URL and a date without a time are refused', () => {
  const record = readFixture('source.record.json');

  assert.ok(validate({ ...record, url: '/article' }, schema).length > 0);
  assert.ok(validate({ ...record, fetchedAt: '2026-12-06' }, schema).length > 0);
});

test('claims are refs to brief claims: text now, id when it exists', () => {
  const record = readFixture('source.record.json');
  const broken = { ...record, claims: [{ id: 'symlink-escape' }] };
  const errors = validate(broken, schema);

  assert.ok(errors.some((error) => error.includes('claims[0].text')), JSON.stringify(errors));
});

test('the source schema is reachable from the brief schema through $ref', () => {
  const brief = read('brief.schema.json');
  const documents = { 'source.schema.json': schema };
  const record = readFixture('source.record.json');
  const briefSpec = {
    slug: 'fixture',
    goal: { topic: 'provenance' },
    sources: [{ id: 's1', title: 'A source', url: record.url, fetchedAt: '2026-12-06', excerptHash: record.hash.slice(0, 16) }],
    claims: [{ id: 'c1', text: 'A claim', sourceId: 's1', status: 'verified' }],
  };

  assert.deepEqual(validate(briefSpec, brief, documents), []);
});
