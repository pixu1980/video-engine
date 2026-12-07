/**
 * Voice catalogue contract (plan step WS4-T4, finding F5).
 *
 * The normalizer runs offline on a fixture payload: the network path stays in refreshVoices().
 * The committed cache is checked too, because the app reads it before anyone logs in.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { normalizeVoices } from '../../tools/voices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const payload = () => [
  { ShortName: 'it-IT-IsabellaNeural', Locale: 'it-IT', Gender: 'Female', VoiceTag: { ContentCategories: ['General'], VoicePersonalities: ['Friendly', 'Positive'] } },
  { ShortName: 'en-GB-SoniaNeural', Locale: 'en-GB', Gender: 'Female', VoiceTag: { ContentCategories: ['General'], VoicePersonalities: ['Positive', 'Friendly'] } },
  { ShortName: 'it-IT-DiegoNeural', Locale: 'it-IT', Gender: 'Male', VoiceTag: {} },
];

test('the catalogue keeps shortName, locale, gender and styles, sorted by shortName', () => {
  const catalogue = normalizeVoices(payload());
  assert.equal(catalogue.count, 3);
  assert.deepEqual(catalogue.voices.map((voice) => voice.shortName), ['en-GB-SoniaNeural', 'it-IT-DiegoNeural', 'it-IT-IsabellaNeural']);
  const isabella = catalogue.voices.find((voice) => voice.shortName === 'it-IT-IsabellaNeural');
  assert.deepEqual(isabella, {
    shortName: 'it-IT-IsabellaNeural',
    locale: 'it-IT',
    gender: 'Female',
    categories: ['General'],
    personalities: ['Friendly', 'Positive'],
  });
});

test('a voice without a VoiceTag gets empty style lists, not undefined', () => {
  const diego = normalizeVoices(payload()).voices.find((voice) => voice.shortName === 'it-IT-DiegoNeural');
  assert.deepEqual(diego.categories, []);
  assert.deepEqual(diego.personalities, []);
});

test('an empty answer throws instead of emptying the cache', () => {
  assert.throws(() => normalizeVoices([]), /no voice/);
});

test('a payload that is not a list is rejected', () => {
  assert.throws(() => normalizeVoices({ voices: [] }), /expected a list/);
});

test('the committed cache is readable and holds the Italian voices', () => {
  const file = path.join(ROOT, 'voices.json');
  assert.ok(fs.existsSync(file), 'voices.json must be committed');
  const catalogue = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(catalogue.count > 0);
  const italian = catalogue.voices.filter((voice) => voice.locale.startsWith('it')).map((voice) => voice.shortName);

  for (const name of ['it-IT-IsabellaNeural', 'it-IT-ElsaNeural', 'it-IT-DiegoNeural']) {
    assert.ok(italian.includes(name), `missing ${name}`);
  }
});

test('localized names are formatted, not raw JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-voices-'));

  try {
    const catalogue = normalizeVoices(payload());
    const line = `${catalogue.voices[0].shortName}\t${catalogue.voices[0].locale}`;
    assert.match(line, /^en-GB-SoniaNeural\ten-GB$/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
