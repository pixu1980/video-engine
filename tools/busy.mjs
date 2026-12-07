#!/usr/bin/env node
/**
 * One runner at a time (coordination between two live sessions).
 *
 * Message passing does not serialize work: a peer can send a task while a suite is already running,
 * and two Electron suites, two Chromium renders or two pytest processes on one tree measure each
 * other. This is the lock the protocol was missing.
 *
 * Usage:
 *   node tools/busy.mjs status
 *   node tools/busy.mjs run -- pnpm test
 *   node tools/busy.mjs release            (only the holder, or a stale lock)
 *
 * Owners are two fixed words, `worker` and `sidecar`. The lock file is `.busy.json` at the repository
 * root, gitignored. A holder older than STALE_MS, or
 * a holder whose pid is gone, is reported as stale and can be taken: a lock that cannot be broken is
 * a lock that stops the project after one crash.
 *
 * Exit codes: 0 ran (or free), 3 busy, 4 bad usage.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCK = path.join(ROOT, '.busy.json');
const STALE_MS = 15 * 60 * 1000;

/** Who is asking. Two fixed words by default, so `status` reads the same in six months:
 *  `worker` for the session that edits the tree, `sidecar` for the reviewer. BUSY_OWNER overrides the
 *  word , that is the only place a third worker would need a change , and the session id is never used,
 *  because a uuid in a lock file tells a reader nothing. */
function owner() {
  return process.env.BUSY_OWNER || 'worker';
}

/** The current lock, or null. A broken file counts as no lock. */
function readLock() {
  try {
    return JSON.parse(fs.readFileSync(LOCK, 'utf8'));
  } catch (error) {
    return null;
  }
}

/** True when the pid in the lock is still running. */
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }

  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    return false;
  }
}

/** Why a lock cannot be taken: 'free', 'stale' or a description of the live holder. */
function state() {
  const lock = readLock();

  if (!lock) {
    return { kind: 'free' };
  }

  const age = Date.now() - Number(lock.since || 0);

  if (age > STALE_MS || !alive(lock.pid)) {
    return { kind: 'stale', lock };
  }

  return { kind: 'busy', lock, age };
}

/** Take the lock, or explain why not. */
function acquire(command) {
  const current = state();

  if (current.kind === 'busy') {
    const minutes = Math.round(current.age / 60000);

    console.log('busy: ' + current.lock.owner + ' since ' + minutes + ' min, running: ' + (current.lock.command || 'unknown'));
    console.log('wait for it, or `node tools/busy.mjs release` if you know it is dead');

    return null;
  }

  if (current.kind === 'stale') {
    console.log('taking a stale lock from ' + current.lock.owner + ' (pid ' + current.lock.pid + ')');
  }

  const lock = { owner: owner(), pid: process.pid, since: Date.now(), command };

  fs.writeFileSync(LOCK, JSON.stringify(lock, null, 2) + '\n');

  return lock;
}

/** Remove the lock, and only when it is ours. */
function release(force = false) {
  const lock = readLock();

  if (!lock) {
    return;
  }

  if (!force && lock.pid !== process.pid) {
    console.log('release refused: the lock belongs to ' + lock.owner + ' (pid ' + lock.pid + ')');

    return;
  }

  fs.rmSync(LOCK, { force: true });
}

const [verb, ...rest] = process.argv.slice(2);

if (verb === 'status') {
  const current = state();

  if (current.kind === 'free') {
    console.log('free');
  } else if (current.kind === 'stale') {
    console.log('stale: ' + current.lock.owner + ' (pid ' + current.lock.pid + '), ' + (current.lock.command || 'unknown'));
  } else {
    console.log('busy: ' + current.lock.owner + ' (pid ' + current.lock.pid + '), ' + Math.round(current.age / 1000) + ' s, ' + (current.lock.command || 'unknown'));
  }

  process.exit(0);
}

if (verb === 'release') {
  release(Boolean(readLock() && rest.includes('--force')));
  process.exit(0);
}

if (verb === 'run') {
  const separator = rest.indexOf('--');
  const command = separator >= 0 ? rest.slice(separator + 1) : rest;

  if (!command.length) {
    console.error('usage: node tools/busy.mjs run -- <command> [args]');
    process.exit(4);
  }

  const lock = acquire(command.join(' '));

  if (!lock) {
    process.exit(3);
  }

  const clean = () => release();

  process.on('exit', clean);
  process.on('SIGINT', () => {
    clean();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    clean();
    process.exit(143);
  });

  const done = spawnSync(command[0], command.slice(1), { cwd: ROOT, stdio: 'inherit', env: process.env });

  release();
  process.exit(done.status ?? 1);
}

console.error('usage: node tools/busy.mjs status|run -- <command>|release [--force]');
process.exit(4);
