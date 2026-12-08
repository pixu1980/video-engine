// SPDX-License-Identifier: MIT
/**
 * The data-part contract (plan step WS2-T3, finding U2).
 *
 * A part is a selector with three possible homes: the stylesheets that style it, the screens that emit it, and the
 * static markup that ships it. When one home disagrees, the component renders unstyled and nothing fails — which is
 * exactly what happened to `screen-facts` and `project-list`. So this gate collects all three sets and fails in both
 * directions: a part styled but never emitted, and a part emitted but never styled.
 *
 * `index.html` is a source in its own right, not a subset of the screens: `shell`, `bar`, `heading`, `meta`, `screen`,
 * `nav` and `main` only ever exist in the markup, and a gate that forgot them would report seven orphans.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RENDERER = path.join(ROOT, 'app', 'renderer');

/** Every data-part value the stylesheets select. */
function styledParts() {
  const found = new Set();
  const files = fs.readdirSync(path.join(RENDERER, 'styles'));

  for (const name of files) {
    const text = fs.readFileSync(path.join(RENDERER, 'styles', name), 'utf8');

    for (const match of text.matchAll(/\[data-part="([^"]+)"\]/g)) {
      found.add(match[1]);
    }
  }

  return found;
}

/** Every data-part the screens emit, through `part:` or a literal attribute. */
function emittedParts() {
  const found = new Set();
  const dirs = [path.join(RENDERER, 'screens'), RENDERER];

  for (const dir of dirs) {
    for (const name of fs.readdirSync(dir).filter((entry) => entry.endsWith('.js'))) {
      const text = fs.readFileSync(path.join(dir, name), 'utf8');

      for (const match of text.matchAll(/part:\s*'([^']+)'/g)) {
        found.add(match[1]);
      }

      for (const match of text.matchAll(/data-part':\s*'([^']+)'/g)) {
        found.add(match[1]);
      }
    }
  }

  return found;
}

/** Every data-part the static markup ships. */
function markupParts() {
  const text = fs.readFileSync(path.join(RENDERER, 'index.html'), 'utf8');
  const found = new Set();

  for (const match of text.matchAll(/data-part="([^"]+)"/g)) {
    found.add(match[1]);
  }

  return found;
}

/**
 * Parts this batch found and did not close, with the reason and the step that owns each. The list is explicit rather
 * than a pattern, so it cannot quietly grow: the gate fails on a ninth part, and WS4 deletes the entries it resolves.
 */
const PENDING = new Map([
  ['body', 'WS4: the monitor screen is the first part that needs a body column'],
  ['summary', 'WS4: the summary strip arrives with the monitor screen'],
  ['skip-link', 'WS3: the skip link exists in the utilities layer and lands in index.html with the nav a11y'],
  ['blocks', 'WS4: emitted by the script screen, styled when the screen is rebuilt on the new panel scale'],
  ['claim-list', 'WS4: same screen, same batch'],
  ['qa-failures', 'WS4: the review screen lists QA failures, styled with the monitor rows'],
  ['source-meta', 'WS4: the sources screen shows license and basis, styled there'],
  ['source-review', 'WS4: same screen'],
]);

const STYLED = styledParts();
const EMITTED = emittedParts();
const MARKUP = markupParts();
const PRODUCED = new Set([...EMITTED, ...MARKUP]);

test('every styled part is produced by a screen or by the markup', () => {
  const orphans = [...STYLED].filter((part) => !PRODUCED.has(part) && !PENDING.has(part)).sort();

  assert.deepEqual(orphans, [], 'a selector nothing emits is a rule that never applies');
});

test('every emitted part is styled', () => {
  const unstyled = [...EMITTED].filter((part) => !STYLED.has(part) && !PENDING.has(part)).sort();

  assert.deepEqual(unstyled, [], 'a part with no rule renders unstyled, which is the U2 failure');
});

test('the two drifts the audit measured are gone, and the extractor saw all three homes', () => {
  assert.equal(STYLED.has('screen-facts'), false, 'the CSS never selected the emitted name');
  assert.equal(EMITTED.has('project-list'), false, 'the emitter was renamed to the CSS name');
  assert.ok(STYLED.has('facts') && EMITTED.has('facts'), 'facts is styled and emitted');
  // `projects` was the flat list of slugs; the redesign replaced it with `project-cards`, and the old selector had to go
  // with it or the gate would have reported a rule that never applies.
  assert.ok(!STYLED.has('projects'), 'the flat list selector is gone');
  assert.ok(STYLED.has('project-cards') && EMITTED.has('project-cards'), 'project-cards is styled and emitted');

  // Canaries: an extractor that finds nothing passes both assertions above for the wrong reason.
  assert.ok(STYLED.size >= 15, 'styled parts found: ' + STYLED.size);
  assert.ok(EMITTED.size >= 8, 'emitted parts found: ' + EMITTED.size);
  assert.ok(MARKUP.size >= 5, 'markup parts found: ' + MARKUP.size);
  // The list above is debt with an owner, not a hole: eight parts, each naming the step that closes it.
  assert.equal(PENDING.size, 8, 'the pending list is the measurement, and it does not grow silently');
});

test('no dead selector survives', () => {
  assert.equal(fs.existsSync(path.join(RENDERER, 'styles')), true, 'the styles layer exists');
  const all = fs.readdirSync(path.join(RENDERER, 'styles'))
    .map((name) => fs.readFileSync(path.join(RENDERER, 'styles', name), 'utf8'))
    .join('\n');

  assert.doesNotMatch(all, /card-unused/, 'the dead selector was deleted with the split and must not return');
});
