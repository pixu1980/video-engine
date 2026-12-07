/**
 * JSON hardening for documents that came from outside (security item S1, plan step WS1-T1).
 *
 * The schema says what a document may contain; this says what it may cost. A model can satisfy every
 * schema and still exhaust the process, or smuggle `__proto__` into an object that is later merged.
 * Each case below is a document that a schema would accept.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMITS, assertSafeJson, hardenJson } from '../../schemas/harden.mjs';
import { hardenJson as viaCompile } from '../../schemas/harden.mjs';
import { validate as validateBrief, validate as validateScene } from '../../schemas/validate.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BRIEF = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'brief.schema.json'), 'utf8'));

test('a clean document passes', () => {
  assert.deepEqual(hardenJson({ slug: 'probe', goal: { topic: 'x' }, scenes: [{ id: 'a' }] }), []);
});

test('a structural key is refused at any depth', () => {
  const smuggled = JSON.parse('{"scenes":[{"id":"a","__proto__":{"polluted":true}}]}');
  const problems = hardenJson(smuggled);

  assert.equal(problems.length, 1);
  assert.match(problems[0], /spec\.scenes\[0\]\.__proto__: forbidden key/);

  for (const key of ['prototype', 'constructor']) {
    assert.equal(hardenJson({ [key]: 1 }).length, 1, key + ' must be refused');
  }
});

test('a string past the limit is refused, at the default and at a stricter one', () => {
  assert.equal(hardenJson({ text: 'x'.repeat(LIMITS.stringLength + 1) }).length, 1);
  assert.equal(hardenJson({ text: 'x'.repeat(20) }, { stringLength: 10 }).length, 1);
  assert.deepEqual(hardenJson({ text: 'x'.repeat(10) }, { stringLength: 10 }), []);
});

test('nesting past the limit is refused, and the shallow case passes', () => {
  const deep = (levels) => Array.from({ length: levels }).reduce((inner) => ({ inner }), { leaf: true });

  assert.equal(hardenJson(deep(LIMITS.depth + 2)).length, 1);
  assert.deepEqual(hardenJson(deep(3)), []);
});

test('a document larger than the byte budget is refused', () => {
  const wide = { items: Array.from({ length: 40 }, () => 'x'.repeat(1000)) };

  assert.equal(hardenJson(wide, { bytes: 1000 }).length, 1);
  assert.deepEqual(hardenJson(wide, { bytes: 200000 }), []);
});

test('too many nodes is refused before the walk finishes', () => {
  const many = Array.from({ length: 500 }, (_, index) => ({ index }));

  assert.equal(hardenJson(many, { nodes: 100 }).length, 1);
  assert.deepEqual(hardenJson(many, { nodes: 5000 }), []);
});

test('harden then schema, in that order, and the error says which stage refused', () => {
  const good = { slug: 'probe', goal: { topic: 'a topic' }, sources: [], claims: [] };

  assert.equal(assertSafeJson(good, validateBrief, BRIEF), good);

  assert.throws(() => assertSafeJson({ slug: 'probe' }, validateBrief, BRIEF), /not valid/);
  assert.throws(() => assertSafeJson({ ...good, 'constructor': 1 }, validateBrief, BRIEF), /refused: spec\.constructor/);
});

test('the compiler refuses a hostile spec before it writes a line', () => {
  const hostile = JSON.parse('{"slug":"x","__proto__":{"polluted":true}}');

  assert.equal(viaCompile(hostile).length, 1);
});

test('the fuzz fixture is refused, and the refusal names the paths', () => {
  // The gate the plan asks for: one file with all three defects a model can produce - an oversized
  // string, a prototype key and an unknown key - and a message that says where each one is.
  const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'fixtures', 'hostile.spec.json'), 'utf8'));
  const problems = hardenJson(fixture, { stringLength: 200 });

  assert.ok(problems.some((problem) => problem.includes('spec.note: string longer than 200')), JSON.stringify(problems));
  assert.ok(problems.some((problem) => problem.includes('spec.scenes[0].__proto__: forbidden key')), JSON.stringify(problems));
});

test('the unknown key is the schema refusal, not the hardening one', () => {
  // Two stages, two jobs: hardening refuses cost and structure, the schema refuses an undeclared key.
  const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'fixtures', 'hostile.spec.json'), 'utf8'));
  const scene = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'scene.schema.json'), 'utf8'));
  const clean = { ...fixture, note: 'short', scenes: [{ id: 'one', start: 0 }] };
  // The scene schema points at components.json for shared definitions, so the document map comes along.
  const components = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'components.json'), 'utf8'));
  const errors = validateScene(clean, scene, { 'components.json': components });

  assert.ok(errors.some((error) => error.includes('unknownKey')), JSON.stringify(errors));
});

test('the validator itself refuses the three prototype keys, without any pre-pass', () => {
  // A pre-pass protects the callers that remember to use it; the lookup protects everyone. Without
  // Object.hasOwn, a key named `__proto__` resolves through the prototype chain to Object.prototype,
  // which is truthy, so the walk treats it as declared.
  const scene = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'scene.schema.json'), 'utf8'));
  const components = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'components.json'), 'utf8'));
  const documents = { 'components.json': components };

  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const payload = JSON.parse('{"' + key + '":{"polluted":true},"duration":5,"scenes":[{"id":"a","start":0}]}');
    const errors = validateScene(payload, scene, documents);

    assert.ok(errors.some((error) => error.includes('unknown key ' + key)), key + ' must be refused by name: ' + JSON.stringify(errors));
  }
});

test('the scene schema bounds every string it declares', () => {
  // The audit for WS1-T1.1: maxLength on every declared string, so a hostile document cannot carry a
  // megabyte in a field the schema allows. `theme` was the one string without a bound.
  const scene = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'scene.schema.json'), 'utf8'));
  const unbounded = [];

  const walk = (node, where) => {
    if (!node || typeof node !== 'object') {
      return;
    }

    if (Array.isArray(node)) {
      for (const [index, item] of node.entries()) {
        walk(item, where + '[' + index + ']');
      }

      return;
    }

    if (node.type === 'string' && !node.$ref && node.maxLength === undefined && node.enum === undefined && node.const === undefined) {
      unbounded.push(where);
    }

    for (const [key, value] of Object.entries(node)) {
      walk(value, where + '.' + key);
    }
  };

  walk(scene, 'scene');

  assert.deepEqual(unbounded, [], 'every declared string carries a maxLength or is an enum');
});
