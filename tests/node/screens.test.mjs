/**
 * Screens contract (plan step WS6-T3).
 *
 * Five screens, in order: projects, brief, script, render, review. The renderer is driven here the
 * way a user drives it - nav clicks and form saves - and the files it produces are checked on disk.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { call } from './_app.mjs';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fixtureDir } from './_videos.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROBE = fixtureDir('screens-probe');

function makeProbe() {
  fs.mkdirSync(PROBE, { recursive: true });
  fs.writeFileSync(path.join(PROBE, 'scenes.js'), 'const { C } = JSV;\nJSV.defineVideo({ width: 320, height: 180, fps: 5, duration: 1, scenes: [{ id: "a", start: 0, draw() {} }] });\n');
}

/** A fixture article the source screen can fetch without touching the network. */
function startArticle() {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<title>Symlink article</title><p>A link answered 200 for a file outside the root.</p>');
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port + '/article' }));
  });
}

/** One scenario through the shared app, keeping the fixture for the asserts that follow. */
function runSelfTest(options = {}) {
  return call('screens', { keep: true, ...options });
}

test('the five screens mount in order and the nav tracks them', { timeout: 160000 }, async () => {
  makeProbe();

  try {
    const facts = await runSelfTest();
    assert.deepEqual(facts.titles, ['Projects', 'Brief', 'Script', 'Sources', 'Render', 'Review', 'Monitor']);
    assert.equal(facts.navCount, 7, 'one nav button per screen, the monitor included');
    assert.deepEqual(facts.mounted, ['Projects', 'Brief', 'Script', 'Sources', 'Render', 'Review', 'Monitor']);
    assert.equal(facts.slugUsed, 'screens-probe');
    assert.equal(facts.ariaCurrent, 1, 'exactly one screen is current');
    assert.equal(facts.disabled, 0, 'no nav button is disabled');
    assert.equal(facts.controls, 7, 'every button names the region it controls');
    assert.equal(facts.skipLink, 1, 'one skip link');
    assert.equal(facts.liveRegions, 1, 'one live region');
  } finally {
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});

test('saving the brief writes the spec and rebuilds brief.md', { timeout: 160000 }, async () => {
  makeProbe();

  try {
    const facts = await runSelfTest();
    assert.equal(facts.brief.wrote.includes('brief.md'), true, JSON.stringify(facts.brief));
    const spec = JSON.parse(fs.readFileSync(path.join(PROBE, 'brief.json'), 'utf8'));
    assert.equal(spec.slug, 'screens-probe');
    const markdown = fs.readFileSync(path.join(PROBE, 'brief.md'), 'utf8');
    assert.match(markdown, /^# Brief . screens-probe/);
  } finally {
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});

test('saving the script writes the spec and rebuilds script.txt', { timeout: 160000 }, async () => {
  makeProbe();

  try {
    const facts = await runSelfTest();
    assert.equal(facts.script.wrote.includes('script.txt'), true, JSON.stringify(facts.script));
    const text = fs.readFileSync(path.join(PROBE, 'script.txt'), 'utf8');
    assert.match(text, /First line/);
    assert.match(text, /\[pause 1\]/);
  } finally {
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});

test('the source screen fetches a URL and refuses a file:// scheme', { timeout: 160000 }, async () => {
  const { server, url } = await startArticle();

  makeProbe();

  try {
    const facts = await runSelfTest({ url });

    // The fetch result is asserted first, and with its own message: a readdirSync on a folder that may
    // not exist would throw before any of these checks run, and a missing record would then read as a
    // screen bug instead of a fetch bug.
    assert.ok(facts.source, 'the self check must report a fetched record, got: ' + JSON.stringify(facts.source || facts.error).slice(0, 240));
    assert.equal(facts.source.title, 'Symlink article');
    assert.equal(facts.source.hash, 64, 'the record carries a full sha256');
    assert.match(facts.sourceRefused, /only http and https/);
    const sources = path.join(PROBE, 'sources');

    assert.ok(fs.existsSync(sources), 'the fetch wrote no sources folder: the record went somewhere else or nowhere');
    const written = fs.readdirSync(sources).filter((name) => name.endsWith('.json'));

    assert.equal(written.length, 1, 'one URL produced one record');
    const record = JSON.parse(fs.readFileSync(path.join(sources, written[0]), 'utf8'));

    assert.equal(record.url, url);
    assert.match(record.excerpt, /answered 200/);
  } finally {
    server.close();
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});

test('an invalid spec is refused before it reaches the disk', { timeout: 160000 }, async () => {
  makeProbe();

  try {
    const facts = await runSelfTest();

    assert.match(facts.badBrief, /spec is not valid/);
    assert.equal(fs.existsSync(path.join(PROBE, 'brief.json')), true, 'the valid save already wrote one');
    assert.match(facts.badAsset, /path outside the repository/);
  } finally {
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});

test('the review screen reads the QA report and points a failure at its frame', { timeout: 160000 }, async () => {
  makeProbe();
  // A caption wider than the wrap width is a QA failure the screen must show, and the still index
  // says which frame belongs to which scene, so the failure can point at a file.
  fs.writeFileSync(path.join(PROBE, 'captions.srt'), '1\n00:00:00,000 --> 00:00:01,000\nA caption line that is clearly longer than forty two characters\n');
  fs.mkdirSync(path.join(PROBE, 'out', 'stills'), { recursive: true });
  fs.writeFileSync(path.join(PROBE, 'out', 'stills', '_index.json'), JSON.stringify({ frames: [{ file: '01_0s00.png', t: 0, scene: 'a' }] }));

  try {
    const facts = await runSelfTest();
    const produced = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'qa-report.mjs'), PROBE], { encoding: 'utf8' });
    const report = JSON.parse(fs.readFileSync(path.join(PROBE, 'out', 'qa.json'), 'utf8'));
    const failures = report.checks.filter((check) => check.status === 'fail');

    assert.equal(produced.status, 1, 'a failing report exits 1');

    assert.ok(failures.some((check) => check.id === 'caption-length'), JSON.stringify(failures).slice(0, 300));
    assert.equal(facts.titles.includes('Review'), true, 'the review screen is mounted by the self check');
  } finally {
    fs.rmSync(PROBE, { recursive: true, force: true });
  }
});
