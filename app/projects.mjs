/**
 * Which folders under the projects root are projects (architect item F8 / WS2-T5, 10.2).
 *
 * The app and the dashboard each had their own scan: one required `scenes.js`, the other accepted `scenes.js` or
 * `brief.md`, one hid `-probe` fixtures and the other did not. Two answers to one question drift, and the drift
 * shows up as a project visible in one window and missing in the other. This module is the single answer; the
 * callers keep their own projections, because what a window shows and what a monitor counts are different shapes.
 */
import fs from 'node:fs';
import path from 'node:path';

/** A folder is a project when it carries scenes.js or brief.md, and it is not a test fixture. */
export function listProjectDirs(root, options = {}) {
  const hideProbe = options.hideProbe !== false;

  if (!fs.existsSync(root)) {
    return [];
  }

  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => !hideProbe || !entry.name.endsWith('-probe'))
    .filter((entry) => {
      const dir = path.join(root, entry.name);

      return fs.existsSync(path.join(dir, 'scenes.js')) || fs.existsSync(path.join(dir, 'brief.md'));
    })
    .map((entry) => path.join(root, entry.name));
}

/** The slug of a project folder, for the callers that speak in slugs. */
export function slugOf(dir) {
  return path.basename(dir);
}
