// SPDX-License-Identifier: MIT
/**
 * Trademark policy and its effect on the committed examples (plan step oss WS2-T6, O8).
 *
 * The policy is prose, so the gate checks two things it can: the document exists with the four clauses the item
 * asks for, and no committed example ships another project's image file. A logo added later would make the
 * policy false while every other test stayed green.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const POLICY = fs.readFileSync(path.join(ROOT, 'TRADEMARKS.md'), 'utf8');

/** Every committed image or font. `videos/` is gitignored, so the working tree is not the question: git is. */
function assets() {
  const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);

  return tracked.filter((file) => /\.(png|jpg|jpeg|svg|webp|ico|woff2?)$/i.test(file));
}

test('the policy covers names, unofficial use, logos and takedown', () => {
  for (const clause of [/Names and logos of other projects belong to their owners/, /unofficial/, /No logo, icon or wordmark/, /Takedown/]) {
    assert.match(POLICY, clause);
  }

  assert.match(POLICY, /js-video-engine/, 'the upstream name is named by its owner');
  assert.match(POLICY, /not covered by a registered trademark/, 'the policy says what this project cannot claim');
});

test('the examples that carry a third-party name say they are unofficial', () => {
  const scenes = fs.readFileSync(path.join(ROOT, 'examples', 'rulemcp-promo-en', 'scenes.js'), 'utf8');

  assert.match(scenes, /unoff: 'unofficial discuss|unoff: 'unofficial/, 'the cover carries the disclaimer');
  assert.match(POLICY, /rulemcp-promo-en/);
  assert.match(POLICY, /rulemcp-promo-it/);
});

test('no committed example ships an image or a font from another project', () => {
  const committed = assets();
  const suspicious = committed.filter((file) => /logo|brand|wordmark/i.test(path.basename(file)));

  assert.deepEqual(suspicious, [], 'a committed third-party logo makes the policy false');
  assert.ok(committed.length > 0, 'the gate looks at real files: ' + committed.length);
});
