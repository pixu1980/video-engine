/**
 * Shim contract (plan step WS1-T3.1): engine/index.html must expose __meta, __ready and __error,
 * because scripts/render.mjs waits on them. A page that boots cleanly sets __meta and __ready.
 * A page whose scenes.js throws sets __error instead.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Every file the page loads, taken from the engine folder: a hand-kept list went stale the moment the
// page grew an external script (WS6-T4 split boot.js and own-instance.js out of index.html).
const ENGINE_FILES = fs
  .readdirSync(path.join(ROOT, 'engine'))
  .filter((name) => /\.(html|js|css)$/.test(name));

function makeSite(scenesSource) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-shim-'));
  fs.mkdirSync(path.join(dir, 'engine'));

  for (const name of ENGINE_FILES) fs.copyFileSync(path.join(ROOT, 'engine', name), path.join(dir, 'engine', name));
  fs.cpSync(path.join(ROOT, 'engine', 'themes'), path.join(dir, 'engine', 'themes'), { recursive: true });
  // the engine module graph imports the JSON schemas, so the fixture site needs them too
  fs.cpSync(path.join(ROOT, 'schemas'), path.join(dir, 'schemas'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'engine', 'scenes.js'), scenesSource);

  return dir;
}

function serve(root) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    const file = path.join(root, url.replace(/^\/+/, ''));

    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('404');

      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });

  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function open(page, port) {
  await page.goto(`http://127.0.0.1:${port}/engine/index.html?scale=0.2`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 });

  return page.evaluate(() => ({
    meta: window.__meta || null,
    ready: window.__ready === true,
    error: window.__error || null,
  }));
}

test('a clean boot exposes __meta and __ready, with no __error', async () => {
  const scenes = fs.readFileSync(path.join(ROOT, 'examples', 'mindmap', 'scenes.js'), 'utf8');
  const dir = makeSite(scenes);
  const server = await serve(dir);
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    const state = await open(page, server.address().port);
    assert.equal(state.error, null);
    assert.equal(state.ready, true);
    assert.equal(typeof state.meta, 'object');
    assert.equal(state.meta.width, 1920);
    assert.ok(Array.isArray(state.meta.scenes) && state.meta.scenes.length >= 1);
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a throwing scenes.js exposes __error and no __meta', async () => {
  const dir = makeSite('throw new Error("shim probe");\n');
  const server = await serve(dir);
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    const state = await open(page, server.address().port);
    assert.equal(state.ready, false);
    assert.equal(typeof state.error, 'string');
    assert.match(state.error, /scenes\.js|shim probe/);
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
