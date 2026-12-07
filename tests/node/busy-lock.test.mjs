/**
 * One runner at a time (coordination between two live sessions).
 *
 * The lock is a file with a pid, so it can be tested without a second session: take it, refuse a
 * second runner, break it when the holder is gone. A lock that cannot be broken stops the project
 * after one crash, so the stale branch is tested too.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOOL = path.join(ROOT, 'tools', 'busy.mjs');
const LOCK = path.join(ROOT, '.busy.json');

/** Run the lock tool with an explicit owner and return {status, out}. */
function busy(args, env = {}) {
  const done = spawnSync(process.execPath, [TOOL, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, BUSY_OWNER: 'test-owner', ...env },
  });

  return { status: done.status, out: (done.stdout || '') + (done.stderr || '') };
}

test('a free lock runs the command and releases itself', () => {
  fs.rmSync(LOCK, { force: true });
  const done = busy(['run', '--', process.execPath, '-e', 'console.log("ran")']);

  fs.rmSync(LOCK, { force: true });
  assert.equal(done.status, 0, done.out);
  assert.match(done.out, /ran/);
  assert.equal(fs.existsSync(LOCK), false, 'the lock is gone after a normal run');
});

test('a live holder refuses a second runner and says who it is', () => {
  fs.writeFileSync(LOCK, JSON.stringify({ owner: 'peer-a', pid: process.pid, since: Date.now(), command: 'pnpm test' }));

  try {
    const done = busy(['run', '--', process.execPath, '-e', 'console.log("should not run")']);

    assert.equal(done.status, 3, done.out);
    assert.match(done.out, /busy: peer-a/);
    assert.match(done.out, /pnpm test/);
    assert.doesNotMatch(done.out, /should not run/);
  } finally {
    fs.rmSync(LOCK, { force: true });
  }
});

test('a lock from a dead pid is stale and can be taken', () => {
  fs.writeFileSync(LOCK, JSON.stringify({ owner: 'ghost', pid: 999999, since: Date.now() - 60000, command: 'pnpm test' }));

  try {
    const status = busy(['status']);

    assert.match(status.out, /stale: ghost/);
    const done = busy(['run', '--', process.execPath, '-e', 'console.log("ran anyway")']);

    assert.equal(done.status, 0, done.out);
    assert.match(done.out, /taking a stale lock from ghost/);
    assert.match(done.out, /ran anyway/);
  } finally {
    fs.rmSync(LOCK, { force: true });
  }
});

test('release refuses a lock that belongs to someone else', () => {
  fs.writeFileSync(LOCK, JSON.stringify({ owner: 'peer-a', pid: process.pid, since: Date.now(), command: 'pnpm test' }));

  try {
    const done = busy(['release']);

    assert.match(done.out, /refused/);
    assert.equal(fs.existsSync(LOCK), true, 'the other session keeps its lock');
  } finally {
    fs.rmSync(LOCK, { force: true });
  }
});

test('the owner is a fixed word by default, not a session id', () => {
  fs.rmSync(LOCK, { force: true });

  const done = spawnSync(process.execPath, [TOOL, 'run', '--', process.execPath, '-e', 'console.log("ran")'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, BUSY_OWNER: '' },
  });

  fs.rmSync(LOCK, { force: true });
  assert.equal(done.status, 0, done.stdout);
  assert.doesNotMatch(done.stdout, /[0-9a-f]{8}-[0-9a-f]{4}/, 'no uuid in the lock output');
});
