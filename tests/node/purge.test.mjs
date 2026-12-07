// SPDX-License-Identifier: MIT
/**
 * Erasure (privacy item F2, ADR 005).
 *
 * `tools/purge.mjs` was decided and never written; this gate is what keeps the decision from drifting away again.
 * The dry run is the case that matters: the command a person types by accident must delete nothing, and the files
 * that are the project must survive the one they type on purpose.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { purge, targetsOf } from '../../tools/purge.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A project with one file of every kind the purge distinguishes. */
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-purge-'));
  const index = ['scenes.js', 'brief.md', 'script.txt', 'words.json', 'transcript.txt', 'captions.srt', 'audio/voice.mp3', 'out/video.mp4', 'storyboard/_board.png', 'sources/one.json', 'assets/logo.png'];

  for (const file of index) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), file);
  }

  return root;
}

test('the dry run lists the derived files and removes nothing', () => {
  const project = fixture();

  try {
    const before = fs.readdirSync(project).sort();
    const targets = targetsOf(project).map((target) => target.path).sort();

    assert.deepEqual(targets, ['audio', 'captions.srt', 'out', 'sources', 'storyboard', 'transcript.txt', 'words.json']);
    assert.deepEqual(fs.readdirSync(project).sort(), before, 'listing is not removing');
    assert.ok(targets.every((name) => !['scenes.js', 'brief.md', 'script.txt', 'assets'].includes(name)), 'the project itself survives');
  } finally {
    fs.rmSync(project, { recursive: true, force: true });
  }
});

test('the purge removes the derived files and keeps the ones that are the project', () => {
  const project = fixture();

  try {
    const removed = purge(project);

    assert.equal(removed.length, 7);
    assert.deepEqual(fs.readdirSync(project).sort(), ['assets', 'brief.md', 'scenes.js', 'script.txt']);
  } finally {
    fs.rmSync(project, { recursive: true, force: true });
  }
});

test('--keep-voice leaves the voice and its transcript in place', () => {
  const project = fixture();

  try {
    const targets = targetsOf(project, { keepVoice: true }).map((target) => target.path);

    assert.ok(!targets.includes('audio'));
    assert.ok(!targets.includes('words.json'));
    assert.ok(targets.includes('out'));
  } finally {
    fs.rmSync(project, { recursive: true, force: true });
  }
});

test('a path that is not a project under the videos root is a usage error, not an empty success', () => {
  const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'purge.mjs'), 'examples/mindmap'], { cwd: ROOT, encoding: 'utf8' });

  assert.equal(run.status, 2, 'a folder the tool never looks at is not a success');
  assert.match(run.stderr, /pass a project under/);
});

test('the command without --yes prints the dry run and deletes nothing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-purge-cli-'));
  const project = path.join(root, 'demo');

  fs.mkdirSync(path.join(project, 'audio'), { recursive: true });
  fs.writeFileSync(path.join(project, 'scenes.js'), '// scene\n');
  fs.writeFileSync(path.join(project, 'audio', 'voice.mp3'), 'ID3');

  try {
    const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'purge.mjs'), 'demo'], {
      cwd: ROOT,
      env: { ...process.env, VIDEO_ENGINE_VIDEOS: root },
      encoding: 'utf8',
    });

    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /dry run: demo/);
    assert.ok(fs.existsSync(path.join(project, 'audio', 'voice.mp3')), 'a dry run that deletes is not a dry run');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
