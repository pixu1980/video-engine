/**
 * Runner gate (plan step WS5-T5): done, error, cancel, and the two recovery branches.
 *
 * Uses the runner's own seam (`JOBRUN_STAGE_CMD`) so no render and no network is involved.
 * The live/dead recovery cases are the binding correction from the sidecar report
 * 2026-12-06T1500Z: a runner killed with SIGKILL must not lock the project.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RUNNER = path.join(ROOT, 'scripts', 'jobrun.mjs');

const STAGE_DONE = "import fs from 'node:fs';\nconsole.log('human line');\nfs.writeFileSync('out/video.mp4', 'x'.repeat(64));\n";
const STAGE_ERROR = "console.error('boom');\nprocess.exit(4);\n";
const STAGE_HANG = "process.on('SIGTERM', () => {});\nsetInterval(() => {}, 200);\n";
const STAGE_QUIT = "process.on('SIGTERM', () => process.exit(143));\nsetInterval(() => {}, 200);\n";

function project(stageSource) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-runner-'));
  fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
  const stage = path.join(dir, 'stage.mjs');
  fs.writeFileSync(stage, stageSource);

  return { dir, seam: JSON.stringify([process.execPath, stage]) };
}

function env(seam) {
  return { ...process.env, JOBRUN_STAGE_CMD: seam };
}

function runSync({ dir, seam }) {
  return spawnSync(process.execPath, [RUNNER, 'render', dir], { cwd: ROOT, env: env(seam), encoding: 'utf8' });
}

function readJob(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'out', 'job.json'), 'utf8'));
}

function waitFor(predicate, timeoutMs = 8000) {
  const started = Date.now();

  return new Promise((resolve, reject) => {
    const tick = () => {
      if (predicate()) {
        return resolve();
      }

      if (Date.now() - started > timeoutMs) {
        return reject(new Error('timeout'));
      }

      setTimeout(tick, 100);
    };

    tick();
  });
}

test('done: exit 0, artifact recorded, events in order', () => {
  const ctx = project(STAGE_DONE);

  try {
    const result = runSync(ctx);
    assert.equal(result.status, 0);
    const job = readJob(ctx.dir);
    assert.equal(job.state, 'done');
    assert.deepEqual(job.artifacts, ['out/video.mp4']);
    const events = result.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line));
    assert.equal(events[0].event, 'job.started');
    assert.equal(events.at(-1).event, 'job.finished');
    assert.ok(events.some((event) => event.event === 'job.log' && event.message.includes('[render] human line')));
  } finally {
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  }
});

test('error: non-zero stage exit lands as error with the code', () => {
  const ctx = project(STAGE_ERROR);

  try {
    const result = runSync(ctx);
    assert.equal(result.status, 4);
    const job = readJob(ctx.dir);
    assert.equal(job.state, 'error');
    assert.equal(job.exitCode, 4);
    assert.match(job.error.message, /stage exited with 4/);
  } finally {
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  }
});

test('cancel: SIGTERM on the runner ends canceled with 143', async () => {
  const ctx = project(STAGE_QUIT);

  try {
    const child = spawn(process.execPath, [RUNNER, 'render', ctx.dir], { cwd: ROOT, env: env(ctx.seam) });
    await waitFor(() => fs.existsSync(path.join(ctx.dir, 'out', 'job.json')) && readJob(ctx.dir).state === 'running');
    child.kill('SIGTERM');
    const code = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(code, 143);
    const job = readJob(ctx.dir);
    assert.equal(job.state, 'canceled');
    assert.equal(job.exitCode, 143);
  } finally {
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  }
});

test('recovery, live pid: the second start is refused as busy', async () => {
  const ctx = project(STAGE_HANG);

  try {
    const first = spawn(process.execPath, [RUNNER, 'render', ctx.dir], { cwd: ROOT, env: env(ctx.seam) });
    await waitFor(() => fs.existsSync(path.join(ctx.dir, 'out', 'job.json')) && readJob(ctx.dir).state === 'running');
    const second = runSync(ctx);
    assert.equal(second.status, 3);
    assert.match(second.stderr, /busy, render-.*is still running/);
    first.kill('SIGKILL');
    await new Promise((resolve) => first.on('close', resolve));
  } finally {
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  }
});

test('recovery, dead pid: the abandoned job is concluded and the new start runs', async () => {
  const hang = project(STAGE_HANG);
  const dead = hang.dir;

  try {
    const first = spawn(process.execPath, [RUNNER, 'render', dead], { cwd: ROOT, env: env(hang.seam) });
    await waitFor(() => fs.existsSync(path.join(dead, 'out', 'job.json')) && readJob(dead).state === 'running');
    const abandoned = readJob(dead);
    const abandonedId = abandoned.id;
    first.kill('SIGKILL');
    await new Promise((resolve) => first.on('close', resolve));
    assert.equal(readJob(dead).state, 'running', 'the record stays running after the runner died');

    const stage = path.join(dead, 'stage2.mjs');
    fs.writeFileSync(stage, STAGE_DONE);
    const second = spawnSync(process.execPath, [RUNNER, 'render', dead], {
      cwd: ROOT,
      env: env(JSON.stringify([process.execPath, stage])),
      encoding: 'utf8',
    });
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, new RegExp(`recovered abandoned job ${abandonedId}`));
    assert.match(second.stdout, new RegExp(`killed orphan stage ${abandoned.pid}`), 'the orphan stage must be reaped');
    assert.throws(() => process.kill(abandoned.pid, 0), 'the orphan pid must be gone after recovery');
    const job = readJob(dead);
    assert.equal(job.state, 'done');
    assert.notEqual(job.id, abandonedId);
  } finally {
    fs.rmSync(dead, { recursive: true, force: true });
  }
});

test('recovery, dead runner and no orphan: the job is concluded and the new start runs', async () => {
  const hang = project(STAGE_HANG);
  const dir = hang.dir;

  try {
    const first = spawn(process.execPath, [RUNNER, 'render', dir], { cwd: ROOT, env: env(hang.seam) });
    await waitFor(() => fs.existsSync(path.join(dir, 'out', 'job.json')) && readJob(dir).state === 'running');
    const abandoned = readJob(dir);
    // kill the stage too, so no orphan is left to reap
    try {
      process.kill(abandoned.pid, 'SIGKILL');
    } catch {
      /* already gone */
    }

    first.kill('SIGKILL');
    await new Promise((resolve) => first.on('close', resolve));
    await waitFor(() => {
      try {
        process.kill(abandoned.pid, 0);

        return false;
      } catch {
        return true;
      }
    });

    const stage = path.join(dir, 'stage2.mjs');
    fs.writeFileSync(stage, STAGE_DONE);
    const second = spawnSync(process.execPath, [RUNNER, 'render', dir], {
      cwd: ROOT,
      env: env(JSON.stringify([process.execPath, stage])),
      encoding: 'utf8',
    });

    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, new RegExp(`recovered abandoned job ${abandoned.id}`));
    assert.doesNotMatch(second.stdout, /killed orphan stage/);
    assert.equal(readJob(dir).state, 'done');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a --still render promises frames, not a video', { timeout: 120000 }, async () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-still-'));
  const stage = path.join(project, 'stage.mjs');

  fs.writeFileSync(stage, [
    "import fs from 'node:fs';",
    "import path from 'node:path';",
    "fs.mkdirSync(path.join(process.cwd(), 'out', 'stills'), { recursive: true });",
    "fs.writeFileSync(path.join(process.cwd(), 'out', 'stills', '01_1s00.png'), 'png');",
    "console.log('still written');",
  ].join('\n'));
  const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'jobrun.mjs'), 'render', project, '--', '--still', '1'], {
    cwd: ROOT,
    env: { ...process.env, JOBRUN_STAGE_CMD: JSON.stringify([process.execPath, stage]) },
  });
  const events = [];

  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim().startsWith('{')) {
        events.push(JSON.parse(line));
      }
    }
  });
  const code = await new Promise((resolve) => child.on('close', resolve));
  const finished = events.find((event) => event.event === 'job.finished');

  fs.rmSync(project, { recursive: true, force: true });
  assert.equal(finished.state, 'done', JSON.stringify(events.slice(-2)));
  assert.equal(code, 0);
});
