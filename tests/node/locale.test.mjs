// SPDX-License-Identifier: MIT
/**
 * Locale and fonts belong to the video, not to the machine (architect item F9, sub-items 11.1 and 11.2).
 *
 * The engine used to format counters with a hardcoded `it-IT` and the contact sheet used to assume a Windows font
 * path. Both are host coupling: the same scenes.js rendered on two machines should differ in nothing but the face
 * a font name resolves to.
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
const SHAPES = fs.readFileSync(path.join(ROOT, 'engine', 'shapes.js'), 'utf8');
const SHEET = fs.readFileSync(path.join(ROOT, 'scripts', 'contact_sheet.py'), 'utf8');

test('defineVideo accepts a locale, and the scene state carries it', () => {
  assert.match(RUNTIME, /^\s+locale: undefined,$/m, 'the default is undefined, which keeps the golden frames as drawn');
  assert.match(RUNTIME, /^\s+locale: V\.locale,$/m, 'the scene sees the video locale');
});

test('the counter formats with the video locale, and falls back to the historical default', () => {
  assert.match(SHAPES, /toLocaleString\(o\.locale \|\| S\.locale \|\| 'it-IT'\)/, 'per-element, then per-video, then the old default');
  assert.doesNotMatch(SHAPES, /toLocaleString\('it-IT'\)/, 'the hardcoded call is gone');
});

test('the contact sheet probes a candidate list per platform', () => {
  assert.match(SHEET, /FONT_CANDIDATES = \{/);
  for (const platform of ['win32', 'darwin', 'linux']) {
    assert.ok(SHEET.includes('"' + platform + '": ['), 'a candidate list for ' + platform);
  }

  assert.match(SHEET, /def probe_font\(\)/);
  assert.match(SHEET, /font = probe_font\(\)/, 'the call site uses the probe');
  assert.doesNotMatch(SHEET, /C:\/Windows\/Fonts\/consola\.ttf"\)\.exists\(\)/, 'no unconditional Windows assumption');
});

test('the render job runs on Linux and macOS, which is what makes the claim checkable', () => {
  const ci = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');

  assert.match(ci, /os: \[ubuntu-latest, macos-latest\]/);
  assert.match(ci, /runs-on: \$\{\{ matrix\.os \}\}/);
});
