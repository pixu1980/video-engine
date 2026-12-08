// SPDX-License-Identifier: MIT
/**
 * The export (privacy item F7, sub-item 9.4; ADR 016).
 *
 * The original is the evidence, so every case here compares it to itself: same hash, same mtime, same size. The copy
 * is personal data, so its mode is read back from the filesystem rather than trusted. And the header carries the
 * source **masked**, because a file that hides a path in every line and prints it in the first defeats itself.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MARKER, exportRedactedFile, outputFor } from '../../tools/export-redacted.mjs';
import { redact } from '../../app/redact.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A transcript carrying both shapes the mask must catch. */
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-export-'));
  const file = path.join(dir, 'transcript.txt');

  fs.writeFileSync(file, 'The script lives at /Users/anna/Projects/demo/script.txt and the author is anna@example.test.\n');
  fs.chmodSync(file, 0o600);

  return { dir, file };
}

const snapshot = (file) => {
  const info = fs.statSync(file);

  return { hash: fs.readFileSync(file).toString('base64'), mtime: info.mtimeMs, size: info.size };
};

test('the copy is masked, the original is byte and time identical', () => {
  const { dir, file } = fixture();

  try {
    const before = snapshot(file);
    const result = exportRedactedFile(file);
    const after = snapshot(file);
    const copy = fs.readFileSync(result.target, 'utf8');

    assert.deepEqual(after, before, 'the original is untouched: hash, mtime and size');
    assert.ok(copy.includes('<path>'), 'the path is masked');
    assert.ok(copy.includes('<email>'), 'the email is masked');
    assert.doesNotMatch(copy, /anna@example\.test/, 'no email survives');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the header names the source masked, and a hash instead of the path', () => {
  const { dir, file } = fixture();

  try {
    const result = exportRedactedFile(file);
    const header = fs.readFileSync(result.target, 'utf8').split('\n').slice(0, 6).join('\n');

    assert.ok(header.startsWith(MARKER));
    // The rule is "masked", not "always <path>": a temporary directory is not personal, and a header that turned
    // every path into <path> would. What matters is that the header carries the same treatment as the body.
    assert.equal(header.split('\n')[1], '# source: ' + redact(file), 'the header names the source through the same mask');
    assert.doesNotMatch(header, /\/Users\/anna/, 'and no home path survives there');
    assert.match(header, /# source sha256: [0-9a-f]{64}/, 'traceability is a hash, not a path');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the copy is written 0600, and read back from the filesystem', () => {
  const { dir, file } = fixture();

  try {
    const result = exportRedactedFile(file);

    assert.equal(fs.statSync(result.target).mode & 0o777, 0o600);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a second run refuses to overwrite, and says which file it refused', () => {
  const { dir, file } = fixture();

  try {
    exportRedactedFile(file);

    assert.throws(() => exportRedactedFile(file), /already exists/);

    const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'export-redacted.mjs'), file], { cwd: ROOT, encoding: 'utf8' });

    assert.equal(run.status, 1);
    assert.match(run.stderr, /already exists/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('an output that resolves to the input, and an already derived input, are both refused', () => {
  const { dir, file } = fixture();

  try {
    assert.throws(() => exportRedactedFile(file, file), /resolves to the input/);

    const copy = path.join(dir, 'copy.txt');

    fs.copyFileSync(file, copy);
    exportRedactedFile(copy);
    assert.throws(() => exportRedactedFile(outputFor(copy)), /already a derived copy/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('words.json is refused with the reason, and --help says so too', () => {
  const { dir } = fixture();
  const words = path.join(dir, 'words.json');

  fs.writeFileSync(words, '{"words":[]}\n');

  try {
    assert.throws(() => exportRedactedFile(words), /bound to the audio by its timings/);

    const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'export-redacted.mjs')], { cwd: ROOT, encoding: 'utf8' });

    assert.equal(run.status, 2);
    assert.match(run.stderr, /words\.json is refused/, 'the absence of a thing a person expects needs a sentence');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
