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
  // A marker no other field could contain, so the walk below can attribute a hit to prompt text rather than guess.
  const prompt = 'SEGRETO-MARKER-ABCD please change the second scene so the title reads differently, ' + '/Users/emiliano/Projects/video-engine ' + 'x'.repeat(200);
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

/** Every string in a parsed payload, with the path that reaches it. */
function strings(value, at = '$', found = []) {
  if (typeof value === 'string') {
    found.push({ at, text: value });
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => strings(item, at + '[' + index + ']', found));
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      strings(child, at + '.' + key, found);
    }
  }

  return found;
}

test('full carries the prompt', async () => {
  const dir = fixtureSessions();

  try {
    const full = await stateWith(dir, 3501, { sessionText: 'full' });
    const hits = strings(full).filter((entry) => entry.text.includes('SEGRETO-MARKER'));

    assert.ok(hits.length > 0, 'full is the mode that carries the words');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('counts carries the shape and none of the words, wherever the words were', async () => {
  // The first version of this test checked `claude.title` and `claude.events`, and `tokens.sessions[].title` carried
  // the prompt while both of those were empty. So this one walks the whole payload: a new field that starts carrying
  // prompt text fails here without anyone naming the field.
  const dir = fixtureSessions();

  try {
    const counts = await stateWith(dir, 3503, { sessionText: 'counts' });
    const hits = strings(counts).filter((entry) => /SEGRETO-MARKER|second scene/.test(entry.text));

    assert.deepEqual(hits.map((entry) => entry.at), [], 'no derived string may survive counts');
    assert.ok(counts.tokens.sessions.length > 0, 'the shape is still there: the sessions are listed');
    assert.equal(counts.tokens.sessions[0].title, '', 'with an empty title');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('redacted masks the three shapes and keeps the words', async () => {
  const dir = fixtureSessions();

  try {
    const redactedState = await stateWith(dir, 3504, { sessionText: 'redacted' });
    // Everything in the payload, minus the strings the server reports on purpose. An allowlist fails closed: a field
    // added later is walked by default, where an inclusion list of two places would have let it escape.
    const REPORTED = ['$.root', '$.sessionsDir'];
    const walked = strings(redactedState)
      .filter((entry) => !REPORTED.includes(entry.at))
      .filter((entry) => !/^\$\.projects\[\d+\]\.slug$/.test(entry.at));
    const text = walked.map((entry) => entry.text).join(' ');

    assert.ok(walked.length > 5, 'the walk saw the payload: ' + walked.length);
    assert.match(text, /<path>/, 'a home path is masked');
    assert.match(text, /please change the second scene|SEGRETO-MARKER/, 'the words stay, because this mode is a view, not a deletion');
    const leaking = walked.filter((entry) => /\/Users\/[a-z]+/i.test(entry.text)).map((entry) => entry.at);

    assert.deepEqual(leaking, [], 'no unmasked home path survives, in any field');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('short clips every derived string to sixty characters', async () => {
  const dir = fixtureSessions();

  try {
    const short = await stateWith(dir, 3502, { sessionText: 'short' });
    // Every string that carries prompt text is clipped, wherever it lives. Paths and slugs are not prompt text, so
    // the rule is stated over the marker rather than over every string in the payload.
    const carrying = strings(short).filter((entry) => entry.text.includes('SEGRETO-MARKER'));
    const long = carrying.filter((entry) => entry.text.length > 60);

    assert.ok(carrying.length > 0, 'short still carries the clipped text');
    assert.deepEqual(long.map((entry) => entry.at + ' (' + entry.text.length + ')'), [], 'sixty is the promise, and it applies to titles too');
    assert.ok(short.tokens.sessions.every((session) => (session.title ?? '').length <= 60), 'including the session titles');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the panel says where the session text comes from', () => {
  const page = fs.readFileSync(path.join(ROOT, 'dashboard', 'index.html'), 'utf8');

  assert.match(page, /read from ~\/\.claude, kept in memory, never sent anywhere/);
});
