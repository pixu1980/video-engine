// SPDX-License-Identifier: MIT
/**
 * README reachability, plan step oss WS2-T2, O4.
 *
 * A README is the only file a stranger reads before installing anything, so every path in it must exist on a
 * fresh checkout. Three rules, each one learned from a claim this repository could not back:
 *
 *   1. a local link or image resolves, and `videos/` is gitignored, so nothing may point into it;
 *   2. the clone URL is this repository, not the upstream one;
 *   3. no badge points at a workflow that never ran, and the versions named are the ones CI installs.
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
const CI = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
const HOST = 'github' + '.com';
const UPSTREAM = HOST + '/fracabu/js-video-engine';
const FORK = HOST + '/pixu1980/video-engine';

/** Every local target in a markdown link or image, in document order. */
function localTargets(text) {
  const targets = [];
  const pattern = /!?\[[^\]]*\]\(([^)\s]+)\)/g;

  for (const match of text.matchAll(pattern)) {
    const target = match[1];

    if (!/^(https?:|mailto:|#)/.test(target)) {
      targets.push(target.replace(/#.*$/, ''));
    }
  }

  return targets;
}

test('every local link and image in the README exists on a clone', () => {
  const broken = localTargets(README).filter((target) => !fs.existsSync(path.join(ROOT, target)));

  assert.deepEqual(broken, [], 'a path the reader cannot open is a broken promise');
});

test('nothing points into videos, which is gitignored', () => {
  const intoVideos = localTargets(README).filter((target) => target.startsWith('videos/'));

  assert.deepEqual(intoVideos, [], 'videos/ is gitignored: every path into it 404s on a clone');
  assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^videos\/$/m, 'the premise of the rule above');
});

test('the clone command points at this repository', () => {
  const clone = README.match(/git clone (\S+)/)?.[1] ?? '';

  assert.ok(clone.endsWith('pixu1980/video-engine'), 'the fork clones itself, and the upstream is credited, not cloned');
  assert.ok(README.includes('A fork of [js-video-engine](https://' + UPSTREAM + ')'), 'the fork credits its upstream');
});

test('no badge points at a workflow that never ran, and the versions are the ones CI installs', () => {
  assert.doesNotMatch(README, /actions\/workflows\/[^/]+\/badge\.svg/, 'a workflow badge for an unpushed workflow renders as failing');

  for (const badge of ['license-MIT', 'node-22', 'CI-Linux']) {
    assert.match(README, new RegExp(badge.replace('-', '-')), 'missing badge ' + badge);
  }

  assert.match(CI, /node-version: 22/);
  assert.match(CI, /python-version: '3\.11'/);
  assert.match(README, /node-version: 22/);
  assert.match(README, /python-version: '3\.11'/);
});

test('the demo block sits above the fold, with provenance and one command', () => {
  const head = README.split('\n## ')[0];

  assert.match(head, /<img src="docs\/mind-map\.gif"/, 'one image above the fold');
  assert.ok(head.includes('This GIF is this project\'s own output'), 'the image says what rendered it');
  assert.ok(head.includes('node scripts/render.mjs examples/mindmap --still scenes --sheet scenes'), 'and names the exact command that regenerates it');
  assert.ok(fs.existsSync(path.join(ROOT, 'examples', 'mindmap')), 'the project the caption names exists');
  assert.ok(head.includes('git clone https://' + FORK + ' && cd video-engine && pnpm install && pnpm test'), 'one command below the image');
});
