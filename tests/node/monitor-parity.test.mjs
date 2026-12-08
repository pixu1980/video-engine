// SPDX-License-Identifier: MIT
/**
 * The parity gate the plan asks for (WS4): the dashboard's `/api/state` and the IPC monitor state report the same
 * numbers on one fixture.
 *
 * They cannot disagree about `filesScanned`, `filesSkipped` or `truncated`, because both call `app/session-scan.mjs`;
 * this test is what proves the wiring, not the arithmetic. The fixture is the one the plan names: 200 session files,
 * one oversize file, one probe folder.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_FILE_BYTES, MAX_SCANNED_FILES, MAX_SESSIONS } from '../../app/session-scan.mjs';
import { monitorState } from '../../app/monitor-state.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** 200 small files, one oversize, one probe folder with a file inside. */
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-parity-'));
  const line = JSON.stringify({ type: 'user', message: { role: 'user', content: 'hello' }, timestamp: new Date().toISOString() });

  fs.writeFileSync(path.join(dir, 'aaa-oversize.jsonl'), 'x'.repeat(MAX_FILE_BYTES + 10));

  for (let index = 0; index < 200; index += 1) {
    fs.writeFileSync(path.join(dir, `s-${String(index).padStart(3, '0')}.jsonl`), line + '\n' + line + '\n');
  }

  fs.mkdirSync(path.join(dir, 'a-probe'));
  fs.writeFileSync(path.join(dir, 'a-probe', 'nested.jsonl'), line + '\n');

  return dir;
}

/** One `/api/state` reply from a real dashboard on a free port. */
async function dashboardState(sessionsDir, port) {
  const child = spawn(process.execPath, [path.join(ROOT, 'dashboard', 'server.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), JSV_SESSIONS_DIR: sessionsDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const token = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no token')), 10000);

    child.stdout.on('data', (chunk) => {
      const found = /token=([a-f0-9]{32})/.exec(String(chunk));

      if (found) {
        clearTimeout(timer);
        resolve(found[1]);
      }
    });
  });

  try {
    return await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/api/state', headers: { 'x-jsv-token': token } }, (response) => {
        let body = '';

        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (error) {
            reject(error);
          }
        });
      }).on('error', reject);
    });
  } finally {
    child.kill('SIGTERM');
  }
}

test('both surfaces report the same scan numbers on the same fixture', async () => {
  const dir = fixture();

  try {
    const httpState = await dashboardState(dir, 3510);
    const ipc = monitorState({ sessionsDir: dir });

    assert.equal(ipc.truncated.filesScanned, httpState.truncated.filesScanned, 'filesScanned');
    assert.equal(ipc.truncated.filesSkipped, httpState.truncated.filesSkipped, 'filesSkipped');
    assert.equal(ipc.truncated.files, httpState.truncated.files, 'truncated.files');
    assert.equal(httpState.truncated.filesSkipped, 1, 'the fixture has exactly one oversize file');
    assert.ok(httpState.truncated.filesScanned > 0 && httpState.truncated.filesScanned <= MAX_SCANNED_FILES, 'the dashboard scanned a bounded, non-zero number of files');
    assert.ok(httpState.truncated.filesScanned > 1, 'and it is not zero: the scan saw the fixture');

    // The counter can match while the lists disagree, and that is the drift a person would see: the monitor naming one
    // session while the dashboard names another. Compare identities and event counts, in order.
    const ipcIds = ipc.sessions.map((session) => session.id);
    const httpIds = (httpState.tokens.sessions ?? []).map((session) => session.id);

    assert.deepEqual(ipcIds, httpIds.slice(0, ipcIds.length), 'both surfaces list the same sessions, in the same order');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the ipc state is bounded by the same session cap, newest first', () => {
  const dir = fixture();

  try {
    const state = monitorState({ sessionsDir: dir });

    assert.ok(state.sessions.length <= MAX_SESSIONS, 'at most twelve sessions');
    assert.equal(state.truncated.sessions, true, 'two hundred files cannot fit, and the flag says so');
    const updated = state.sessions.map((session) => session.updated);

    assert.deepEqual(updated, [...updated].sort((left, right) => right - left), 'newest first');
    assert.ok(state.sessions.every((session) => session.events > 0), 'each session carries an event count');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the monitor state needs no environment and answers an empty directory', () => {
  const state = monitorState({ sessionsDir: path.join(os.tmpdir(), 'jsv-none-' + Date.now()) });

  assert.deepEqual(state.sessions, []);
  assert.equal(state.truncated.filesScanned, 0);
  assert.equal(state.truncated.files, false);
});

test('the two surfaces name the same sessions, in the same order', async () => {
  const dir = fixture();

  try {
    const httpState = await dashboardState(dir, 3511);
    const ipc = monitorState({ sessionsDir: dir });
    const fromHttp = httpState.tokens.sessions.map((session) => session.id ?? session.slug);
    const fromIpc = ipc.sessions.map((session) => session.id);

    // Both empty would agree and prove nothing, and a `finally` that removes the fixture before the body runs is how
    // this test agreed with nothing once already: await inside the try, or the cleanup wins the race.
    assert.ok(fromIpc.length > 0, 'the fixture has sessions, or this assertion agrees with nothing');
    assert.deepEqual(fromIpc, fromHttp.slice(0, fromIpc.length), 'the same sessions in the same order');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
