/**
 * Theme contract (sidecar decision B1, ADR 007).
 *
 * engine/themes/index.js is the only place that reads schemas/theme.schema.json. The seven shipped
 * themes must match it, an unknown key or a wrong token type must fail, and the loader must be
 * injectable so the Electron renderer can supply its own (decision B2).
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadThemes, validateTheme } from '../../engine/themes/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const THEMES = path.join(ROOT, 'engine', 'themes');

const fileLoader = async (url) => JSON.parse(fs.readFileSync(fileURLToPath(url), 'utf8'));

test('the seven shipped themes match the schema', async () => {
  const registry = await loadThemes(fileLoader, pathToFileURL(THEMES + path.sep).href);
  assert.deepEqual(registry.themeNames.sort(), [
    'blackboard',
    'cross-hatch',
    'cut-paper',
    'dark-tech',
    'institutional',
    'risograph',
    'sketchbook',
  ]);
  assert.equal(registry.defaultTheme, 'institutional');

  for (const [name, theme] of Object.entries(registry.themes)) {
    assert.deepEqual(validateTheme(name, theme), [], `${name} must validate`);
  }
});

test('an unknown token is rejected with its path', () => {
  const theme = JSON.parse(fs.readFileSync(path.join(THEMES, 'dark-tech.json'), 'utf8'));
  assert.deepEqual(validateTheme('probe', { ...theme, bogus: 1 }), ['themes.probe: unknown key bogus']);
});

test('a token with the wrong type is rejected', () => {
  const theme = JSON.parse(fs.readFileSync(path.join(THEMES, 'dark-tech.json'), 'utf8'));
  assert.deepEqual(validateTheme('probe', { ...theme, radius: 'big' }), ['themes.probe.radius: expected number, got string']);
});

test('a theme without the required tokens is rejected', () => {
  const errors = validateTheme('probe', { bg: '#000000' });
  assert.ok(errors.includes('themes.probe.ink: required'), errors.join(' | '));
  assert.ok(errors.includes('themes.probe.accent: required'), errors.join(' | '));
});

test('a color outside the accepted form is rejected', () => {
  const theme = JSON.parse(fs.readFileSync(path.join(THEMES, 'dark-tech.json'), 'utf8'));
  const errors = validateTheme('probe', { ...theme, bg: 'dark' });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /themes\.probe\.bg: does not match/);
});

test('the loader is injectable: no fetch is needed to build a registry', async () => {
  const calls = [];
  const spy = async (url) => {
    calls.push(url);

    return fileLoader(url);
  };

  const registry = await loadThemes(spy, pathToFileURL(THEMES + path.sep).href);
  assert.equal(calls.length, 8, 'one index.json plus seven theme files');
  assert.equal(Object.keys(registry.themes).length, 7);
});

test('an invalid theme file stops the load instead of entering the registry', async () => {
  const dir = fs.mkdtempSync(path.join(ROOT, 'engine', 'themes', '.probe-'));

  try {
    fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ default: 'broken', themes: ['broken'] }));
    fs.writeFileSync(path.join(dir, 'broken.json'), JSON.stringify({ bg: '#000000', bogus: 1 }));
    await assert.rejects(
      () => loadThemes(fileLoader, pathToFileURL(dir + path.sep).href),
      /themes: invalid theme[\s\S]*unknown key bogus/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
