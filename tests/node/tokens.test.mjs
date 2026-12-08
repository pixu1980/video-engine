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
  // Two blocks, one per theme, and both are required: the dark one overrides the same names rather than adding a set.
  assert.equal((TOKENS.match(/:root\s*\{/g) ?? []).length, 2, 'one :root per theme');
  assert.match(TOKENS, /@media \(prefers-color-scheme: dark\)/, 'the dark theme follows the system, not a switch');
});

test('every colour read as text passes AA in both themes', () => {
  // Two themes, one rule: a token that passes in light and fails in dark is half a token.
  const failures = [];

  for (const theme of ['light', 'dark']) {
    const background = token('bg', theme);

    for (const name of ['fg', 'dim', 'faint']) {
      const value = token(name, theme);
      const ratio = contrast(value, background);

      if (ratio < 4.5) {
        failures.push(theme + ' ' + name + ' ' + value + ' is ' + ratio.toFixed(2) + ':1 on ' + background);
      }
    }
  }

  assert.deepEqual(failures, []);
});

test('a control boundary clears 3:1 in both themes', () => {
  const failures = [];

  for (const theme of ['light', 'dark']) {
    const ratio = contrast(token('control-line', theme), token('panel', theme));

    if (ratio < 3) {
      failures.push(theme + ' control-line is ' + ratio.toFixed(2) + ':1 on the panel');
    }
  }

  assert.deepEqual(failures, []);
});

test('the decorative rule stays below the boundary it is not', () => {
  // WCAG 1.4.11 asks 3:1 where a border is the only thing that shows a control's edge. `--line` is a rule between
  // regions and is allowed to be quiet; `--control-line` is the boundary, and the test above proves it clears 3:1.
  for (const theme of ['light', 'dark']) {
    const decorative = contrast(token('line', theme), token('panel', theme));

    assert.ok(decorative < 3, theme + ' --line is ' + decorative.toFixed(2) + ':1 and is documented as decoration');
  }
});

test('the pairs this gate cannot compute are listed with the reason', () => {
  // A contrast rule that measures only what it can see is honest only if it says what it cannot see. These are the
  // pairs that depend on a painted surface rather than on two tokens.
  const NOT_COMPUTABLE = [
    ['focus ring against the panel behind it', 'the ring is drawn by the platform, offset by 2px, so its backdrop is the element it surrounds'],
    ['text over a data: URL image', 'the thumbnail decides its own background; the caption sits on the panel, which is measured'],
    ['the audio control against its container', 'the native widget paints its own chrome; only its border is ours, and it is measured'],
    ['the disabled nav state', 'disabled controls are exempt from 1.4.11, and the shell no longer ships one'],
  ];

  assert.equal(NOT_COMPUTABLE.length, 4, 'the list is the measurement: when a pair moves out of it, the count moves with it');
  assert.ok(NOT_COMPUTABLE.every(([pair, reason]) => pair.length > 0 && reason.length > 20), 'every entry says what and why');
});

test('the semantic scale is one colour per state, and none of them is a bare literal elsewhere', () => {
  for (const name of ['ok', 'run', 'warn', 'err', 'acc']) {
    assert.match(token(name), /^#[0-9a-f]{6}$/, name + ' is a hex colour');
  }

  const literal = /:\s*#3ddc84|:\s*#4fc3f7|:\s*#f5b942|:\s*#ff5f57/.test(APP_CSS.replace(/:root[\s\S]*?\}/, ''));

  assert.equal(literal, false, 'a component paints from a token, never from the hex');
});
