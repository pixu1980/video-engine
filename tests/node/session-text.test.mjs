// SPDX-License-Identifier: MIT
/**
 * How much session text the monitor may carry (privacy item F1, sub-items 1.2 and 1.4).
 *
 * The panel republishes prompts and tool lines. `sessionText` decides whether it carries them whole, clipped, or
 * not at all, and the panel says where they come from. Both are asserted against a running server with a fixture
 * session, because a config key that does nothing is worse than no key.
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

/** One session file whose user prompt is long enough to be clipped. */
function fixtureSessions() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-sessiontext-'));
  const prompt = 'Please change the second scene so the title reads differently and the cue lands later, ' + 'x'.repeat(200);
  const line = JSON.stringify({ type: 'user', message: { role: 'user', content: prompt }, timestamp: new Date().toISOString() });

  fs.writeFileSync(path.join(dir, 'session.jsonl'), line + '\n');

  return dir;
}

/** Start the server with an extra config, read one `/api/state`, stop it. */
async function stateWith(sessionsDir, port, extraConfig) {
  const child = spawn(process.execPath, [path.join(ROOT, 'dashboard', 'server.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), JSV_SESSIONS_DIR: sessionsDir, JSV_CONFIG_OVERRIDE: JSON.stringify(extraConfig) },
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
      const request = http.get({ host: '127.0.0.1', port, path: '/api/state', headers: { 'x-jsv-token': token } }, (response) => {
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
      });

      request.on('error', reject);
    });
  } finally {
    child.kill('SIGTERM');
  }
}

test('sessionText full, short and counts each answer what the key promises', async () => {
  const dir = fixtureSessions();

  try {
    const full = await stateWith(dir, 3501, { sessionText: 'full' });
    const short = await stateWith(dir, 3502, { sessionText: 'short' });
    const counts = await stateWith(dir, 3503, { sessionText: 'counts' });

    const textOf = (state) => (state.claude?.events ?? []).map((event) => event.text ?? '').join(' ');

    assert.match(textOf(full), /Please change the second scene/, 'full carries the prompt');
    assert.ok(short.claude.events.every((event) => (event.text ?? '').length <= 60), 'short clips every line');
    assert.equal(textOf(counts).trim(), '', 'counts carries the shape and none of the words');
    assert.equal(counts.claude.title, '', 'counts drops the derived title as well');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the panel says where the session text comes from', () => {
  const page = fs.readFileSync(path.join(ROOT, 'dashboard', 'index.html'), 'utf8');

  assert.match(page, /read from ~\/\.claude, kept in memory, never sent anywhere/);
});
