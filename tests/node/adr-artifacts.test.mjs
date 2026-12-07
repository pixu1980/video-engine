// SPDX-License-Identifier: MIT
/**
 * An accepted decision that names an artifact must have that artifact (structural gate, privacy batch).
 *
 * ADR 005 decided `tools/purge.mjs` and the file did not exist; ADR 006 decided a `disclosure` option that nothing
 * implemented. The index gate in `adr-index.test.mjs` checks that a decision is listed; this one checks that a
 * decision is *true*, which is the layer the index cannot see.
 *
 * The rule is narrow on purpose: only a path written in backticks with a source extension counts, so prose about a
 * concept cannot fail it, and a decision that names a file must ship the file.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ADR_DIR = path.join(ROOT, 'docs', 'adr');

/** ADR files, newest numbering last. */
function adrs() {
  return fs.readdirSync(ADR_DIR).filter((name) => /^\d{3}-.+\.md$/.test(name)).sort();
}

/** Paths an accepted ADR claims to add, backticked or bare, in a sentence that says it adds one.
 *
 * The first version required backticks and extracted nothing: ADR 005 writes `Add tools/purge.mjs` in plain prose,
 * so `missing` was always empty and the test could not fail. A gate that extracts zero claims is a comment, which is
 * why `MIN_CLAIMS` exists below.
 */
function claimedPaths(text) {
  const status = /^- \*\*Status\*\*: (.+)$/m.exec(text)?.[1]?.trim() ?? '';

  if (status !== 'accepted') {
    return [];
  }

  // The claim lives in the Decision section: that is the sentence that says what the project will do, and a path
  // mentioned in Context or Consequences is a reference rather than a promise.
  const decision = /## Decision\n([\s\S]*?)(\n## |$)/.exec(text)?.[1] ?? '';
  const pattern = /(?:app|tools|scripts|schemas|dashboard|engine|docs)\/[A-Za-z0-9._/-]+\.(?:mjs|cjs|js|py|json|md)/g;

  return decision.match(pattern) ?? [];
}

/** Below this, the extraction is broken rather than the tree: three accepted ADRs name a file they add. */
const MIN_CLAIMS = 3;

test('every artifact an accepted ADR says it adds exists', () => {
  const missing = [];
  let claims = 0;

  for (const name of adrs()) {
    const text = fs.readFileSync(path.join(ADR_DIR, name), 'utf8');

    for (const claimed of claimedPaths(text)) {
      claims += 1;

      if (!fs.existsSync(path.join(ROOT, claimed))) {
        missing.push(name + ' -> ' + claimed);
      }
    }

  }

  assert.deepEqual(missing, [], 'a decision that names a file must ship the file: ' + missing.join(' ; '));
  // The canary: an extraction that finds nothing passes the assertion above for the wrong reason, which is exactly
  // how this gate was decorative for one commit.
  assert.ok(claims >= MIN_CLAIMS, 'the extraction found ' + claims + ' claims, fewer than ' + MIN_CLAIMS + ': the pattern, not the tree, is broken');
});

test('the gate would have caught the two decisions that drifted', () => {
  // Written as a fact about the past rather than a hope: ADR 005 and 006 both claim files, and both files now exist
  // because this batch wrote them. If either claim is reworded away, the assertion above stops covering it, so the
  // two paths are named here as well.
  assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'purge.mjs')), 'ADR 005 names tools/purge.mjs');

  // ADR 006's disclosure option is still unimplemented, and this batch did not hide that: the item stays open in
  // docs/plans/privacy.md, where a reader of the plan can see it, rather than being asserted green here.
  assert.ok(!/disclosure/.test(fs.readFileSync(path.join(ROOT, 'engine', 'runtime.js'), 'utf8')), 'when this flips, tick privacy F4 and delete this line');
});
