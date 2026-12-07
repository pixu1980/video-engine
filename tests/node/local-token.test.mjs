/**
 * Per-run token on both local servers (security item S2, plan step WS1-T2).
 *
 * Both servers answer anything that can resolve 127.0.0.1. A token makes the port useless to a page
 * that cannot read the announced URL, and the log records a Host that is not loopback, so a rebinding
 * attempt leaves a trace. A token is not an origin check; that residual risk lives in
 * docs/contracts/trust-boundaries.md.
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

/** A GET with optional token and Host, returning status and body. */
function get(port, pathname, { token = null, host = null } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {};

    if (token) {
      headers['x-jsv-token'] = token;
    }

    if (host) {
      headers.host = host;
    }

    const req = http.get({ host: '127.0.0.1', port, path: pathname, headers }, (res) => {
      let body = '';

      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });

    req.on('error', reject);
  });
}

/** Wait until the port accepts a connection. */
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
        } else {
          setTimeout(() => tick(left - 1), 200);
        }
      });
      socket.connect(port, '127.0.0.1');
    };

    tick(attempts);
  });
}

/** Start a server, wait for its token line, and return both. */
async function start(args, port, env = {}) {
  const child = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';

  // The server logs to stderr; both streams belong to the record.
  child.stderr.on('data', (chunk) => {
    output += chunk.toString();
  });
  const token = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no token line: ' + output.slice(-300))), 30000);

    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
      const match = /token=([a-f0-9]{32})/.exec(output);

      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });

  await waitForPort(port);

  return { child, token, output: () => output };
}

test('the dashboard refuses a request without the token and accepts one with it', { timeout: 90000 }, async () => {
  const port = 3471;
  const { child, token, output } = await start([path.join(ROOT, 'dashboard', 'server.mjs')], port, { PORT: String(port) });

  try {
    assert.equal((await get(port, '/')).status, 401, 'no token, no page');
    assert.equal((await get(port, '/api/state')).status, 401, 'no token, no monitor payload');
    assert.equal((await get(port, '/api/state', { token: 'f'.repeat(32) })).status, 401, 'a wrong token is refused');
    assert.equal((await get(port, '/api/state', { token })).status, 200, 'the printed token works');
    assert.equal((await get(port, '/', { token })).status, 200);
    // A rebinding attempt leaves a line with the Host it claimed.
    assert.equal((await get(port, '/api/state', { host: 'evil.example' })).status, 401);
    assert.match(output(), /\[reject\] GET \/api\/state host=evil\.example reason=no-token/);
  } finally {
    child.kill('SIGTERM');
  }
});

test('the preview server of render.mjs refuses the same way', { timeout: 90000 }, async () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-token-'));
  const port = 3472;

  fs.writeFileSync(path.join(project, 'scenes.js'), 'JSV.defineVideo({ width: 320, height: 180, fps: 5, duration: 1, scenes: [{ id: "a", start: 0, draw() {} }] });\n');
  const { child, token } = await start([path.join(ROOT, 'scripts', 'render.mjs'), project, '--serve', '--port', String(port)], port);

  try {
    assert.equal((await get(port, '/')).status, 401);
    assert.equal((await get(port, '/scenes.js')).status, 401);
    assert.equal((await get(port, '/scenes.js', { token })).status, 200);
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(project, { recursive: true, force: true });
  }
});

test('a request with a wrong token does not get the cookie', { timeout: 90000 }, async () => {
  const port = 3473;
  const { child, token } = await start([path.join(ROOT, 'dashboard', 'server.mjs')], port, { PORT: String(port) });

  try {
    const refused = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/?token=' + 'e'.repeat(32) }, (res) => {
        res.resume();
        resolve(res.headers['set-cookie'] || []);
      }).on('error', reject);
    });

    assert.deepEqual(refused, [], 'a wrong token sets nothing');

    const accepted = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/?token=' + token }, (res) => {
        res.resume();
        resolve(res.headers['set-cookie'] || []);
      }).on('error', reject);
    });

    assert.match(String(accepted), /jsv_token=/, 'the printed token sets the cookie for the page');
    assert.match(String(accepted), /HttpOnly/);
    assert.match(String(accepted), /SameSite=Strict/);
  } finally {
    child.kill('SIGTERM');
  }
});

test('both servers send the four security headers, refusals included', { timeout: 90000 }, async () => {
  // ADR 004: CSP, X-Content-Type-Options, Referrer-Policy, X-Frame-Options on every response. A 401 is
  // still a response, so it carries them too.
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-headers-'));
  const port = 3474;

  fs.writeFileSync(path.join(project, 'scenes.js'), 'JSV.defineVideo({ width: 320, height: 180, fps: 5, duration: 1, scenes: [{ id: "a", start: 0, draw() {} }] });\n');

  for (const server of [
    { args: [path.join(ROOT, 'dashboard', 'server.mjs')], env: { PORT: String(port) }, path: '/', port },
    { args: [path.join(ROOT, 'scripts', 'render.mjs'), project, '--serve', '--port', String(port + 1)], env: {}, path: '/', port: port + 1 },
  ]) {
    const { child } = await start(server.args, server.port, server.env);

    try {
      for (const headers of [null, { token: 'f'.repeat(32) }]) {
        const res = await new Promise((resolve, reject) => {
          http.get({ host: '127.0.0.1', port: server.port, path: server.path, headers: headers || {} }, (response) => {
            response.resume();
            resolve(response.headers);
          }).on('error', reject);
        });

        assert.match(String(res['content-security-policy']), /default-src 'self'/, 'CSP on every response');
        assert.equal(res['x-content-type-options'], 'nosniff');
        assert.equal(res['referrer-policy'], 'no-referrer');
        assert.equal(res['x-frame-options'], 'DENY');
      }
    } finally {
      child.kill('SIGTERM');
    }
  }

  fs.rmSync(project, { recursive: true, force: true });
});

test('the dashboard serves artifacts only, never a source file', { timeout: 90000 }, async () => {
  // ADR 004: /file/ is for what a person looks at. scenes.js, brief.md and words.json are not that.
  // The fixture is built here: videos/ is gitignored, so a fresh checkout has nothing to serve and the
  // assertion would pass or fail on local data instead of on the rule.
  const fixture = fixtureDir('route-fixture');
  fs.mkdirSync(path.join(fixture, 'storyboard'), { recursive: true });
  fs.mkdirSync(path.join(fixture, 'audio'), { recursive: true });
  fs.writeFileSync(path.join(fixture, 'scenes.js'), '// source, never served\n');
  fs.writeFileSync(path.join(fixture, 'brief.md'), '# Brief\n');
  // A one-pixel PNG: the route answers on the lookup and the extension, and this decodes as an image.
  fs.writeFileSync(
    path.join(fixture, 'storyboard', '_board.png'),
    Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64'),
  );
  // One MPEG frame header and padding: enough for a byte route, not a decodable voice track.
  fs.writeFileSync(path.join(fixture, 'audio', 'voice.mp3'), Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(413, 0)]));

  const port = 3476;
  const { child, token } = await start([path.join(ROOT, 'dashboard', 'server.mjs')], port, { PORT: String(port) });

  try {
    assert.equal((await get(port, '/file/route-fixture/scenes.js', { token })).status, 404, 'a source file is refused');
    assert.equal((await get(port, '/file/route-fixture/brief.md', { token })).status, 404, 'a brief is refused');
    assert.equal((await get(port, '/file/route-fixture/storyboard/_board.png', { token })).status, 200, 'a frame is served');
    assert.equal((await get(port, '/file/route-fixture/audio/voice.mp3', { token })).status, 200, 'the voice is served');
  } finally {
    child.kill('SIGTERM');
    removeFixtureDir('route-fixture');
  }
});

test('a 500 body carries an id and nothing else, and the console carries the stack', { timeout: 90000 }, async () => {
  // S5, four clauses: an id per failure, the stack on the trusted side, no path and no token in the
  // body, and the log does carry the stack - otherwise the fix trades a leak for blindness.
  const port = 3478;
  const { child, token, output } = await start([path.join(ROOT, 'dashboard', 'server.mjs')], port, { PORT: String(port) });

  try {
    // A percent-encoded sequence that cannot decode makes `decodeURIComponent` throw inside the route,
    // which is the path that produces a 500 rather than a 404.
    const broken = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/file/tokensave-promo-it/%E0%A4%A.png', headers: { 'x-jsv-token': token } }, (res) => {
        let body = '';

        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      }).on('error', reject);
    });

    assert.equal(broken.status, 500, 'the request fails in the route: ' + broken.body.slice(0, 120));
    assert.doesNotMatch(broken.body, /\n/, 'one line, no stack');
    assert.doesNotMatch(broken.body, /\//, 'no path, in either direction');
    assert.equal(broken.body.includes(token), false, 'the body never echoes the token');
    const id = /id ([0-9a-f]{8})/.exec(broken.body);

    assert.ok(id, 'the body carries the id the operator can grep: ' + broken.body);
    // The console got the stack, keyed by the same id.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(output(), new RegExp('\\[error\\] ' + id[1]), 'the log line names the id');
    assert.match(output(), /at .*\.mjs:\d+/, 'the log carries a stack frame');
  } finally {
    child.kill('SIGTERM');
  }
});
