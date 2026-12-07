/**
 * Static server guard contract (security item S3, plan workout from docs/plans/security.md).
 *
 * Both local servers used a textual prefix test, so a symlink inside the served tree answered 200 for
 * a file outside it. The repro: `ln -s /etc/hosts probe/leak.json`, then curl the file.
 *
 * This test starts the real servers and speaks HTTP, because the guard is only real if the response
 * is a 404.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fixtureDir, removeFixtureDir } from './_videos.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Read the token each server prints once, so a test drives the server the way a person does (S2). */
function tokenFrom(child) {
  return new Promise((resolve) => {
    let seen = '';

    child.stdout.on('data', (chunk) => {
      seen += chunk.toString();
      const match = /token=([a-f0-9]{32})/.exec(seen);

      if (match) {
        resolve(match[1]);
      }
    });
  });
}

function request(port, pathname, token) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: pathname, headers: { 'x-jsv-token': token } }, (res) => {
      let body = '';

      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });

    req.on('error', reject);
  });
}

function waitForPort(port, attempts = 60) {
  return new Promise((resolve, reject) => {
    const tick = (left) => {
      const socket = new net.Socket();

      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();

        if (left <= 0) {
          reject(new Error('port never opened: ' + port));
        }
        else setTimeout(() => tick(left - 1), 200);
      });
      socket.connect(port, '127.0.0.1');
    };

    tick(attempts);
  });
}

/** A scenario folder with a normal file and a symlink to a secret outside the served root. */
function makeProbeFolder() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-s3-'));
  const secret = path.join(folder, 'secret.json');
  const served = path.join(folder, 'served');

  fs.writeFileSync(secret, '{"secret":true}\n');
  fs.mkdirSync(served);
  fs.writeFileSync(path.join(served, 'scenes.js'), '// scenes\n');
  fs.writeFileSync(path.join(served, 'frame.png'), Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'));
  fs.symlinkSync(secret, path.join(served, 'leak.json'));

  return { folder, served, secret };
}

test('render --serve answers 404 for a symlink that leaves the project', { timeout: 90000 }, async () => {
  const { served } = makeProbeFolder();
  const port = 3411;
  const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'render.mjs'), served, '--serve', '--port', String(port)], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const token = await tokenFrom(child);

  try {
    await waitForPort(port);
    const leak = await request(port, '/leak.json', token);
    assert.equal(leak.status, 404, 'a symlink out of the project must not be served');
    assert.doesNotMatch(leak.body, /Host Database/);
    const normal = await request(port, '/scenes.js', token);
    assert.equal(normal.status, 200);
    const engineFile = await request(port, '/runtime.js', token);
    assert.equal(engineFile.status, 200);
    const image = await request(port, '/frame.png', token);
    assert.equal(image.status, 200, 'a normal asset still loads');
  } finally {
    child.kill('SIGTERM');
  }
});

test('the dashboard answers 404 for a symlink that leaves the project', { timeout: 90000 }, async () => {
  const probe = fixtureDir('_s3probe');
  const { secret } = makeProbeFolder();

  fs.mkdirSync(path.join(probe, 'storyboard'), { recursive: true });
  fs.writeFileSync(path.join(probe, 'scenes.js'), '// scenes\n');
  // The leak carries an artifact extension on purpose: /file/ refuses a source file by extension, so a
  // .json symlink would pass this test for the wrong reason (ADR 004 added the artifact-only rule).
  fs.writeFileSync(path.join(probe, 'storyboard', '_board.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  fs.symlinkSync(secret, path.join(probe, 'leak.png'));

  const port = 3412;
  const child = spawn(process.execPath, [path.join(ROOT, 'dashboard', 'server.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const token = await tokenFrom(child);

  try {
    await waitForPort(port);
    const leak = await request(port, '/file/_s3probe/leak.png', token);
    assert.equal(leak.status, 404, 'a symlink out of the project must not be served');
    const normal = await request(port, '/file/_s3probe/storyboard/_board.png', token);
    assert.equal(normal.status, 200, 'a normal artifact still loads');
    const source = await request(port, '/file/_s3probe/scenes.js', token);
    assert.equal(source.status, 404, 'a source file is not an artifact');
    const traversal = await request(port, '/file/_s3probe/..%2F..%2Fpackage.json', token);

    assert.equal(traversal.status, 404);
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(probe, { recursive: true, force: true });
  }
});
