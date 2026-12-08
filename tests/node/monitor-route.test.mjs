// SPDX-License-Identifier: MIT
/**
 * `/monitor` answers (privacy U8).
 *
 * The page calls itself `/monitor` in its title and its brand while the server answered `/` only, so a reader who
 * typed the name it advertised got a 404. The alias is one line and one assertion; the point is that the route and the
 * word now agree.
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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** One GET against a dashboard started for this test. */
async function get(target, port) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-route-'));
  const child = spawn(process.execPath, [path.join(ROOT, 'dashboard', 'server.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), JSV_SESSIONS_DIR: dir },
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
      http.get({ host: '127.0.0.1', port, path: target, headers: { 'x-jsv-token': token } }, (response) => {
        let body = '';

        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => resolve({ status: response.statusCode, body }));
      }).on('error', reject);
    });
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('/monitor serves the page the page names', async () => {
  const reply = await get('/monitor', 3530);

  assert.equal(reply.status, 200, 'the route the page advertises answers');
  assert.match(reply.body, /<title>/, 'and it serves the page, not a placeholder');
});

test('/ still serves the same page', async () => {
  const reply = await get('/', 3531);

  assert.equal(reply.status, 200);
});
