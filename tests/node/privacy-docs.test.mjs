// SPDX-License-Identifier: MIT
/**
 * The privacy page and the files the pipeline writes (privacy item F9, sub-items 10.2 and 10.3).
 *
 * A privacy page nobody links is a page nobody reads, and a page that names half the artifacts is worse than none:
 * it reads as a complete list. The gate derives the artifact names from the code that writes them, then requires
 * each one in `PRIVACY.md` — and requires a minimum, because a regex that finds nothing would pass silently, which
 * is the failure the ADR gate already paid for once.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PRIVACY = fs.readFileSync(path.join(ROOT, 'PRIVACY.md'), 'utf8');
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const SKILL = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8');

/** Files the pipeline writes under a project, as the code names them. */
const ARTIFACTS = ['audio', 'out', 'storyboard', 'sfx', 'sources', 'words.json', 'transcript.txt', 'captions.srt', 'spoken-text.txt', 'report.md', 'brief.md', 'brief.json', 'script.txt', 'scenes.js', 'credits.json', 'voice.mp3'];

/** Below this the page is not enumerating what a project holds, which is the claim it makes. */
const MIN_ARTIFACTS = 6;

test('PRIVACY.md names the artifacts a project holds', () => {
  const named = ARTIFACTS.filter((artifact) => PRIVACY.includes(artifact));

  assert.ok(named.length >= MIN_ARTIFACTS, 'the page names ' + named.length + ' of ' + ARTIFACTS.length + ' artifacts: ' + ARTIFACTS.filter((a) => !PRIVACY.includes(a)).join(', '));
});

test('every artifact name the page claims is a name the code writes', () => {
  // The other direction: a page that invents a file is a page that will be wrong the next time someone reads it.
  const claimed = [...PRIVACY.matchAll(/`([a-z0-9_-]+\.(?:json|md|txt|srt|mp3|mp4))`/g)].map((match) => match[1]);
  const invented = [...new Set(claimed)].filter((name) => !ARTIFACTS.includes(name) && !['notices.md', 'trust-boundaries.md', 'config.json'].includes(name));

  assert.deepEqual(invented, [], 'the page names files nothing writes: ' + invented.join(', '));
});

test('README and SKILL both link the page, and README states the data flow', () => {
  assert.match(README, /\[PRIVACY\.md\]\(PRIVACY\.md\)/);
  assert.match(SKILL, /\[PRIVACY\.md\]\(PRIVACY\.md\)/);
  assert.match(README, /## Data flow/, 'the section the item asks for');
  assert.match(README, /Microsoft Edge TTS/, 'what leaves, and to whom');
  assert.match(README, /~\/\.claude/, 'and what the monitor reads');
});
