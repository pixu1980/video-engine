/**
 * Path guards contract (WS6-T2 correction 1, security item S3).
 *
 * The check has to survive a symlink. A textual prefix test does not, so both validators resolve the
 * real path of the candidate and of the root before comparing them.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { isInsideReal, resolveProject, resolveRepoJsonUrl } from '../../app/safe-path.mjs';

function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-paths-'));
  const videos = path.join(root, 'videos');
  fs.mkdirSync(path.join(videos, 'real-project'), { recursive: true });
  fs.writeFileSync(path.join(videos, 'real-project', 'scenes.js'), '// scenes\n');
  fs.writeFileSync(path.join(root, 'inside.json'), '{"ok":true}\n');
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-outside-'));
  fs.writeFileSync(path.join(outside, 'secret.json'), '{"secret":true}\n');
  fs.mkdirSync(path.join(outside, 'project'), { recursive: true });
  fs.writeFileSync(path.join(outside, 'project', 'scenes.js'), '// scenes\n');

  return { root, videos, outside };
}

test('a real project folder inside videos resolves', () => {
  const { videos } = sandbox();
  const real = resolveProject('real-project', videos);
  assert.equal(path.basename(real), 'real-project');
});

test('a symlinked project that points outside videos is refused', () => {
  const { videos, outside } = sandbox();
  fs.symlinkSync(path.join(outside, 'project'), path.join(videos, 'escape'));
  assert.throws(() => resolveProject('escape', videos), /project outside the videos folder/);
});

test('a slug with a path separator is refused before any filesystem call', () => {
  const { videos } = sandbox();

  for (const bad of ['../etc', 'a/b', 'Real', '', 'x y']) {
    assert.throws(() => resolveProject(bad, videos), /invalid project slug/);
  }
});

test('a project without scenes.js is refused', () => {
  const { videos } = sandbox();
  fs.mkdirSync(path.join(videos, 'empty'));
  assert.throws(() => resolveProject('empty', videos), /unknown project/);
});

test('a JSON file inside the repository resolves', () => {
  const { root } = sandbox();
  const file = resolveRepoJsonUrl(pathToFileURL(path.join(root, 'inside.json')).href, root);
  assert.equal(path.basename(file), 'inside.json');
});

test('a symlinked JSON file that points outside the repository is refused', () => {
  const { root, outside } = sandbox();
  fs.symlinkSync(path.join(outside, 'secret.json'), path.join(root, 'leak.json'));
  assert.throws(
    () => resolveRepoJsonUrl(pathToFileURL(path.join(root, 'leak.json')).href, root),
    /path outside the repository/,
  );
});

test('a URL that is not a file URL is refused', () => {
  const { root } = sandbox();
  assert.throws(() => resolveRepoJsonUrl('https://example.test/x.json', root), /only file: URLs/);
  assert.throws(() => resolveRepoJsonUrl(undefined, root), /only file: URLs/);
});

test('a path without .json or without a file is refused', () => {
  const { root } = sandbox();
  fs.writeFileSync(path.join(root, 'notes.md'), '# notes\n');
  assert.throws(() => resolveRepoJsonUrl(pathToFileURL(path.join(root, 'notes.md')).href, root), /only existing \.json/);
  assert.throws(() => resolveRepoJsonUrl(pathToFileURL(path.join(root, 'missing.json')).href, root), /only existing \.json/);
});

test('isInsideReal compares resolved paths, not strings', () => {
  const { root, outside } = sandbox();

  assert.equal(isInsideReal(path.join(root, 'inside.json'), root), true);
  assert.equal(isInsideReal(path.join(outside, 'secret.json'), root), false);
  assert.equal(isInsideReal(path.join(root, 'nope'), root), false);
});

test('a write may name a project that does not exist yet, a read may not', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-write-'));

  try {
    const fresh = resolveProject('new-project', root, { mustExist: false });

    assert.equal(fresh, path.join(fs.realpathSync(root), 'new-project'));
    assert.throws(() => resolveProject('new-project', root), /project outside the videos folder/);
    assert.throws(() => resolveProject('../escape', root, { mustExist: false }), /invalid project slug/);
    assert.throws(() => resolveProject('.hidden', root, { mustExist: false }), /invalid project slug/);
    assert.throws(() => resolveProject('New', root, { mustExist: false }), /invalid project slug/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('a write resolves the real videos folder, so a symlinked root is the root', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-realroot-'));
  const link = path.join(root, 'videos-link');

  fs.mkdirSync(path.join(root, 'real-videos'));
  fs.symlinkSync(path.join(root, 'real-videos'), link);

  try {
    const target = resolveProject('fresh', link, { mustExist: false });

    assert.equal(path.dirname(target), fs.realpathSync(path.join(root, 'real-videos')));
    assert.equal(path.basename(target), 'fresh');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
