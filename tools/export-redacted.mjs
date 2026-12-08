// SPDX-License-Identifier: MIT
/**
 * Write a masked copy of a session artifact, and leave the original alone (privacy item F7, 9.4; ADR 016).
 *
 * Usage:
 *   node tools/export-redacted.mjs <file> [--out <path>]
 *
 * The copy is a new file. The original is never rewritten, because a rewrite changes evidence: `words.json` is bound
 * to `voice.mp3` by its timings, and a transcript that no longer matches its audio lies about its provenance. That is
 * also why `words.json` is refused as input: a masked copy of it can be neither rendered nor checked.
 *
 * Four rules the copy obeys, each one the difference between an export and a mistake:
 *   1. the header names the source **masked**, because a file that hides a path in every line and prints it in the
 *      first defeats itself; a hash of the source is there instead of the path, for traceability;
 *   2. the output is created with `wx`, so an existing file is refused atomically rather than overwritten;
 *   3. an output that resolves to the input is refused, because `--out` under another name is the in-place rewrite
 *      this command exists to avoid;
 *   4. an input that is already a derived copy is refused, so `x.redacted.redacted` cannot chain.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isMain } from '../app/entry.mjs';
import { redact, redactionCount } from '../app/redact.mjs';

/** The mode every private artifact carries in this repository (scripts/jsv_common.py: FILE_MODE). */
export const FILE_MODE = 0o600;

/** The line that marks a file as a derived copy. */
export const MARKER = '# derived copy: redacted by tools/export-redacted.mjs';

/** Inputs this command refuses, with the reason a person can act on. */
const REFUSED_NAMES = new Set(['words.json']);

/** A path for a message: relative when it stays inside the working directory, absolute when it does not.
 *  Six `..` segments is a message nobody reads, and this tool's messages are its interface. */
export function shownPath(target) {
  const relative = path.relative(process.cwd(), target);

  return relative.startsWith('..') ? target : relative;
}

/** The default output: next to the original, with a suffix that says what it is. */
export function outputFor(input) {
  const parsed = path.parse(input);

  return path.join(parsed.dir, parsed.name + '.redacted' + parsed.ext);
}

/** The masked copy, as text. Throws with a message when a rule forbids it. */
export function exportRedactedFile(input, out) {
  const source = path.resolve(input);

  if (!fs.existsSync(source)) {
    throw new Error('no such file: ' + input);
  }

  if (REFUSED_NAMES.has(path.basename(source))) {
    throw new Error('refused: words.json is bound to the audio by its timings, so a masked copy of it could be neither rendered nor checked');
  }

  const info = fs.statSync(source);
  const body = fs.readFileSync(source, 'utf8');

  if (body.startsWith(MARKER)) {
    throw new Error('refused: this file is already a derived copy, and a copy of a copy has no provenance');
  }

  const target = path.resolve(out ?? outputFor(source));

  if (fs.existsSync(target) && fs.realpathSync(target) === fs.realpathSync(source)) {
    throw new Error('refused: the output resolves to the input, which is the in-place rewrite this command forbids');
  }

  const masked = redact(body);
  const digest = createHash('sha256').update(body, 'utf8').digest('hex');
  const header = [
    MARKER,
    '# source: ' + redact(source),
    '# source sha256: ' + digest,
    '# source bytes: ' + info.size + ', mtime: ' + new Date(info.mtimeMs).toISOString(),
    '# masked: ' + redactionCount(body) + ' occurrences, shapes: <path>, <email>, <remote>',
    '# the original is unchanged; this copy masks three shapes and nothing else (ADR 016)',
    '',
  ].join('\n');

  let fd;

  try {
    // `wx` is the atomic refusal: existsSync followed by a write is a race, and an overwritten export is a lost file.
    fd = fs.openSync(target, 'wx', FILE_MODE);
    fs.writeFileSync(fd, header + masked);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error('refused: ' + shownPath(target) + ' already exists');
    }

    throw error;
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }
  }

  return { target, masked: redactionCount(body), bytes: Buffer.byteLength(header + masked) };
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const input = argv.find((arg) => !arg.startsWith('--'));
  const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : undefined;

  if (!input) {
    console.error('usage: node tools/export-redacted.mjs <file> [--out <path>]');
    console.error('words.json is refused: it is bound to the audio, so a masked copy of it could not be rendered or checked');
    process.exit(2);
  }

  try {
    const result = exportRedactedFile(input, out);

    console.log('wrote ' + shownPath(result.target) + ' (' + result.bytes + ' bytes, ' + result.masked + ' masks); the original is unchanged');
  } catch (error) {
    console.error('export-redacted: ' + error.message);
    process.exit(1);
  }
}
