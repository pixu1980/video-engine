// SPDX-License-Identifier: MIT
/**
 * One scan for "which folder is a project" (architect item F8, sub-item 10.2).
 *
 * Before this module the app required `scenes.js` and hid `-probe` folders, while the dashboard accepted
 * `scenes.js` or `brief.md` and showed probes. A fixture with all four cases proves both callers now answer the
 * same question, and that the projections differ only where they should.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { listProjectDirs, slugOf } from '../../app/projects.mjs';

/** Four folders: scenes only, brief only, a probe, and something that is not a project. */
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-scan-'));

  for (const [name, file] of [['with-scenes', 'scenes.js'], ['with-brief', 'brief.md'], ['leftover-probe', 'scenes.js'], ['not-a-project', 'notes.txt']]) {
    fs.mkdirSync(path.join(root, name));
    fs.writeFileSync(path.join(root, name, file), '// fixture\n');
  }

  return root;
}

test('the shared scan accepts scenes.js or brief.md and hides probe folders', () => {
  const root = fixture();

  try {
    const slugs = listProjectDirs(root).map(slugOf).sort();

    assert.deepEqual(slugs, ['with-brief', 'with-scenes']);
    assert.deepEqual(listProjectDirs(root, { hideProbe: false }).map(slugOf).sort(), ['leftover-probe', 'with-brief', 'with-scenes']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('an absent root answers an empty list rather than throwing', () => {
  assert.deepEqual(listProjectDirs(path.join(os.tmpdir(), 'jsv-does-not-exist-' + Date.now())), []);
});

test('both callers import the one scan, and neither keeps its own copy', () => {
  const app = fs.readFileSync(new URL('../../app/main.mjs', import.meta.url), 'utf8');
  const dashboard = fs.readFileSync(new URL('../../dashboard/server.mjs', import.meta.url), 'utf8');

  assert.match(app, /import \{ listProjectDirs, slugOf \} from '\.\/projects\.mjs'/);
  assert.match(dashboard, /import \{ listProjectDirs \} from '\.\.\/app\/projects\.mjs'/);

  // The tell of a second copy: a readdirSync over the projects root in either caller.
  assert.doesNotMatch(app, /readdirSync\(VIDEOS/);
  assert.doesNotMatch(dashboard, /readdirSync\(VIDEOS/);
});
