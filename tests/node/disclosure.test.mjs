// SPDX-License-Identifier: MIT
/**
 * The synthetic-media disclosure (privacy item F4, ADR 006).
 *
 * The decision asks for a note on by default, drawn through the overlays stack, about the material and not about
 * the people. The gate reads the runtime for the three properties a still cannot prove on its own: the default is
 * on, `false` turns it off, and the note is drawn after the scenes so nothing can cover it.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RUNTIME = fs.readFileSync(path.join(ROOT, 'engine', 'runtime.js'), 'utf8');

test('the disclosure is on by default and takes a string or false', () => {
  assert.match(RUNTIME, /^\s+disclosure: true,$/m, 'ADR 006 says on by default');
  assert.match(RUNTIME, /V\.disclosure === false/, 'an explicit off');
  assert.match(RUNTIME, /typeof V\.disclosure === 'string'/, 'a project can write its own line');
});

test('the note is drawn after the scenes, so no scene can cover it', () => {
  const draw = RUNTIME.indexOf('drawDisclosure(ctx, mkS(t, null));');
  const overlays = RUNTIME.indexOf('for (const o of V.overlays) {');

  assert.ok(draw > 0, 'the note is drawn');
  assert.ok(draw < overlays, 'scenes first, then the note, then the project overlays');
});

test('the text names the material, not the people', () => {
  const body = RUNTIME.slice(RUNTIME.indexOf('function drawDisclosure'), RUNTIME.indexOf('/** The scene state object'));

  assert.match(body, /Voce sintetica · scene generate/, 'the default line says what is synthetic');
  assert.doesNotMatch(body, /made by|created by|author|\bfrom [A-Z]/, 'the note is not an authorship claim');
});

test('the note is static, and it sits inside the frame', () => {
  const body = RUNTIME.slice(RUNTIME.indexOf('function drawDisclosure'), RUNTIME.indexOf('/** The scene state object'));

  assert.doesNotMatch(body, /\bS\.pr\(|ease\(|lerp\(/, 'a still is one frame of a static note, not of an animation');
  assert.match(body, /const x = V\.width - margin - width;/, 'computed from the frame width');
  assert.match(body, /const y = V\.height - margin - height;/, 'and the frame height, so no crop can clip it');
});
