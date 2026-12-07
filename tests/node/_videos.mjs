/**
 * Where the suites put their project fixtures.
 *
 * `videos/` is gitignored and is the owner's data directory: a fixture written there shows up on the
 * first screen of the app, and a run killed before its `finally` leaves it behind. Every suite asks this
 * module for a root instead, and the root is a private temporary directory unless the runner supplied one
 * through `VIDEO_ENGINE_VIDEOS`. The app and the dashboard read the same variable (`app/main.mjs:26`,
 * `dashboard/server.mjs:18`), so the shared Electron broker and this process see the same folders.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** The root the app reads this run, created on first call and reused afterwards. */
export function fixtureRoot() {
  if (!process.env.VIDEO_ENGINE_VIDEOS) {
    process.env.VIDEO_ENGINE_VIDEOS = fs.mkdtempSync(path.join(os.tmpdir(), 'jsv-videos-'));
  }

  return process.env.VIDEO_ENGINE_VIDEOS;
}

/** A folder inside the fixture root. The caller creates it; nothing outside `videos/` is reachable. */
export function fixtureDir(name) {
  return path.join(fixtureRoot(), name);
}

/** Remove one fixture folder. Every test that builds a project removes it, killed run or not. */
export function removeFixtureDir(name) {
  fs.rmSync(fixtureDir(name), { recursive: true, force: true });
}
