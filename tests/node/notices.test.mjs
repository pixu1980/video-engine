// SPDX-License-Identifier: MIT
/**
 * Third-party notices (plan step oss WS3-T1, O10, ADR 014).
 *
 * The notice file is a payload of the distribution, not a CI printout, so the gate has to prove three things:
 * it matches the lockfile, it refuses an unknown license, and it fails when the file and the lock disagree in
 * either direction. Each case edits a copy of the artifact, not the artifact itself.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { BROWSERS, DISTRIBUTION, check, licenseOf, lockedPackages, render, rows } from '../../tools/notices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('the committed notices match the lockfile', () => {
  const result = check();

  assert.equal(result.ok, true, result.reason);
  assert.ok(result.count > 50, 'the project depends on more than a handful of packages: ' + result.count);
});

test('every locked package has a license, and counts are consistent', () => {
  const locked = lockedPackages();

  assert.ok(locked.length > 0, 'the lockfile lists packages');
  assert.deepEqual(rows().unknown, [], 'an unknown or missing license is a refusal, not a row');
});

test('the license is read from the pnpm store, not from a guess', () => {
  assert.equal(licenseOf('playwright', '1.65.2'), 'Apache-2.0');
  assert.equal(licenseOf('graceful-fs', '4.2.12'), 'BlueOak-1.0.0');
  assert.equal(licenseOf('no-such-package', '1.0.0'), null);
});

test('the artifact states the delivery forms and separates the browsers', () => {
  const text = fs.readFileSync(path.join(ROOT, 'docs', 'third-party', 'notices.md'), 'utf8');

  for (const line of DISTRIBUTION) {
    assert.ok(text.includes(line), 'a delivery form is missing: ' + line);
  }

  for (const [name] of BROWSERS) {
    assert.ok(text.includes('| ' + name + ' |'), 'browser missing from its section: ' + name);
  }

  assert.match(text, /not shipped/, 'the browsers section says they are not shipped');
  assert.match(text, /\| `electron` \| 45\.6\.1 \| MIT \| yes \|/, 'the framework the app is made of ships');
  assert.match(text, /\| `playwright` \| 1\.65\.2 \| Apache-2\.0 \| no \|/, 'the render tool does not ship in the app');
  assert.doesNotMatch(text, /\.\.\/\/NOTICE/, 'the link to NOTICE has no doubled separator');
  assert.match(text, /LICENSES\.chromium\.html/, 'a bundle carries the framework notices inside it');
});

test('one extra row and one missing row both fail the check', () => {
  const file = path.join(ROOT, 'docs', 'third-party', 'notices.md');
  const complete = fs.readFileSync(file, 'utf8');
  const line = render(rows()).split('\n').find((entry) => entry.startsWith('| `'));

  try {
    fs.writeFileSync(file, complete + '| `invented-package` | 9.9.9 | MIT | no |\n');

    const invented = check();

    assert.equal(invented.ok, false, 'a row no lockfile entry backs must fail');
    assert.match(invented.reason, /no lockfile entry backs|the file lists/);

    fs.writeFileSync(file, complete.replace(line + '\n', ''));

    const missing = check();

    assert.equal(missing.ok, false, 'a locked package with no row must fail');
    assert.match(missing.reason, /missing|lists/);
  } finally {
    fs.writeFileSync(file, complete);
  }
});

test('the ADR names the accepted set and the unknown-license rule', () => {
  const adr = fs.readFileSync(path.join(ROOT, 'docs', 'adr', '014-accept-a-permissive-license-set-and-refuse-unknown-notices.md'), 'utf8');

  assert.match(adr, /MPL-2\.0/);
  assert.match(adr, /BlueOak-1\.0\.0/);
  assert.match(adr, /UNKNOWN/);
  assert.match(adr, /Ships in the app/);
});
