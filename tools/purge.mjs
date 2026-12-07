// SPDX-License-Identifier: MIT
/**
 * Erase what a project accumulates: the voice, the transcripts, the renders (privacy item F2, ADR 005).
 *
 * Usage:
 *   node tools/purge.mjs <project>              list what would go, and remove nothing
 *   node tools/purge.mjs <project> --yes        remove it
 *   node tools/purge.mjs <project> --keep-voice keep audio/ and words.json
 *
 * The dry run is the default on purpose: erasure is the one command where a mistake cannot be undone, so the
 * command a person runs by accident is the one that deletes nothing. What it never touches is listed in KEEP and
 * printed in every reply, because "purge" that removes the scenes you wrote is a bug with a friendly name.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../app/entry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIDEOS = process.env.VIDEO_ENGINE_VIDEOS ?? path.join(ROOT, 'videos');

/** What erasure removes: everything derived from a voice, a render or a fetch. */
const TARGETS = ['audio', 'out', 'storyboard', 'sfx', 'sources', 'words.json', 'transcript.txt', 'captions.srt', 'spoken-text.txt', 'report.md'];

/** What it never removes: the work that is the project. Printed in every reply. */
const KEEP = ['scenes.js', 'brief.md', 'script.txt', 'brief.json', 'script.json', 'assets/', 'sources/*.json unless --sources'];

/** The paths a purge of this project would remove, and the bytes they hold. */
export function targetsOf(project, options = {}) {
  const found = [];

  for (const name of TARGETS) {
    if (options.keepVoice && ['audio', 'words.json', 'transcript.txt', 'captions.srt'].includes(name)) {
      continue;
    }

    if (options.keepSources && name === 'sources') {
      continue;
    }

    const full = path.join(project, name);

    if (!fs.existsSync(full)) {
      continue;
    }

    found.push({ path: name, bytes: sizeOf(full) });
  }

  return found;
}

/** Bytes in a file or below a directory. */
function sizeOf(target) {
  const info = fs.statSync(target);

  if (!info.isDirectory()) {
    return info.size;
  }

  return fs.readdirSync(target).reduce((total, name) => {
    const child = path.join(target, name);
    const childInfo = fs.statSync(child);

    return total + (childInfo.isDirectory() ? sizeOf(child) : childInfo.size);
  }, 0);
}

/** Remove the listed targets. Returns the paths actually removed. */
export function purge(project, options = {}) {
  const targets = targetsOf(project, options);

  for (const target of targets) {
    fs.rmSync(path.join(project, target.path), { recursive: true, force: true });
  }

  return targets.map((target) => target.path);
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const slug = argv.find((arg) => !arg.startsWith('-'));
  const confirm = argv.includes('--yes');
  const options = { keepVoice: argv.includes('--keep-voice'), keepSources: argv.includes('--keep-sources') };

  if (!slug) {
    console.error('usage: node tools/purge.mjs <project> [--yes] [--keep-voice] [--keep-sources]');
    process.exit(2);
  }

  // Only projects under the projects root are purgeable. A path that cannot be purged is not a success, so it exits
  // 2 like a usage error: telling a person "nothing to remove" about a folder the tool never looked at is worse.
  if (slug.includes('/') || slug.includes(path.sep)) {
    console.error('purge: pass a project under ' + VIDEOS + ', not a path (' + slug + ')');
    process.exit(2);
  }

  const project = path.join(VIDEOS, slug);

  if (!fs.existsSync(path.join(project, 'scenes.js')) && !fs.existsSync(path.join(project, 'brief.md'))) {
    console.error('purge: no project at ' + slug);
    process.exit(2);
  }

  const targets = targetsOf(project, options);

  if (!targets.length) {
    console.log('purge: nothing to remove in ' + slug);
    process.exit(0);
  }

  const total = targets.reduce((sum, target) => sum + target.bytes, 0);

  for (const target of targets) {
    console.log((confirm ? 'removed ' : 'would remove ') + target.path + '  (' + target.bytes + ' bytes)');
  }

  console.log((confirm ? '' : 'dry run: ') + slug + ': ' + targets.length + ' paths, ' + total + ' bytes. Kept: ' + KEEP.join(', '));

  if (!confirm) {
    console.log('run again with --yes to remove them');
    process.exit(0);
  }

  purge(project, options);
}
