#!/usr/bin/env node
/**
 * Fetch one URL into one source record (plan step WS7-T2, finding F12).
 *
 * One URL in, one JSON file out. There is no crawler here: no link following, no queue, no depth. The
 * record matches schemas/source.schema.json and is validated before it is written, because model
 * input and web input are data, not code (ADR 007).
 *
 * Usage:
 *   node tools/fetch-source.mjs <url> [--dir sources] [--max-chars 4000] [--max-bytes 2000000]
 *
 * Exit codes: 0 the record was written, 2 bad usage, 1 the fetch or the validation failed.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '../schemas/validate.mjs';
import { hardenJson } from '../schemas/harden.mjs';
import { isMain } from '../app/entry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'source.schema.json'), 'utf8'));
const TIMEOUT_MS = 20000;
const ISO_MILLIS = /\.\d{3}Z$/;
/** The same list the schema carries. Duplicated on purpose: the refusal must read before the schema runs. */
const LAWFUL_BASES = ['public-domain', 'cc-license', 'quoted-short', 'own-material', 'consent', 'not-applicable'];
const TEXT_TYPES = ['text/html', 'text/plain', 'application/xhtml+xml', 'application/json', 'text/markdown'];

/** Read the flags. Unknown flags are refused: a typo must not change where the record lands. */
function parseArgs(argv) {
  const options = { url: null, dir: 'sources', maxChars: 4000, maxBytes: 2000000, license: null, lawfulBasis: null };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === '--license' || arg === '--lawful-basis') {
      const value = argv[++i];

      if (value == null) {
        throw new Error(arg + ' needs a value');
      }

      if (arg === '--license') {
        options.license = value;
      } else {
        options.lawfulBasis = value;
      }

      continue;
    }

    if (arg === '--dir' || arg === '--max-chars' || arg === '--max-bytes') {
      const value = argv[++i];

      if (value == null) {
        throw new Error(arg + ' needs a value');
      }

      if (arg === '--dir') {
        options.dir = value;
      } else if (arg === '--max-chars') {
        options.maxChars = Number(value);
      } else {
        options.maxBytes = Number(value);
      }

      continue;
    }

    if (arg.startsWith('--')) {
      throw new Error('unknown flag: ' + arg);
    }

    if (options.url) {
      throw new Error('one URL per run: this tool does not crawl');
    }

    options.url = arg;
  }

  if (!options.url) {
    throw new Error('usage: node tools/fetch-source.mjs <url> [--dir sources]');
  }

  return options;
}

/** Refuse anything that is not a plain http(s) URL. Redirect handling stays with fetch. */
function checkUrl(raw) {
  let parsed;

  try {
    parsed = new URL(raw);
  } catch (error) {
    throw new Error('not a URL: ' + raw);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('only http and https: got ' + parsed.protocol);
  }

  return parsed.href;
}

/** Read the body but stop at maxBytes, so a huge page cannot fill the disk or the memory. */
async function readBody(response, maxBytes) {
  const chunks = [];
  let size = 0;
  let truncated = false;

  for await (const chunk of response.body) {
    size += chunk.length;

    if (size > maxBytes) {
      chunks.push(chunk.subarray(0, chunk.length - (size - maxBytes)));
      truncated = true;
      break;
    }

    chunks.push(chunk);
  }

  if (truncated && typeof response.body.cancel === 'function') {
    await response.body.cancel();
  }

  return { text: Buffer.concat(chunks).toString('utf8'), truncated };
}

/** The page title, or the URL's last segment when the page has none. */
function readTitle(body, url) {
  const match = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match ? match[1].replaceAll(/\s+/g, ' ').trim() : '';

  if (title) {
    return title.slice(0, 300);
  }

  const last = new URL(url).pathname.split('/').filter(Boolean).pop();

  return (last || new URL(url).hostname).slice(0, 300);
}

/** Body text without scripts, styles and tags, collapsed to single spaces. */
function readExcerpt(body, maxChars) {
  const withoutBlocks = body.replaceAll(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ');
  const text = withoutBlocks.replaceAll(/<[^>]+>/g, ' ').replaceAll(/&[a-z]+;|&#\d+;/gi, ' ');

  return text.replaceAll(/\s+/g, ' ').trim().slice(0, maxChars);
}

/** A file name that survives a URL: host plus path, reduced to safe characters. */
function fileNameFor(url, hash) {
  const parsed = new URL(url);
  const slug = (parsed.hostname + parsed.pathname)
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '')
    .slice(0, 60);

  return (slug || 'source') + '-' + hash.slice(0, 8) + '.json';
}

/** One URL in, one record out. */
async function fetchSource(options) {
  const url = checkUrl(options.url);
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'user-agent': 'js-video-engine fetch-source (+one URL per run)' },
  });
  const contentType = String(response.headers.get('content-type') || '');
  const baseType = contentType.split(';')[0].trim().toLowerCase();

  if (!TEXT_TYPES.includes(baseType)) {
    throw new Error('refused content type: ' + (baseType || 'none') + ' (text only, no binaries)');
  }

  const { text } = await readBody(response, options.maxBytes);
  const excerpt = readExcerpt(text, options.maxChars);
  const hash = createHash('sha256').update(excerpt, 'utf8').digest('hex');
  const record = {
    url,
    title: readTitle(text, url),
    fetchedAt: new Date().toISOString().replace(ISO_MILLIS, 'Z'),
    excerpt,
    hash,
    // Required, and never guessed: the license as the page states it, and a basis the person chose (privacy F5).
    license: options.license ?? '',
    lawfulBasis: options.lawfulBasis ?? '',
    claims: [],
  };

  if (baseType) {
    record.contentType = baseType;
  }

  if (response.url && response.url !== url) {
    record.finalUrl = response.url;
  }

  record.status = response.status;
  // A fetched record is network-derived: harden before the schema, so a hostile page cannot smuggle a
  // structural key past a schema that only knows about fields (S1).
  const problems = hardenJson(record);

  if (problems.length) {
    throw new Error('record refused: ' + problems.join(' | '));
  }

  const errors = validate(record, SCHEMA);

  if (errors.length) {
    throw new Error('record does not match source.schema.json: ' + errors.join(' | '));
  }

  return record;
}

/** Write the record next to the project's other sources, never outside --dir. */
function writeRecord(record, dir) {
  const target = path.resolve(ROOT, dir);

  fs.mkdirSync(target, { recursive: true });
  const file = path.join(target, fileNameFor(record.url, record.hash));

  fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');

  return path.relative(ROOT, file);
}

if (isMain(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));

    // Refused before the network is touched: the record cannot exist without these two, so there is nothing to
    // fetch, and a failed fetch would hide the reason (privacy F5).
    if (!options.license || options.license.length < 2) {
      throw new Error('refused: --license is required, and is never inferred from the URL');
    }

    if (!LAWFUL_BASES.includes(options.lawfulBasis)) {
      throw new Error('refused: --lawful-basis must be one of ' + LAWFUL_BASES.join(', '));
    }
    const record = await fetchSource(options);
    const file = writeRecord(record, options.dir);

    console.log(file);
    console.log('title: ' + record.title);
    console.log('excerpt: ' + record.excerpt.length + ' chars, sha256 ' + record.hash.slice(0, 16) + '...');
  } catch (error) {
    console.error('fetch-source: ' + String((error && error.message) || error));
    process.exit(process.argv.slice(2).length ? 1 : 2);
  }
}

export { checkUrl, fetchSource, fileNameFor, parseArgs, readExcerpt, readTitle };
