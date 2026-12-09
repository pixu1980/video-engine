// SPDX-License-Identifier: MIT
/**
 * The stylesheet split (plan step WS1-T2).
 *
 * Three claims, each one a rule from the plan rather than a preference: the entry file declares the layer order and
 * imports the layers in cascade order; no file carries a class selector or an inline style; and no file runs past the
 * hundred lines that say "split it". A stylesheet that is one 227-line file cannot be reviewed, and a layer order
 * declared in two places drifts.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'app', 'renderer');
const ENTRY = fs.readFileSync(path.join(DIR, 'app.css'), 'utf8');
const FILES = fs.readdirSync(path.join(DIR, 'styles')).filter((name) => name.endsWith('.css'));

test('the entry file declares the layer order once and imports every layer in cascade order', () => {
  assert.match(ENTRY, /@layer base, components, utilities;/, 'the order is declared here, and only here');
  assert.equal((ENTRY.match(/@layer\s+[a-z]+\s*,/g) ?? []).length, 1);

  const imported = [...ENTRY.matchAll(/@import url\("\.\/styles\/([^"]+)"\)/g)].map((match) => match[1]);
  const order = ['_tokens.css', '_base.css', '_components-shell.css', '_components-panels.css', '_components-forms.css', '_components-media.css', '_components-cards.css', '_components-thumbs.css', '_components-stats.css', '_components-gallery.css', '_components-tables.css', '_utilities.css'];

  assert.deepEqual(imported, order, 'tokens, then base, then components, then utilities');

  for (const name of imported) {
    assert.ok(FILES.includes(name), 'the entry imports a file that exists: ' + name);
  }

  const notImported = FILES.filter((name) => !imported.includes(name));

  assert.deepEqual(notImported, [], 'a stylesheet nobody imports is dead weight');
});

test('no file carries a class selector, an id selector or an inline style', () => {
  const offenders = [];

  for (const name of FILES) {
    const text = fs.readFileSync(path.join(DIR, 'styles', name), 'utf8');
    const selectors = text.split('\n').filter((line) => /^[^/*@\s].*\{/.test(line) || /^\s+\.[a-zA-Z]/.test(line));

    for (const line of selectors) {
      if (/(^|[\s,>])\.(?!\d)[a-zA-Z_-]/.test(line) || /#[a-zA-Z][\w-]*\s*\{/.test(line)) {
        offenders.push(name + ': ' + line.trim());
      }
    }

    if (/style\s*=/.test(text)) {
      offenders.push(name + ': carries an inline style');
    }
  }

  assert.deepEqual(offenders, [], 'zero CSS classes, zero ids, zero inline styles');
});

test('no stylesheet runs past a hundred lines, and none is a stub', () => {
  const sizes = FILES.map((name) => [name, fs.readFileSync(path.join(DIR, 'styles', name), 'utf8').split('\n').length]);
  const long = sizes.filter(([, lines]) => lines > 100);

  assert.deepEqual(long.map(([name, lines]) => name + ' is ' + lines + ' lines'), [], 'past a hundred lines, split by subject');
  assert.ok(sizes.length >= 5, 'the split happened: ' + sizes.length + ' files');
});

test('every rule paints from a token, never from a colour literal', () => {
  const literals = [];

  for (const name of FILES.filter((file) => !file.startsWith('_tokens'))) {
    const text = fs.readFileSync(path.join(DIR, 'styles', name), 'utf8');

    for (const match of text.matchAll(/:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))/g)) {
      literals.push(name + ': ' + match[1]);
    }
  }

  assert.deepEqual(literals, [], 'a hardcoded colour where a token exists is debt');
});
