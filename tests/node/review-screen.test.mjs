/**
 * Review screen helpers (plan step WS8-T4).
 *
 * The screen shows the sheets, the artifacts and the QA failures with a link to the frame. The parts
 * that decide what to show are pure, so they are tested here without Electron: a report that claims a
 * pass for a check nobody ran must be catchable on a quiet tree, not only inside a window.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { failureLine, failuresOf, frameFor, sheetsOf } from '../../app/renderer/screens/review.js';

const QA = {
  summary: { total: 3, pass: 1, fail: 1, skip: 1 },
  checks: [
    { id: 'frame-exists', scene: 'two', status: 'fail', detail: 'no still for this scene: run --still at its start' },
    { id: 'frame-exists', scene: 'one', status: 'pass', detail: 'a still exists for this scene' },
    { id: 'caption-length', status: 'skip', detail: 'no captions.srt' },
  ],
};

test('only failed checks reach the failure list', () => {
  const failures = failuresOf(QA);

  assert.equal(failures.length, 1);
  assert.equal(failures[0].scene, 'two');
  assert.deepEqual(failuresOf(null), []);
  assert.deepEqual(failuresOf({}), []);
});

test('a failure line names the check, the place and the reason', () => {
  assert.equal(failureLine(QA.checks[0]), 'frame-exists · scene two · no still for this scene: run --still at its start');
  assert.equal(failureLine({ id: 'scenes-present', status: 'fail', detail: 'nothing' }), 'scenes-present · project · nothing');
  assert.equal(failureLine({ id: 'caption-length', caption: 4, status: 'fail', detail: '80/42 chars' }), 'caption-length · caption 4 · 80/42 chars');
});

test('a failure points at the still of its scene, and at nothing when there is none', () => {
  const index = { frames: [{ file: '01_0s00.png', scene: 'one' }, { file: '02_2s00.png', scene: 'two' }] };

  assert.equal(frameFor(index, 'two'), '02_2s00.png');
  assert.equal(frameFor(index, 'three'), null);
  assert.equal(frameFor(index, 'one'), '01_0s00.png');
  assert.equal(frameFor(null, 'one'), null);
  assert.equal(frameFor(index, null), null);
});

test('sheets keep the reading order and only the ones that exist', () => {
  assert.deepEqual(sheetsOf(['out/sheet.png', 'storyboard/_board.png']), ['storyboard/_board.png', 'out/sheet.png']);
  assert.deepEqual(sheetsOf(['out/stills/_board.png', 'out/video.mp4']), ['out/stills/_board.png']);
  assert.deepEqual(sheetsOf([]), []);
});
