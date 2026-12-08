// SPDX-License-Identifier: MIT
/**
 * The token layer (plan step WS1-T1, findings U1 and U4).
 *
 * Two claims are checked here, and the second is why the file exists: the shell carries the monitor's twelve tokens,
 * and every colour a person reads as text passes AA against the surface it sits on. The monitor's `--dim` did not, so
 * it was not ported — an audit row that says 4.21:1 is the reason one value differs from the page being imitated.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOKENS = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'styles', '_tokens.css'), 'utf8');
const APP_CSS = fs.readFileSync(path.join(ROOT, 'app', 'renderer', 'app.css'), 'utf8');

/** The twelve names the monitor defined, and the shell must carry. */
const NAMES = ['bg', 'panel', 'line', 'fg', 'dim', 'faint', 'ok', 'run', 'warn', 'err', 'acc', 'mono'];

/** A declared token value, or null. */
function token(name) {
  return new RegExp('--' + name + ':\\s*([^;]+);').exec(TOKENS)?.[1].trim() ?? null;
}

/** sRGB channel, gamma-correct per WCAG. */
function channel(value) {
  const raw = value / 255;

  return raw <= 0.03928 ? raw / 12.92 : ((raw + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance of #rrggbb. */
function luma(hex) {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));

  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast between two colours. */
function contrast(one, other) {
  const [bright, dark] = [luma(one), luma(other)].sort((left, right) => right - left);

  return (bright + 0.05) / (dark + 0.05);
}

test('the twelve tokens exist, and the shell imports the layer', () => {
  const missing = NAMES.filter((name) => token(name) === null);

  assert.deepEqual(missing, [], 'the monitor defines these and the shell must too');
  assert.match(APP_CSS, /@import url\("\.\/styles\/_tokens\.css"\)/, 'the layer is imported');
  assert.equal((APP_CSS.match(/:root\s*\{/g) ?? []).length, 0, 'one :root block, and it is not in app.css');
  assert.equal((TOKENS.match(/:root\s*\{/g) ?? []).length, 1);
});

test('every colour read as text passes AA on the surface behind it', () => {
  const background = token('bg');
  const failures = [];

  for (const name of ['fg', 'dim', 'faint']) {
    const value = token(name);
    const ratio = contrast(value, background);

    if (ratio < 4.5) {
      failures.push(name + ' ' + value + ' is ' + ratio.toFixed(2) + ':1 on ' + background);
    }
  }

  assert.deepEqual(failures, []);
});

test('the semantic scale is one colour per state, and none of them is a bare literal elsewhere', () => {
  for (const name of ['ok', 'run', 'warn', 'err', 'acc']) {
    assert.match(token(name), /^#[0-9a-f]{6}$/, name + ' is a hex colour');
  }

  const literal = /:\s*#3ddc84|:\s*#4fc3f7|:\s*#f5b942|:\s*#ff5f57/.test(APP_CSS.replace(/:root[\s\S]*?\}/, ''));

  assert.equal(literal, false, 'a component paints from a token, never from the hex');
});
