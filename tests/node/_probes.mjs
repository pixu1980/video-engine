/**
 * Remove probe fixtures a killed run left behind.
 *
 * The suite creates `videos/<name>-probe` folders for the shell and job tests. Each test removes its
 * own in a finally, which covers a failing test but not a killed process. This runs once before the
 * suite, so a leftover from last night cannot be read as a real project or hold a job lock.
 *
 * The app itself never deletes a project folder: a folder with a name is not the app's to remove.
 *
 * Usage: node tests/node/_probes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// The sweep clears the fixtures of this run, not the owner's projects (`tests/node/_videos.mjs`).
const VIDEOS = process.env.VIDEO_ENGINE_VIDEOS ?? path.join(ROOT, 'videos');

if (fs.existsSync(VIDEOS)) {
  const stale = fs.readdirSync(VIDEOS, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name.endsWith('-probe'));

  for (const entry of stale) {
    fs.rmSync(path.join(VIDEOS, entry.name), { recursive: true, force: true });
    console.log('removed stale probe: videos/' + entry.name);
  }
}
