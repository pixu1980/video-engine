#!/usr/bin/env node
/**
 * Job runner for the pipeline stages (plan step WS5-T2, contract: docs/contracts/job-protocol.md).
 *
 *   node scripts/jobrun.mjs <stage> <project> [-- <stage args...>]
 *   node scripts/jobrun.mjs render videos/tokensave-promo-it -- --workers 4
 *
 * Stages: tts, transcribe, render, mux. Flags pass through unchanged, so a stage keeps working on its
 * own. The runner writes `<project>/out/job.json` and `<project>/out/artifacts.json`, and emits one
 * JSON event per line on stdout.
 *
 * Cancel: SIGINT or SIGTERM on the runner forwards SIGTERM to the child, waits 5 s, then sends
 * SIGKILL. The job ends `canceled` whatever the child reports, because intent decides the state.
 *
 * Test seam, not part of the protocol: `JOBRUN_STAGE_CMD='["node","fake.mjs"]'` replaces the command
 * the stage would run. scripts/test/jobrun.test.mjs uses it to exercise done, error and cancel
 * without a render or a network call.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '../schemas/validate.mjs';
import { isMain } from '../app/entry.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
// The stages need the interpreter that has edge-tts, numpy and the rest. A project venv wins over a
// bare python3, because the system interpreter usually lacks them.
const VENV_PYTHON = [
  path.join(ROOT, '.venv', 'bin', 'python'),
  path.join(ROOT, '.venv', 'Scripts', 'python.exe'),
].find((candidate) => fs.existsSync(candidate));
const PYTHON = process.env.PYTHON || VENV_PYTHON || 'python3';
const KILL_GRACE_MS = 5000;

const ARTIFACTS_SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'artifacts.schema.json'), 'utf8'));

const STAGES = {
  tts: (project) => [PYTHON, path.join(ROOT, 'scripts', 'tts_edge.py'), path.join(project, 'script.txt'), project],
  transcribe: (project) => [PYTHON, path.join(ROOT, 'scripts', 'transcribe.py'), path.join(project, 'audio', 'voice.mp3'), project],
  render: (project) => [process.execPath, path.join(ROOT, 'scripts', 'render.mjs'), project],
  mux: (project) => [PYTHON, path.join(ROOT, 'scripts', 'mux.py'), project],
};

/** Files a stage promises. A `done` job without them is an error, per the contract. */
const ARTIFACTS = {
  tts: ['audio/voice.mp3', 'words.json', 'transcript.txt', 'captions.srt'],
  transcribe: ['words.json', 'transcript.txt', 'captions.srt'],
  render: ['out/video.mp4'],
  mux: ['out/final.mp4'],
};

/** What this run promises. A `--still` render produces frames, not a video, so the promise follows
 *  the arguments: `out/stills` is the artifact of a still run, `out/video.mp4` of a full one. */
function promisedArtifacts(stage, args) {
  if (stage === 'render' && args.includes('--still')) {
    return ['out/stills'];
  }

  return ARTIFACTS[stage] || [];
}

/** Artifact entries for a promise. A file is one entry; a folder is one entry per frame inside it,
 *  because the schema describes files, and the review panel wants each still addressable. */
function artifactEntries(project, relative) {
  const target = path.join(project, relative);

  if (!fs.existsSync(target)) {
    return [];
  }

  if (!fs.statSync(target).isDirectory()) {
    return [artifactEntry(project, relative)];
  }

  return fs
    .readdirSync(target)
    .filter((name) => !name.startsWith('_'))
    .sort()
    .map((name) => artifactEntry(project, path.join(relative, name)));
}

const iso = () => new Date().toISOString();
const jobId = (stage) => `${stage}-${iso().replaceAll(/[-:.]/g, '')}`;
const round = (value) => Math.round(value * 10) / 10;

/** True when the process exists. A pid the runner cannot signal counts as alive. */
function isAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }

  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    return error.code !== 'ESRCH';
  }
}

function writeJson(file, payload) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(payload, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

function emit(event) {
  process.stdout.write(JSON.stringify(event) + '\n');
}

function artifactEntry(project, relative) {
  const file = path.join(project, relative);

  if (!fs.existsSync(file)) {
    return null;
  }

  const stat = fs.statSync(file);

  return { path: assertProjectPath(relative), bytes: stat.size, at: iso() };
}

/** Reject a path that escapes the project before it reaches the list (contract rule: no `..`). */
function assertProjectPath(relative) {
  const normalized = relative.replaceAll(path.sep, '/');

  if (path.isAbsolute(normalized) || normalized.split('/').includes('..')) {
    throw new Error(`artifact path escapes the project: ${relative}`);
  }

  return normalized;
}

function appendArtifacts(project, job, entries) {
  const file = path.join(project, 'out', 'artifacts.json');
  let current = { job: job.id, artifacts: [] };

  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));

    if (parsed && Array.isArray(parsed.artifacts)) {
      current = parsed;
    }
  } catch {
    /* first artifact of this run */
  }

  for (const entry of entries) {
    const clean = { ...entry, path: assertProjectPath(entry.path), stage: job.stage };
    current.artifacts = current.artifacts.filter((existing) => existing.path !== clean.path);
    current.artifacts.push(clean);
  }

  const payload = { job: job.id, artifacts: current.artifacts };
  const errors = validate(payload, ARTIFACTS_SCHEMA);

  if (errors.length) {
    throw new Error('artifacts.json does not match its schema: ' + errors.join(' | '));
  }

  writeJson(file, payload);
}

function readProgress(project) {
  try {
    return JSON.parse(fs.readFileSync(path.join(project, 'out', 'progress.json'), 'utf8'));
  } catch {
    return null;
  }
}

function resolveCommand(stage, project) {
  const seam = process.env.JOBRUN_STAGE_CMD;

  if (seam) {
    const parsed = JSON.parse(seam);

    if (!Array.isArray(parsed) || !parsed.length) {
      throw new Error('JOBRUN_STAGE_CMD must be a JSON array');
    }

    return parsed;
  }

  const build = STAGES[stage];

  if (!build) {
    throw new Error(`unknown stage "${stage}": use ${Object.keys(STAGES).join(', ')}`);
  }

  return build(project);
}

async function main() {
  const argv = process.argv.slice(2);
  const separator = argv.indexOf('--');
  const head = separator >= 0 ? argv.slice(0, separator) : argv;
  const passthrough = separator >= 0 ? argv.slice(separator + 1) : [];
  const [stage, projectArg] = head;

  if (!stage || !projectArg) {
    console.error('usage: node scripts/jobrun.mjs <tts|transcribe|render|mux> <project> [-- stage args]');
    process.exit(2);
  }

  const project = path.resolve(projectArg);

  if (!fs.existsSync(project)) {
    console.error(`jobrun: project not found: ${project}`);
    process.exit(2);
  }
  // The test seam runs an arbitrary command from the environment. It must never point at a project
  // inside the repository: that would let an environment variable run code on repo files.
  if (process.env.JOBRUN_STAGE_CMD && (project === ROOT || project.startsWith(ROOT + path.sep))) {
    console.error('jobrun: JOBRUN_STAGE_CMD refuses a project inside the repository');
    process.exit(2);
  }

  const jobFile = path.join(project, 'out', 'job.json');
  const previous = (() => {
    try {
      return JSON.parse(fs.readFileSync(jobFile, 'utf8'));
    } catch {
      return null;
    }
  })();
  let recovered = null;

  if (previous && previous.state === 'running') {
    // The owner is the runner. When it is gone the job is abandoned, even if the stage child
    // outlived it: a stage whose runner died cannot report, so its output is not trustworthy.
    const ownerAlive = previous.runnerPid ? isAlive(previous.runnerPid) : isAlive(previous.pid);

    if (ownerAlive) {
      console.error(`jobrun: busy, ${previous.id} is still running (pid ${previous.runnerPid ?? previous.pid})`);
      process.exit(3);
    }

    const orphan = isAlive(previous.pid) ? previous.pid : null;

    if (orphan) {
      try {
        process.kill(orphan, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }

    previous.state = 'error';
    previous.endedAt = iso();
    previous.error = { message: 'runner died while the job was running', exitCode: null };
    writeJson(jobFile, previous);
    recovered = { id: previous.id, stage: previous.stage, pid: previous.pid ?? null, orphan };
  }

  const command = [...resolveCommand(stage, project), ...passthrough];
  const job = {
    schemaVersion: 1,
    id: jobId(stage),
    stage,
    project,
    command,
    pid: null,
    runnerPid: process.pid,
    state: 'queued',
    startedAt: iso(),
    endedAt: null,
    elapsed: 0,
    exitCode: null,
    progress: { done: 0, total: 0, unit: stage === 'render' ? 'frames' : 'none', rate: null, eta: null },
    artifacts: [],
    error: null,
  };

  writeJson(jobFile, job);
  emit({ event: 'job.started', id: job.id, stage, pid: process.pid, at: job.startedAt });

  if (recovered) {
    const orphanNote = recovered.orphan ? `, killed orphan stage ${recovered.orphan}` : '';
    emit({ event: 'job.log', level: 'warn', message: `recovered abandoned job ${recovered.id} (stage ${recovered.stage}, pid ${recovered.pid ?? 'unknown'}${orphanNote})`, at: iso() });
  }

  let cancelRequested = false;
  const startedAtMs = Date.now();
  let ticker = null;

  const finish = (state, exitCode, error) => {
    if (ticker) {
      clearInterval(ticker);
    }

    job.state = state;
    job.exitCode = exitCode;
    job.error = error;

    // A job that fails before the child writes a byte is a spawn failure, and the event stream said nothing about it:
    // the renderer could only report state: error. One line, naming what was run and what the operating system said.
    if (error) {
      emit({ event: 'job.log', level: 'warn', message: `[${stage}] ${String(error.message || error)}`, at: iso() });
      emit({ event: 'job.log', level: 'warn', message: `[${stage}] in ${project}`, at: iso() });
    }
    job.endedAt = iso();
    job.elapsed = round((Date.now() - startedAtMs) / 1000);

    if (stage === 'render') {
      // the last progress sample can be one second old: take the final numbers the stage wrote
      const progress = readProgress(project);

      if (progress && typeof progress.done === 'number') {
        job.progress = {
          done: progress.done,
          total: progress.total || job.progress.total,
          unit: 'frames',
          rate: typeof progress.rate === 'number' ? round(progress.rate) : job.progress.rate,
          eta: 0,
        };
      }
    }
    // Only a done job produced its files: on error or cancel a leftover from an earlier run is not
    // this job's artifact.
    const produced = state === 'done' ? promisedArtifacts(stage, passthrough) : [];
    const entries = produced.flatMap((relative) => artifactEntries(project, relative)).filter(Boolean);
    job.artifacts = entries.map((entry) => entry.path);

    for (const entry of entries) emit({ event: 'job.artifact', ...entry });
    writeJson(jobFile, job);

    if (entries.length) {
      appendArtifacts(project, job, entries);
    }

    emit({ event: 'job.finished', state, exitCode, elapsed: job.elapsed, at: job.endedAt });

    if (state === 'done') {
      process.exit(0);
    }

    process.exit(state === 'canceled' ? 143 : exitCode || 1);
  };

  const stop = () => {
    if (cancelRequested) {
      return;
    }

    cancelRequested = true;

    if (!child || child.killed) {
      finish('canceled', child ? child.exitCode : null, null);

      return;
    }

    child.kill('SIGTERM');
    setTimeout(() => {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
    }, KILL_GRACE_MS);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  const child = spawn(command[0], command.slice(1), { cwd: project, env: process.env });
  job.state = 'running';
  job.pid = child.pid ?? null;
  writeJson(jobFile, job);

  let buffered = '';
  const handleLine = (line, stream) => {
    const trimmed = line.trim();

    if (!trimmed) {
      return;
    }

    if (stream === 'stdout') {
      let parsed = null;

      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = null;
      }

      if (parsed && typeof parsed === 'object' && String(parsed.event || '').startsWith('job.')) {
        emit(parsed);

        return;
      }
    }

    const level = stream === 'stderr' ? 'warn' : 'info';
    emit({ event: 'job.log', level, message: `[${stage}] ${trimmed}`, at: iso() });
  };
  child.stdout.on('data', (chunk) => {
    buffered += chunk.toString();
    const lines = buffered.split('\n');
    buffered = lines.pop();

    for (const line of lines) handleLine(line, 'stdout');
  });

  let errBuffered = '';
  child.stderr.on('data', (chunk) => {
    errBuffered += chunk.toString();
    const lines = errBuffered.split('\n');
    errBuffered = lines.pop();

    for (const line of lines) handleLine(line, 'stderr');
  });

  if (stage === 'render') {
    ticker = setInterval(() => {
      const progress = readProgress(project);

      if (!progress || typeof progress.done !== 'number') {
        return;
      }

      job.progress = {
        done: progress.done,
        total: progress.total || 0,
        unit: 'frames',
        rate: typeof progress.rate === 'number' ? round(progress.rate) : null,
        eta: typeof progress.eta === 'number' ? round(progress.eta) : null,
      };

      writeJson(jobFile, job);
      emit({ event: 'job.progress', ...job.progress, at: iso() });
    }, 1000);
  }

  child.on('error', (error) => {
    finish('error', null, { message: `${error.code || 'spawn failed'}: ${error.message || error}${error.path ? ' (' + error.path + ')' : ''}`, exitCode: null });
  });

  child.on('close', (code, signal) => {
    if (buffered.trim()) {
      handleLine(buffered, 'stdout');
    }

    if (errBuffered.trim()) {
      handleLine(errBuffered, 'stderr');
    }

    if (cancelRequested) {
      // The contract reports the observed number: 143 after SIGTERM, 137 after SIGKILL. A child
      // killed by a signal has no exit code, so the signal name supplies the number.
      const observed = code ?? (signal === 'SIGKILL' ? 137 : signal === 'SIGTERM' ? 143 : null);
      finish('canceled', observed, null);

      return;
    }

    if (code !== 0) {
      finish('error', code ?? 1, { message: signal ? `stage killed by ${signal}` : `stage exited with ${code}`, exitCode: code ?? 1 });

      return;
    }

    const promised = promisedArtifacts(stage, passthrough);
    const missing = promised.filter((relative) => !fs.existsSync(path.join(project, relative)));

    if (missing.length) {
      finish('error', 0, { message: `missing artifact: ${missing.join(', ')}`, exitCode: 0 });

      return;
    }

    finish('done', 0, null);
  });
}

if (isMain(import.meta.url)) {
  main().catch((error) => {
    console.error(`jobrun: ${error.message}`);
    process.exit(1);
  });
}

export { ARTIFACTS, STAGES, resolveCommand };
