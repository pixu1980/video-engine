/**
 * Release gate: a tag that does not exist, or does not agree with `package.json`, stops the job.
 *
 * Usage: node tools/release-check.mjs [--tag vX.Y.Z]
 *
 * Exit 0 only when HEAD carries an exact annotated-or-lightweight tag named `v<package.json version>`.
 * Exit 1 with one line naming what is missing. The release workflow runs this before anything else, so a
 * hand-pushed tag that disagrees with the manifest cannot publish notes for a version that does not exist.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The version the manifest claims, or a refusal. */
function manifestVersion() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    return null;
  }

  return manifest.version;
}

/** The tag on HEAD, or null when HEAD is untagged. */
function headTag() {
  try {
    return execFileSync('git', ['describe', '--tags', '--exact-match', 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const argv = process.argv.slice(2);
const expected = argv.includes('--tag') ? argv[argv.indexOf('--tag') + 1] : null;
const version = manifestVersion();

if (!version) {
  console.error('release-check: package.json carries no x.y.z version');
  process.exit(1);
}

const wanted = expected ?? 'v' + version;
const actual = headTag();

if (actual === null) {
  console.error('release-check: HEAD carries no tag; a release starts from a tag, never from a branch');
  process.exit(1);
}

if (actual !== wanted) {
  console.error(`release-check: HEAD is tagged ${actual}, the release expects ${wanted}`);
  process.exit(1);
}

if (wanted !== 'v' + version) {
  console.error(`release-check: tag ${wanted} disagrees with package.json version ${version}`);
  process.exit(1);
}

console.log(`release-check: ${wanted} agrees with package.json, and HEAD is the tagged commit`);
