// SPDX-License-Identifier: MIT
/**
 * One scan for two surfaces (plan step WS4).
 *
 * The dashboard and the app both answer "how much session history is there", and the plan moves that answer into
 * `app/session-scan.mjs` rather than keeping two copies. This gate proves three things: the scan is the numbers the
 * dashboard reports, the scan is pure (no environment, no logging, no policy), and the caps are the ones the item
 * names.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_EVENTS, MAX_FILE_BYTES, MAX_SCANNED_FILES, MAX_SESSIONS, scanSessionFiles } from '../../app/session-scan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** 200 small session files, one oversize file and one probe folder. */
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-scan-shared-'));
  const line = JSON.stringify({ type: 'user', message: { role: 'user', content: 'hello' }, timestamp: new Date().toISOString() });

  // The oversize file comes first: the scan walks in directory order and stops at fifty, so a file created last is a
  // file the cap may never reach, and the assertion would measure the fixture instead of the rule.
  fs.writeFileSync(path.join(dir, 'aaa-oversize.jsonl'), 'x'.repeat(MAX_FILE_BYTES + 10));

  for (let index = 0; index < 200; index += 1) {
    fs.writeFileSync(path.join(dir, `s-${String(index).padStart(3, '0')}.jsonl`), line + '\n');
  }

  fs.mkdirSync(path.join(dir, 'a-probe'));
  fs.writeFileSync(path.join(dir, 'a-probe', 'nested.jsonl'), line + '\n');

  return dir;
}

test('the caps are the ones the item names, and they travel with the scan', () => {
  assert.equal(MAX_SCANNED_FILES, 50);
  assert.equal(MAX_FILE_BYTES, 32 * 1024 * 1024);
  assert.equal(MAX_EVENTS, 80);
  assert.equal(MAX_SESSIONS, 12);
});

test('the scan stops at the cap, skips the oversize file, and says it is truncated', () => {
  const dir = fixture();

  try {
    const result = scanSessionFiles({ sessionsDir: dir });

    // Fifty slots, and the oversize file occupies one of them: forty-nine readable files is the cap working, not a miss.
    assert.equal(result.files.length, 49, 'fifty slots minus the skipped file');
    assert.equal(result.scanned, 49);
    assert.equal(result.skipped, 1, 'the oversize file is skipped, not parsed');
    assert.equal(result.skippedFiles.length, 1, 'and the path travels, so the caller can name it');
    assert.match(path.basename(result.skippedFiles[0]), /oversize/);
    assert.equal(result.truncated, true, 'the flag is computed by the scan, not by a caller');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('an absent directory is an empty answer, not a throw', () => {
  assert.deepEqual(scanSessionFiles({ sessionsDir: path.join(os.tmpdir(), 'jsv-none-' + Date.now()) }), { files: [], scanned: 0, skipped: 0, skippedFiles: [], truncated: false });
  assert.deepEqual(scanSessionFiles({}), { files: [], scanned: 0, skipped: 0, skippedFiles: [], truncated: false });
});

test('the module is pure: no environment, no logging, no policy', () => {
  // Comments are stripped first: the docstring says it does not log, and a gate that trips on the sentence explaining
  // the rule is a gate that argues with its own documentation.
  const source = fs.readFileSync(path.join(ROOT, 'app', 'session-scan.mjs'), 'utf8')
    .replaceAll(/\/\*[\s\S]*?\*\//g, '')
    .replaceAll(/^\s*\/\/.*$/gm, '');

  assert.doesNotMatch(source, /process\.env/, 'a module that reads the environment cannot be tested without mutating it');
  assert.doesNotMatch(source, /console\./, 'a library that logs cannot be silenced by its second caller');
  assert.doesNotMatch(source, /redact|sessionText/, 'display policy belongs to the surface, not the scan');
});

test('the dashboard reports the scan numbers, and still logs a skip itself', () => {
  const server = fs.readFileSync(path.join(ROOT, 'dashboard', 'server.mjs'), 'utf8');

  assert.match(server, /scanSessionFiles\(\{ sessionsDir: SESS_DIR \}\)/, 'the dashboard calls the shared scan');
  assert.match(server, /scanStats\.scanned = result\.scanned/);
  assert.match(server, /\[skip\] session file over 32 MB/, 'logging moved to the caller and stayed there');
  assert.doesNotMatch(server, /function walk\(/, 'no second walk survives');
});
