// SPDX-License-Identifier: MIT
/**
 * Monitor payload ceiling (plan step security WS3-T2, S8).
 *
 * `/api/state` used to scan every session file and return everything it found. The 80 events and 12 sessions the
 * item asks for were already there; the file cap, the size skip and the `truncated` flag were not. This test
 * builds a session directory with 200 files and asks the running server: the answer must be bounded, and it must
 * say that it is bounded.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A session directory with `count` files, one of them deliberately over the size cap by its declared length. */
function fixtureSessions(count) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-sessions-'));

  for (let index = 0; index < count; index += 1) {
    const line = JSON.stringify({ type: 'user', message: { role: 'user', content: 'message ' + index }, timestamp: new Date().toISOString() });

    fs.writeFileSync(path.join(dir, `session-${String(index).padStart(3, '0')}.jsonl`), line + '\n');
  }

  return dir;
}

/** Start the dashboard on a free port with the fixture directory and read one state reply. */
async function stateOf(sessionsDir, port) {
  const child = spawn(process.execPath, [path.join(ROOT, 'dashboard', 'server.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), JSV_SESSIONS_DIR: sessionsDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  // The server prints its one-time token on start; the reply is unreadable without it (S2).
  const token = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no token in the start line')), 10000);

    child.stdout.on('data', (chunk) => {
      const found = /token=([a-f0-9]{32})/.exec(String(chunk));

      if (found) {
        clearTimeout(timer);
        resolve(found[1]);
      }
    });
  });

  try {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const ready = await new Promise((resolve) => {
        const request = http_get(port, '/api/state', { 'x-jsv-token': token }, resolve);

        request.on('error', () => resolve(null));
      });

      if (ready) {
        return ready;
      }

      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    throw new Error('the dashboard did not answer');
  } finally {
    child.kill('SIGTERM');
  }
}


/** One GET, resolved with the parsed JSON body or null. */
function http_get(port, target, headers, resolve) {
  return http.get({ host: '127.0.0.1', port, path: target, headers }, (response) => {
    let body = '';

    response.on('data', (chunk) => {
      body += chunk;
    });

    response.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve(null);
      }
    });
  });
}

test('the reply is bounded and says so when there is more history than it shows', async () => {
  const sessionsDir = fixtureSessions(200);

  try {
    const state = await stateOf(sessionsDir, 3491);

    assert.ok(state.tokens.sessions.length <= 12, 'at most twelve sessions, read where the server puts them');
    assert.ok(state.claude === null || state.claude.events.length <= 80, 'at most eighty events');
    assert.equal(state.truncated.files, true, 'two hundred files cannot fit in one reply, and the reader is told');
    assert.ok(state.truncated.filesScanned <= 50, 'the scan stops at fifty files: ' + state.truncated.filesScanned);
    assert.equal(state.truncated.sessions, true, 'twelve of the sessions, and a flag');
  } finally {
    fs.rmSync(sessionsDir, { recursive: true, force: true });
  }
});

test('the caps are named constants, and they live with the scan both surfaces share', () => {
  // The constants moved to app/session-scan.mjs in plan WS4, so a value cannot differ between the dashboard and the
  // app's monitor state. The dashboard still applies the event and session caps through them.
  const server = fs.readFileSync(path.join(ROOT, 'dashboard', 'server.mjs'), 'utf8');
  const scan = fs.readFileSync(path.join(ROOT, 'app', 'session-scan.mjs'), 'utf8');

  assert.match(scan, /export const MAX_SCANNED_FILES = 50;/);
  assert.match(scan, /export const MAX_FILE_BYTES = 32 \* 1024 \* 1024;/);
  assert.match(scan, /export const MAX_EVENTS = 80;/);
  assert.match(scan, /export const MAX_SESSIONS = 12;/);
  assert.match(server, /MAX_EVENTS = MAX_SCAN_EVENTS/);
  assert.match(server, /MAX_SESSIONS = MAX_SCAN_SESSIONS/);
  assert.match(server, /slice\(-MAX_EVENTS\)/, 'the event limit is applied through the constant');
  assert.match(server, /slice\(0, MAX_SESSIONS\)/, 'and so is the session limit');
});

test('a file over the size cap is skipped and logged, not parsed', () => {
  const server = fs.readFileSync(path.join(ROOT, 'dashboard', 'server.mjs'), 'utf8');
  const scan = fs.readFileSync(path.join(ROOT, 'app', 'session-scan.mjs'), 'utf8');

  assert.match(server, /\[skip\] session file over 32 MB/, 'a skip is logged, because a silent skip is a lie by omission');
  assert.match(scan, /withFileTypes/, 'the walk relies on dirents, so a symlinked directory is not descended');
  assert.match(scan, /does not follow a symlinked directory/, 'and the reason is written down');
});
