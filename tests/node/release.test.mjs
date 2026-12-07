/**
 * Release gate (plan step oss WS1-T3, O3).
 *
 * The release workflow cannot run here: it needs a pushed tag and a token. What can run here is the half that
 * decides whether a release is allowed to start, and it runs against a scratch repository so the assertions do
 * not touch this one's tags. Four facts:
 *
 *   1. no tag  -> release-check exits 1 and says a release starts from a tag;
 *   2. tag      -> release-check exits 0 when the tag agrees with package.json;
 *   3. mismatch -> a tag that disagrees with the manifest exits 1;
 *   4. the changelog covers the range -> a missing commit and an invented line both exit 1.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A repository with two conventional commits, the two tools, and a manifest at 0.1.0. */
function scratchRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-release-'));

  fs.mkdirSync(path.join(dir, 'tools'));
  fs.mkdirSync(path.join(dir, 'app'));
  fs.copyFileSync(path.join(ROOT, 'app', 'entry.mjs'), path.join(dir, 'app', 'entry.mjs'));

  for (const tool of ['changelog.mjs', 'release-check.mjs']) {
    fs.copyFileSync(path.join(ROOT, 'tools', tool), path.join(dir, 'tools', tool));
  }

  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'scratch', version: '0.1.0' }, null, 2) + '\n');

  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  git('init', '-q');
  git('config', 'user.email', 'gate@example.test');
  git('config', 'user.name', 'gate');
  git('config', 'commit.gpgsign', 'false');
  git('add', '-A');
  git('commit', '-qm', 'chore(suite): scaffold');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'a\n');
  git('add', 'a.txt');
  git('commit', '-qm', 'feat(engine): render a scene');
  fs.writeFileSync(path.join(dir, 'b.txt'), 'b\n');
  git('add', 'b.txt');
  git('commit', '-qm', 'fix(shell): never send to a destroyed window');

  return { dir, git };
}

/** Run a tool inside the scratch repo. Returns exit code, stdout and stderr. */
function run(dir, tool, ...args) {
  const result = spawnSync(process.execPath, [path.join(dir, 'tools', tool), ...args], { cwd: dir, encoding: 'utf8' });

  return { code: result.status, out: result.stdout ?? '', err: result.stderr ?? '' };
}

/** Write the CHANGELOG the tool generates, then commit it, the way a release does.
 *
 * The message is a parameter because the interesting case is the first release: the commit that creates this
 * file is a feature commit and sits inside the tag it describes. A file cannot list its own commit, so the
 * generator must leave that commit out.
 */
function writeChangelog(dir, git, tag, message = 'docs(release): add the changelog') {
  const notes = run(dir, 'changelog.mjs', '--tag', tag).out;

  fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [Unreleased]\n\n' + notes);
  git('add', 'CHANGELOG.md');
  git('commit', '-qm', message);
}

test('a release refuses to start without a tag, and accepts one that matches the manifest', () => {
  const { dir, git } = scratchRepo();

  try {
    const before = run(dir, 'release-check.mjs', '--tag', 'v0.1.0');

    assert.equal(before.code, 1, 'an untagged HEAD must not release');
    assert.match(before.err, /HEAD carries no tag/);

    writeChangelog(dir, git, 'v0.1.0');
    git('tag', 'v0.1.0');

    const after = run(dir, 'release-check.mjs', '--tag', 'v0.1.0');

    assert.equal(after.code, 0, after.err);
    assert.match(after.out, /agrees with package\.json/);

    const mismatch = run(dir, 'release-check.mjs', '--tag', 'v9.9.9');

    assert.equal(mismatch.code, 1, 'a tag that disagrees with package.json must not release');
    assert.match(mismatch.err, /the release expects v9\.9\.9/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the changelog is generated from commits, and a missing or invented line fails the check', () => {
  const { dir, git } = scratchRepo();

  try {
    const notes = run(dir, 'changelog.mjs', '--tag', 'v0.1.0');

    assert.match(notes.out, /### Added\n\n- render a scene \(engine\)/);
    assert.match(notes.out, /### Fixed\n\n- never send to a destroyed window \(shell\)/);
    assert.doesNotMatch(notes.out, /scaffold/, 'a chore commit carries no release note');

    writeChangelog(dir, git, 'v0.1.0');
    git('tag', 'v0.1.0');

    assert.equal(run(dir, 'changelog.mjs', '--tag', 'v0.1.0', '--check').code, 0);

    const file = path.join(dir, 'CHANGELOG.md');
    const complete = fs.readFileSync(file, 'utf8');

    fs.writeFileSync(file, complete.replace('- render a scene (engine)\n', ''));

    const missing = run(dir, 'changelog.mjs', '--tag', 'v0.1.0', '--check');

    assert.equal(missing.code, 1, 'a commit with no line means the file stopped matching what shipped');
    assert.match(missing.err, /no section for v0\.1\.0, or it misses a commit/);

    fs.writeFileSync(file, complete + '- a line nobody committed\n');

    const invented = run(dir, 'changelog.mjs', '--tag', 'v0.1.0', '--check');

    assert.equal(invented.code, 1, 'a line with no commit is an invention');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the commit that creates the changelog does not have to list itself', () => {
  // The case that failed in reality on v0.1.0: a `feat` commit writes CHANGELOG.md and lands inside its own
  // tag. Without the exclusion the generator asks for a line the file cannot hold, and the release gate
  // fails at every first tag.
  const { dir, git } = scratchRepo();

  try {
    writeChangelog(dir, git, 'v0.1.0', 'feat(release): generate the changelog and gate the tag');
    git('tag', 'v0.1.0');

    const notes = run(dir, 'changelog.mjs', '--tag', 'v0.1.0');

    assert.doesNotMatch(notes.out, /generate the changelog and gate the tag/, 'the file that writes the file is not content');
    assert.equal(run(dir, 'changelog.mjs', '--tag', 'v0.1.0', '--check').code, 0, 'and the check passes at the tag');
    assert.equal(run(dir, 'changelog.mjs', '--tag', '0.1.0', '--check').code, 0, 'without the leading v too');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('an unknown tag is one sentence and exit 2, not a stack', () => {
  const { dir } = scratchRepo();

  try {
    const missing = run(dir, 'changelog.mjs', '--tag', 'v9.9.9', '--check');

    assert.equal(missing.code, 2);
    assert.match(missing.err, /no tag v9\.9\.9 in this repository/);
    assert.doesNotMatch(missing.err, /at Object|at Module|Error:/, 'no stack for a plain typo');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the release workflow runs the gate before it can draft anything', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'release.yml'), 'utf8');
  const gate = workflow.indexOf('node tools/release-check.mjs');
  const draft = workflow.indexOf('gh release create');

  assert.ok(gate > 0, 'the workflow runs release-check');
  assert.ok(draft > gate, 'the draft step comes after the gate, never before it');
  assert.match(workflow, /tags: \['v\*'\]/, 'a release starts from a tag');
  assert.match(workflow, /--draft/, 'the release is a draft: a tag created locally is not a release');
});
