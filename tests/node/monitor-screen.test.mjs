// SPDX-License-Identifier: MIT
/**
 * The monitor screen (plan WS4, the surface).
 *
 * Three properties a source-text gate can hold: the screen exists and is registered, it asks the IPC provider rather
 * than a URL (the renderer cannot fetch), and it adds no second live region. The table contract — a caption and a
 * scope on every cell — is asserted from the file, because a missing `scope` is invisible until a screen reader reads
 * the row aloud.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCREEN = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'screens', 'monitor.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'app.js'), 'utf8');

test('the screen is registered and reads over IPC, never over the network', () => {
  assert.match(APP, /import \* as monitor from '\.\/screens\/monitor\.js'/);
  assert.match(APP, /const SCREENS = \[monitor,/, 'the monitor is the first screen: the owner lands there');
  assert.match(SCREEN, /shell\.monitor\.state\(\)/, 'one provider, over IPC');
  assert.doesNotMatch(SCREEN, /\bfetch\(/, 'connect-src is none: a fetch cannot work here');
});

test('the table carries its own caption and a scope on every header', () => {
  assert.match(SCREEN, /el\('caption', \{ text: 'Sessions on this machine' \}\)/, 'the caption is the panel heading');
  assert.match(SCREEN, /scope: 'col'/);
  assert.match(SCREEN, /scope: 'row'/);
});

test('the screen adds no live region, and it says when the view is bounded', () => {
  assert.doesNotMatch(SCREEN, /aria-live/, 'the shell already announces the screen name');
  assert.match(SCREEN, /state\.truncated\.files/, 'the flag decides whether to say it');
  assert.match(SCREEN, /bounded/, 'and the sentence says so in words');
});

test('the state the screen reads is the shape the provider returns', () => {
  const provider = fs.readFileSync(path.join(ROOT, 'app', 'monitor-state.mjs'), 'utf8');

  for (const field of ['sessions', 'truncated']) {
    assert.ok(provider.includes(field), 'the provider returns ' + field);
  }

  assert.match(provider, /filesScanned/);
  assert.match(provider, /filesSkipped/);
});
