/**
 * Detached runner for anything that opens a window (Electron, browsers) or takes minutes (the suite).
 *
 * The owner's rule, 2026-12-06: tests run in the BACKGROUND. A foreground `pnpm test` opens Electron
 * windows on top of the owner's screen and blocks their work, which is the sidecar taking the machine
 * hostage for a verification only the sidecar asked for.
 *
 *   node docs/sidecar/run-bg.mjs <label> -- <command> [args...]
 *   node docs/sidecar/run-bg.mjs status [label]
 *   node docs/sidecar/run-bg.mjs tail <label> [lines]
 *
 * Each run writes docs/sidecar/runs/<label>.json and docs/sidecar/artifacts/logs/<label>-<stamp>.log.
 * Nothing here waits: it prints the pid and the log path, and returns.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNS = path.join(HERE, 'runs');
const LOGS = path.join(HERE, 'artifacts', 'logs');
const ROOT = path.resolve(HERE, '..', '..');

fs.mkdirSync(RUNS, { recursive: true });
fs.mkdirSync(LOGS, { recursive: true });

const [mode, ...rest] = process.argv.slice(2);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const alive = (pid) => {
  try {
    process.kill(pid, 0);

    return true;
  } catch {
    return false;
  }
};
const readRun = (label) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(RUNS, `${label}.json`), 'utf8'));
  } catch {
    return null;
  }
};

if (mode === 'status') {
  const labels = fs.existsSync(RUNS) ? fs.readdirSync(RUNS).filter((name) => name.endsWith('.json')).sort() : [];

  for (const name of labels) {
    const run = readRun(path.basename(name, '.json'));

    if (!run) {
      continue;
    }

    console.log(`${run.label}\t${alive(run.pid) ? 'running' : 'finished'}\tpid ${run.pid}\t${run.startedAt}\t${run.log}`);
  }

  process.exit(0);
}

if (mode === 'tail') {
  const [label, lines = '30'] = rest;
  const run = readRun(label);

  if (!run) {
    console.error(`no run named ${label}`);
    process.exit(2);
  }

  const body = fs.existsSync(run.log) ? fs.readFileSync(run.log, 'utf8').split('\n') : [];
  console.log(body.slice(-Number(lines)).join('\n'));
  process.exit(0);
}

const separator = rest.indexOf('--');
if (mode === undefined || separator < 0) {
  console.error('usage: node docs/sidecar/run-bg.mjs <label> -- <command> [args...]');
  process.exit(2);
}

const label = mode;
const command = rest.slice(separator + 1);
// Every detached run goes through the shared lock (tools/busy.mjs), so a second run — mine or the
// peer's — is refused instead of racing on the tree. BUSY_OWNER names who asked for it.
const LOCK = path.join(ROOT, 'tools', 'busy.mjs');
const wrapped = [process.execPath, LOCK, 'run', '--', ...command];
const log = path.join(LOGS, `${label}-${stamp}.log`);
const fd = fs.openSync(log, 'a');
const child = spawn(wrapped[0], wrapped.slice(1), {
  cwd: ROOT,
  detached: true,
  stdio: ['ignore', fd, fd],
  env: { ...process.env, BUSY_OWNER: process.env.BUSY_OWNER || 'sidecar' },
});

child.unref();
fs.writeFileSync(
  path.join(RUNS, `${label}.json`),
  JSON.stringify({ label, pid: child.pid, startedAt: new Date().toISOString(), command, wrapped: true, log }, null, 2) + '\n',
);
console.log(`started ${label} pid ${child.pid}\nlog ${log}`);
