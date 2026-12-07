/**
 * Checklist as data (plan step WS8-T3).
 *
 * The report must never say "pass" for a check it did not run: no stills is `skip`, a missing still
 * for a scene that has one neighbor is `fail`, and a caption longer than the wrap width fails. The
 * fixture is a project folder built on the spot, so the test reads no real project and opens no
 * browser.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildReport, readCaptions, readScenes, resolveCue, writeReport } from '../../scripts/qa-report.mjs';

const SCENES = `JSV.defineVideo({
  scenes: [
    { id: 'one', start: '@the server leaked a file', draw() {} },
    { id: 'two', start: '@second scene', draw() {} },
  ],
  overlays: [],
});`;

/** A project with words, scenes, two stills and two captions. */
function makeProject(options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-qa-'));

  fs.writeFileSync(path.join(dir, 'scenes.js'), options.scenes || SCENES);
  fs.writeFileSync(path.join(dir, 'words.json'), JSON.stringify({
    duration: 3,
    words: [
      { w: 'The', s: 0, e: 0.3 },
      { w: 'server', s: 0.3, e: 0.9 },
      { w: 'leaked', s: 0.9, e: 1.4 },
      { w: 'a', s: 1.4, e: 1.5 },
      { w: 'file', s: 1.5, e: 2 },
      { w: 'Second', s: 2, e: 2.4 },
      { w: 'scene', s: 2.4, e: 3 },
    ],
  }));

  if (options.stills !== false) {
    fs.mkdirSync(path.join(dir, 'out', 'stills'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'out', 'stills', '_index.json'), JSON.stringify({
      frames: options.scenes_ || [{ file: '01_0s00.png', t: 0, scene: 'one' }, { file: '02_2s00.png', t: 2, scene: 'two' }],
    }));
  }

  if (options.captions !== false) {
    fs.writeFileSync(path.join(dir, 'captions.srt'), options.captions || [
      '1',
      '00:00:00,000 --> 00:00:02,000',
      'The server leaked a file',
      '',
      '2',
      '00:00:02,000 --> 00:00:03,000',
      'Second scene',
      '',
    ].join('\n'));
  }

  return dir;
}

test('a clean project passes every check and writes out/qa.json', () => {
  const dir = makeProject();
  const report = buildReport(dir);
  const file = writeReport(dir, report);

  try {
    assert.equal(report.summary.fail, 0, JSON.stringify(report.checks.filter((check) => check.status === 'fail')));
    assert.equal(report.summary.skip, 0);
    assert.ok(report.summary.pass >= 6);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).summary, report.summary);
    assert.match(report.generatedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('no stills means skip, never pass', () => {
  const dir = makeProject({ stills: false });

  try {
    const report = buildReport(dir);

    assert.deepEqual(report.checks.filter((check) => check.id === 'frame-exists').map((check) => check.status), ['skip']);
    assert.equal(report.summary.fail, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a scene without its still fails', () => {
  const dir = makeProject({ scenes_: [{ file: '01_0s00.png', t: 0, scene: 'one' }] });

  try {
    const report = buildReport(dir);
    const failed = report.checks.filter((check) => check.status === 'fail');

    assert.equal(failed.length, 1);
    assert.equal(failed[0].scene, 'two');
    assert.match(failed[0].detail, /no still/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a start cue missing from the transcript fails', () => {
  const dir = makeProject({ scenes: SCENES.replace('@second scene', '@words nobody said') });

  try {
    const report = buildReport(dir);

    assert.ok(report.checks.some((check) => check.status === 'fail' && /start cue not found/.test(check.detail)));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a caption longer than the wrap width fails, and the width is a flag', () => {
  const long = ['1', '00:00:00,000 --> 00:00:02,000', 'A caption line that is far too long to fit in one line of subtitles', ''].join('\n');
  const dir = makeProject({ captions: long });

  try {
    assert.ok(buildReport(dir).checks.some((check) => check.status === 'fail' && check.id === 'caption-length'));
    assert.equal(buildReport(dir, { maxChars: 200 }).summary.fail, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the readers are pure enough to test alone', () => {
  assert.deepEqual(readScenes(SCENES).map((scene) => scene.id), ['one', 'two']);
  assert.equal(resolveCue([{ w: 'Second', s: 2 }], 'second'), 2);
  assert.equal(resolveCue([{ w: 'Second', s: 2 }], 'absent'), null);
  assert.equal(readCaptions('1\n00:00:00,000 --> 00:00:01,000\nHi\n').length, 1);
});
