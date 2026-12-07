/**
 * Script compiler contract (plan step WS4-T2, FIX-2 from the sidecar review 2026-12-06T1340Z).
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { compileScript } from '../../tools/script-compile.mjs';

const validSpec = () => ({
  language: 'it-IT',
  voice: 'it-IT-IsabellaNeural',
  rate: '+6%',
  blocks: [
    { kind: 'speech', text: 'Prima battuta.', cues: [{ id: 'hook', phrase: 'Prima battuta' }] },
    { kind: 'pause', seconds: 1.5 },
    { kind: 'speech', text: 'She works.', language: 'en' },
    { kind: 'speech', text: 'Seconda battuta.', voice: 'it-IT-DiegoNeural' },
  ],
});

test('a valid spec compiles to the markup tts_edge.py reads', () => {
  const { text, warnings } = compileScript(validSpec());
  assert.equal(
    text,
    'Prima battuta.\n[pause 1.5]\n[en]She works.[/en]\n[voice:it-IT-DiegoNeural]Seconda battuta.[/voice]\n',
  );
  assert.deepEqual(warnings, []);
});

test('blocks are joined with one newline, because a blank line means extra silence', () => {
  const { text } = compileScript(validSpec());
  assert.ok(!text.includes('\n\n'), 'no blank line between blocks');
});

test('an unknown block kind is rejected with its path', () => {
  const spec = validSpec();
  spec.blocks[1] = { kind: 'silence', seconds: 1 };
  assert.throws(
    () => compileScript(spec),
    (error) => {
      assert.ok(Array.isArray(error.errors));
      assert.ok(error.errors.includes('blocks[1].kind: must be speech or pause'), error.errors.join(' | '));

      return true;
    },
  );
});

test('an unknown key is rejected with its path', () => {
  const spec = validSpec();
  spec.blocks[0].bogus = 1;
  assert.throws(
    () => compileScript(spec),
    (error) => {
      assert.ok(error.errors.includes('blocks[0]: unknown key bogus'), error.errors.join(' | '));

      return true;
    },
  );
});

test('a pause shorter than the minimum is rejected', () => {
  const spec = validSpec();
  spec.blocks[1] = { kind: 'pause', seconds: 0 };
  assert.throws(() => compileScript(spec), /blocks\[1\]\.seconds/);
});

test('a per-block rate is warned, because tts_edge.py applies one rate to the file', () => {
  const spec = validSpec();
  spec.blocks[0].rate = '-10%';
  const { warnings } = compileScript(spec);
  assert.ok(warnings.some((warning) => warning.includes('blocks[0]: rate -10% ignored')));
});
