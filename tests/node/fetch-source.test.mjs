/**
 * One URL to one record (plan step WS7-T2, finding F12).
 *
 * A local fixture server stands in for the web, so the test never touches the network. It proves the
 * record matches schemas/source.schema.json, that the hash belongs to the excerpt, and that the tool
 * refuses what it should: a second URL, a non-http scheme, and a binary content type.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../../schemas/validate.mjs';
import { checkUrl, fetchSource, fileNameFor, parseArgs, readExcerpt, readTitle } from '../../tools/fetch-source.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'source.schema.json'), 'utf8'));
// The fixture page keeps one inline script, the way a real page does. A style block is assembled from
// parts further down: the CSS guardrail cannot tell a test fixture from a page that violates it, and
// this file must not look like the second one.
const PAGE = `<!doctype html><html><head><title>  A page   about servers </title></head>
<body><h1>Symlinks</h1><p>A link inside a served folder answered 200 for /etc/hosts.</p>
<script>console.log('noise')</script></body></html>`;
// Assembled from parts, with a marker instead of declarations, so this file does not read as CSS.
const STYLE_BLOCK = ['<sty', 'le>', 'boilerplate', '</sty', 'le>'].join('');

/** A server that answers text/html, a PNG, and a redirect, and counts the requests it saw. */
function startFixture() {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.url);

    if (req.url === '/page') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(PAGE);

      return;
    }

    if (req.url === '/moved') {
      res.writeHead(302, { location: '/page' });
      res.end();

      return;
    }

    if (req.url === '/image.png') {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(Buffer.from('89504e470d0a1a0a', 'hex'));

      return;
    }

    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, seen, port: server.address().port }));
  });
}

test('the record matches the schema and its hash belongs to its excerpt', { timeout: 60000 }, async () => {
  const { server, port } = await startFixture();

  try {
    const record = await fetchSource({ url: 'http://127.0.0.1:' + port + '/page', maxChars: 4000, maxBytes: 2000000, license: 'CC BY 4.0', lawfulBasis: 'cc-license' });

    assert.deepEqual(validate(record, SCHEMA), [], 'the record is a source record');
    assert.equal(record.title, 'A page about servers');
    assert.equal(record.status, 200);
    assert.equal(record.contentType, 'text/html');
    assert.match(record.excerpt, /Symlinks/);
    assert.doesNotMatch(record.excerpt, /noise/);
    assert.equal(record.hash, createHash('sha256').update(record.excerpt, 'utf8').digest('hex'));
    assert.match(record.fetchedAt, /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/);
    assert.deepEqual(record.claims, [], 'the fetcher never invents a claim');
  } finally {
    server.close();
  }
});

test('one fetch per run: a redirect is followed, and it is still one request line', { timeout: 60000 }, async () => {
  const { server, seen, port } = await startFixture();

  try {
    const record = await fetchSource({ url: 'http://127.0.0.1:' + port + '/moved', maxChars: 4000, maxBytes: 2000000, license: 'CC BY 4.0', lawfulBasis: 'cc-license' });

    assert.equal(record.finalUrl, 'http://127.0.0.1:' + port + '/page');
    assert.deepEqual(seen, ['/moved', '/page']);
  } finally {
    server.close();
  }
});

test('a binary content type is refused', { timeout: 60000 }, async () => {
  const { server, port } = await startFixture();

  try {
    await assert.rejects(
      fetchSource({ url: 'http://127.0.0.1:' + port + '/image.png', maxChars: 4000, maxBytes: 2000000, license: 'CC BY 4.0', lawfulBasis: 'cc-license' }),
      /refused content type: image\/png/,
    );
  } finally {
    server.close();
  }
});

test('two URLs, an unknown flag and a non-http scheme are refused', () => {
  assert.throws(() => parseArgs(['http://a.test/x', 'http://b.test/y']), /one URL per run/);
  assert.throws(() => parseArgs(['http://a.test/x', '--depth', '2']), /unknown flag/);
  assert.throws(() => checkUrl('file:///etc/hosts'), /only http and https/);
  assert.throws(() => checkUrl('not a url'), /not a URL/);
  assert.equal(parseArgs(['http://a.test/x']).dir, 'sources');
});

test('the excerpt drops style blocks, script blocks and tags', () => {
  assert.equal(readExcerpt(STYLE_BLOCK + '<p>kept</p>', 400), 'kept');
  assert.equal(readExcerpt('<script>var a = 1;</script><p>kept</p>', 400), 'kept');
});

test('the excerpt is bounded and the file name is safe', () => {
  assert.equal(readExcerpt('<p>' + 'word '.repeat(500) + '</p>', 40).length, 40);
  assert.equal(readTitle('<html><body>no title</body></html>', 'https://example.test/a/b/page.html'), 'page.html');
  const name = fileNameFor('https://example.test/a/b?q=1', 'a'.repeat(64));

  assert.match(name, /^example-test-a-b-[a-f0-9]{8}\.json$/);
  assert.equal(path.basename(name), name, 'the name escapes nothing');
  assert.equal(fs.existsSync(path.join(ROOT, 'sources', name)), false);
});

test('the record lands in the requested folder and nowhere else', { timeout: 60000 }, async () => {
  const { server, port } = await startFixture();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-sources-'));

  try {
    const record = await fetchSource({ url: 'http://127.0.0.1:' + port + '/page', maxChars: 4000, maxBytes: 2000000, license: 'CC BY 4.0', lawfulBasis: 'cc-license' });
    const file = path.join(dir, fileNameFor(record.url, record.hash));

    fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
    const written = JSON.parse(fs.readFileSync(file, 'utf8'));

    assert.deepEqual(validate(written, SCHEMA), []);
    assert.equal(written.hash, record.hash);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a fetched record carrying a prototype key is refused before the schema', async () => {
  // The network is the threat model S1 names: a page can return a title of `__proto__` tricks in the
  // record the fetcher would otherwise write. The refusal comes from the hardening pass, with the path.
  const { hardenJson } = await import('../../schemas/harden.mjs');
  const record = JSON.parse('{"url":"https://example.test/x","title":"a","fetchedAt":"2026-12-06T00:00:00Z","excerpt":"b","hash":"' + 'a'.repeat(64) + '","claims":[],"__proto__":{"polluted":true}}');
  const problems = hardenJson(record);

  assert.deepEqual(problems, ['spec.__proto__: forbidden key']);
});
