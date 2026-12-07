// SPDX-License-Identifier: MIT
/**
 * Skill metadata and command hygiene (plan step oss WS3-T2, O11).
 *
 * `SKILL.md` is the file a host reads before it loads anything else, so its front matter has to agree with the
 * manifest. `package.json` is the source of truth for the version; the skill copies it, and this test is what
 * makes the copy fail loudly when it drifts.
 *
 * The second part is a class, not a line: the README once told a reader to run `npm install` and `npx` in a
 * pnpm-only project, and nothing caught it because the README gate read links, not commands.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKILL = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8');
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

/** The front matter of a markdown file, or an empty string when there is none. */
function frontMatter(text) {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);

  return match ? match[1] : '';
}

/** One scalar field of the front matter, or null. */
function field(body, name) {
  const match = new RegExp('^' + name + ':\\s*(.+)$', 'm').exec(body);

  return match ? match[1].trim() : null;
}

test('the skill front matter carries the name, version and license', () => {
  const body = frontMatter(SKILL);

  assert.equal(field(body, 'name'), MANIFEST.name, 'one project, one name');
  assert.equal(field(body, 'version'), MANIFEST.version, 'package.json is the source of truth; the skill copies it');
  assert.equal(field(body, 'license'), MANIFEST.license);
  assert.ok((field(body, 'description') ?? '').length > 0 || /\n\s+\S/.test(body), 'a host needs a description');
});

test('the skill body names this project, not the upstream one', () => {
  assert.doesNotMatch(SKILL, /^# js-video/m, 'the H1 was the last place still calling it js-video');
  assert.doesNotMatch(SKILL, /js-video-engine repo/, 'a folder is this repository, not the upstream one');
  assert.match(SKILL, /^# video-engine:/m);
});

test('the README never tells a pnpm project to run npm or npx', () => {
  // Commands a reader copies belong to this project's toolchain. A mention of npm inside a sentence about some
  // other tool is still a mention, so the rule is absolute and the fix is to rewrite the sentence.
  const offenders = README.split('\n')
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => /\bnpm\b|\bnpx\b/.test(line))
    .map(({ line, number }) => number + ': ' + line.trim().slice(0, 60));

  assert.deepEqual(offenders, [], 'the project installs with pnpm, and the README is where a reader learns that');
});

test('every command block in the README uses pnpm when it installs a package or a browser', () => {
  const fences = [...README.matchAll(/```(?:bash|sh)?\n([\s\S]*?)```/g)].map((match) => match[1]);
  const npm = fences.filter((block) => /\bnpm\b|\bnpx\b/.test(block));

  assert.deepEqual(npm, [], 'a code fence with npm in it is a command a reader will run');
});
