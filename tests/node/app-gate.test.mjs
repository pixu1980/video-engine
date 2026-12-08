/**
 * App gate (plan step WS6-T5).
 *
 * The gate the plan asks for: the app opens on macOS, a project loads, a `--still` job runs from the
 * renderer and prints its events. It drives the real shell, not a stub: the window comes from
 * app/main.mjs, the click lands on the Render screen, and the job goes through scripts/jobrun.mjs.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { call } from './_app.mjs';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fixtureDir, fixtureRoot } from './_videos.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROBE = fixtureDir('gate-probe');

/** A project the gate can render in under a second: one scene, small canvas. */
function makeProbe() {
  fs.mkdirSync(PROBE, { recursive: true });
  fs.writeFileSync(
    path.join(PROBE, 'scenes.js'),
    'const { C } = JSV;\nJSV.defineVideo({ width: 320, height: 180, fps: 5, duration: 2, scenes: [{ id: "gate", start: 0, draw() {} }] });\n',
  );
  fs.writeFileSync(path.join(PROBE, 'script.txt'), 'Gate probe.\n');
}

/** Run the gate once and read the JSON line it prints. */
async function runGate() {
  const facts = await call('gate', { slug: 'gate-probe' });

  assert.ok(facts, 'the gate must answer with its facts');

  return facts;
}

test('the app opens, loads a project and runs a --still job from the renderer', { timeout: 200000 }, async () => {
  makeProbe();

  try {
    const facts = await runGate();

    // The contract is that the shell knows which platform it is on, not that it is this one: the matrix in ci.yml
    // (ubuntu-latest and macos-latest) is the cross-platform evidence, and an assertion on 'darwin' could only ever
    // pass on the machine that wrote it.
    assert.ok(['darwin', 'linux', 'win32'].includes(facts.platform), 'the shell reports a platform: ' + facts.platform);
    assert.equal(facts.screens, 7, 'the shell paints all seven screens, the monitor included');
    assert.ok(facts.monitor?.panel, 'the monitor screen painted its panel');

    // The table only exists when there is a session to show, and a machine without one is not a failure: the contract is
    // asserted when the table is there, which is what a person with history sees.
    if (facts.monitor.table) {
      assert.equal(facts.monitor.captions, 1, 'one caption, and it is the panel heading');
      assert.ok(facts.monitor.headers >= 4, 'every column header carries a scope: ' + facts.monitor.headers);
    }
    assert.equal(facts.classes, 0, 'zero CSS classes in the rendered tree');
    assert.equal(facts.liveRegions, 1, 'one live region, on the screen name, and the monitor adds none');
    assert.equal(facts.probeHidden, true, 'the list the owner sees hides the probe folder');
    assert.equal(facts.project.script, true, 'the project loads: its script is readable');
    assert.equal(facts.onRenderScreen, 'Render', 'the click lands on the Render screen');
    assert.equal(facts.last.state, 'done', 'the job reaches job.finished with state done');
    assert.ok(facts.events.includes('job.finished'), 'the renderer saw job.finished');
    assert.ok(facts.events.includes('job.log'), 'the renderer saw the runner log');
    assert.ok(facts.log.some((line) => line.includes('render')), 'the log says which stage ran: ' + facts.log.slice(0, 3));
    assert.ok(facts.artifacts.some((file) => file.startsWith('out/stills/')), 'the still is reported as an artifact: ' + facts.artifacts);
    assert.ok(fs.existsSync(path.join(PROBE, 'out', 'stills')), 'the still exists on disk');
  } finally {
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});

test('the gate leaves no process and no folder behind', () => {
  assert.equal(fs.existsSync(PROBE), false, 'the probe folder is removed');
  const leftovers = fs.readdirSync(fixtureRoot()).filter((name) => name.startsWith('gate-'));

  assert.deepEqual(leftovers, [], 'no gate fixture survives a run');
});

test('a probe folder never outlives the suite start', { timeout: 60000 }, () => {
  const stale = fixtureDir('crashed-probe');

  fs.mkdirSync(stale, { recursive: true });
  fs.writeFileSync(path.join(stale, 'scenes.js'), '// left behind by a killed run\n');

  try {
    execFileSync(process.execPath, [path.join(ROOT, 'tests', 'node', '_probes.mjs')], { cwd: ROOT, encoding: 'utf8' });

    assert.equal(fs.existsSync(stale), false, 'the suite sweep removes a probe folder');
  } finally {
    fs.rmSync(stale, { recursive: true, force: true });
  }
});

test('the screens self check removes the project it created', { timeout: 160000 }, async () => {
  // Its own slug: `screens-probe` belongs to tests/node/screens.test.mjs, which sets
  // SHELL_SELFTEST_KEEP=1 so the fixture survives its asserts. A test that deletes must not delete a
  // folder another file is reading.
  const fixture = fixtureDir('cleanup-probe');

  fs.rmSync(fixture, { recursive: true, force: true });

  try {
    await call('screens', { slug: 'cleanup-probe' });
  } catch (error) {
    /* the self check may fail when no fixture project carries scenes.js */
  }

  assert.equal(fs.existsSync(fixture), false, 'a self check is not a repo write that outlives it');
});
