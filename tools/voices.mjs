#!/usr/bin/env node
/**
 * Voice catalogue for the app and the TTS stage (plan step WS4-T4, finding F5).
 *
 *   node tools/voices.mjs                # ensure the cache and print it as JSON
 *   node tools/voices.mjs --refresh      # ask edge-tts for the live list, rewrite voices.json
 *   node tools/voices.mjs --locale it    # only voices whose locale starts with it
 *   node tools/voices.mjs --summary      # one line per voice, human readable
 *
 * The cache is committed on purpose: the app needs a palette before anyone logs in to the Edge
 * service, and a missing network must not empty the list. `--refresh` is the only network path, and
 * it never overwrites a good cache with an empty answer.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CACHE = path.join(ROOT, 'voices.json');
const PYTHON = process.env.PYTHON || 'python3';

const PY_SNIPPET = [
  'import asyncio, json',
  'import edge_tts',
  'print(json.dumps(asyncio.run(edge_tts.list_voices())))',
].join('\n');

/** Turn the edge-tts payload into the catalogue shape this repo stores. Deterministic order. */
export function normalizeVoices(payload) {
  if (!Array.isArray(payload)) throw new Error('voices: expected a list from edge-tts');
  const voices = payload
    .filter((voice) => voice && typeof voice.ShortName === 'string')
    .map((voice) => {
      const tag = voice.VoiceTag || {};
      return {
        shortName: voice.ShortName,
        locale: voice.Locale || voice.ShortName.split('-').slice(0, 2).join('-'),
        gender: voice.Gender || null,
        categories: Array.isArray(tag.ContentCategories) ? [...tag.ContentCategories].sort() : [],
        personalities: Array.isArray(tag.VoicePersonalities) ? [...tag.VoicePersonalities].sort() : [],
      };
    })
    .sort((left, right) => (left.shortName < right.shortName ? -1 : left.shortName > right.shortName ? 1 : 0));
  if (!voices.length) throw new Error('voices: edge-tts returned no voice');
  return { source: 'edge-tts list_voices', count: voices.length, voices };
}

export function refreshVoices() {
  const raw = execFileSync(PYTHON, ['-c', PY_SNIPPET], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  const catalogue = normalizeVoices(JSON.parse(raw));
  catalogue.generatedAt = new Date().toISOString();
  fs.writeFileSync(CACHE, JSON.stringify(catalogue, null, 2) + '\n');
  return catalogue;
}

export function readCache() {
  if (!fs.existsSync(CACHE)) throw new Error('no cache yet, run node tools/voices.mjs --refresh');
  return JSON.parse(fs.readFileSync(CACHE, 'utf8'));
}

function print(catalogue, locale, summary) {
  const voices = locale ? catalogue.voices.filter((voice) => voice.locale.toLowerCase().startsWith(locale.toLowerCase())) : catalogue.voices;
  if (summary) {
    for (const voice of voices) {
      console.log(`${voice.shortName}\t${voice.locale}\t${voice.gender ?? '-'}\t${voice.personalities.join(', ') || voice.categories.join(', ')}`);
    }
    return;
  }
  process.stdout.write(JSON.stringify({ ...catalogue, voices }, null, 2) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const localeIndex = args.indexOf('--locale');
  const locale = localeIndex >= 0 ? args[localeIndex + 1] : null;
  const summary = args.includes('--summary');
  let catalogue;
  if (args.includes('--refresh')) {
    try {
      catalogue = refreshVoices();
      console.error(`voices: cache refreshed, ${catalogue.count} voices`);
    } catch (error) {
      console.error(`voices: refresh failed (${error.message.split('\n')[0]})`);
      try {
        catalogue = readCache();
        console.error('voices: using the committed cache');
      } catch (cacheError) {
        console.error(`voices: ${cacheError.message}`);
        process.exit(1);
      }
    }
  } else {
    try {
      catalogue = readCache();
    } catch (error) {
      console.error(`voices: ${error.message}`);
      process.exit(1);
    }
  }
  print(catalogue, locale, summary);
}
