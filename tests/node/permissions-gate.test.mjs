// SPDX-License-Identifier: MIT
/**
 * Artifact permissions, at the level a JavaScript gate can see (plan step security WS3-T3, S9).
 *
 * The behaviour is proven in `tests/python/test_permissions.py` against the real filesystem. What this file adds is
 * the two ways the behaviour could silently disappear: the helpers stop being used, or the documented promise
 * drifts from the code.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const COMMON = fs.readFileSync(path.join(ROOT, 'scripts', 'jsv_common.py'), 'utf8');
const TTS = fs.readFileSync(path.join(ROOT, 'scripts', 'tts_edge.py'), 'utf8');
const PRIVACY = fs.readFileSync(path.join(ROOT, 'PRIVACY.md'), 'utf8');

test('the helpers declare the two modes the item asks for', () => {
  assert.match(COMMON, /^FILE_MODE = 0o600$/m);
  assert.match(COMMON, /^DIR_MODE = 0o700$/m);
  assert.match(COMMON, /os\.fchmod\(fd, FILE_MODE\)/, 'an existing file is narrowed before the write');
});

test('every write in scripts and tools goes through the helpers, or is on the list of exceptions', () => {
  // The strict answer, not a pattern: every .py under scripts/ and tools/ is scanned for a bare write, and each
  // exception is written here with the reason it is one. A new file that writes with the umask fails this test
  // even though nobody thought to name its function.
  const ALLOWED = new Map([
    ['tools/openverse.py', 'credits.json and CREDITS.txt are attribution meant to be copied into a video'],
    ['scripts/tts_edge.py', 'the only bare write is list.txt inside a TemporaryDirectory, deleted with it'],
  ]);
  const offenders = [];

  for (const dir of ['scripts', 'tools']) {
    for (const name of fs.readdirSync(path.join(ROOT, dir)).filter((entry) => entry.endsWith('.py'))) {
      const rel = dir + '/' + name;
      const source = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      const bare = [...source.matchAll(/\.(write_text|write_bytes)\(/g)].length;

      if (bare > 0 && !ALLOWED.has(rel)) {
        offenders.push(rel + ' (' + bare + ')');
      }
    }
  }

  assert.deepEqual(offenders, [], 'use private_write or private_bytes, or add a reasoned exception: ' + [...ALLOWED.keys()].join(', '));
  assert.equal((COMMON.match(/private_write\(/g) ?? []).length, 4, 'every writer in jsv_common writes through the helper');
});

test('the voice track is narrowed after ffmpeg writes it', () => {
  assert.match(TTS, /mp3\.chmod\(FILE_MODE\)/, 'ffmpeg writes with the umask, so the mode is set on its output');
  assert.match(TTS, /\(proj \/ "audio"\)\.chmod\(DIR_MODE\)/);
});

test('the privacy note states the promise and its limit', () => {
  assert.match(PRIVACY, /0o600/);
  assert.match(PRIVACY, /0o700/);
  assert.match(PRIVACY, /does not claim a mode for them/, 'renders are not covered, and the file says so');
});
