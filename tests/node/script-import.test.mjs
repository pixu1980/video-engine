/**
 * Script import contract (plan step WS4-T2, FIX-2 from the sidecar review 2026-12-06T1340Z).
 *
 * The gate the plan asks for is byte stability on the shipped example:
 * script.txt -> spec -> script.txt must not change a byte.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { compileScript } from '../../tools/script-compile.mjs';
import { importScript } from '../../tools/script-import.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EXAMPLE = path.join(ROOT, 'examples', 'rulemcp-promo-en', 'script.txt');

test('a run of the shipped example is byte-stable through import and compile', () => {
  const original = fs.readFileSync(EXAMPLE, 'utf8');
  const { spec, warnings } = importScript(original);
  assert.deepEqual(warnings, []);
  const { text } = compileScript(spec);
  assert.equal(text, original);
});

test('the pause markers split blocks the way tts_edge.py does', () => {
  const { spec } = importScript('One.\n[pause 0.6]\nTwo.\n');
  assert.deepEqual(spec.blocks, [
    { kind: 'speech', text: 'One.' },
    { kind: 'pause', seconds: 0.6 },
    { kind: 'speech', text: 'Two.' },
  ]);
});

test('a nested language tag becomes a block language', () => {
  const { spec } = importScript('[en]She works.[/en]\n');
  assert.deepEqual(spec.blocks, [{ kind: 'speech', language: 'en', text: 'She works.' }]);
});

test('a voice tag becomes a block voice', () => {
  const { spec } = importScript('[voice:it-IT-DiegoNeural]Ciao.[/voice]\n');
  assert.deepEqual(spec.blocks, [{ kind: 'speech', voice: 'it-IT-DiegoNeural', text: 'Ciao.' }]);
});

test('an empty script is rejected', () => {
  assert.throws(() => importScript('   \n\n'), /no block/);
});
