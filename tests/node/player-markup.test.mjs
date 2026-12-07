/**
 * Player markup contract (plan step WS6-T2B).
 *
 * The play bar used to be inline styles written by engine/runtime.js. It is now markup in
 * engine/index.html and rules in engine/player.css, and the runtime only wires events. This test
 * holds the three halves together: no inline style comes back, the bar starts hidden so a still
 * render is unchanged, and the canvas is constrained only while playing.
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
const PAGE = fs.readFileSync(path.join(ROOT, 'engine', 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'engine', 'player.css'), 'utf8');

/** Collapse whitespace so a reformat does not fail the check. */
function normalize(css) {
  return css
    .replaceAll(/\/\*[\s\S]*?\*\//g, '')
    .replaceAll(/\s+/g, ' ')
    .replaceAll(/\s*([{};,])\s*/g, '$1')
    .trim();
}

test('the runtime writes no inline style and keeps no copy of the rules', () => {
  assert.doesNotMatch(RUNTIME, /\.style\.[a-zA-Z]+\s*=/, 'no element.style assignment');
  assert.doesNotMatch(RUNTIME, /cssText/, 'no cssText');
  assert.doesNotMatch(RUNTIME, /style="/, 'no style attribute in a template');
  assert.match(RUNTIME, /link\.href = 'player\.css'/);
});

test('the play bar is markup in the page and starts hidden', () => {
  assert.match(PAGE, /data-part="player" hidden/);
  assert.match(PAGE, /data-part="seek"/);
  assert.match(PAGE, /data-part="time"/);
  assert.match(PAGE, /player\.css/);
  assert.match(normalize(CSS), /\[data-part="player"\]\[hidden\]\{display: none;?\}/);
});

test('the canvas is constrained only while playing', () => {
  assert.match(normalize(CSS), /\[data-mode="play"\] \[data-part="stage"\]/);
  assert.doesNotMatch(normalize(CSS), /^\[data-part="stage"\]\{/);
  assert.match(RUNTIME, /doc\.body\.dataset\.mode = 'play'/);
});

test('a boot failure is text, not markup', () => {
  assert.doesNotMatch(RUNTIME, /innerHTML/);
  assert.match(RUNTIME, /panel\.textContent = message/);
  assert.match(normalize(CSS), /\[data-part="error"\]\{/);
});

test('the page holds no inline script and no inline style', () => {
  const free = PAGE.replaceAll(/<link[^>]*>/g, '');

  assert.doesNotMatch(free, /<style/i, 'no <style> block: style-src self blocks it');
  assert.doesNotMatch(free, /<script(?![^>]*\bsrc=)/i, 'every script has a src');
  assert.doesNotMatch(free, /\son[a-z]+=/i, 'no inline event handler attribute');
});

test('the seek input is labelled', () => {
  const label = PAGE.match(/<label[^>]*for="([^"]+)"/);

  assert.ok(label, 'a <label for> must point at the input');
  assert.match(PAGE, new RegExp('id="' + label[1] + '"'));
});
