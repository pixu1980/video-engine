// SPDX-License-Identifier: MIT
/**
 * The synthetic-media disclosure (privacy item F4, ADR 006).
 *
 * The first version of this gate checked order and geometry, and passed while the note was illegible on the light
 * theme: `globalAlpha = 0.72` multiplied by `rgba(0,0,0,0.55)` is an effective 0.396, which is 16.9:1 on a dark
 * theme and 3.1:1 on a light one. A hash moves the same either way. So this file reads the five constants out of the
 * runtime and computes the contrast against every theme background, which is the assertion that would have caught it.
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
const THEMES = path.join(ROOT, 'engine', 'themes');

/** One number or string constant from the runtime source. */
function constant(name) {
  const match = new RegExp('const ' + name + " = ('[^']*'|[0-9.]+);").exec(RUNTIME);

  assert.ok(match, name + ' must be declared as a literal the gate can read');

  const raw = match[1];

  return raw.startsWith("'") ? raw.slice(1, -1) : Number(raw);
}

/** sRGB channel, gamma-correct per the WCAG definition. */
function channel(value) {
  const raw = value / 255;

  return raw <= 0.03928 ? raw / 12.92 : ((raw + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance of a colour given as [r, g, b]. */
function luma([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** The ratio between two luminance values, as WCAG defines it. */
function ratio(one, other) {
  const [bright, dark] = [one, other].sort((left, right) => right - left);

  return (bright + 0.05) / (dark + 0.05);
}

/** `#rrggbb` to channels. */
function rgbOf(hex) {
  const value = hex.replace('#', '');

  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
}

/** The plate over a background: one alpha, composited once. */
function plateOver(background, plate) {
  const alpha = Number(/[\d.]+\)$/.exec(plate)[0].slice(0, -1));

  return background.map((part) => part * (1 - alpha));
}

test('the disclosure is on by default and takes a string or false', () => {
  assert.match(RUNTIME, /^\s+disclosure: true,$/m, 'ADR 006 says on by default');
  assert.match(RUNTIME, /V\.disclosure === false/, 'an explicit off');
  assert.match(RUNTIME, /typeof V\.disclosure === 'string'/, 'a project can write its own line');
});

test('the note is drawn after the scenes, so no scene can cover it', () => {
  const draw = RUNTIME.indexOf('drawDisclosure(ctx, mkS(t, null));');
  const overlays = RUNTIME.indexOf('for (const o of V.overlays) {');

  assert.ok(draw > 0 && draw < overlays, 'scenes first, then the note, then the project overlays');
});

test('one alpha, and the plate carries white text above 4.5:1 on every theme', () => {
  const plate = constant('DISCLOSURE_PLATE');
  const ink = luma(rgbOf(constant('DISCLOSURE_INK')));
  const failures = [];

  assert.doesNotMatch(RUNTIME, /globalAlpha\s*=\s*0\.\d+;[\s\S]{0,120}fillStyle\s*=\s*'rgba\(/, 'two alphas multiply into a value no screen shows');

  for (const name of fs.readdirSync(THEMES).filter((entry) => entry.endsWith('.json') && entry !== 'index.json')) {
    const theme = JSON.parse(fs.readFileSync(path.join(THEMES, name), 'utf8'));
    const plateLuma = luma(plateOver(rgbOf(theme.bg), plate));
    const contrast = ratio(ink, plateLuma);

    if (contrast < 4.5) {
      failures.push(name + ': ' + contrast.toFixed(1) + ':1 on ' + theme.bg);
    }
  }

  assert.deepEqual(failures, [], 'white on the plate must be AA readable on every theme');
});

test('the type is readable at playback size and the margin is title-safe', () => {
  assert.ok(constant('DISCLOSURE_SIZE_RATIO') >= 0.026, 'below 2.6 percent of the short side it stops being readable');
  assert.ok(constant('DISCLOSURE_MARGIN_RATIO') >= 0.05, 'five percent is title-safe: overscan eats less than that');
});

test('the text names the material, not the people, and the note is static', () => {
  const text = constant('DISCLOSURE_TEXT');
  const body = RUNTIME.slice(RUNTIME.indexOf('function drawDisclosure'), RUNTIME.indexOf('/** The scene state object'));

  assert.match(text, /sintetica|synthetic/);
  assert.doesNotMatch(text, /made by|created by|author/i, 'the note is not an authorship claim');
  assert.doesNotMatch(body, /\bS\.pr\(|ease\(|lerp\(/, 'a still is one frame of a static note, not of an animation');
});
