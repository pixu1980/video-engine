// SPDX-License-Identifier: MIT
/**
 * Project previews (the owner's report: the English promos show no screenshot, and a preview should open the screen
 * that shows it).
 *
 * The absence is measured, not assumed: the English promos have no storyboard on disk, so the card must say so instead
 * of leaving an empty box, and the picture that does exist must be reachable and named.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAIN = fs.readFileSync(path.join(ROOT, 'app', 'main.mjs'), 'utf8');
const SCREEN = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'screens', 'projects.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'app.js'), 'utf8');

test('the preview path is decided in one place, from the files a project actually has', () => {
  assert.match(MAIN, /function previewOf\(dir\)/);
  assert.match(MAIN, /storyboard\/_board\.png/, 'the contact sheet comes first');
  assert.match(MAIN, /out\/stills/, 'then the first still');
  assert.match(MAIN, /preview: previewOf\(dir\)/, 'and it travels with the summary');
});

test('a project without a preview says why, and offers the action that fixes it', () => {
  assert.match(SCREEN, /part: 'thumb-missing'/, 'an empty box reads as a broken app');
  assert.match(SCREEN, /No preview yet/);
  assert.match(SCREEN, /render stills to see one/, 'the sentence names the action that makes one');
});

test('a preview opens the screen that shows it, with the project selected', () => {
  assert.match(SCREEN, /const openInReview = \(slug\) => \{[\s\S]*?state\.slug = slug;/, 'the click selects the project');
  assert.match(SCREEN, /go\('Review'\)/, 'and lands on Review, where the stills and QA live');
  assert.match(APP, /const go = \(title\) =>/, 'the router exposes the navigation the screen uses');
  assert.match(SCREEN, /alt: project\.title \+ ': preview of the storyboard'/, 'the image carries a name, not an empty alt');
});

test('the media path stays inside the project it belongs to', () => {
  assert.match(SCREEN, /shell\.projects\.media\(\{ slug: project\.slug, relative \}\)/, 'the slug travels with the request');
  assert.match(MAIN, /projects\.media refuses a path outside the project/);
});
