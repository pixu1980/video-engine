/**
 * Electron IPC contract (plan step WS6-T2, decision B2).
 *
 * The renderer can only call what the preload exposes, and the main process validates every argument.
 * Both halves are asserted against a running app: the surface works, and the six hostile calls are
 * refused with a specific message.
 *
 * The theme registry arrives through IPC, not through fetch: that is the B2 proof, since the window
 * is loaded from a file and no http origin exists.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { call } from './_app.mjs';
import { fixtureDir, removeFixtureDir } from './_videos.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Both fixtures live in a private root (`tests/node/_videos.mjs`), never in the owner's videos/. The probe
// keeps the `-probe` suffix so the hidden rule stays under test; the second keeps a neutral name so the
// list has one project to answer with on a fresh checkout.
const PROBE = fixtureDir('job-probe');
const VISIBLE = fixtureDir('ipc-fixture');
const ESCAPE = fixtureDir('symlink-probe');

/** A folder and a JSON file that live outside the repo, reachable only through a symlink. */
function makeEscapeTarget() {
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-escape-'));
  fs.writeFileSync(path.join(outside, 'scenes.js'), '// outside\n');
  fs.writeFileSync(path.join(outside, 'secret.json'), '{"secret":true}\n');

  return outside;
}

function makeProbeProject(outside) {
  // Idempotent on purpose: a killed run can leave the symlink behind, and a throw before scenes.js is
  // written turns the probe into "unknown project" for every later test.
  fs.mkdirSync(PROBE, { recursive: true });
  fs.mkdirSync(VISIBLE, { recursive: true });

  if (outside) {
    fs.rmSync(ESCAPE, { force: true });
    fs.rmSync(path.join(PROBE, 'leak.json'), { force: true });
    fs.symlinkSync(outside, ESCAPE);
    fs.symlinkSync(path.join(outside, 'secret.json'), path.join(PROBE, 'leak.json'));
  }

  fs.writeFileSync(
    path.join(PROBE, 'scenes.js'),
    [
      'const { C } = JSV;',
      'JSV.defineVideo({',
      "  width: 640, height: 360, fps: 10, duration: 1, theme: 'institutional',",
      "  scenes: [{",
      "    id: 'probe',",
      "    start: 0,",
      "    draw(ctx, S) {",
      "      C.text(ctx, S, { text: 'probe', x: 20, y: 120, w: 400, size: 40 });",
      "    },",
      "  }],",
      '});',
      '',
    ].join('\n'),
  );
  fs.copyFileSync(path.join(PROBE, 'scenes.js'), path.join(VISIBLE, 'scenes.js'));
}

/** Remove both fixtures. A killed run leaves them behind, so every test that makes one removes one. */
function removeFixtures() {
  removeFixtureDir('job-probe');
  removeFixtureDir('ipc-fixture');
}

function runSelfTest(options = {}) {
  return call('ipc', { runJob: true, ...options });
}

test('the preload surface answers, and the theme registry comes through IPC', { timeout: 160000 }, async () => {
  makeProbeProject();

  try {
    const facts = await runSelfTest();
    assert.ok(facts.projects.includes('ipc-fixture'), 'projects.list must return a real folder, not only probes');
    assert.ok(facts.projectCount >= 1, 'projects.list must return at least the fixture');
    assert.equal(facts.themes.count, 7, 'the seven themes must arrive without an http origin');
    assert.equal(facts.themes.defaultTheme, 'institutional');
    assert.deepEqual(facts.readKeys, ['artifacts', 'brief', 'job', 'script', 'slug', 'words']);
  } finally {
    removeFixtures();
    fs.rmSync(ESCAPE, { force: true });
  }
});

test('every hostile argument is refused in main, with a reason', { timeout: 160000 }, async () => {
  const outside = makeEscapeTarget();

  makeProbeProject(outside);

  try {
    const facts = await runSelfTest();
    assert.match(facts.badSlug, /invalid project slug/);
    assert.match(facts.badUrl, /path outside the repository/);
    assert.match(facts.httpUrl, /only file: URLs are accepted/);
    assert.match(facts.badStage, /invalid stage: shell/);
    assert.match(facts.badArgs, /short string without control characters/);
    // Containment now comes first: a path outside is answered as outside, whatever it holds, so the
    // renderer cannot use this call to probe for existence. The symlink cases below cover the rest.
    assert.match(facts.themesRefused, /path outside the repository/);
    assert.match(facts.symlinkProject, /project outside the videos folder/);
    assert.match(facts.symlinkJson, /path outside the repository/);

    for (const value of [facts.badSlug, facts.badUrl, facts.httpUrl, facts.badStage, facts.badArgs, facts.themesRefused]) {
      assert.notEqual(value, 'accepted');
    }
  } finally {
    removeFixtures();
    fs.rmSync(ESCAPE, { force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('a job started from the renderer runs through jobrun and reports events', { timeout: 160000 }, async () => {
  makeProbeProject();

  try {
    const facts = await runSelfTest();
    assert.ok(facts.job, 'the job branch must run');
    // A test whose failure says only 'error' !== 'done' costs a round trip to the runner every time. The child's last
    // stderr lines are the cause, so they travel with the assertion.
    // Every event the renderer collected, in order, with its payload: the counts say a job failed, the events say
    // where. A tail of the last six was still a summary, and a summary of nothing is the message this replaces.
    const transcript = (facts.job.detail ?? []).map((entry, index) => index + '. ' + entry.event + (entry.message ? ': ' + entry.message : '')).join('\n');

    assert.equal(facts.job.finished.state, 'done', JSON.stringify(facts.job) + '\nevents (' + (facts.detail ?? []).length + '):\n' + (transcript || '(none)'));
    assert.equal(facts.job.finished.exitCode, 0);
    assert.ok(facts.job.events > 0, 'job events must reach the renderer');
    assert.ok(facts.job.artifacts >= 1, 'the artifact list must show the render output');
  } finally {
    removeFixtures();
    fs.rmSync(ESCAPE, { force: true });
  }
});

test('the preload exports only the named surface, no raw ipcRenderer', () => {
  const preload = fs.readFileSync(path.join(ROOT, 'app', 'preload.cjs'), 'utf8');

  assert.ok(!preload.includes('exposeInMainWorld(\'ipcRenderer\''), 'ipcRenderer must never be exposed');

  for (const name of ['projects', 'artifacts', 'jobs', 'readJson', 'themes']) {
    assert.ok(preload.includes(name + ':') || preload.includes(name + ': '), 'missing surface ' + name);
  }

  assert.ok(preload.includes('removeListener'), 'jobs.on must return an unsubscribe');
});

test('a brief saves into a project that does not exist yet', { timeout: 160000 }, async () => {
  const slug = 'create-probe';
  const dir = fixtureDir(slug);

  makeProbeProject();
  fs.rmSync(dir, { recursive: true, force: true });

  try {
    const facts = await runSelfTest({ createProject: slug });

    assert.equal(facts.created.wrote.includes('brief.json'), true, JSON.stringify(facts.created));
    assert.equal(fs.existsSync(path.join(dir, 'brief.json')), true, 'the folder is created on the first write');
    assert.match(fs.readFileSync(path.join(dir, 'brief.md'), 'utf8'), /^# Brief/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    removeFixtures();
  }
});

test('probe folders stay hidden from the list the owner sees', { timeout: 160000 }, async () => {
  makeProbeProject();

  try {
    const facts = await runSelfTest({});

    assert.equal(facts.probeHidden, true, 'a leftover probe is not a project in the UI');
    assert.doesNotMatch(facts.projects.join(','), /-probe/);
  } finally {
    removeFixtures();
  }
});
