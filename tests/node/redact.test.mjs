// SPDX-License-Identifier: MIT
/**
 * The mask, before anything consumes it (privacy item F7, sub-item 9.3; ADR 016).
 *
 * The three shapes are the whole contract, so they are fixtures here rather than a paragraph: a home path on three
 * platforms including the Windows spellings that usually break this kind of mask, an email, and a remote in both the
 * scp form and the URL form. Nothing else is masked, and the test says so by asserting the rest of the string.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MASKS, redact, redactionCount } from '../../app/redact.mjs';

test('a home path becomes <path> on every platform spelling', () => {
  const cases = [
    '/Users/emiliano/Projects/video-engine/script.txt',
    '/home/emiliano/work/scenes.js',
    'C:\\Users\\Emiliano\\Videos\\brief.md',
    'C:/Users/Emiliano/Videos/brief.md',
    'c:/users/emiliano/brief.md',
  ];

  for (const value of cases) {
    const masked = redact('look at ' + value + ' now');

    assert.ok(masked.startsWith('look at ' + MASKS.path), value + ' -> ' + masked);
    assert.ok(masked.endsWith(' now'), 'the text around the path survives: ' + masked);
    assert.doesNotMatch(masked, /Emiliano|emiliano/i, 'no part of the name survives');
  }
});

test('an email becomes <email> and a remote becomes <remote> in both forms', () => {
  assert.equal(redact('write to emiliano.pisu@webidoo.com today'), 'write to ' + MASKS.email + ' today');
  assert.equal(redact('git clone git@github.com:pixu1980/video-engine'), 'git clone ' + MASKS.remote);
  assert.equal(redact('see https://user:token@github.com/owner/repo'), 'see ' + MASKS.remote);
});

test('a token without a dot after the at-sign is not an email', () => {
  assert.equal(redact('the branch fix@2 is merged'), 'the branch fix@2 is merged');
});

test('the mask is idempotent, and the count matches what it did', () => {
  const once = redact('/Users/x/a.txt and a@b.co');

  assert.equal(redact(once), once, 'masking twice changes nothing');
  assert.equal(redactionCount('/Users/x/a.txt and a@b.co'), 2);
});
