/**
 * Determinism test for the engine (plan steps WS1-T4, WS3-T5 and WS8-T1).
 *
 * WS8-T1 asked for this gate over `examples/mindmap` and `engine/examples/lesson-16x9.scenes.js`.
 * Both were already here, with a third subject (`rulemcp-en`, the voice-driven path), so the step
 * needed no new test: it needed the owner named in the file that owns it.
 *
 * Renders chosen timestamps of two subjects (the mindmap example and the 16:9 lesson) and compares
 * the SHA-256 of every PNG with the baseline in engine/test/golden.json. A baseline is recorded on
 * one platform, because fonts and rasterizers change pixels: on another platform the hash check
 * skips and only the render is proven.
 *
 * Re-record the baseline:
 *   node engine/test/render.test.mjs --update
 *
 * Run: node --test engine/test/
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(ENGINE, '..');
const GOLDEN = path.join(ENGINE, 'test', 'golden.json');
const SCALE = '0.25';

const SUBJECTS = [
  { id: 'mindmap', source: path.join(ROOT, 'examples', 'mindmap', 'scenes.js'), times: [4, 12, 22] },
  { id: 'lesson', source: path.join(ENGINE, 'examples', 'lesson-16x9.scenes.js'), times: [2, 17, 45] },
  // rulemcp-promo-it is not covered: both promos share the same bilingual scenes.js with 100 cues,
  // while examples/rulemcp-promo-it/script.txt holds the Italian lines only. A synthetic words.json
  // built from it cannot resolve the English cues, so the Italian project needs its own transcript.

  {
    id: 'rulemcp-en',
    source: path.join(ROOT, 'examples', 'rulemcp-promo-en', 'scenes.js'),
    times: [20, 60],
    project: path.join(ROOT, 'examples', 'rulemcp-promo-en'),
  },
];

const WORD_SECONDS = 0.4;

/** Build a words.json from script.txt so a voice-driven project can render without an audio file.
 *  The timing is synthetic; only cue resolution matters for a still frame. */
function writeScriptWords(projectDir, targetDir) {
  const script = fs.readFileSync(path.join(projectDir, 'script.txt'), 'utf8');
  const text = script.replaceAll(/\[[^\]]*\]/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).map((word, index) => ({
    w: word,
    s: +(index * WORD_SECONDS).toFixed(3),
    e: +((index + 1) * WORD_SECONDS).toFixed(3),
  }));
  const payload = { source: 'synthetic', duration: +(words.length * WORD_SECONDS + 2).toFixed(3), words, segments: [] };
  fs.writeFileSync(path.join(targetDir, 'words.json'), JSON.stringify(payload));
  const dataFile = path.join(projectDir, 'data.json');

  if (fs.existsSync(dataFile)) {
    fs.copyFileSync(dataFile, path.join(targetDir, 'data.json'));
  }
}

function renderSubject(subject) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-render-'));

  try {
    fs.copyFileSync(subject.source, path.join(tmp, 'scenes.js'));

    if (subject.project) {
      writeScriptWords(subject.project, tmp);
    }

    execFileSync(
      process.execPath,
      [path.join(ROOT, 'scripts', 'render.mjs'), tmp, '--still', subject.times.join(','), '--scale', SCALE],
      { cwd: ROOT, stdio: 'pipe' },
    );
    const dir = path.join(tmp, 'out', 'stills');
    const hashes = {};

    for (const name of fs.readdirSync(dir).sort()) {
      if (!name.endsWith('.png') || name === '_board.png') {
        continue;
      }

      const time = Number((name.match(/_(\d+)s(\d+)\.png$/) || []).slice(1).join('.'));
      hashes[time] = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex');
    }

    return hashes;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const rendered = Object.fromEntries(SUBJECTS.map((subject) => [subject.id, renderSubject(subject)]));

if (process.argv.includes('--update')) {
  const payload = {
    platform: process.platform,
    arch: process.arch,
    scale: Number(SCALE),
    subjects: Object.fromEntries(
      SUBJECTS.map((subject) => [
        subject.id,
        { source: path.relative(ROOT, subject.source), times: subject.times, hashes: rendered[subject.id] },
      ]),
    ),
  };
  fs.writeFileSync(GOLDEN, JSON.stringify(payload, null, 2) + '\n');
  console.log('baseline written: ' + GOLDEN);
  process.exit(0);
}

for (const subject of SUBJECTS) {
  test(`${subject.id}: a PNG is produced for every requested timestamp`, () => {
    assert.deepEqual(Object.keys(rendered[subject.id]).map(Number).sort((a, b) => a - b), subject.times);
  });
}

test('frames match the recorded baseline on the recording platform', (t) => {
  if (!fs.existsSync(GOLDEN)) {
    t.skip('no baseline yet: run node engine/test/render.test.mjs --update');

    return;
  }

  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));

  if (golden.platform !== process.platform || golden.arch !== process.arch) {
    t.skip(`baseline recorded on ${golden.platform}/${golden.arch}, running on ${process.platform}/${process.arch}`);

    return;
  }

  for (const subject of SUBJECTS) {
    const expected = golden.subjects[subject.id];

    assert.ok(expected, `baseline has no entry for ${subject.id}`);

    for (const time of expected.times) {
      assert.equal(rendered[subject.id][time], expected.hashes[time], `${subject.id} frame at ${time}s drifted from the baseline`);
    }
  }
});
