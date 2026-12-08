// SPDX-License-Identifier: MIT
/**
 * The two rules the README has to state, because they are not readable from the code (privacy item F7, 9.2).
 *
 * The derived session folder name and the truncation limits are facts about the monitor that a reader would have to
 * reverse-engineer. This gate keeps the page and the numbers from drifting: it reads the limits out of the server and
 * requires the README to carry the same figures.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const SERVER = fs.readFileSync(path.join(ROOT, 'dashboard', 'server.mjs'), 'utf8');
// The two payload caps moved to the shared scan in plan WS4; the server still applies them, through its aliases.
const SCAN = fs.readFileSync(path.join(ROOT, 'app', 'session-scan.mjs'), 'utf8');

test('the README states the derived folder rule with an example', () => {
  assert.match(README, /separator replaced by a dash|separators replaced by a dash/);
  assert.match(README, /-Users-x-projects-demo/, 'an example is worth more than the rule');
});

test('the README states the truncation limits in a sentence, not as digits anywhere on the page', () => {
  // A number in a page is not a statement: `80` also matches `:5180`, `12` matches a `--still` list, and 220 and 60
  // appear in code blocks. The first version asserted `README.includes(figure)` and four of five assertions passed
  // after the paragraph was deleted. Phrase, then figure inside it.
  const limits = [
    [/slice\(0, 220\)/, /keep 220 characters/, SERVER],
    [/slice\(0, 120\)/, /a derived title 120/, SERVER],
    [/slice\(0, 60\)/, /mode 60/, SERVER],
    [/MAX_EVENTS = 80/, /at most 80 events/, SCAN],
    [/MAX_SESSIONS = 12/, /12 sessions/, SCAN],
  ];

  for (const [server, phrase, source] of limits) {
    assert.match(source, server, 'the code applies ' + server);
    assert.match(README, phrase, 'the README states it: ' + phrase);
  }
});

test('the README names every mode sessionText accepts', () => {
  const modes = /const SESSION_TEXT = \[([^\]]+)\]/.exec(SERVER)?.[1].match(/'([^']+)'/g)?.map((value) => value.slice(1, -1)) ?? [];
  const missing = modes.filter((mode) => !README.includes('`' + mode + '`'));

  assert.deepEqual(missing, [], 'a mode nobody documents is a mode nobody uses');
});
