// SPDX-License-Identifier: MIT
/**
 * The nav and shell contract (plan step WS3, finding U3).
 *
 * `disabled` marked the active screen, which removed it from the tab order and read as unavailable. The contract is a
 * set of assertions about the two files that carry it, so a refactor that drops one of them fails here instead of in a
 * screen reader: exactly one `aria-current="page"`, no `disabled` anywhere, one skip link first in the body, one live
 * region, one focusable main region, and a focus ring that exists in the layer a component cannot overwrite.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'index.html'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'app.js'), 'utf8');
const UTILITIES = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'styles', '_utilities.css'), 'utf8');

test('the active screen is marked with aria-current, and nothing is disabled', () => {
  assert.match(APP, /setAttribute\('aria-current', 'page'\)/, 'the active screen is marked');
  assert.match(APP, /removeAttribute\('aria-current'\)/, 'and unmarked when it changes');
  assert.doesNotMatch(APP, /\.disabled\s*=/, 'the current item must stay focusable');
  assert.doesNotMatch(HTML, /\sdisabled\b/, 'no control ships disabled');
});

test('every nav button names the region it controls, and the region can take focus', () => {
  assert.match(APP, /'aria-controls': 'screen'/);
  assert.match(HTML, /<main id="screen" data-part="main" tabindex="-1">/, 'a programmatic focus target, not a control');
  assert.match(HTML, /<a href="#screen" data-part="skip-link">/, 'the skip link targets the region');
});

test('the skip link is the first focusable element, and the change is announced once', () => {
  const body = HTML.slice(HTML.indexOf('<body'));
  const firstFocusable = /<(a|button|input|select|textarea)[\s>]/.exec(body)?.[0] ?? '';

  assert.match(firstFocusable, /<a/, 'the first focusable element is the skip link, not a nav button');
  assert.match(HTML, /data-part="screen-name" aria-live="polite"/, 'one live region, on the screen name');
  assert.equal((HTML.match(/aria-live=/g) ?? []).length, 1, 'a second live region announces twice');
  assert.match(APP, /main\.focus\(\)/, 'focus moves to the region, not to its heading');
});

test('the focus ring exists, uses the accent token, and is two pixels offset', () => {
  assert.match(UTILITIES, /:focus-visible\s*\{[\s\S]*?outline:\s*2px solid var\(--acc\)/, 'the ring paints from a token');
  assert.match(UTILITIES, /:focus-visible\s*\{[\s\S]*?outline-offset:\s*2px/);
});

test('no disabled state survives on the nav: nothing sets it, and no rule styles it', () => {
  const APP = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'app.js'), 'utf8');
  const PANELS = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'styles', '_components-panels.css'), 'utf8');

  // The comment above the nav explains why `disabled` was wrong; the code must not touch it, so match the calls.
  assert.doesNotMatch(APP, /\.disabled\s*=|Attribute\('disabled'/, 'the shell never touches a disabled attribute');
  assert.doesNotMatch(PANELS, /button:disabled/, 'and no rule styles a state nobody produces');
});
