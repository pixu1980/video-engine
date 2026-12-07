/**
 * Artifact list contract (plan step WS5-T4, finding F12).
 *
 * Runs the real runner with the fake-stage seam, then checks out/artifacts.json against
 * schemas/artifacts.schema.json. No render, no network.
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
import { validate } from '../../schemas/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RUNNER = path.join(ROOT, 'scripts', 'jobrun.mjs');
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'artifacts.schema.json'), 'utf8'));

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-artifacts-'));
  fs.mkdirSync(path.join(dir, 'out'), { recursive: true });

  return dir;
}

function fakeStage(dir, body) {
  const file = path.join(dir, 'stage.mjs');
  fs.writeFileSync(file, body);

  return file;
}

function run(dir, stagePath, flags = []) {
  const result = spawnSync(process.execPath, [RUNNER, 'render', dir, '--', ...flags], {
    cwd: ROOT,
    env: { ...process.env, JOBRUN_STAGE_CMD: JSON.stringify([process.execPath, stagePath]) },
    encoding: 'utf8',
  });

  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const writesArtifact = "import fs from 'node:fs';\nfs.writeFileSync('out/video.mp4', 'x'.repeat(1200));\n";
const fails = 'process.exit(2);\n';

test('a done job writes an artifact entry with path, stage, bytes and timestamp', () => {
  const dir = project();

  try {
    const stage = fakeStage(dir, writesArtifact);
    assert.equal(run(dir, stage).status, 0);
    const file = path.join(dir, 'out', 'artifacts.json');
    const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(validate(payload, SCHEMA), []);
    assert.equal(payload.artifacts.length, 1);
    const entry = payload.artifacts[0];
    assert.equal(entry.path, 'out/video.mp4');
    assert.equal(entry.stage, 'render');
    assert.equal(entry.bytes, 1200);
    assert.match(entry.at, /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a second run replaces the entry instead of duplicating it', () => {
  const dir = project();

  try {
    const stage = fakeStage(dir, writesArtifact);
    run(dir, stage);
    run(dir, stage);
    const payload = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'artifacts.json'), 'utf8'));
    assert.deepEqual(payload.artifacts.map((entry) => entry.path), ['out/video.mp4']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a failed job writes no artifact entry', () => {
  const dir = project();

  try {
    const stage = fakeStage(dir, fails);
    assert.equal(run(dir, stage).status, 2);
    const file = path.join(dir, 'out', 'artifacts.json');
    assert.equal(fs.existsSync(file), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the schema rejects an absolute path and a parent segment', () => {
  const base = { job: 'render-x', artifacts: [{ path: 'out/video.mp4', stage: 'render', bytes: 1, at: '2026-12-06T14:00:00.000Z' }] };
  assert.deepEqual(validate(base, SCHEMA), []);

  for (const bad of ['/etc/passwd', '../escape.mp4', 'out/../../x.mp4']) {
    const payload = { ...base, artifacts: [{ ...base.artifacts[0], path: bad }] };

    assert.ok(validate(payload, SCHEMA).length > 0, 'schema must reject ' + bad);
  }
});
